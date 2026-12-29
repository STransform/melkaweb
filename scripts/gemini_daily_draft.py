#!/usr/bin/env python3
"""Generate one original technical tutorial draft with Gemini and save it to Melkaa."""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parent))
from melkaa_draft_tool import _load_dotenv, _request  # noqa: E402


def _call_gemini(prompt: str, api_key: str, model: str) -> dict:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    body = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "temperature": 0.7,
            },
        }
    ).encode("utf-8")
    req = Request(
        url,
        data=body,
        method="POST",
        headers={"Content-Type": "application/json"},
    )
    try:
        with urlopen(req, timeout=90) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:1000]
        raise RuntimeError(f"Gemini API HTTP {exc.code}: {detail}") from exc
    except (URLError, TimeoutError) as exc:
        raise RuntimeError(f"Could not reach Gemini API: {exc}") from exc

    try:
        text = payload["candidates"][0]["content"]["parts"][0]["text"]
        return json.loads(text)
    except (KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
        raise RuntimeError(f"Unexpected Gemini response format: {payload}") from exc


def main() -> int:
    _load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not gemini_key:
        raise RuntimeError("GEMINI_API_KEY is not set.")
    gemini_model = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"

    categories_resp = _request("GET", "/api/mcp/categories/")
    categories = categories_resp.get("categories", [])
    if not categories:
        raise RuntimeError("No blog categories found on Melkaa.")

    drafts_resp = _request("GET", "/api/mcp/articles/?limit=50&offset=0")
    existing_titles = [
        item.get("title", "")
        for item in drafts_resp.get("articles", drafts_resp.get("items", []))
        if item.get("title")
    ]

    prompt = (
        "You are a senior software engineer writing an original, practical technical tutorial "
        "for MelkaTech (melkaa.com).\n\n"
        f"Available categories (pick ONE valid category_id): {json.dumps(categories)}\n"
        f"Existing draft titles to avoid repeating: {json.dumps(existing_titles)}\n\n"
        "Requirements:\n"
        "- Pick a practical topic in Spring Boot, Java, Python/Django, Next.js, Docker, Kubernetes, "
        "Kafka, PostgreSQL, or Cloud Architecture.\n"
        "- Write 800 to 1,200 words in clean Markdown (`content_format`: 'markdown').\n"
        "- Include clear section headings (##), step-by-step explanations, at least two complete, "
        "realistic fenced code blocks, and one Markdown comparison table.\n"
        "- Return ONLY a JSON object with exact keys:\n"
        '  "title" (string, max 150 chars),\n'
        '  "category_id" (integer from available categories),\n'
        '  "summary" (string, 1-2 sentences, max 260 chars),\n'
        '  "tags" (comma-separated string, e.g. "Java, Spring Boot, Kafka"),\n'
        '  "difficulty" (one of "Beginner", "Intermediate", "Advanced"),\n'
        '  "prerequisites" (short string),\n'
        '  "seo_description" (string, max 155 chars),\n'
        '  "content" (full Markdown tutorial).'
    )

    article = _call_gemini(prompt, gemini_key, gemini_model)
    valid_ids = {int(c["id"]) for c in categories}
    category_id = int(article.get("category_id") or categories[0]["id"])
    if category_id not in valid_ids:
        category_id = int(categories[0]["id"])

    difficulty = article.get("difficulty", "Intermediate")
    if difficulty not in {"Beginner", "Intermediate", "Advanced"}:
        difficulty = "Intermediate"

    draft_payload = {
        "title": str(article["title"]).strip()[:255],
        "content": str(article["content"]).strip(),
        "category_id": category_id,
        "summary": str(article["summary"]).strip()[:300],
        "content_format": "markdown",
        "tags": str(article.get("tags", "")).strip()[:250],
        "difficulty": difficulty,
        "prerequisites": str(article.get("prerequisites", "")).strip(),
        "seo_description": str(article.get("seo_description", "")).strip()[:300],
    }

    if "--dry-run" in sys.argv:
        print(json.dumps(draft_payload, indent=2))
        return 0

    created = _request("POST", "/api/mcp/articles/", draft_payload)
    print(json.dumps(created, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
