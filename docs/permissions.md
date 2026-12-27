# Permissions

Manage Hub access in Keeper by configuring roles, groups, deny entries, and
issuer limits. For actions that require a permission, `permissions` and any
`limit` must both allow it. Both lists support wildcards and `-` exclusions.
An empty `limit` denies every permission.

| Permission | Allows |
| --- | --- |
| `tkeeper.policies.publish` | Write, simulate, and publish authorities |
| `tkeeper.operations.read.all` | Read operations of every user |
| `tkeeper.compliance.inventory` | Show key inventory details on operations |
| `tkeeper.integrations.manage` | View, change, test, and remove [integrations](integrations.md) |

Use `GET /v1/session` to see the user’s grants and limit in Hub. Hub reuses
both for up to 30 seconds per token.

## Troubleshooting

| Symptom | Cause | Check |
| --- | --- | --- |
| `401` with a Keeper `error` such as `UNAUTHENTICATED` | Keeper rejects the token | Keeper `auth.jwt` audience, issuer, and required claims |
| `502 KEEPER_UNAVAILABLE` | Hub couldn't connect to Keeper to check access | Peer addresses and peer identity in the cluster manifest |
| `502 KEEPER_IDENTITY_INVALID` | Keeper returned an invalid permission or limit list | `GET /v3/control/me` output |
| `403 REQUEST_REJECTED` for `GET /v1/session` | Keeper resolved a different subject | Issuer and `subject-prefix` in Hub and Keeper |
| A Hub action is missing | The user lacks the required permission | `permissions` and `limit` in `GET /v1/session` |
