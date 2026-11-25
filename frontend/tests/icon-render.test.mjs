import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { render } from './support/render.mjs';
import { ICONS } from '../src/constant/icons.ts';

const { Icon } = await import('../src/component/common/Icon.tsx');

test('local icons contain only SVG geometry and retain their size, stroke and accessibility', () => {
  const tags = new Set(['path', 'circle', 'rect', 'line']);
  const attributes = new Set([
    'd',
    'cx',
    'cy',
    'r',
    'fill',
    'x',
    'y',
    'width',
    'height',
    'rx',
    'ry',
    'x1',
    'x2',
    'y1',
    'y2'
  ]);

  for (const name of Object.keys(ICONS)) {
    const dom = new JSDOM(render(Icon, { name, size: 24 }));

    try {
      const svg = dom.window.document.querySelector('svg');

      assert.equal(svg.getAttribute('width'), '24', name);
      assert.equal(svg.getAttribute('height'), '24', name);
      assert.equal(svg.getAttribute('viewBox'), '0 0 24 24', name);
      assert.equal(svg.getAttribute('stroke-width'), '1.8', name);
      assert.equal(svg.getAttribute('stroke-linecap'), 'round', name);
      assert.equal(svg.getAttribute('stroke-linejoin'), 'round', name);
      assert.equal(svg.getAttribute('aria-hidden'), 'true', name);
      assert.equal(svg.getAttribute('focusable'), 'false', name);
      assert.match(svg.getAttribute('class'), /^lucide(?: lucide-[a-z0-9-]+)+$/, name);
      assert.ok(svg.children.length > 0, name);
      assert.equal(svg.children.length, ICONS[name].nodes.length, name);

      for (const shape of svg.children) {
        assert.ok(tags.has(shape.localName), `${name}: ${shape.localName}`);
        assert.equal(shape.children.length, 0, name);

        for (const attribute of shape.attributes)
          assert.ok(attributes.has(attribute.name), `${name}: ${attribute.name}`);
      }
    } finally {
      dom.window.close();
    }
  }
});

test('unknown and inherited icon names use the fixed fallback and attributes remain escaped', () => {
  for (const name of ['unknown', '__proto__', 'constructor', '"><script>alert(1)</script>']) {
    assert.equal(render(Icon, { name }), render(Icon, { name: 'file' }));
  }

  const value = '"><script>alert(1)</script>';
  const dom = new JSDOM(render(Icon, { name: value, size: value }));

  try {
    assert.equal(dom.window.document.querySelector('script'), null);
    assert.equal(dom.window.document.querySelector('svg').getAttribute('width'), value);
  } finally {
    dom.window.close();
  }
});
