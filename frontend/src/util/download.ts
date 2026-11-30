import type { Json } from '../model/hub.ts';
import { pretty } from './json.ts';

export function downloadJson(value: Json, name: string): void {
  downloadText(pretty(value), name, 'application/json');
}

export function downloadText(value: string, name: string, type = 'text/plain;charset=utf-8'): void {
  downloadBlob(new Blob([value], { type }), name);
}

export function downloadBytes(value: Uint8Array<ArrayBuffer>, name: string, type = 'application/octet-stream'): void {
  downloadBlob(new Blob([value], { type }), name);
}

function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
