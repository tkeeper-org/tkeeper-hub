# Slack notifications

Hub posts to one Slack channel when an operation needs approval. The message
links to the operation in Hub, where an approver reviews and signs it.
Approvals can't be given in Slack.

## Set up

1. In Slack, create an app with [incoming webhooks](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks)
   and add a webhook for the channel.
2. Save the webhook URL to a file that only the backend can read.
3. Set the variables on every backend replica and restart it.

```sh
HUB_PUBLIC_ORIGIN=https://hub.example
HUB_SLACK_WEBHOOK_URL_FILE=/run/secrets/slack-webhook
```

| Variable | Value |
| --- | --- |
| `HUB_SLACK_WEBHOOK_URL_FILE` | Path of a file with the webhook URL |
| `HUB_SLACK_WEBHOOK_URL` | The webhook URL itself, used instead of a file |
| `HUB_PUBLIC_ORIGIN` | Public origin of the web app. Use the value of `PUBLIC_ORIGIN` from the frontend. Required with a webhook |
| `HUB_SLACK_EVENTS` | Comma-separated events to post. Default is `approval-required,failed,expired` |

Notifications are off until you set a webhook. Hub reads the settings at
startup and stops with an error if they're invalid. The backend needs outbound
HTTPS access to `hooks.slack.com`. For a proxy with a private CA, add the CA to
`HUB_TRUST_CA_FILE`.

## Events

| Event | Posted when |
| --- | --- |
| `approval-required` | An operation starts waiting for approvals |
| `failed` | An operation that needed approvals failed, or its outcome is unknown |
| `expired` | An operation that needed approvals expired before it ran |

Hub doesn't post completed or cancelled operations, or operations that ran
without approval.

Each message contains the name of the operation type, the key ID, the subject
of the requester, and the link. Approval requests also show the deadline.
Everyone in the channel sees these values. Opening the operation still requires signing in to Hub.
Hub never sends the request, claims, tokens, signatures, or mandates.

## Delivery

Hub sends messages in the background, so a slow or unavailable Slack doesn't
delay operations. Each replica sends at most one message per second. Replicas share the
queue in PostgreSQL, and one replica sends each message.

- **Retries.** Hub tries a message up to 10 times over about 20 minutes, then drops it.
  When Slack returns `429`, all replicas pause for the time in `Retry-After`,
  and the attempt doesn't count.
- **Duplicates.** A message can arrive twice when Slack accepts it but
  the reply is lost, or when a replica stops before recording the delivery.
- **Outdated messages.** Before each attempt, Hub checks the operation. It skips
  an approval request once the operation is approved, cancelled, or expired, and
  an outcome older than one hour. A message already posted stays in the channel.

Because Hub can drop a message, use the operation journal to see every pending
operation.

## Troubleshooting

The backend logs each failed attempt with the operation ID and a reason. The
webhook URL never appears in the log.

| Reason | Action |
| --- | --- |
| `connection_failed`, `timeout` | Check outbound access to Slack and the CA bundle |
| `http_400 invalid_payload` | Slack rejected the message format. Hub drops the message |
| `no_service`, `no_active_hooks`, `invalid_token` | The webhook was removed or turned off. Create a new one and restart Hub |
| `channel_not_found`, `channel_is_archived` | Restore the channel or create a webhook for another one |
| `action_prohibited` | A Slack administrator restricted posting to the channel |

If the log has no Slack entries and nothing arrives, check that the operation
needed approval and that `HUB_SLACK_EVENTS` includes the event.

To rotate the webhook, create a new one in Slack, replace the file, restart the
replicas, and remove the old webhook.
