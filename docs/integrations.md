# Integrations

Hub can send alerts about operations to other services. Slack is the first
supported integration. An alert links to the operation in Hub, where an approver
reviews and signs it. Approvals can't be given in the other service.

## Prepare the deployment

Set these variables on every backend replica before you set up integrations in
Hub:

| Variable | Value |
| --- | --- |
| `HUB_PUBLIC_ORIGIN` | Public origin of the web app, used for links. Use the value of `PUBLIC_ORIGIN` from the frontend |
| `HUB_SECRETS_KEY_FILE` | Path of a file with the key that encrypts saved secrets |
| `HUB_SECRETS_KEY` | The key itself, used instead of a file |

The key is 32 random bytes in Base64. Use the same key on each replica.

```sh
openssl rand -base64 32
```

Keep the key outside the database backup. If you lose or replace it, Hub can't
read the saved secrets and stops sending alerts. The integration then shows
**Needs attention** until someone enters the secrets again.

The backend needs outbound HTTPS access to the service. For a proxy with
a private CA, add the CA to `HUB_TRUST_CA_FILE`.

## Set up in Hub

Open **Integrations**. The page requires the `tkeeper.integrations.manage`
[permission](permissions.md).

1. Enter the settings of the service.
2. Choose the events and select **Save**. Replicas read the new settings from the
   database within seconds, without a restart.
3. Select **Send test alert** to check the connection.

Clear **Send alerts** and save to pause an integration. **Remove** deletes the
settings and secrets. Hub shows who made the last change and when, and
the backend log records every change.

Hub never shows a saved secret. To replace it, enter a new value. After each
save, Hub retries the alerts it couldn't deliver if they're still relevant.

### Slack

1. In Slack, create an app with [incoming webhooks](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks)
   and add a webhook for the channel.
2. Paste the webhook URL into **Webhook URL**.

Hub accepts only webhooks on `hooks.slack.com` and `hooks.slack-gov.com`.

To rotate the webhook, create a new one in Slack, save it in Hub, and remove
the old one.

## Set up in the deployment

To keep Slack settings in GitOps, use environment variables instead. These
settings replace the ones saved in Hub, and the page shows them as read-only.
They require `HUB_PUBLIC_ORIGIN` but not `HUB_SECRETS_KEY`.

| Variable | Value |
| --- | --- |
| `HUB_SLACK_WEBHOOK_URL_FILE` | Path of a file with the webhook URL |
| `HUB_SLACK_WEBHOOK_URL` | The webhook URL itself, used instead of a file. Any HTTPS host is allowed |
| `HUB_SLACK_EVENTS` | Comma-separated events. Default is `approval-required,failed,expired` |

Hub reads these variables at startup and stops with an error if they're invalid.
Restart every replica after a change.

## Events

| Event | Sent when |
| --- | --- |
| Approval required | An operation starts waiting for approvals |
| Failed or outcome unknown | An operation that needed approvals failed, or its outcome is unknown |
| Expired | An operation that needed approvals expired before it ran |

Hub doesn't announce completed or cancelled operations, or operations that ran
without approval.

Each alert contains the name of the operation type, the key ID, the subject
of the requester, and the link. Approval requests also show the deadline.
Everyone who can read the channel sees these values. Opening the operation still
requires signing in to Hub. Hub never sends the request, claims, tokens,
signatures, or mandates.

## Delivery

Hub sends alerts in the background, so a slow or unavailable service doesn't
delay operations. Each replica sends at most one alert per second to each
integration. Replicas share the queue in PostgreSQL, and one replica sends each
alert.

- **Retries.** Hub tries an alert up to 10 times over about 20 minutes, then drops it.
  When the service limits the rate, all replicas pause that integration for the
  requested time, and the attempt doesn't count.
- **Duplicates.** An alert can arrive twice when the service accepts it but
  the reply is lost, or when a replica stops before recording the delivery.
  Saving the settings during a delivery can also repeat it.
- **Outdated alerts.** Before each attempt, Hub checks the operation. It skips
  an approval request once the operation is approved, cancelled, or expired, and
  an outcome older than one hour. An alert already sent stays in the channel.

Because Hub can drop an alert, use the operation journal to see every pending
operation.

## Troubleshooting

The backend logs each failed attempt with the operation ID and a reason. Secrets
never appear in the log.

| Reason | Action |
| --- | --- |
| `connection_failed`, `timeout` | Check outbound access to the service and the CA bundle |
| `http_400 invalid_payload` | Slack rejected the message format. Hub drops the alert |
| `no_service`, `no_active_hooks`, `invalid_token` | The Slack webhook was removed or turned off. Save a new one |
| `channel_not_found`, `channel_is_archived` | Restore the Slack channel or create a webhook for another one |
| `action_prohibited` | A Slack administrator restricted posting to the channel |

If the log has no entries and nothing arrives, check that the integration is
**On**, the operation needed approval, and the event is selected.

## Add an integration

In the backend, add a singleton of type
[`AlertIntegration`](../src/main/kotlin/org/exploit/tkeeper/hub/service/integration/provider/AlertIntegration.kt).
Its descriptor lists the fields a user fills in. The web app
builds the form from that list, and Hub encrypts the fields marked as secret.
The API, permissions, queue, and retries are shared.

The class checks the field values and sends one alert. If a user can
enter an address, limit it to the hosts of that service. Otherwise, Hub could be
used to reach the internal network.
