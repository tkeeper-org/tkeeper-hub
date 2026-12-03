# MCP endpoint

Hub serves MCP over Streamable HTTP at `/mcp`. Send an SSO access JWT as a
bearer token with each request.
Browser clients also need their origin in `HUB_MCP_ALLOWED_ORIGINS`.

## Sessions

Any Hub replica can serve a request. Send requests without
`Mcp-Session-Id`.

- Clients on protocol `2026-07-28` send the protocol version in
  `MCP-Protocol-Version` and in `_meta`, together with `Mcp-Method`.
- Clients on `2025-11-25` and older send `initialize` first. Hub answers
  with the negotiated protocol version and without an `Mcp-Session-Id` header.
  Continue with the negotiated version.

Use `POST /mcp` for tool calls. Tool cancellation across requests and
persistent log levels require a session.

## Load balancer

For required headers, see the
[load balancer configuration](deployment.md#replicas-and-load-balancing).

## Troubleshooting

| Response | Cause | Check |
| --- | --- | --- |
| `401` | Hub rejected the token | Expiry, issuer, and audience for the [configured issuer](deployment.md#sso-client) |
| `403` with empty body | Origin isn't in `HUB_MCP_ALLOWED_ORIGINS` | The `Origin` header the client sends |
| `404` on `/mcp` | The request has an `Mcp-Session-Id` header | Remove the header. If the client uses `initialize`, start a new exchange with it |
| `404` on `/mcp/sse` | The client uses the `2024-11-05` transport | Configure the client for Streamable HTTP at `/mcp` |
| `400` with code `-32020` | `Mcp-Method` or `Mcp-Name` doesn't match the body | A proxy that rewrites or drops headers |
| `405` on `GET /mcp` | The client requested a standalone stream | Use `POST /mcp` |
