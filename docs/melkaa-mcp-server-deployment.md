# Melkaa MCP server deployment

This directory contains a small Python MCP adapter. It is separate from the Django application's dependencies, so installing it does not increase the memory footprint of the existing cPanel Django app.

## What it exposes

- `list_tutorial_categories`: retrieve CMS category IDs and names.
- `list_tutorial_drafts`: list existing drafts.
- `get_tutorial_draft`: read a draft.
- `create_tutorial_draft`: create a new draft.

The adapter has no database and does not generate AI content. It forwards authenticated requests to the existing Django API. The Django API remains the authority for authentication, validation, author assignment, and forcing `published_status=Hold`.

## Recommended hosting

Run this as a separate small Python web service with MCP Streamable HTTP support. The included `render.yaml` is a deployment blueprint. It does not deploy anything until the repository is connected to a hosting account and the service is created.

Configure these service environment variables in the hosting dashboard:

- `MELKAA_API_BASE_URL=https://melkaa.com`
- `MELKAA_MCP_API_KEY`: the same secret configured in the cPanel Django app.

Do not commit secrets or paste them into chat. Keep the API key private. Use HTTPS between the MCP service and Melkaa.

The MCP endpoint is `https://<your-service-host>/mcp` when using the Streamable HTTP transport. Use that endpoint when creating the ChatGPT custom connector.

## Local smoke test

Install dependencies from this directory, set both environment variables, then run:

```bash
pip install -r requirements.txt
python server.py
```

The service listens on port 8000 by default. Connect an MCP client to `http://localhost:8000/mcp`.

## Important deployment notes

- The hosting service must support long-lived HTTP streaming / MCP Streamable HTTP. If the chosen cPanel plan only supports WSGI Passenger apps, do not assume it can host this MCP transport reliably.
- The included Render blueprint is an option, not a completed deployment. A hosting account and explicit deployment setup are still required.
- Do not expose the Django API key to the browser or to article content.
- Review generated tutorials for correctness, originality, citations, and usefulness before publishing.
- Creating a draft is not the same as publishing it.
