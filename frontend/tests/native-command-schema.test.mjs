import test from 'node:test';
import assert from 'node:assert/strict';
import { ExamplePolicies } from './support/example/service/ExamplePolicies.ts';
import { ExampleHub } from './support/example/service/ExampleHub.ts';
import { commandFieldValues } from '../src/util/commands.ts';
import { commandFrom, validateValue } from '../src/util/schema.ts';

const cases = {
  custom: { artifact: { scheme: 'EdDSA', typed: { recipient: 'Alice' } }, required: ['scheme', 'typed'] },
  'evm.transaction': { artifact: { message64: 'AQ==' }, required: ['message64'] },
  'bitcoin.transaction': {
    artifact: { transaction64: 'AQ==', previousTransactions64: ['Ag=='], input: 0 },
    required: ['transaction64', 'previousTransactions64', 'input']
  },
  'tron.transaction': { artifact: { transaction: '{"raw_data":{"contract":[]}}' }, required: ['transaction'] },
  'solana.transaction': { artifact: { transaction: 'AQ==' }, required: ['transaction'] },
  'xrp.transaction': { artifact: { transaction: '120000' }, required: ['transaction'] },
  'xlm.transaction': {
    artifact: { transaction: 'AQ==', networkPassphrase: 'Public Global Stellar Network ; September 2015' },
    required: ['transaction', 'networkPassphrase']
  },
  'x509.tbs-certificate': { artifact: { der64: 'MAA=' }, required: ['der64'] },
  'ap2.mandate': {
    artifact: { mode: 'PAIRED', signingInput: 'header.payload', disclosures: ['signed-payment'] },
    required: ['mode', 'signingInput', 'disclosures']
  },
  'mcintent.mandate': {
    artifact: { mode: 'PAYMENTS', signingInput: 'header.payload', disclosures: ['signed-payment'] },
    required: ['mode', 'signingInput', 'disclosures']
  }
};

async function publish(policies, type, id) {
  const source = JSON.stringify({
    schemaVersion: 'verdict.authority/v1',
    id,
    type,
    version: '1.0.0',
    config: type === 'custom' ? { fields: { recipient: { type: 'string' } } } : {},
    policy: { id: 'rules', fallback: 'DENY' }
  });

  const request = (path, body) => policies.request(new URL(path, 'https://demo.invalid'), 'POST', body);

  const draft = await policies.request(new URL(`/v1/policies/draft?id=${id}`, 'https://demo.invalid'), 'PUT', {
    source,
    format: 'JSON',
    revision: 0
  });

  return request(`/v1/policies/publish?id=${id}`, { revision: draft.revision });
}

test('all nine published authority types expose their native artifact schemas to signing fields', async () => {
  const policies = new ExamplePolicies();

  for (const [index, [type, { artifact, required }]] of Object.entries(cases).entries()) {
    const id = `native-schema-${index}`;

    const release = await publish(policies, type, id);

    const schema = policies.commandSchema(id, release.oci);

    assert.equal(schema.properties.type.const, type);
    assert.equal(schema.properties.authorityId.const, id);
    assert.deepEqual(schema.properties.artifact.required, required);
    assert.equal(schema.additionalProperties, false);
    assert.equal(schema.properties.artifact.additionalProperties, false);

    const command = { type, authorityId: id, artifact };

    assert.doesNotThrow(() => validateValue(schema, command), type);
    assert.deepEqual(
      JSON.parse(JSON.stringify(commandFrom(schema, commandFieldValues(schema, JSON.stringify(command))))),
      command
    );
    assert.throws(() => validateValue(schema, { ...command, type: 'unexpected' }), /fixed/);
    assert.throws(() => validateValue(schema, { ...command, authorityId: 'different-authority' }), /fixed/);

    for (const field of required) {
      const incomplete = structuredClone(command);

      delete incomplete.artifact[field];

      assert.throws(() => validateValue(schema, incomplete), /Missing/);
    }

    assert.throws(
      () => validateValue(schema, { ...command, artifact: { ...artifact, typedPayloadFromAnotherType: {} } }),
      /unexpected/
    );
  }
});

test('native schemas are independent snapshots and Bitcoin optional artifacts retain native fields', async () => {
  const policies = new ExamplePolicies();

  const release = await publish(policies, 'bitcoin.transaction', 'bitcoin-schema');

  const schema = policies.commandSchema('bitcoin-schema', release.oci);

  assert.deepEqual(schema.properties.artifact.properties.input, { type: 'integer', minimum: 0, maximum: 2147483647 });
  assert.equal(schema.properties.artifact.properties.previousTransactions64.items.contentEncoding, 'base64');

  for (const name of ['merkleRoot64', 'redeemScript64', 'witnessScript64'])
    assert.equal(schema.properties.artifact.properties[name].contentEncoding, 'base64');

  schema.properties.type.const = 'custom';
  delete schema.properties.artifact.properties.transaction64;

  const intact = policies.commandSchema('bitcoin-schema', release.oci);

  assert.equal(intact.properties.type.const, 'bitcoin.transaction');
  assert.equal(intact.properties.artifact.properties.transaction64.contentEncoding, 'base64');
  assert.throws(
    () =>
      validateValue(intact, {
        type: 'bitcoin.transaction',
        authorityId: 'bitcoin-schema',
        artifact: { ...cases['bitcoin.transaction'].artifact, input: -1 }
      }),
    /Minimum/
  );
  assert.throws(
    () =>
      validateValue(intact, {
        type: 'bitcoin.transaction',
        authorityId: 'bitcoin-schema',
        artifact: { ...cases['bitcoin.transaction'].artifact, input: 2147483648 }
      }),
    /Maximum/
  );
  assert.throws(
    () =>
      validateValue(intact, {
        type: 'bitcoin.transaction',
        authorityId: 'bitcoin-schema',
        artifact: { ...cases['bitcoin.transaction'].artifact, previousTransactions64: [] }
      }),
    /at least 1 item/
  );
  assert.throws(
    () =>
      validateValue(intact, {
        type: 'bitcoin.transaction',
        authorityId: 'bitcoin-schema',
        artifact: { ...cases['bitcoin.transaction'].artifact, transaction64: 'not base64!' }
      }),
    /Base64/
  );
});

test('explicit arbitrary signing uses its native data and optional hashing fields', () => {
  const schema = new ExamplePolicies().commandSchema('arbitrary', '');

  assert.equal(schema.properties.type.const, 'arbitrary');
  assert.equal(schema.properties.authorityId.const, 'arbitrary');
  assert.deepEqual(schema.properties.artifact.required, ['scheme', 'data64']);
  assert.deepEqual(schema.properties.artifact.properties.hash.enum, ['NONE', 'SHA256', 'SHA512', 'KECCAK256']);
  assert.doesNotThrow(() =>
    validateValue(schema, {
      type: 'arbitrary',
      authorityId: 'arbitrary',
      artifact: { scheme: 'EdDSA', hash: 'SHA512', data64: 'AQ==' }
    })
  );
});

test('native payment disclosures enforce nonempty arrays and declared item-count boundaries', async () => {
  const policies = new ExamplePolicies();

  const release = await publish(policies, 'ap2.mandate', 'payment-schema');

  const schema = policies.commandSchema('payment-schema', release.oci);
  const command = {
    type: 'ap2.mandate',
    authorityId: 'payment-schema',
    artifact: { ...cases['ap2.mandate'].artifact, disclosures: [] }
  };

  assert.throws(() => validateValue(schema, command), /at least 1 item/);

  command.artifact.disclosures = [''];

  assert.throws(() => validateValue(schema, command), /at least 1 characters/);

  command.artifact.disclosures = ['disclosure'];

  assert.doesNotThrow(() => validateValue(schema, command));

  const bounded = { type: 'array', minItems: 1, maxItems: 2, items: { type: 'string' } };

  assert.doesNotThrow(() => validateValue(bounded, ['first']));
  assert.doesNotThrow(() => validateValue(bounded, ['first', 'second']));
  assert.throws(() => validateValue(bounded, ['first', 'second', 'third']), /no more than 2 items/);
  assert.throws(() => validateValue(bounded, []), /at least 1 item/);
  assert.throws(() => validateValue({ type: 'array', maxItems: 1000 }, Array(129).fill('item')), /item limit/);
});

test('the initial mock keys are pinned to published policies covering all nine authority types', async () => {
  const hub = new ExampleHub();
  const keys = (await hub.request('/v1/identities')).body.result.items;
  const types = new Set();

  for (const key of keys)
    for (const id of key.authorities) {
      const inventory = (await hub.request(`/v1/compliance/inventory?logicalId=${key.keyId}&historical=false&limit=1`))
        .body.inventory.items[0];
      const binding = inventory.authorities.find((authority) => authority.id === id);
      const versions = (await hub.request(`/v1/policies/versions?id=${id}`)).body.items;

      assert.ok(
        versions.some((version) => version.oci === binding.oci),
        `${key.keyId} uses a published version`
      );

      const schema = (await hub.request(`/v1/identities/${key.keyId}/authorities/${id}`)).body.result.commandSchema;
      const type = schema.properties.type.const;

      types.add(type);

      assert.equal(schema.properties.authorityId.const, id);

      if (key.keyId === 'settlement-bitcoin') {
        assert.equal(type, 'bitcoin.transaction');
        assert.equal(id, 'bitcoin-transfer');
        assert.deepEqual(schema.properties.artifact.required, cases['bitcoin.transaction'].required);
        assert.equal('typed' in schema.properties.artifact.properties, false);
      }
      if (key.keyId === 'documents-legal') assert.equal(type, 'x509.tbs-certificate');
    }

  assert.deepEqual([...types].sort(), Object.keys(cases).sort());
  await assert.rejects(hub.request('/v1/identities/settlement-bitcoin/authorities/settlement'), {
    code: 'AUTHORITY_NOT_FOUND'
  });
});

test('an unknown authority never fabricates a custom request schema', () => {
  assert.throws(() => new ExamplePolicies().commandSchema('not-published', 'oci://unknown'), {
    code: 'AUTHORITY_SCHEMA_UNAVAILABLE'
  });
});
