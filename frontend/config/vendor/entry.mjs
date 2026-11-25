import * as preact from 'preact';
import * as hooks from 'preact/hooks';
import * as jsx from 'preact/jsx-runtime';
import { createPortal } from 'preact/compat';
import * as antlr4 from 'antlr4';
import { isAlias, isMap, isScalar, LineCounter, parseDocument, stringify, visit } from 'yaml';
import { ErrorResponse, InMemoryWebStorage, UserManager, WebStorageStateStore } from 'oidc-client-ts';

export { preact, hooks, jsx, antlr4 };

export const compat = { createPortal };
export const yaml = { isAlias, isMap, isScalar, LineCounter, parseDocument, stringify, visit };
export const oidc = { ErrorResponse, InMemoryWebStorage, UserManager, WebStorageStateStore };
