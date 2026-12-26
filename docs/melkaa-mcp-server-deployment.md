# Melkaa MCP server deployment

The MCP server is a separate, lightweight Python service. It forwards requests to the existing Django draft API and does not store articles or publish content.

## Tools

- `list_tutorial_categories`
- `list_tutorial_drafts`
- `get_tutorial_draft`
- `create_tutorial_draft`

Django remains authoritative for API-key authentication, author assignment, validation, and forcing every created article to `published_status=Hold` (Draft). Publishing remains manual in the existing CMS dashboard.

## Hosting

The repository-root `render.yaml` is a Render Blueprint. It creates a Python web service from `mcp_server/` on the free tier for initial validation. Free services may sleep when idle, so the first request after inactivity can be delayed. Upgrade only if the usage pattern requires it.

After connecting this GitHub repository to Render and creating the Blueprint, configure these environment variables in the Render service:

- `MELKAA_API_BASE_URL` = `https://melkaa.com`
- `MELKAA_MCP_API_KEY` = the same private key already configured in cPanel for the Django API
- `MCP_PUBLIC_URL` = the exact public HTTPS URL Render assigns to the service, without a trailing slash
- `WORKOS_AUTHKIT_DOMAIN` = the AuthKit domain from your WorkOS dashboard, beginning with `https://`

Never commit these values or paste secrets into chat.

## OAuth setup

This implementation uses FastMCP's WorkOS AuthKit provider. In WorkOS, create an AuthKit project and enable Dynamic Client Registration (DCR) for MCP clients. Copy its AuthKit domain into `WORKOS_AUTHKIT_DOMAIN`. WorkOS handles the OAuth authorization flow, PKCE, dynamic client registration, token issuance, and token validation. The MCP service must be publicly reachable over HTTPS at `MCP_PUBLIC_URL`.

When Render deploys successfully, the MCP endpoint is:

`https://<render-service-host>/mcp`

The health endpoint is `https://<render-service-host>/health`.

In ChatGPT, create a custom connector using the MCP endpoint and OAuth authentication. Complete the WorkOS sign-in/consent flow when prompted. The precise UI labels may vary by ChatGPT version.

## Local import check

```bash
pip install -r requirements.txt
MELKAA_API_BASE_URL=https://melkaa.com \
MELKAA_MCP_API_KEY=local-placeholder \
MCP_PUBLIC_URL=https://localhost:8000 \
WORKOS_AUTHKIT_DOMAIN=https://example.authkit.app \
python -c "import server; print(server.mcp.name)"
```

## End-to-end validation checklist

1. Render service is deployed and `/health` returns `ok`.
2. ChatGPT completes OAuth against WorkOS and connects to `/mcp`.
3. `list_tutorial_categories` returns the CMS categories.
4. `list_tutorial_drafts` returns existing drafts.
5. `create_tutorial_draft` creates a new draft.
6. The new article appears in the CMS admin dashboard with Draft/Hold status.
7. Confirm it is not publicly published until manually published in the CMS.

Do not test draft creation using real content until the connection and category selection are verified. Use a clearly labeled test draft and remove it through the normal CMS admin process after validation if desired.
