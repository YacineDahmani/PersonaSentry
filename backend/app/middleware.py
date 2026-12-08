from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.extension import _rate_limit_exceeded_handler
from slowapi.middleware import SlowAPIMiddleware
from slowapi.util import get_remote_address
from starlette.middleware.base import BaseHTTPMiddleware


MAX_REQUEST_BODY_BYTES = 256 * 1024  # 256 KB ceiling for JSON payloads
DOCS_PATHS = {"/docs", "/redoc", "/openapi.json"}


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
	async def dispatch(self, request: Request, call_next):
		response = await call_next(request)
		response.headers["X-Content-Type-Options"] = "nosniff"
		response.headers["X-Frame-Options"] = "DENY"
		response.headers["Referrer-Policy"] = "no-referrer"
		response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
		response.headers["Cache-Control"] = "no-store"
		if request.url.path not in DOCS_PATHS:
			response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
		return response


class MaxBodySizeMiddleware:
	def __init__(self, app, max_bytes: int = MAX_REQUEST_BODY_BYTES) -> None:
		self.app = app
		self.max_bytes = max_bytes

	async def __call__(self, scope, receive, send):
		if scope["type"] != "http":
			await self.app(scope, receive, send)
			return

		headers = {k.lower(): v for k, v in scope.get("headers", [])}
		content_length = headers.get(b"content-length")
		if content_length is not None:
			try:
				if int(content_length) > self.max_bytes:
					response = JSONResponse(status_code=413, content={"detail": "Request payload too large"})
					await response(scope, receive, send)
					return
			except ValueError:
				response = JSONResponse(status_code=400, content={"detail": "Invalid Content-Length header"})
				await response(scope, receive, send)
				return

		received_bytes = 0
		body_too_large = False

		async def limited_receive():
			nonlocal received_bytes, body_too_large
			message = await receive()
			if message["type"] == "http.request":
				received_bytes += len(message.get("body", b""))
				if received_bytes > self.max_bytes:
					body_too_large = True
					raise _PayloadTooLargeError()
			return message

		try:
			await self.app(scope, limited_receive, send)
		except _PayloadTooLargeError:
			if body_too_large:
				response = JSONResponse(status_code=413, content={"detail": "Request payload too large"})
				await response(scope, receive, send)


class _PayloadTooLargeError(Exception):
	pass


def configure_cors(app: FastAPI, origins: list[str]) -> None:
	app.add_middleware(
		CORSMiddleware,
		allow_origins=origins,
		allow_credentials=False,
		allow_methods=["GET", "POST", "OPTIONS"],
		allow_headers=["Content-Type", "Accept", "X-API-Key"],
	)


def configure_security_middleware(app: FastAPI) -> None:
	app.add_middleware(MaxBodySizeMiddleware, max_bytes=MAX_REQUEST_BODY_BYTES)
	app.add_middleware(SecurityHeadersMiddleware)


def configure_rate_limiter(app: FastAPI) -> Limiter:
	limiter = Limiter(key_func=get_remote_address)
	app.state.limiter = limiter
	app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
	app.add_middleware(SlowAPIMiddleware)
	return limiter

