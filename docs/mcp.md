# MCP endpoint

Hub serves MCP over Streamable HTTP at `/mcp`. AI agents use it to work with
Keeper keys under their own identity. Send the agent's SSO access JWT as a
bearer token with each request. Hub forwards it to Keeper, so the agent's
Keeper permissions and key policies apply to every tool call. See
[Security model](security.md).
Browser clients also need their origin in `HUB_MCP_ALLOWED_ORIGINS`.

## Sign as an agent

1. `identity_list` returns the keys the agent can sign with.
2. `identity_describe_authority` returns the JSON Schema of the command that a
   key's policy accepts.
3. `signature_sign` or `signature_compose` submits the command. Pass a new
   `idempotencyKey` for each request and reuse it only to repeat that request.
4. If the policy allows the command, the result arrives in the response. If it
   requires approvals, the response contains an `operationId`, and approvers
   see the request in the web app.
5. `operation_get` returns the state and, after approval, the result. Hub runs
   the operation as soon as the approvals are complete. For a JWT, take the
   token once with `operation_take_result`.

`keeper_emulate` evaluates a command against the policies without signing.
`operation_cancel` cancels an operation that hasn't started. `tools/list`
returns every tool with its input schema.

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
