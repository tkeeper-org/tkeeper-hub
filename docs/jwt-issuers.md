# JWT issuers

A key with a `jwt.claims` authority signs short-lived tokens. Services verify
them with the key's public documents, which Hub serves without authentication:

```http
GET /v1/openid/{keyId}/.well-known/openid-configuration
GET /v1/openid/{keyId}/jwks
```

The first is OpenID Connect Discovery metadata, the second a JSON Web Key Set
(RFC 7517). The `kid` is the key's RFC 7638 thumbprint, the same value Keeper
puts in the token header.

## Set the issuer

Create the policy in **Authorities → New authority → JSON Web Token** and set
`issuer` to the address of the key on the public Hub origin:

```edict
config {
    issuer = "https://hub.example.com/v1/openid/agents"
    maxTtlSeconds = 900
}
```

Assign the published version to a `P256` key named `agents`. A verifier requests
the `iss` value followed by `/.well-known/openid-configuration`. The response
points to the key set in `jwks_uri`. Hub returns `issuer` and `jwks_uri` exactly as
Keeper builds them from the authority. A different issuer works only if that
address serves the same two documents.

The issuer must be an HTTPS URL without a query or fragment.

## Which keys are public

Keeper answers only for an active `P256` key whose authorities are all
`jwt.claims`. Metadata also requires that they share one issuer. For any other
key, and for a key that doesn't exist, Hub returns the same `404`.

| Status | Meaning |
| --- | --- |
| `404` | The key isn't a JWT issuer, its authority can't be loaded, or Keeper runs without the `jwt` module |
| `502` | Fewer than `cluster.threshold` peers returned the same document |
| `503` | Hub is already handling the maximum number of public reads |

Hub reads each document from the peers in the
[cluster manifest](cluster-manifest.md) and returns it once
`cluster.threshold` peers gave the same answer, so one compromised peer
can't replace the key. With `HUB_KEEPER_COORDINATOR_URL` there is no second
peer to compare with.

## Trust and hosting

Verifiers that read keys from Hub trust Hub and its TLS certificate. A
compromised Hub, or a proxy in front of it, can return another key and make
those verifiers accept tokens Keeper didn't sign. For high-value resources,
copy both documents to static storage under your issuer URL and restrict who
can change them.

If Hub isn't public, expose only these two paths through your proxy.

## Key rotation

The key set contains only the active generation. Rotating the key makes earlier
tokens unverifiable once verifiers refresh, and verifiers with a cached set
reject new tokens until then. Responses can be cached for 5 minutes. To replace
a key without interruption, create a second key with its own issuer, add it to
the verifiers, then move callers to it. Refreshing shares keeps the public key.
