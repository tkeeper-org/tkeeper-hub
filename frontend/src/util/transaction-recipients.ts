import {
  PREVIEW_ASSET_UNITS,
  PREVIEW_NATIVE_UNITS,
  RECIPIENT_TRANSFER_TYPES,
  STELLAR_ASSET_CODE,
  STELLAR_ASSET_CODE_HEX,
  STELLAR_ASSET_CODE_PADDING,
  UNSIGNED_QUANTITY
} from '../constant/transaction-preview.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type { RecipientTotal, RecipientUnit } from '../model/transaction-preview.ts';
import { evmUnits } from './evm-review.ts';

export function isRecipientTransfer(row: JsonObject): boolean {
  const recipient = row.to ?? row.destinationAccount;

  return typeof row.type === 'string' && RECIPIENT_TRANSFER_TYPES.has(row.type) &&
    typeof recipient === 'string' && !!recipient;
}

export function recipientTotals(format: string, rows: JsonObject[]): RecipientTotal[] {
  const totals = new Map<string, { unit: RecipientUnit; amount: bigint }>();

  for (const row of rows) {
    if (typeof row.amount !== 'string' || !UNSIGNED_QUANTITY.test(row.amount)) return [];

    const unit = recipientUnit(format, row);

    if (!unit) return [];

    const key = JSON.stringify(unit);
    const amount = BigInt(row.amount) + (totals.get(key)?.amount ?? 0n);

    totals.set(key, { unit, amount });
  }

  return Array.from(totals.values(), ({ unit, amount }) => ({
    amount: evmUnits(amount.toString(), unit.decimals) + ' ' + unit.symbol,
    asset: unit.asset
  }));
}

function recipientUnit(format: string, row: JsonObject): RecipientUnit | null {
  if (row.type === 'spl.transfer') {
    const { mint, decimals } = row;

    if (typeof mint !== 'string' || !mint || typeof decimals !== 'string' || !UNSIGNED_QUANTITY.test(decimals)) return null;

    const precision = Number(decimals);

    if (precision > 255) return null;

    return { decimals: precision, symbol: 'tokens', asset: { label: 'Mint', id: mint } };
  }

  if (row.type === 'trc20.transfer' || row.type === 'trc20.transferFrom') {
    return typeof row.token === 'string' && row.token
      ? { decimals: 0, symbol: 'base units', asset: { label: 'Token contract', id: row.token } }
      : null;
  }

  if (row.type === 'xlm.asset.transfer') return stellarUnit(row.asset);

  const unit = format === 'solana.transaction' ? PREVIEW_ASSET_UNITS.sol : PREVIEW_NATIVE_UNITS[format];

  return unit ? { decimals: unit[0], symbol: unit[1] } : null;
}

function stellarUnit(asset: Json): RecipientUnit | null {
  if (!asset || typeof asset !== 'object' || Array.isArray(asset)) return null;

  const credit = asset.alpha_num4 ?? asset.alpha_num12;

  if (!credit || typeof credit !== 'object' || Array.isArray(credit)) return null;

  const { asset_code: hex, issuer } = credit;

  if (typeof issuer !== 'string' || !issuer || typeof hex !== 'string' || !STELLAR_ASSET_CODE_HEX.test(hex)) return null;

  let code = '';

  for (let i = 0; i < hex.length; i += 2) {
    code += String.fromCharCode(Number.parseInt(hex.slice(i, i + 2), 16));
  }

  code = code.replace(STELLAR_ASSET_CODE_PADDING, '');

  const symbol = STELLAR_ASSET_CODE.test(code) ? code : `0x${hex}`;

  return { decimals: PREVIEW_ASSET_UNITS.xlm[0], symbol, asset: { label: 'Issuer', id: issuer, code: hex } };
}
