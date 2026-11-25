import { vendor } from './bridge.mjs';

export const { isAlias, isMap, isScalar, LineCounter, parseDocument, stringify, visit } = vendor.yaml;
