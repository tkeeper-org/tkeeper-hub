export type IconNode = readonly [
  tag: 'path' | 'circle' | 'rect' | 'line',
  attributes: Readonly<Record<string, string | number>>
];

export interface IconDefinition {
  className: string;
  nodes: readonly IconNode[];
}
