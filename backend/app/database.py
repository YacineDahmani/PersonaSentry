from contextlib import contextmanager
import json
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Iterator


DB_PATH = Path(__file__).resolve().parent.parent / "personasentry.db"
BIN_CACHE_TTL = timedelta(days=7)
MAX_BIN_CACHE_ROWS = 10_000
MAX_GEN_HISTORY_ROWS = 1_000


@contextmanager
def _connect() -> Iterator[sqlite3.Connection]:
	conn = sqlite3.connect(DB_PATH, timeout=5.0)
	conn.row_factory = sqlite3.Row
	try:
		yield conn
		conn.commit()
	except Exception:
		conn.rollback()
		raise
	finally:
		conn.close()


def init_db() -> None:
	with _connect() as conn:
		conn.execute("PRAGMA journal_mode=WAL")
		conn.execute(
			"""
			CREATE TABLE IF NOT EXISTS bin_cache (
				bin TEXT PRIMARY KEY,
				data TEXT NOT NULL,
				fetched_at TEXT NOT NULL
			)
			"""
		)
		conn.execute(
			"""
			CREATE TABLE IF NOT EXISTS gen_history (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				number TEXT NOT NULL,
				exp_month INTEGER NOT NULL,
				exp_year INTEGER NOT NULL,
				cvv TEXT NOT NULL,
				brand TEXT NOT NULL,
				type TEXT NOT NULL,
				created_at TEXT NOT NULL
			)
			"""
		)


def get_cached_bin(bin_number: str) -> dict[str, Any] | None:
	with _connect() as conn:
		row = conn.execute(
			"SELECT data, fetched_at FROM bin_cache WHERE bin = ?",
			(bin_number,),
		).fetchone()
	if not row:
		return None
	try:
		fetched_at = datetime.fromisoformat(row["fetched_at"])
		if fetched_at.tzinfo is None:
			fetched_at = fetched_at.replace(tzinfo=timezone.utc)
		if datetime.now(timezone.utc) - fetched_at > BIN_CACHE_TTL:
			return None
		parsed = json.loads(row["data"])
		return parsed if isinstance(parsed, dict) else None
	except (ValueError, TypeError):
		return None


def set_cached_bin(bin_number: str, data: dict[str, Any]) -> None:
	timestamp = datetime.now(timezone.utc).isoformat()
	payload = json.dumps(data)
	with _connect() as conn:
		conn.execute(
			"""
			INSERT INTO bin_cache (bin, data, fetched_at)
			VALUES (?, ?, ?)
			ON CONFLICT(bin) DO UPDATE SET
				data = excluded.data,
				fetched_at = excluded.fetched_at
			""",
			(bin_number, payload, timestamp),
		)
		conn.execute(
			"""
			DELETE FROM bin_cache
			WHERE bin NOT IN (
				SELECT bin FROM bin_cache ORDER BY fetched_at DESC LIMIT ?
			)
			""",
			(MAX_BIN_CACHE_ROWS,),
		)


def store_generated_cards(cards: list[dict[str, Any]]) -> None:
	if not cards:
		return
	timestamp = datetime.now(timezone.utc).isoformat()
	rows = [
		(
			card["number"],
			card["exp_month"],
			card["exp_year"],
			card["cvv"],
			card["brand"],
			card["type"],
			timestamp,
		)
		for card in cards
	]
	with _connect() as conn:
		conn.executemany(
			"""
			INSERT INTO gen_history (number, exp_month, exp_year, cvv, brand, type, created_at)
			VALUES (?, ?, ?, ?, ?, ?, ?)
			""",
			rows,
		)
		conn.execute(
			"""
			DELETE FROM gen_history
			WHERE id NOT IN (
				SELECT id FROM gen_history ORDER BY id DESC LIMIT ?
			)
			""",
			(MAX_GEN_HISTORY_ROWS,),
		)


def get_generation_history(limit: int = 100) -> list[dict[str, Any]]:
	safe_limit = max(1, min(limit, 500))
	with _connect() as conn:
		rows = conn.execute(
			"""
			SELECT number, exp_month, exp_year, cvv, brand, type, created_at
			FROM gen_history
			ORDER BY id DESC
			LIMIT ?
			""",
			(safe_limit,),
		).fetchall()
	return [dict(row) for row in rows]

