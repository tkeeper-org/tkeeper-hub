import type { JsonObject } from './hub.ts';
import type { PAYMENT_ACTION_LABELS } from '../constant/transaction-preview.ts';

export interface TransactionPreview extends JsonObject {
  format: string;
  artifact: JsonObject;
  authorityRef: string;
  network: string | null;
  details: JsonObject;
  explorer: ExplorerLinks | null;
}

export interface EvmDetails extends JsonObject {
  callStatus: string;
  contractCall: { contract: string; name: string; method: string; arguments: JsonObject } | null;
  type: string;
  chainId: string | null;
  nonce: string;
  to: string | null;
  valueWei: string;
  gasLimit: string;
  gasPriceWei: string | null;
  maxPriorityFeePerGasWei: string | null;
  maxFeePerGasWei: string | null;
  maximumFeeWei: string;
  data: string;
  selector: string | null;
  accessList: { address: string; storageKeys: string[] }[];
}

export interface ExplorerLinks extends JsonObject {
  name: string;
  urls: { [value: string]: string };
}

export interface PaymentPreviewAction extends JsonObject {
  kind: keyof typeof PAYMENT_ACTION_LABELS;
}

export interface RecipientUnit {
  decimals: number;
  symbol: string;
  asset?: RecipientAsset;
}

export interface RecipientAsset {
  label: string;
  id: string;
  code?: string;
}

export interface RecipientTotal {
  amount: string;
  asset?: RecipientAsset;
}
