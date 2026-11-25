import { OPERATION_STATES } from '../constant/ui.ts';
import type { OperationEvent, OperationState } from '../model/hub.ts';
import { number, object, parseJson } from './json.ts';

export function operationEvent(block: string): OperationEvent | null {
  const data = block
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trimStart())
    .join('\n');

  if (!data) return null;

  try {
    const value = object(parseJson(data, 65_536));

    if (typeof value.operationId !== 'string' || !Number.isSafeInteger(value.version)) return null;
    if (number(value.version, -1) < 0 || !OPERATION_STATES.includes(value.state as OperationState)) return null;

    return { operationId: value.operationId, version: number(value.version), state: value.state as OperationState };
  } catch {
    return null;
  }
}
