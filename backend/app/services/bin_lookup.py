import asyncio
import os
from typing import Any

import httpx

from app.database import get_cached_bin, set_cached_bin
from app.services.validator import is_ascii_digits


HANDYAPI_URL = "https://data.handyapi.com/bin"
_LOOKUP_SEMAPHORE = asyncio.Semaphore(10)


def _format_bin_payload(data: dict[str, Any]) -> dict[str, Any]:
	country_obj = data.get("Country") if isinstance(data.get("Country"), dict) else {}
	return {
		"scheme": (data.get("Scheme") or "").lower() or None,
		"brand": (data.get("Scheme") or "").lower() or None,
		"type": (data.get("Type") or "").lower() or None,
		"country": country_obj.get("Name"),
		"bank": data.get("Issuer"),
		"tier": data.get("CardTier"),
		"luhn": data.get("Luhn"),
	}


async def lookup_bin(bin_number: str) -> dict[str, Any] | None:
	if len(bin_number) != 6 or not is_ascii_digits(bin_number):
		return None

	cached = get_cached_bin(bin_number)
	if cached is not None:
		return cached

	url = f"{HANDYAPI_URL}/{bin_number}"
	api_key = os.getenv("HANDYAPI_SECRET_KEY", "").strip()
	headers = {"x-api-key": api_key} if api_key else {}

	try:
		async with _LOOKUP_SEMAPHORE:
			async with httpx.AsyncClient(timeout=8.0, follow_redirects=False) as client:
				response = await client.get(url, headers=headers)
	except httpx.HTTPError:
		return None

	if response.status_code != 200:
		return None

	try:
		payload = response.json()
	except (ValueError, TypeError):
		return None

	if not isinstance(payload, dict) or payload.get("Status") != "SUCCESS":
		return None

	data = _format_bin_payload(payload)
	set_cached_bin(bin_number, data)
	return data
