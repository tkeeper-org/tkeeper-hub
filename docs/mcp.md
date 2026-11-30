# MCP endpoint

Hub serves MCP over Streamable HTTP at `/mcp`. Send an SSO access JWT as a
bearer token with each request. Hub authenticates each request separately.
Browser clients also need their origin in `HUB_MCP_ALLOWED_ORIGINS`.

## Sessions

Hub doesn't keep MCP sessions, so any replica can serve any request and a
restart loses nothing.

- Clients on protocol `2026-07-28` send the protocol version in
  `MCP-Protocol-Version` and in `_meta`, together with `Mcp-Method`. They
  never open a session.
- Clients on `2025-11-25` and older send `initialize` first. Hub answers
  with the negotiated protocol version and without an `Mcp-Session-Id` header.
  The client then sends its requests without a session ID, and Hub handles
  each one on a connection that ends with the response.

Hub returns `404` for a request with an `Mcp-Session-Id` header. Under the
MCP specification, a client that gets `404` for its session starts over with
`initialize`. After that, Hub doesn't give it a session ID.

Without a session, Hub doesn't link a request to earlier ones. A client can't
cancel a running tool call with `notifications/cancelled`, and a
`logging/setLevel` value doesn't apply to later requests. `GET /mcp` returns
`405`, because Hub doesn't push messages outside a response. Hub tools don't
use these features.

The HTTP+SSE transport of protocol `2024-11-05` (`/mcp/sse` and
`/mcp/messages/{id}`) needs a session, so Hub returns `404` on those paths.

## Load balancer

MCP doesn't need sticky routing between Hub replicas. The load balancer or
ingress must forward these request headers unchanged: `Authorization`,
`Origin`, `MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name`, and `Accept`.

## Troubleshooting

| Response | Cause | Check |
| --- | --- | --- |
| `401` | Missing, expired or wrong-audience token | Token issuer and `HUB_OIDC_AUDIENCE` |
| `403` with empty body | Origin isn't in `HUB_MCP_ALLOWED_ORIGINS` | The `Origin` header the client sends |
| `404` on `/mcp` | The request has an `Mcp-Session-Id` header | Client logs: it should send `initialize` again and continue without the header. If it repeats the old ID, the proxy or client caches it |
| `404` on `/mcp/sse` | The client uses the `2024-11-05` transport | Configure the client for Streamable HTTP at `/mcp` |
| `400` with code `-32020` | `Mcp-Method` or `Mcp-Name` doesn't match the body | A proxy that rewrites or drops headers |
| `405` on `GET /mcp` | Hub doesn't push messages outside a response | Nothing to fix: the client continues with `POST` |

To see the session ID that Hub rejected, set
`quarkus.log.category."org.exploit.tkeeper.hub.customizer.mcp".level=DEBUG`.
