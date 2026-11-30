import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { graphSchema } from '../../src/content/schemas';
import { labelBoxes, layoutGraph, NARROW, WIDE, type Box, type LayoutPreset } from '../../src/lib/graph/layout';
import { estimateTextWidth } from '../../src/lib/graph/text-width';
import type { GraphData } from '../../src/lib/graph/validate';

const graph = () =>
  graphSchema.parse(parse(readFileSync(join(__dirname, '../../src/content/graph.yaml'), 'utf8')).main) as GraphData;

const overlaps = (a: Box, b: Box, tol = 2) => a.x0 < b.x1 - tol && b.x0 < a.x1 - tol && a.y0 < b.y1 - tol && b.y0 < a.y1 - tol;

describe('text width estimate', () => {
  it('grows with length and font size and counts Hangul as wide', () => {
    expect(estimateTextWidth('Size bias', 14.5, 600)).toBeGreaterThan(estimateTextWidth('Size', 14.5, 600));
    expect(estimateTextWidth('Size bias', 16, 600)).toBeGreaterThan(estimateTextWidth('Size bias', 14.5, 600));
    expect(estimateTextWidth('연세대', 11.5, 400)).toBeGreaterThan(estimateTextWidth('abc', 11.5, 400));
  });
});

describe('story graph layout', () => {
  it('gives the same picture every time', () => {
    expect(layoutGraph(graph(), WIDE)).toEqual(layoutGraph(graph(), WIDE));
    expect(layoutGraph(graph(), NARROW)).toEqual(layoutGraph(graph(), NARROW));
  });

  it('puts me in the centre and every dot of the data on the picture', () => {
    for (const p of [WIDE, NARROW]) {
      const placed = layoutGraph(graph(), p);
      const me = placed.find((n) => n.id === 'me')!;
      expect([me.x, me.y]).toEqual([p.width / 2, p.height / 2]);
      expect(placed).toHaveLength(graph().nodes.length + 1);
    }
  });

  const cases: [string, LayoutPreset, 'en' | 'ko'][] = [
    ['wide en', WIDE, 'en'],
    ['wide ko', WIDE, 'ko'],
    ['narrow en', NARROW, 'en'],
    ['narrow ko', NARROW, 'ko'],
  ];
  it.each(cases)('%s: no two labels or dots overlap and nothing leaves the picture', (_, p, lang) => {
    const g = graph();
    const boxes = labelBoxes(layoutGraph(g, p), g, p, lang);
    const clashes: string[] = [];
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) if (overlaps(boxes[i], boxes[j])) clashes.push(`${boxes[i].id}×${boxes[j].id}`);
    expect(clashes).toEqual([]);
    const outside = boxes.filter((b) => b.x0 < 0 || b.y0 < 0 || b.x1 > p.width || b.y1 > p.height).map((b) => b.id);
    expect(outside).toEqual([]);
  });

  it('shows only keyword and interest names on narrow screens', () => {
    const g = graph();
    const placed = layoutGraph(g, NARROW);
    for (const b of labelBoxes(placed, g, NARROW, 'en')) {
      const type = b.id === 'me' ? 'me' : g.nodes.find((n) => n.id === b.id)!.type;
      if (type === 'work') expect(b.x1 - b.x0, b.id).toBeLessThanOrEqual(16);
    }
    expect(placed.filter((n) => n.type === 'work').every((n) => n.showLabel === false)).toBe(true);
    expect(placed.filter((n) => n.type === 'theme').every((n) => n.showLabel === true)).toBe(true);
  });
});
