# Edict authorities

An authority defines the signing intent, version, inputs, and policy rules in
an `.edict` document.

## Create and edit an authority

Select **New authority**, choose an intent, enter an authority name, and select
**Open editor**. To start from a template, replace its recipients, keys, and limits
with your values.

**Write** provides source editing, completion, and diagnostics. **Understand**
explains the policy and links each rule to its source.
**Format** uses four-space indentation. Tab accepts a suggestion,
Enter starts a new line, and Control+Space opens suggestions.

Use **Reference → Functions** to find signatures and examples for the selected
intent. Functions declared in the document appear under **In this policy**.
In **Write**, select **Ask AI** next to the intent picker to download a Markdown
file with writing instructions, examples, and the reference for that intent.

To add an approver, select **Insert → Approver**. Choose a registry credential
or enter its full reference. Registry selection requires read access. Select
**Apply approver** to insert the declaration, then use it in an approval rule.

## Write rules

A matching `deny` blocks a request. Matching `require` rules permit it after
all required approvals. A matching `allow` permits it when no approvals are
required. When no rule matches, the fallback applies. Omitting it means
`default deny`. Use `default require reviewer` to require fallback approval.

Rules continue after a match. An invalid lookup, arithmetic failure, or exceeded
execution budget stops evaluation. An empty list satisfies `all`, but not `any`.
Require a positive count when an empty list would be invalid.

Use a `pdp` block to declare an HTTPS endpoint and typed requests that return
Boolean decisions. Use `actions` to pass the inputs for all actions in one
request. Configure allowed PDP origins on each Keeper peer before assigning
the policy. Keeper calls the PDP during policy evaluation.

Custom authorities declare exactly one input, `request`, as a record or
`Map<Text, T>`. Records reject undeclared fields. Defaults apply to absent fields.
Optional types also accept `null`. `Integer` and `Number` preserve exact values.
Keep native amounts in the units defined by the intent.

Use `b"deadbeef"` for byte literals and Base64 for JSON byte inputs. Time inputs
use ISO timestamps with explicit offsets. Duration inputs use ISO durations.
`Time.now()` returns one evaluation time for the request and can't be used in
constants or defaults.

## Native calls and payment rules

Contract and program declarations expose decoded methods.
`token.transfer.amount` reads a method parameter. EVM and TRON methods can be
absent when several methods are declared. Check the method against `null`
before reading its fields. Solana and Soroban methods contain lists of calls.
Local wire structs describe ABI tuples and nested Borsh or XDR layouts.
Native helper annotations accept registered types such as `Transaction`
or `Certificate`.

TRON declarations accept Base58Check addresses and 21-byte hexadecimal addresses
beginning with `41`. Check `transaction.callValue`, `transaction.callTokenValue`,
and `transaction.tokenId` to restrict attached TRX and TRC-10 assets.
Decoded address arguments use Base58Check. `tron.addressEquals` compares either
supported address representation.

In payment rules, `payment` refers to the current input. To call
`payment.minorUnits`, `payment.currencyScale`, or `payment.matchesIdentity`
inside a helper, give its payment parameter another name, such as `value: Payment`.

## Simulate a scenario

Open **Simulate** to check the current editor contents, including unsaved changes.
You can also open **Simulate** from a published version in **Publication history**.
Both actions require permission to manage authorities.

Fill in the scenario fields. Hub uses the authority's configured values where
possible. For Bitcoin, enter the amount for each recipient. Open
**Fee and signing** to adjust those settings. Choose **Custom context** for other scenarios.
For declared contracts and programs, choose a method. Fill in its arguments.
The result shows the decision, matching rules, and approval thresholds.

Hub evaluates the scenario locally. External policy checks return true during
simulation. Running a scenario leaves drafts, published versions, and keys
unchanged.

## Save and publish

**Save draft** stores your changes. **Publish** checks and saves the source,
then publishes that revision.

Each publication preserves the source bytes and returns an immutable OCI
reference pinned to its digest. To publish changed rules, use a new version label.
A key operator assigns the published version separately. Existing digest
references keep their original content. Retry a pending publication from its
history to publish the same stored artifact.
