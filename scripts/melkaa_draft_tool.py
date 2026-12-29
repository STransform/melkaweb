#!/usr/bin/env python3
"""Zero-dependency CLI helper for the Melkaa tutorial-draft API.

Reads MELKAA_API_BASE_URL (default https://melkaa.com) and MELKAA_MCP_API_KEY
from the environment or repository .env file. Always creates Drafts (Hold).
"""
from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


def _load_dotenv(env_path: Path) -> None:
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        os.environ.setdefault(key, value)


def _request(method: str, path: str, payload: dict | None = None) -> dict:
    _load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    base_url = os.environ.get("MELKAA_API_BASE_URL", "https://melkaa.com").rstrip("/")
    api_key = os.environ.get("MELKAA_MCP_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("MELKAA_MCP_API_KEY is not set in environment or .env.")
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    for attempt in range(3):
        req = Request(
            f"{base_url}{path}",
            data=data,
            method=method,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Accept": "application/json",
                "Content-Type": "application/json",
                "User-Agent": "Melkaa-Automation-CLI/1.0",
            },
        )
        try:
            with urlopen(req, timeout=45) as resp:
                raw = resp.read().decode("utf-8")
                return json.loads(raw) if raw else {"success": True}
        except HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")[:1000]
            if exc.code in {500, 502, 503, 504} and attempt < 2 and method == "GET":
                time.sleep(5)
                continue
            raise RuntimeError(f"Melkaa API HTTP {exc.code}: {detail}") from exc
        except (URLError, TimeoutError) as exc:
            if attempt < 2 and method == "GET":
                time.sleep(5)
                continue
            raise RuntimeError(f"Could not reach Melkaa API: {exc}") from exc
    raise RuntimeError("Melkaa API request failed after retries.")


def main(argv: list[str]) -> int:
    if len(argv) < 2 or argv[1] not in {"categories", "drafts", "create"}:
        print("Usage: melkaa_draft_tool.py [categories|drafts|create]", file=sys.stderr)
        return 2
    cmd = argv[1]
    if cmd == "categories":
        result = _request("GET", "/api/mcp/categories/")
    elif cmd == "drafts":
        query = urlencode({"limit": 30, "offset": 0})
        result = _request("GET", f"/api/mcp/articles/?{query}")
    else:
        payload = json.load(sys.stdin)
        result = _request("POST", "/api/mcp/articles/", payload)
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
