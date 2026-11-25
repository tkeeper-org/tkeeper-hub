import type { Json } from '../model/hub.ts';
import { pretty } from './json.ts';

export function downloadJson(value: Json, name: string): void {
  downloadText(pretty(value), name, 'application/json');
}

export function downloadText(value: string, name: string, type = 'text/plain;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([value], { type }));
  const link = document.createElement('a');

  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
