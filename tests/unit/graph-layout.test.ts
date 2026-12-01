import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { graphSchema } from '../../src/content/schemas';
import { areaBands, labelBoxes, layoutGraph, linkTier, NARROW, WIDE, type Box, type LayoutPreset } from '../../src/lib/graph/layout';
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

  it('shows only area names on narrow screens', () => {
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

/** Angle of a dot around the centre, measured on its ellipse, in degrees 0..360. */
const angleOf = (n: { x: number; y: number }, p: LayoutPreset, ring: 'theme' | 'work') =>
  ((Math.atan2((n.y - p.height / 2) / p.ry[ring], (n.x - p.width / 2) / p.rx[ring]) * 180) / Math.PI + 360) % 360;
const gap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

describe('three levels: me, areas, work', () => {
  it.each([['wide', WIDE], ['narrow', NARROW]] as const)('%s: puts each area\'s work together, right outside and centred on it', (_, p) => {
    const g = graph();
    const placed = layoutGraph(g, p);
    const areaOf = (id: string) => g.nodes.find((n) => n.id === id)!.area!;
    const work = placed.filter((n) => n.type === 'work').sort((a, b) => angleOf(a, p, 'work') - angleOf(b, p, 'work'));
    // going round the ring, each area's work comes as one run
    const runs = work.filter((w, i) => areaOf(w.id) !== areaOf(work[(i + work.length - 1) % work.length].id)).length;
    expect(runs).toBe(new Set(work.map((w) => areaOf(w.id))).size);
    for (const k of placed.filter((n) => n.type === 'theme')) {
      const own = work.filter((w) => areaOf(w.id) === k.id).map((w) => (angleOf(w, p, 'work') * Math.PI) / 180);
      const mean = (Math.atan2(own.reduce((s, a) => s + Math.sin(a), 0), own.reduce((s, a) => s + Math.cos(a), 0)) * 180) / Math.PI;
      expect(gap((mean + 360) % 360, angleOf(k, p, 'theme')), k.id).toBeLessThan(0.5);
    }
  });

  it.each([['wide', WIDE], ['narrow', NARROW]] as const)('%s: keeps areas on the inner ring and work on the outer ring', (_, p) => {
    for (const n of layoutGraph(graph(), p)) {
      if (n.type === 'me') continue;
      const ring = n.type === 'work' ? 'work' : 'theme';
      const r = Math.hypot((n.x - p.width / 2) / p.rx[ring], (n.y - p.height / 2) / p.ry[ring]);
      expect(r, n.id).toBeCloseTo(1, 2);
    }
  });

  it('gives an area with no work its own slot, so its dot never sits on a neighbour', () => {
    const t = (en: string) => ({ en });
    const g: GraphData = {
      thread: t('x'),
      nodes: [
        { id: 'a', type: 'theme', label: 'A', desc: t('Doing a.') },
        { id: 'w1', type: 'work', label: 'W1', desc: t('Doing w1.'), area: 'a' },
        { id: 'w2', type: 'work', label: 'W2', desc: t('Doing w2.'), area: 'a' },
        { id: 'b', type: 'theme', label: 'B', desc: t('Doing b.') },
        { id: 'c', type: 'theme', label: 'C', desc: t('Doing c.') },
        { id: 'w3', type: 'work', label: 'W3', desc: t('Doing w3.'), area: 'c' },
      ],
      links: [],
      stories: [],
    };
    const placed = layoutGraph(g, WIDE);
    const ang = (id: string) => angleOf(placed.find((n) => n.id === id)!, WIDE, 'theme');
    // four slots of 90°: a takes two, b one, c one
    expect(gap(ang('a'), ang('b'))).toBeCloseTo(135, 0);
    expect(gap(ang('b'), ang('c'))).toBeCloseTo(90, 0);
  });

  it('sorts lines by kind: from me, from an area to its own work, between work of one area, and across areas', () => {
    const g = graph();
    const kinds = g.links.map((l) => linkTier(l.from, l.to, g));
    expect(['me', 'area', 'within', 'across'].map((k) => kinds.filter((x) => x === k).length)).toEqual([5, 10, 4, 5]);
    expect(linkTier('finrisk', 'trace', g)).toBe('across');
    expect(linkTier('trace', 'gad', g)).toBe('area');
    expect(linkTier('semi', 'calib', g)).toBe('within');
    expect(linkTier('calib', 'attrib', g)).toBe('across');
  });

  it.each([['wide', WIDE], ['narrow', NARROW]] as const)('%s: draws one band per area that covers exactly its own work', (_, p) => {
    const g = graph();
    const placed = layoutGraph(g, p);
    const bands = areaBands(g, p);
    expect(bands.map((b) => b.id)).toEqual(['finrisk', 'gad', 'energy', 'syn', 'text']);
    for (const b of bands) {
      const span = b.points.map(([x, y]) => angleOf({ x, y }, p, 'work'));
      const covers = (a: number) => span.some((s) => gap(s, a) < 1);
      for (const w of placed.filter((n) => n.type === 'work')) {
        const own = g.nodes.find((n) => n.id === w.id)!.area === b.id;
        expect(covers(angleOf(w, p, 'work')), `${b.id} band and ${w.id}`).toBe(own);
      }
    }
  });
});
