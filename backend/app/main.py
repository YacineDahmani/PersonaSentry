import asyncio
import hmac
import json
import os

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, Query, Request
from fastapi.responses import StreamingResponse

load_dotenv()

from app.database import get_generation_history, init_db, store_generated_cards
from app.middleware import configure_cors, configure_rate_limiter, configure_security_middleware
from app.models import FakeIdentityResponse, GenerateRequest, SupportedCountry, ValidateRequest
from app.services.fake_identity import generate_fake_identity, list_supported_countries
from app.services.bin_lookup import lookup_bin
from app.services.generator import generate_cards
from app.services.validator import evaluate_external_consistency, sanitize_number, validate_card


DEFAULT_CORS_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"

app = FastAPI(title="PersonaSentry API", version="1.0.0")

cors_origins = os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS)
origins = [origin.strip() for origin in cors_origins.split(",") if origin.strip()]
configure_cors(app, origins or [origin.strip() for origin in DEFAULT_CORS_ORIGINS.split(",")])
configure_security_middleware(app)
limiter = configure_rate_limiter(app)


@app.on_event("startup")
async def startup_event() -> None:
	init_db()


@app.get("/health")
async def health() -> dict[str, str]:
	return {"status": "ok"}


async def _validate_cards(payload: ValidateRequest) -> list[dict]:
	results = [
		validate_card(card.number, card.exp_month, card.exp_year, card.cvv)
		for card in payload.cards
	]

	bin_numbers = [sanitize_number(card.number)[:6] for card in payload.cards]
	unique_bins = list(dict.fromkeys(bin_numbers))
	bin_tasks = {bin_number: lookup_bin(bin_number) for bin_number in unique_bins}

	bin_results = await asyncio.gather(*bin_tasks.values()) if bin_tasks else []
	bin_lookup_map = dict(zip(bin_tasks.keys(), bin_results))

	for result, bin_number in zip(results, bin_numbers):
		bin_info = bin_lookup_map.get(bin_number)
		result["bin"] = bin_info
		valid_external, external_status, external_issues = evaluate_external_consistency(result, bin_info)
		result["valid_external"] = valid_external
		result["external_status"] = external_status
		result["external_issues"] = external_issues

	return results


@app.post("/validate")
@limiter.limit("30/minute")
async def validate(payload: ValidateRequest, request: Request) -> list[dict]:
	return await _validate_cards(payload)


@app.post("/validate/stream")
@limiter.limit("30/minute")
async def validate_stream(payload: ValidateRequest, request: Request) -> StreamingResponse:
	async def iter_results():
		bin_cache: dict[str, dict | None] = {}
		for card in payload.cards:
			result = validate_card(card.number, card.exp_month, card.exp_year, card.cvv)
			bin_number = sanitize_number(card.number)[:6]
			if bin_number not in bin_cache:
				bin_cache[bin_number] = await lookup_bin(bin_number)
			bin_info = bin_cache[bin_number]
			result["bin"] = bin_info
			valid_external, external_status, external_issues = evaluate_external_consistency(result, bin_info)
			result["valid_external"] = valid_external
			result["external_status"] = external_status
			result["external_issues"] = external_issues
			yield json.dumps(result) + "\n"

	return StreamingResponse(iter_results(), media_type="application/x-ndjson")


@app.post("/bulk")
@limiter.limit("30/minute")
async def bulk_validate(payload: ValidateRequest, request: Request) -> list[dict]:
	return await _validate_cards(payload)


@app.post("/generate")
@limiter.limit("20/minute")
async def generate(payload: GenerateRequest, request: Request) -> list[dict]:
	try:
		cards = generate_cards(
			payload.count,
			payload.brand,
			payload.type,
			payload.bin,
			payload.exp_month,
			payload.exp_year,
			payload.cvv,
		)
	except ValueError as exc:
		raise HTTPException(status_code=400, detail=str(exc)) from exc
	store_generated_cards(cards)
	return cards


@app.get("/generate/history")
@limiter.limit("30/minute")
async def generation_history(
	request: Request,
	limit: int = Query(default=100, ge=1, le=500),
	x_api_key: str | None = Header(default=None, alias="X-API-Key"),
) -> list[dict]:
	expected_key = os.getenv("HISTORY_API_KEY", "").strip()
	if not expected_key:
		raise HTTPException(status_code=503, detail="History endpoint is disabled")
	if not x_api_key or not hmac.compare_digest(x_api_key, expected_key):
		raise HTTPException(status_code=401, detail="Unauthorized")
	return get_generation_history(limit)


@app.get("/fake-address/countries", response_model=list[SupportedCountry])
@limiter.limit("60/minute")
async def fake_address_countries(request: Request) -> list[SupportedCountry]:
	return list_supported_countries()


@app.get("/fake-address/generate", response_model=FakeIdentityResponse)
@limiter.limit("60/minute")
async def fake_address_generate(
	request: Request,
	country: str = Query(default="US", min_length=2, max_length=2),
) -> FakeIdentityResponse:
	try:
		return generate_fake_identity(country)
	except ValueError as exc:
		raise HTTPException(status_code=400, detail=str(exc)) from exc

