# Permissions

Hub ignores permission claims in the SSO token. For each user it calls
`GET /v1/keeper/control/me` with the user's token and uses the list that
Keeper returns. Keeper resolves that list from its `auth.jwt.claims` settings,
so configure roles, groups, and `deny` entries only in Keeper.

Besides Keeper's own permissions, the list controls these Hub actions:

| Permission | Allows |
| --- | --- |
| `tkeeper.policies.publish` | Write, simulate, and publish authorities |
| `tkeeper.operations.read.all` | Read operations of every user |
| `tkeeper.compliance.inventory` | Show key inventory details on operations |

Hub asks the default Keeper first and tries the next peer only when a Keeper
doesn't answer. It reuses the list for up to 30 seconds per token. After you
remove a permission in the identity provider, Hub actions can still allow it
for up to 30 seconds. Keeper checks its own operations on every request.

## Troubleshooting

| Symptom | Cause | Check |
| --- | --- | --- |
| `401` with a Keeper `error` such as `UNAUTHENTICATED` on every page | Keeper rejects the token | Keeper `auth.jwt` audience, issuer, and required claims |
| `502 KEEPER_UNAVAILABLE` on every page | No Keeper answered `/control/me` | Peer addresses and peer identity in the cluster manifest |
| `502 KEEPER_IDENTITY_INVALID` | Keeper returned more than 1024 permissions or an invalid pattern | `GET /v1/keeper/control/me` output |
| `403 REQUEST_REJECTED` everywhere | Keeper resolved a different subject than Hub's token | Hub and Keeper trust the same identity provider |
| A Hub action is missing | The permission is absent or denied | `permissions` in `GET /v1/session` |
