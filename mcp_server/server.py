"""MCP adapter for the Melkaa Django tutorial-draft API.

Run with: python server.py
Transport: MCP Streamable HTTP (default endpoint: /mcp).
"""
from __future__ import annotations

import json
import os
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from mcp.server.fastmcp import FastMCP

API_BASE_URL = os.environ.get("MELKAA_API_BASE_URL", "").rstrip("/")
API_KEY = os.environ.get("MELKAA_MCP_API_KEY", "")
REQUEST_TIMEOUT = float(os.environ.get("MELKAA_API_TIMEOUT_SECONDS", "20"))

mcp = FastMCP(
    "Melkaa CMS",
    host="0.0.0.0",
    port=int(os.environ.get("PORT", "8000")),
    instructions=(
        "Manage Melkaa.com technical tutorial drafts. You may create, list, "
        "and read drafts. New content is always saved as a draft; never claim "
        "an article has been published. The owner reviews and publishes it "
        "through the Melkaa CMS dashboard."
    ),
)


def _request(method: str, path: str, payload: dict[str, Any] | None = None) -> Any:
    if not API_BASE_URL or not API_KEY:
        raise RuntimeError(
            "MELKAA_API_BASE_URL and MELKAA_MCP_API_KEY must be configured."
        )
    body = None if payload is None else json.dumps(payload).encode("utf-8")
    request = Request(
        f"{API_BASE_URL}{path}",
        data=body,
        method=method,
        headers={
            "Authorization": f"Bearer {API_KEY}",
            "Accept": "application/json",
            "Content-Type": "application/json",
            "User-Agent": "Melkaa-MCP-Adapter/1.0",
        },
    )
    try:
        with urlopen(request, timeout=REQUEST_TIMEOUT) as response:
            raw = response.read().decode("utf-8")
            return json.loads(raw) if raw else {"success": True}
    except HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:1000]
        raise RuntimeError(f"Melkaa API returned HTTP {exc.code}: {detail}") from exc
    except (URLError, TimeoutError) as exc:
        raise RuntimeError(f"Could not reach the Melkaa API: {exc}") from exc
    except json.JSONDecodeError as exc:
        raise RuntimeError("Melkaa API returned a non-JSON response.") from exc


@mcp.tool()
def list_tutorial_categories() -> Any:
    """List the available Melkaa CMS categories and their IDs."""
    return _request("GET", "/api/mcp/categories/")


@mcp.tool()
def list_tutorial_drafts(limit: int = 20, offset: int = 0) -> Any:
    """List existing unpublished tutorial drafts."""
    if isinstance(limit, bool) or not 1 <= limit <= 100:
        raise ValueError("limit must be between 1 and 100.")
    if isinstance(offset, bool) or offset < 0:
        raise ValueError("offset must be zero or greater.")
    query = urlencode({"limit": limit, "offset": offset})
    return _request("GET", f"/api/mcp/articles/?{query}")


@mcp.tool()
def get_tutorial_draft(article_id: int) -> Any:
    """Read one existing tutorial draft by its CMS article ID."""
    if isinstance(article_id, bool) or article_id <= 0:
        raise ValueError("article_id must be a positive integer.")
    return _request("GET", f"/api/mcp/articles/{article_id}/")


@mcp.tool()
def create_tutorial_draft(
    title: str,
    content: str,
    category_id: int,
    summary: str,
    content_format: str = "markdown",
    tags: str = "",
    difficulty: str = "Beginner",
    prerequisites: str = "",
    seo_description: str = "",
) -> Any:
    """Create a new Melkaa tutorial draft. It is never published automatically."""
    if not title.strip() or not content.strip() or not summary.strip():
        raise ValueError("title, content, and summary must not be empty.")
    if isinstance(category_id, bool) or category_id <= 0:
        raise ValueError("category_id must be a positive integer.")
    if content_format not in {"markdown", "legacy"}:
        raise ValueError("content_format must be 'markdown' or 'legacy'.")
    if difficulty not in {"Beginner", "Intermediate", "Advanced"}:
        raise ValueError("difficulty must be Beginner, Intermediate, or Advanced.")
    payload = {
        "title": title.strip(),
        "content": content,
        "category_id": category_id,
        "summary": summary.strip(),
        "content_format": content_format,
        "tags": tags,
        "difficulty": difficulty,
        "prerequisites": prerequisites,
        "seo_description": seo_description,
    }
    return _request("POST", "/api/mcp/articles/", payload)


if __name__ == "__main__":
    # Streamable HTTP is suitable for a hosted ChatGPT MCP connector.
    mcp.run(transport="streamable-http")
