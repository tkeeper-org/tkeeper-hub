import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const {
  duplicateKeys,
  formatFingerprint,
  inspectPgpKey,
  isEncryptedShare,
  preparePgpKeys,
  readPgpKeyFile
} = await import('../src/util/pgp.ts');
const { prepareInitialization, prepareUnseal } = await import('../src/util/system.ts');

const fixture = (name) => readFile(new URL(`./fixtures/pgp/${name}`, import.meta.url), 'utf8');
const [first, second, secondBinary, third] = await Promise.all(
  ['custodian-1.pub.asc', 'custodian-2.pub.asc', 'custodian-2.pub.b64', 'custodian-3.pub.asc'].map(fixture)
);
const packet = (...bytes) => Buffer.from([...bytes, ...new Array(40).fill(0)]).toString('base64');

test('armored and binary public keys are recognised as the same key', () => {
  const armored = inspectPgpKey(second);
  const binary = inspectPgpKey(secondBinary);

  assert.equal(armored.state, 'valid');
  assert.equal(armored.format, 'armored');
  assert.equal(binary.state, 'valid');
  assert.equal(binary.format, 'binary');
  assert.equal(armored.packets, binary.packets);
  assert.deepEqual([...duplicateKeys([first, second, secondBinary])], [[2, 1]]);
});

test('private keys, messages, cut-off blocks and noise are rejected before Keeper sees them', () => {
  const armoredSecret = '-----BEGIN PGP PRIVATE KEY BLOCK-----\n\nlQ==\n-----END PGP PRIVATE KEY BLOCK-----';
  const cases = [
    [armoredSecret, /private key/],
    [packet(0xc5), /private key/],
    [packet(0x95), /private key/],
    [packet(0xc7), /private key/],
    ['-----BEGIN PGP MESSAGE-----\n\nwcBM\n-----END PGP MESSAGE-----', /encrypted message/],
    [first.replace(/-----END PGP PUBLIC KEY BLOCK-----\s*$/, ''), /cut off/],
    [`${first}\n${third}`, /more than one key/],
    ['not a key at all', /armored key/],
    ['mQGNBGsMdrE=', /armored key/],
    [packet(0xc1), /not an OpenPGP public key/],
    ['a'.repeat(64 * 1024 + 1), /longer than 64 KiB/]
  ];

  for (const [input, message] of cases) {
    const check = inspectPgpKey(input);

    assert.equal(check.state, 'invalid', input.slice(0, 40));
    assert.match(check.message, message);
  }

  assert.deepEqual(inspectPgpKey('  \n '), { state: 'empty' });
  assert.equal(inspectPgpKey(packet(0x99)).state, 'valid');
});

test('a key list must match the share count and name the slot that is wrong', () => {
  assert.deepEqual(preparePgpKeys([` ${first} `, second, third], 3), [first.trim(), second.trim(), third.trim()]);
  assert.throws(() => preparePgpKeys([first, second], 3), /exactly 3 custodian keys/);
  assert.throws(() => preparePgpKeys([first, '', third], 3), /share 2/);
  assert.throws(() => preparePgpKeys([first, second, secondBinary]), /Shares 2 and 3 use the same key/);
  assert.throws(() => preparePgpKeys([first, packet(0xc5)]), /Share 2: This is a private key/);
  assert.throws(() => preparePgpKeys([]), /between 1 and 255/);
  assert.throws(() => preparePgpKeys(Array.from({ length: 17 }, (_, index) => packet(0x99, index) + 'A'.repeat(65_000))), /1 MiB/);
});

test('initialization carries keys only when share encryption is chosen', () => {
  assert.deepEqual(prepareInitialization('2', '2', '3'), { peerId: 2, threshold: 2, total: 3 });
  assert.deepEqual(prepareInitialization('2', '2', '3', [first]), { peerId: 2, threshold: 2, total: 3, pgp: [first] });
});

test('key files are read as armored text or turned into base64 from binary exports', async () => {
  assert.equal(await readPgpKeyFile(new Blob([`\n${first}\n`])), first.trim());

  const binary = Buffer.from(secondBinary.replace(/\s+/g, ''), 'base64');

  assert.equal(await readPgpKeyFile(new Blob([binary])), binary.toString('base64'));
  await assert.rejects(readPgpKeyFile(new Blob([new Uint8Array(64 * 1024 + 1)])), /too large/);
});

test('fingerprints use GnuPG grouping and encrypted shares are caught at unseal', () => {
  assert.equal(
    formatFingerprint('feac9879ec7190fc02f7cceefa987633d8824445'),
    'FEAC 9879 EC71 90FC 02F7  CCEE FA98 7633 D882 4445'
  );
  assert.equal(isEncryptedShare(packet(0xc1)), true);
  assert.equal(isEncryptedShare(packet(0x84)), true);
  assert.equal(isEncryptedShare('AQ==:AD3+/w==:AQE='), false);
  assert.throws(() => prepareUnseal(['AQ==:AD3+/w==:AQE=', packet(0xc1)]), /Share 2 is still encrypted/);
});
