import { forceCollide, forceLink, forceManyBody, forceSimulation, type SimulationNodeDatum } from 'd3-force';
import { estimateTextWidth } from './text-width';
import { ME, type GraphData, type NodeType } from './validate';

export type LayoutPreset = {
  width: number;
  height: number;
  /** Ellipse radii: keywords and interests sit on the inner one, work on the outer one. */
  rx: { theme: number; work: number };
  ry: { theme: number; work: number };
  /** Narrow screens show only keyword and interest names; work is a dot you tap. */
  workLabels: boolean;
  /** 'outer': labels on the far side of the dot; 'center': always centred above or below it. */
  labelMode: 'outer' | 'center';
};

export const WIDE: LayoutPreset = {
  width: 980,
  height: 540,
  rx: { theme: 175, work: 300 },
  ry: { theme: 118, work: 212 },
  workLabels: true,
  labelMode: 'outer',
};

export const NARROW: LayoutPreset = {
  width: 400,
  height: 680,
  rx: { theme: 104, work: 172 },
  ry: { theme: 220, work: 300 },
  workLabels: false,
  labelMode: 'center',
};

export type Placed = {
  id: string;
  type: 'me' | NodeType;
  x: number;
  y: number;
  showLabel: boolean;
  anchor: 'start' | 'middle' | 'end';
  /** Label offset from the dot: horizontal shift and the baseline of the first line. */
  dx: number;
  ky: number;
};

export type Box = { id: string; x0: number; y0: number; x1: number; y1: number };

/** Sizes shared by the SVG markup, the CSS and the overlap check. */
export const DOT = { me: 36, theme: 8, interest: 8, work: 6.5 } as const;
export const FONT = { theme: { px: 14.5, weight: 600 }, interest: { px: 14.5, weight: 600 }, work: { px: 13.5, weight: 500 }, sub: { px: 11.5, weight: 400 } } as const;
export const SUB_GAP = 14;

type SimNode = SimulationNodeDatum & { id: string; type: 'me' | NodeType };

const ring = (p: LayoutPreset, t: NodeType) => (t === 'work' ? 'work' : 'theme');

/** A small seeded random source so every build draws the same picture. */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** Where a dot's label goes: on the far side of the dot, or centred above/below it near the middle. */
export function placeLabel(
  x: number,
  y: number,
  cx: number,
  cy: number,
  hasSub: boolean,
  mode: LayoutPreset['labelMode'],
): Pick<Placed, 'anchor' | 'dx' | 'ky'> {
  const side = mode === 'center' || Math.abs(x - cx) <= 40 ? 'mid' : x < cx ? 'left' : 'right';
  if (side === 'mid') return { anchor: 'middle', dx: 0, ky: y < cy ? (hasSub ? -29 : -15) : 24 };
  return { anchor: side === 'left' ? 'end' : 'start', dx: side === 'left' ? -13 : 13, ky: hasSub ? -1 : 5 };
}

/** Lay the graph out once, deterministically: me fixed in the centre, the rest pulled onto two ellipses. */
export function layoutGraph(g: GraphData, p: LayoutPreset): Placed[] {
  const cx = p.width / 2;
  const cy = p.height / 2;
  const nodes: SimNode[] = [{ id: ME, type: 'me', x: cx, y: cy, fx: cx, fy: cy }];
  for (const n of g.nodes) {
    const a = (n.seed * Math.PI) / 180;
    const r = ring(p, n.type);
    nodes.push({ id: n.id, type: n.type, x: cx + Math.cos(a) * p.rx[r], y: cy + Math.sin(a) * p.ry[r] });
  }
  const links = g.links.map((l) => ({ source: l.from, target: l.to }));

  const ellipse = (alpha: number) => {
    for (const n of nodes) {
      if (n.type === 'me') continue;
      const r = ring(p, n.type);
      const dx = (n.x! - cx) / p.rx[r];
      const dy = (n.y! - cy) / p.ry[r];
      const d = Math.hypot(dx, dy) || 1e-6;
      const k = ((1 - d) / d) * 0.9 * alpha;
      n.vx! += dx * k * p.rx[r];
      n.vy! += dy * k * p.ry[r];
    }
  };
  const sim = forceSimulation(nodes)
    .randomSource(lcg(20261130))
    .force('link', forceLink(links).id((d) => (d as SimNode).id).distance(110).strength(0.03))
    .force('ring', ellipse)
    .force('charge', forceManyBody().strength(-140).distanceMax(220))
    .force('collide', forceCollide<SimNode>((d) => (d.type === 'me' ? 52 : 40)))
    .stop();
  sim.tick(500);

  const round = (v: number) => Math.round(v * 10) / 10;
  return nodes.map((n) => {
    const x = round(Math.max(28, Math.min(p.width - 28, n.x!)));
    const y = round(Math.max(26, Math.min(p.height - 26, n.y!)));
    const showLabel = n.type !== 'me' && (n.type !== 'work' || p.workLabels);
    const hasSub = n.type === 'work' && !!g.nodes.find((m) => m.id === n.id)?.sub;
    return { id: n.id, type: n.type, x, y, showLabel, ...placeLabel(x, y, cx, cy, hasSub, p.labelMode) };
  });
}

/** The box each dot and its label take up, for checking that nothing overlaps or leaves the picture. */
export function labelBoxes(placed: Placed[], g: GraphData, p: LayoutPreset, lang: 'en' | 'ko'): Box[] {
  return placed.map((n) => {
    const r = DOT[n.type];
    const box = { id: n.id, x0: n.x - r, y0: n.y - r, x1: n.x + r, y1: n.y + r };
    if (!n.showLabel || n.type === 'me') return box;
    const node = g.nodes.find((m) => m.id === n.id)!;
    const font = FONT[n.type];
    const lines: { w: number; px: number; base: number }[] = [
      { w: estimateTextWidth(node.label, font.px, font.weight), px: font.px, base: n.y + n.ky },
    ];
    const sub = node.sub && (lang === 'ko' ? node.sub.ko || node.sub.en : node.sub.en);
    if (sub) lines.push({ w: estimateTextWidth(sub, FONT.sub.px, FONT.sub.weight), px: FONT.sub.px, base: n.y + n.ky + SUB_GAP });
    for (const l of lines) {
      const left = n.anchor === 'start' ? n.x + n.dx : n.anchor === 'end' ? n.x + n.dx - l.w : n.x - l.w / 2;
      box.x0 = Math.min(box.x0, left);
      box.x1 = Math.max(box.x1, left + l.w);
      // DM Sans line box as browsers measure it: about 1em above the baseline and 0.3em below
      box.y0 = Math.min(box.y0, l.base - l.px * 1.0);
      box.y1 = Math.max(box.y1, l.base + l.px * 0.3);
    }
    return box;
  });
}
