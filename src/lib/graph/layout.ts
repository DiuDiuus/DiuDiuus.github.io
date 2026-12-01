import { estimateTextWidth } from './text-width';
import { ME, type GraphData, type NodeType } from './validate';

export type LayoutPreset = {
  width: number;
  height: number;
  /** Ellipse radii: areas sit on the inner one, work on the outer one. */
  rx: { theme: number; work: number };
  ry: { theme: number; work: number };
  /** Narrow screens show only area names; work is a dot you tap. */
  workLabels: boolean;
};

export const WIDE: LayoutPreset = {
  width: 980,
  height: 540,
  rx: { theme: 175, work: 300 },
  ry: { theme: 118, work: 212 },
  workLabels: true,
};

export const NARROW: LayoutPreset = {
  width: 400,
  height: 680,
  rx: { theme: 104, work: 172 },
  ry: { theme: 200, work: 300 },
  workLabels: false,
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
export const DOT = { me: 44, theme: 9, work: 5.5 } as const;
export const FONT = { theme: { px: 15, weight: 600 }, work: { px: 13, weight: 500 }, sub: { px: 11, weight: 400 } } as const;
export const SUB_GAP = 14;

/** Where the first work slot starts: the left of the picture. Slots then go clockwise. */
const START = -180;
/** How far a band reaches past the first and last work of its area, in degrees. */
const BAND_PAD = 8;

/** Areas sit centred above or below their dot; work sits on the far side of its dot, or centred near the middle. */
export function placeLabel(
  x: number,
  y: number,
  cx: number,
  cy: number,
  hasSub: boolean,
  mode: 'outer' | 'center',
): Pick<Placed, 'anchor' | 'dx' | 'ky'> {
  const side = mode === 'center' || Math.abs(x - cx) <= 40 ? 'mid' : x < cx ? 'left' : 'right';
  if (side === 'mid') return { anchor: 'middle', dx: 0, ky: y < cy ? (hasSub ? -29 : -16) : 25 };
  return { anchor: side === 'left' ? 'end' : 'start', dx: side === 'left' ? -13 : 13, ky: hasSub ? -1 : 5 };
}

/** The label mode each kind of dot uses. */
export const labelModeOf = (type: 'me' | NodeType) => (type === 'work' ? 'outer' : 'center');

/**
 * Angles in degrees (0 = right, clockwise). Every work gets an equal slot, grouped by area in the order the
 * data lists them; each area sits at the middle of its work. An area with no work still takes one slot.
 */
function sectors(g: GraphData) {
  const areas = g.nodes.filter((n) => n.type === 'theme');
  const workOf = (id: string) => g.nodes.filter((n) => n.type === 'work' && n.area === id);
  const slots = areas.reduce((sum, a) => sum + Math.max(1, workOf(a.id).length), 0);
  const slot = 360 / Math.max(1, slots);
  const angle = new Map<string, number>();
  const arcs: { id: string; from: number; to: number }[] = [];
  let at = START;
  for (const a of areas) {
    const work = workOf(a.id);
    const span = Math.max(1, work.length) * slot;
    angle.set(a.id, at + span / 2);
    work.forEach((w, i) => angle.set(w.id, at + (i + 0.5) * slot));
    if (work.length) arcs.push({ id: a.id, from: at + slot / 2 - BAND_PAD, to: at + (work.length - 0.5) * slot + BAND_PAD });
    at += span;
  }
  return { angle, arcs };
}

const round = (v: number) => Math.round(v * 10) / 10;
const onEllipse = (p: LayoutPreset, ring: 'theme' | 'work', deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [p.width / 2 + Math.cos(a) * p.rx[ring], p.height / 2 + Math.sin(a) * p.ry[ring]];
};

/** Lay the graph out, the same every time: me in the centre, areas on the inner ring, their work just outside. */
export function layoutGraph(g: GraphData, p: LayoutPreset): Placed[] {
  const cx = p.width / 2;
  const cy = p.height / 2;
  const { angle } = sectors(g);
  const me: Placed = { id: ME, type: 'me', x: cx, y: cy, showLabel: false, ...placeLabel(cx, cy, cx, cy, false, 'center') };
  return [
    me,
    ...g.nodes.map((n) => {
      const [x0, y0] = onEllipse(p, n.type === 'work' ? 'work' : 'theme', angle.get(n.id) ?? START);
      const x = round(x0);
      const y = round(y0);
      const showLabel = n.type !== 'work' || p.workLabels;
      return { id: n.id, type: n.type, x, y, showLabel, ...placeLabel(x, y, cx, cy, n.type === 'work' && !!n.sub, labelModeOf(n.type)) };
    }),
  ];
}

/** What kind of line this is: from me, from an area to its own work, between work of one area, or across areas. */
export function linkTier(from: string, to: string, g: GraphData): 'me' | 'area' | 'within' | 'across' {
  if (from === ME || to === ME) return 'me';
  const areaOf = (id: string) => g.nodes.find((n) => n.id === id)?.area;
  if (areaOf(from) === to || areaOf(to) === from) return 'area';
  return areaOf(from) && areaOf(from) === areaOf(to) ? 'within' : 'across';
}

/** A pale band along the outer ring under each area's work, as points one degree apart. */
export function areaBands(g: GraphData, p: LayoutPreset): { id: string; points: [number, number][] }[] {
  return sectors(g).arcs.map(({ id, from, to }) => {
    const points: [number, number][] = [];
    for (let d = from; d <= to + 1e-6; d += 1) points.push(onEllipse(p, 'work', d).map(round) as [number, number]);
    return { id, points };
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
