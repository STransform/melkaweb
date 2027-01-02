"""Generate a Gemini tutorial draft and save it directly as Hold in Django."""
import json
import os
import sys
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from blogs.models import Blog, BlogCategory
from core.mcp_api import _author, _serialize, _validate_and_save


def _load_gemini_helpers():
    scripts_dir = str(Path(settings.BASE_DIR) / "scripts")
    if scripts_dir not in sys.path:
        sys.path.insert(0, scripts_dir)
    from gemini_daily_draft import build_draft_payload
    from melkaa_draft_tool import _load_dotenv

    return build_draft_payload, _load_dotenv


class Command(BaseCommand):
    help = "Generate an original Gemini tutorial draft and save it as Hold (Draft)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Print the generated draft payload without saving to the database.",
        )

    def handle(self, *args, **options):
        build_draft_payload, load_dotenv = _load_gemini_helpers()
        load_dotenv(Path(settings.BASE_DIR) / ".env")

        gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
        if not gemini_key:
            raise CommandError("GEMINI_API_KEY is not set.")
        gemini_model = (
            os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
            or "gemini-3.5-flash-lite"
        )

        categories = list(BlogCategory.objects.order_by("id").values("id", "name"))
        if not categories:
            raise CommandError("No blog categories found in database.")

        existing_titles = list(
            Blog.objects.order_by("-created_date")
            .values_list("title", flat=True)[:50]
        )

        draft_payload = build_draft_payload(
            categories, existing_titles, gemini_key, gemini_model
        )

        if options["dry_run"]:
            self.stdout.write(json.dumps(draft_payload, indent=2))
            return

        author = _author()
        if not author:
            raise CommandError(
                "MELKAA_MCP_AUTHOR_EMAIL is not configured or does not match an active staff user."
            )

        article = Blog(created_by=author)
        _validate_and_save(article, draft_payload, creating=True)
        self.stdout.write(json.dumps({"article": _serialize(article)}, indent=2))
