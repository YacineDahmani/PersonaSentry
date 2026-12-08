# PersonaSentry

A testing suite for payment QA and sandbox workflows. Validate card payloads (Luhn, expiry, CVV, optional BIN metadata) and generate Luhn-valid test cards for Visa, Mastercard, Amex, and Discover.

## Stack

- **Backend**: FastAPI, Pydantic, httpx, SlowAPI, SQLite
- **Frontend**: React, Vite, Axios, Tailwind CSS, Heroicons

## Quick Start

**Requirements:** Python 3.11+, Node.js 18+, npm.

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

Runs at `http://localhost:8000`.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

## Environment Variables

- `backend/.env`:
  - `CORS_ORIGINS`: Comma-separated allowed origins (default `*`).
  - `HANDYAPI_SECRET_KEY`: Optional [HandyAPI](https://handyapi.com/) key for BIN lookup enrichment.
- `frontend/.env`:
  - `VITE_API_URL`: Backend API URL (e.g., `http://localhost:8000`).

## API Endpoints

- `GET /health` — API status.
- `POST /validate` (alias `POST /bulk`) — Validate a batch of cards (`{ "cards": [{ "number", "exp_month", "exp_year", "cvv" }] }`).
- `POST /generate` — Generate 1–50 test cards (`count`, `brand`, `type`, optional `bin`, `exp_month`/`exp_year`, `cvv`).
- `GET /generate/history?limit=100` — Recent generated cards from SQLite.

## Disclaimer

For development and testing only. Generated card numbers are not real payment cards and cannot be used for actual transactions.
