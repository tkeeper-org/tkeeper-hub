import { createContext } from 'preact';
import type { JsonObject } from '../../model/hub.ts';
import type { PolicyValueEdit } from '../../model/policy-rule-builder.ts';

export const ValueEditorContext = createContext<((editor: PolicyValueEdit) => void) | undefined>(undefined);

export const FunctionDocumentContext = createContext<JsonObject>({});
