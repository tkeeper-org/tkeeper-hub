# Operations through REST and MCP

The [OpenAPI contract](../openapi.yaml) describes every REST endpoint. Hub also
serves it at `/q/openapi`. MCP clients use `/mcp` and discover tools with
`tools/list`. See the [MCP guide](mcp.md).

Send an SSO access JWT as a bearer token with every request.

## Submit an operation

Refresh, rotate, destroy, sign, and compose require an `Idempotency-Key`
header, or the `idempotencyKey` argument in MCP. Repeating a request with the
same key returns the existing operation or its saved result. Reusing the key
for a different request returns `409`.

To build a command for an installed authority, get its schema from
`GET /v1/identities/{keyId}/authorities/{authorityId}` or the
`identity_describe_authority` tool.

## Approvals

An operation that needs approvals returns `202` with an operation ID. Approvers
sign with a passkey in the web app or submit a proof through
`/v1/operations/{operationId}/approvals`. Hub runs the operation once it has
the required approvals, while the mandate and proofs are still valid.

A saved operation runs on the Keeper that issued its mandate. To choose that
peer, set `approvals.keeperId` when you submit the request.

Hub can [send an alert to Slack](integrations.md) when an operation needs approval.

To add an approver, create an invitation in **Approvers** and send the
`/invite#<token>` link. The recipient signs in and registers a passkey.

## Results

Read the outcome with `GET /v1/operations/{operationId}`, or with `operation_get`
in MCP. To follow an operation as it changes, open
`GET /v1/operations/{operationId}/events` as an event stream. Each event's
`id` is the operation version. A stream closes after 30 seconds. Reconnect with
`Last-Event-ID` to continue from the last event.

### JWTs

Hub never writes an issued JWT or its signature to the operation journal.
Without approvals, the signing response contains the token. Hub doesn't store it,
and repeating the request with the same idempotency key returns `410` with
`RESULT_NOT_RETAINED`. Submit a new request with a new key.

When the policy requires approvals, Hub keeps the token separately until its
`exp`, for one hour at most. The requester takes it once with
`POST /v1/operations/{operationId}/result` or `operation_take_result` in MCP.
Hub deletes the token as it returns it.

If a request ends with an unknown outcome, check the operation journal before
retrying it.

## Verify audit records

Open **Audit** and upload or paste the export as JSON or JSON Lines. Hub sends
each record to the Keeper peer that wrote it. Keeper v5 checks archived
signatures and records authenticated with a MAC in the same upload.

In formats 6 and 7, `START` and `END` are separate records linked by a request ID.
Search by that ID to see both records. Hub displays **Unsigned** for records
without proof and **Unavailable** when Keeper returns no result.
