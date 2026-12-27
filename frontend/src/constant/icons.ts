import type { IconDefinition } from '../model/icon.ts';

export const ICONS: Record<string, IconDefinition> = {
  certificate: {
    className: 'lucide lucide-file-badge',
    nodes: [
      ['path', { d: 'M13 22h5a2 2 0 0 0 2-2V8a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v3.3' }],
      ['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5' }],
      ['path', { d: 'm7.69 16.479 1.29 4.88a.5.5 0 0 1-.698.591l-1.843-.849a1 1 0 0 0-.879.001l-1.846.85a.5.5 0 0 1-.692-.593l1.29-4.88' }],
      ['circle', { cx: '6', cy: '14', r: '3' }]
    ]
  },
  code: {
    className: 'lucide lucide-code',
    nodes: [
      ['path', { d: 'm16 18 6-6-6-6', key: 'eg8j8' }],
      ['path', { d: 'm8 6-6 6 6 6', key: 'ppft3o' }]
    ]
  },
  eye: {
    className: 'lucide lucide-eye',
    nodes: [
      [
        'path',
        {
          d: 'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0',
          key: '1nclc0'
        }
      ],
      ['circle', { cx: '12', cy: '12', r: '3', key: '1v7zrd' }]
    ]
  },
  settings: {
    className: 'lucide lucide-settings',
    nodes: [
      [
        'path',
        {
          d: 'M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915',
          key: '1i5ecw'
        }
      ],
      ['circle', { cx: '12', cy: '12', r: '3', key: '1v7zrd' }]
    ]
  },
  key: {
    className: 'lucide lucide-key-round',
    nodes: [
      [
        'path',
        {
          d: 'M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z',
          key: '1s6t7t'
        }
      ],
      ['circle', { cx: '16.5', cy: '7.5', r: '.5', fill: 'currentColor', key: 'w0ekpg' }]
    ]
  },
  activity: {
    className: 'lucide lucide-activity',
    nodes: [
      [
        'path',
        {
          d: 'M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2',
          key: '169zse'
        }
      ]
    ]
  },
  operations: {
    className: 'lucide lucide-list-todo',
    nodes: [
      ['path', { d: 'M13 5h8', key: 'a7qcls' }],
      ['path', { d: 'M13 12h8', key: 'h98zly' }],
      ['path', { d: 'M13 19h8', key: 'c3s6r1' }],
      ['path', { d: 'm3 17 2 2 4-4', key: '1jhpwq' }],
      ['rect', { x: '3', y: '4', width: '6', height: '6', rx: '1', key: 'cif1o7' }]
    ]
  },
  signature: {
    className: 'lucide lucide-file-check',
    nodes: [
      [
        'path',
        {
          d: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z',
          key: '1oefj6'
        }
      ],
      ['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5', key: 'wfsgrz' }],
      ['path', { d: 'm9 15 2 2 4-4', key: '1grp1n' }]
    ]
  },
  archive: {
    className: 'lucide lucide-archive',
    nodes: [
      ['rect', { width: '20', height: '5', x: '2', y: '3', rx: '1', key: '1wp1u1' }],
      ['path', { d: 'M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8', key: '1s80jp' }],
      ['path', { d: 'M10 12h4', key: 'a56b0p' }]
    ]
  },
  audit: {
    className: 'lucide lucide-file-search',
    nodes: [
      [
        'path',
        {
          d: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z',
          key: '1oefj6'
        }
      ],
      ['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5', key: 'wfsgrz' }],
      ['circle', { cx: '11.5', cy: '14.5', r: '2.5', key: '1bq0ko' }],
      ['path', { d: 'M13.3 16.3 15 18', key: '2quom7' }]
    ]
  },
  people: {
    className: 'lucide lucide-users-round lucide-users-2',
    nodes: [
      ['path', { d: 'M18 21a8 8 0 0 0-16 0', key: '3ypg7q' }],
      ['circle', { cx: '10', cy: '8', r: '5', key: 'o932ke' }],
      ['path', { d: 'M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3', key: '10s06x' }]
    ]
  },
  server: {
    className: 'lucide lucide-server',
    nodes: [
      ['rect', { width: '20', height: '8', x: '2', y: '2', rx: '2', ry: '2', key: 'ngkwjq' }],
      ['rect', { width: '20', height: '8', x: '2', y: '14', rx: '2', ry: '2', key: 'iecqi9' }],
      ['line', { x1: '6', x2: '6.01', y1: '6', y2: '6', key: '16zg32' }],
      ['line', { x1: '6', x2: '6.01', y1: '18', y2: '18', key: 'nzw8ys' }]
    ]
  },
  plug: {
    className: 'lucide lucide-plug',
    nodes: [
      ['path', { d: 'M12 22v-5', key: '1ega77' }],
      ['path', { d: 'M9 8V2', key: '14iosj' }],
      ['path', { d: 'M15 8V2', key: '18g5xt' }],
      ['path', { d: 'M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z', key: 'osxo6l' }]
    ]
  },
  plus: {
    className: 'lucide lucide-plus',
    nodes: [
      ['path', { d: 'M5 12h14', key: '1ays0h' }],
      ['path', { d: 'M12 5v14', key: 's699le' }]
    ]
  },
  search: {
    className: 'lucide lucide-search',
    nodes: [
      ['path', { d: 'm21 21-4.34-4.34', key: '14j7rj' }],
      ['circle', { cx: '11', cy: '11', r: '8', key: '4ej97u' }]
    ]
  },
  arrow: {
    className: 'lucide lucide-arrow-right',
    nodes: [
      ['path', { d: 'M5 12h14', key: '1ays0h' }],
      ['path', { d: 'm12 5 7 7-7 7', key: 'xquz4c' }]
    ]
  },
  chevron: { className: 'lucide lucide-chevron-right', nodes: [['path', { d: 'm9 18 6-6-6-6', key: 'mthhwq' }]] },
  back: { className: 'lucide lucide-chevron-left', nodes: [['path', { d: 'm15 18-6-6 6-6', key: '1wnfg3' }]] },
  refresh: {
    className: 'lucide lucide-refresh-cw',
    nodes: [
      ['path', { d: 'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8', key: 'v9h5vc' }],
      ['path', { d: 'M21 3v5h-5', key: '1q7to0' }],
      ['path', { d: 'M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16', key: '3uifl3' }],
      ['path', { d: 'M8 16H3v5', key: '1cv678' }]
    ]
  },
  close: {
    className: 'lucide lucide-x',
    nodes: [
      ['path', { d: 'M18 6 6 18', key: '1bl5f8' }],
      ['path', { d: 'm6 6 12 12', key: 'd8bk6v' }]
    ]
  },
  check: { className: 'lucide lucide-check', nodes: [['path', { d: 'M20 6 9 17l-5-5', key: '1gmf2c' }]] },
  lock: {
    className: 'lucide lucide-lock-keyhole',
    nodes: [
      ['circle', { cx: '12', cy: '16', r: '1', key: '1au0dj' }],
      ['rect', { x: '3', y: '10', width: '18', height: '12', rx: '2', key: '6s8ecr' }],
      ['path', { d: 'M7 10V7a5 5 0 0 1 10 0v3', key: '1pqi11' }]
    ]
  },
  copy: {
    className: 'lucide lucide-copy',
    nodes: [
      ['rect', { width: '14', height: '14', x: '8', y: '8', rx: '2', ry: '2', key: '17jyea' }],
      ['path', { d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2', key: 'zix9uf' }]
    ]
  },
  upload: {
    className: 'lucide lucide-upload',
    nodes: [
      ['path', { d: 'M12 3v12', key: '1x0j5s' }],
      ['path', { d: 'm17 8-5-5-5 5', key: '7q97r8' }],
      ['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', key: 'ih7n3h' }]
    ]
  },
  dots: {
    className: 'lucide lucide-ellipsis lucide-more-horizontal',
    nodes: [
      ['circle', { cx: '12', cy: '12', r: '1', key: '41hilf' }],
      ['circle', { cx: '19', cy: '12', r: '1', key: '1wjl8i' }],
      ['circle', { cx: '5', cy: '12', r: '1', key: '1pcz8c' }]
    ]
  },
  warning: {
    className: 'lucide lucide-triangle-alert lucide-alert-triangle',
    nodes: [
      ['path', { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3', key: 'wmoenq' }],
      ['path', { d: 'M12 9v4', key: 'juzpu7' }],
      ['path', { d: 'M12 17h.01', key: 'p32p05' }]
    ]
  },
  clock: {
    className: 'lucide lucide-clock',
    nodes: [
      ['circle', { cx: '12', cy: '12', r: '10', key: '1mglay' }],
      ['path', { d: 'M12 6v6l4 2', key: 'mmk7yg' }]
    ]
  },
  logout: {
    className: 'lucide lucide-log-out',
    nodes: [
      ['path', { d: 'm16 17 5-5-5-5', key: '1bji2h' }],
      ['path', { d: 'M21 12H9', key: 'dn1m92' }],
      ['path', { d: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', key: '1uf3rs' }]
    ]
  },
  shield: {
    className: 'lucide lucide-shield-check',
    nodes: [
      [
        'path',
        {
          d: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
          key: 'oel41y'
        }
      ],
      ['path', { d: 'm9 12 2 2 4-4', key: 'dzmm74' }]
    ]
  },
  file: {
    className: 'lucide lucide-file-text',
    nodes: [
      [
        'path',
        {
          d: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z',
          key: '1oefj6'
        }
      ],
      ['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5', key: 'wfsgrz' }],
      ['path', { d: 'M10 9H8', key: 'b1mrlr' }],
      ['path', { d: 'M16 13H8', key: 't4e002' }],
      ['path', { d: 'M16 17H8', key: 'z1uh3a' }]
    ]
  },
  menu: {
    className: 'lucide lucide-menu',
    nodes: [
      ['path', { d: 'M4 5h16', key: '1tepv9' }],
      ['path', { d: 'M4 12h16', key: '1lakjw' }],
      ['path', { d: 'M4 19h16', key: '1djgab' }]
    ]
  },
  expand: {
    className: 'lucide lucide-maximize-2',
    nodes: [
      ['path', { d: 'M15 3h6v6', key: '1q9fwt' }],
      ['path', { d: 'm21 3-7 7', key: '1l2asr' }],
      ['path', { d: 'm3 21 7-7', key: 'tjx5ai' }],
      ['path', { d: 'M9 21H3v-6', key: 'wtvkvv' }]
    ]
  },
  shrink: {
    className: 'lucide lucide-minimize-2',
    nodes: [
      ['path', { d: 'm14 10 7-7', key: 'oa77jy' }],
      ['path', { d: 'M20 10h-6V4', key: 'mjg0md' }],
      ['path', { d: 'm3 21 7-7', key: 'tjx5ai' }],
      ['path', { d: 'M4 14h6v6', key: 'rmj7iw' }]
    ]
  },
  moon: {
    className: 'lucide lucide-moon',
    nodes: [
      [
        'path',
        {
          d: 'M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401',
          key: 'kfwtm'
        }
      ]
    ]
  },
  sun: {
    className: 'lucide lucide-sun',
    nodes: [
      ['circle', { cx: '12', cy: '12', r: '4', key: '4exip2' }],
      ['path', { d: 'M12 2v2', key: 'tus03m' }],
      ['path', { d: 'M12 20v2', key: '1lh1kg' }],
      ['path', { d: 'm4.93 4.93 1.41 1.41', key: '149t6j' }],
      ['path', { d: 'm17.66 17.66 1.41 1.41', key: 'ptbguv' }],
      ['path', { d: 'M2 12h2', key: '1t8f8n' }],
      ['path', { d: 'M20 12h2', key: '1q8mjw' }],
      ['path', { d: 'm6.34 17.66-1.41 1.41', key: '1m8zz5' }],
      ['path', { d: 'm19.07 4.93-1.41 1.41', key: '1shlcs' }]
    ]
  },
  fingerprint: {
    className: 'lucide lucide-fingerprint-pattern lucide-fingerprint',
    nodes: [
      ['path', { d: 'M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4', key: '1nerag' }],
      ['path', { d: 'M14 13.12c0 2.38 0 6.38-1 8.88', key: 'o46ks0' }],
      ['path', { d: 'M17.29 21.02c.12-.6.43-2.3.5-3.02', key: 'ptglia' }],
      ['path', { d: 'M2 12a10 10 0 0 1 18-6', key: 'ydlgp0' }],
      ['path', { d: 'M2 16h.01', key: '1gqxmh' }],
      ['path', { d: 'M21.8 16c.2-2 .131-5.354 0-6', key: 'drycrb' }],
      ['path', { d: 'M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2', key: '1tidbn' }],
      ['path', { d: 'M8.65 22c.21-.66.45-1.32.57-2', key: '13wd9y' }],
      ['path', { d: 'M9 6.8a6 6 0 0 1 9 5.2v2', key: '1fr1j5' }]
    ]
  }
};
