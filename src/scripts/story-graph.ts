import { drag } from 'd3-drag';
import { forceCollide, forceLink, forceManyBody, forceSimulation, type SimulationNodeDatum } from 'd3-force';
import { select } from 'd3-selection';
import { placeLabel, SUB_GAP } from '../lib/graph/layout';

type NodeData = {
  id: string;
  type: 'me' | 'theme' | 'work' | 'interest';
  label: string;
  sub?: string;
  desc?: string;
  href?: string;
  kind?: 'projects' | 'research';
};
type Data = {
  ui: { connectedTo: string; viewProject: string; viewPaper: string; storyOf: string };
  nodes: NodeData[];
  links: { a: string; b: string; why: string }[];
  stories: { name: string; path: string[] }[];
  wide: { width: number; height: number; rx: { theme: number; work: number }; ry: { theme: number; work: number } };
};

/** Dragging only where it feels natural: a wide screen, a real mouse, and motion allowed. */
const DRAG_QUERY = '(min-width: 1024px) and (hover: hover) and (prefers-reduced-motion: no-preference)';
const ME = 'me';
const pairKey = (a: string, b: string) => [a, b].sort().join('|');

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

export function initStoryGraph() {
  const root = document.querySelector<HTMLElement>('.story-graph');
  const raw = document.getElementById('sg-data');
  if (!root || !raw) return;
  const data: Data = JSON.parse(raw.textContent || '{}');
  const byId = new Map(data.nodes.map((n) => [n.id, n]));
  const neighbors = new Map<string, [string, string][]>(data.nodes.map((n) => [n.id, []]));
  for (const l of data.links) {
    neighbors.get(l.a)?.push([l.b, l.why]);
    neighbors.get(l.b)?.push([l.a, l.why]);
  }
  const info = root.querySelector<HTMLElement>('.sg-info')!;
  const home = [...info.childNodes].map((n) => n.cloneNode(true));
  const nodeEls = [...root.querySelectorAll<SVGGElement>('.sg-node')];
  const linkEls = [...root.querySelectorAll<SVGLineElement>('.sg-link')];
  const chips = [...root.querySelectorAll<HTMLButtonElement>('.sg-chip')];
  let selected: string | null = null;
  let story: number | null = null;

  const paint = (keep: Set<string> | null, hot: (a: string, b: string) => boolean, sel: string | null) => {
    for (const n of nodeEls) {
      const id = n.dataset.id!;
      n.classList.toggle('is-dim', !!keep && !keep.has(id));
      n.classList.toggle('is-sel', id === sel);
      n.setAttribute('aria-pressed', String(id === sel));
    }
    for (const l of linkEls) {
      const on = !!keep && hot(l.dataset.a!, l.dataset.b!);
      l.classList.toggle('is-hot', on);
      l.classList.toggle('is-dim', !!keep && !on);
    }
    chips.forEach((c, i) => {
      c.classList.toggle('is-on', i === story);
      c.setAttribute('aria-pressed', String(i === story));
    });
  };

  const clear = () => {
    selected = null;
    story = null;
    paint(null, () => false, null);
    info.replaceChildren(...home.map((n) => n.cloneNode(true)));
  };

  const showNode = (id: string) => {
    if (id === ME) return clear();
    const near = new Set([id, ...neighbors.get(id)!.map(([n]) => n)]);
    paint(near, (a, b) => a === id || b === id, id);
    const d = byId.get(id)!;
    const left = el('div', 'sg-detail');
    left.append(el('h3', 'sg-title', d.label));
    if (d.sub) left.append(el('p', 'sg-subline', d.sub));
    left.append(el('p', 'sg-desc', d.desc));
    if (d.href) {
      const a = el('a', 'sg-more', d.kind === 'research' ? data.ui.viewPaper : data.ui.viewProject);
      a.href = d.href;
      left.append(a);
    }
    const list = el('ul', 'sg-why');
    for (const [n, why] of neighbors.get(id)!) {
      if (n === ME) continue;
      const li = el('li');
      li.append(el('b', undefined, byId.get(n)!.label), document.createTextNode(` — ${why}`));
      list.append(li);
    }
    const right = el('div');
    right.append(el('p', 'sg-cap', data.ui.connectedTo), list);
    const grid = el('div', 'sg-detail-grid');
    grid.append(left, right);
    info.replaceChildren(grid);
  };

  const showStory = (i: number) => {
    story = i;
    selected = null;
    const p = data.stories[i].path;
    const pairs = new Set(p.slice(1).map((id, k) => pairKey(p[k], id)));
    paint(new Set(p), (a, b) => pairs.has(pairKey(a, b)), null);
    const box = el('div', 'sg-detail');
    const cap = data.ui.storyOf.replace('{n}', String(i + 1)).replace('{total}', String(data.stories.length));
    box.append(el('p', 'sg-cap', cap), el('h3', 'sg-title', data.stories[i].name));
    const steps = el('p', 'sg-steps');
    steps.append(el('b', undefined, byId.get(p[0])!.label));
    for (let k = 1; k < p.length; k++) {
      const why = data.links.find((l) => pairKey(l.a, l.b) === pairKey(p[k - 1], p[k]))?.why ?? '';
      steps.append(el('span', 'sg-arrow', ' → '), el('b', undefined, byId.get(p[k])!.label), document.createTextNode(` (${why})`));
    }
    box.append(steps);
    info.replaceChildren(box);
  };

  const canHover = matchMedia('(hover: hover)').matches;
  for (const n of nodeEls) {
    const id = n.dataset.id!;
    n.addEventListener('mouseenter', () => {
      if (canHover && !selected && story === null) showNode(id);
    });
    n.addEventListener('mouseleave', () => {
      if (canHover && !selected && story === null) clear();
    });
    const choose = () => {
      story = null;
      if (selected === id || id === ME) return clear();
      selected = id;
      showNode(id);
    };
    n.addEventListener('click', (e) => {
      e.stopPropagation();
      choose();
    });
    n.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        choose();
      }
    });
  }
  for (const svg of root.querySelectorAll('svg.sg-svg')) {
    svg.addEventListener('click', () => {
      if (selected || story !== null) clear();
    });
  }
  chips.forEach((c, i) => c.addEventListener('click', () => (story === i ? clear() : showStory(i))));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (selected || story !== null)) clear();
  });
  root.classList.add('js-ready');

  if (matchMedia(DRAG_QUERY).matches) enableDrag(root, data);
}

type SimNode = SimulationNodeDatum & { id: string; type: NodeData['type']; el: SVGGElement };

/** Wide screens only: drag a dot and its neighbours follow, then everything settles back. */
function enableDrag(root: HTMLElement, data: Data) {
  const svg = root.querySelector<SVGSVGElement>('svg.sg-wide');
  if (!svg) return;
  const { width, height, rx, ry } = data.wide;
  const cx = width / 2;
  const cy = height / 2;
  const types = new Map(data.nodes.map((n) => [n.id, n.type]));
  const nodes: SimNode[] = [...svg.querySelectorAll<SVGGElement>('.sg-node')].map((g) => {
    const [, x, y] = /translate\(([-\d.]+),([-\d.]+)\)/.exec(g.getAttribute('transform') ?? '') ?? ['', '0', '0'];
    const id = g.dataset.id!;
    const n: SimNode = { id, type: types.get(id) ?? 'work', el: g, x: +x, y: +y };
    if (id === ME) Object.assign(n, { fx: cx, fy: cy });
    return n;
  });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const lines = [...svg.querySelectorAll<SVGLineElement>('.sg-link')];
  const ring = (t: SimNode['type']) => (t === 'work' ? 'work' : 'theme');
  const ellipse = (alpha: number) => {
    for (const n of nodes) {
      if (n.type === 'me') continue;
      const r = ring(n.type);
      const dx = (n.x! - cx) / rx[r];
      const dy = (n.y! - cy) / ry[r];
      const d = Math.hypot(dx, dy) || 1e-6;
      const k = ((1 - d) / d) * 0.9 * alpha;
      n.vx! += dx * k * rx[r];
      n.vy! += dy * k * ry[r];
    }
  };
  const draw = () => {
    for (const n of nodes) {
      n.x = Math.max(28, Math.min(width - 28, n.x!));
      n.y = Math.max(26, Math.min(height - 26, n.y!));
      n.el.setAttribute('transform', `translate(${n.x.toFixed(1)},${n.y.toFixed(1)})`);
      const k = n.el.querySelector('.sg-k');
      const s = n.el.querySelector('.sg-sub');
      if (!k) continue;
      const place = placeLabel(n.x, n.y, cx, cy, !!s, 'outer');
      for (const [t, y] of [[k, place.ky], [s, place.ky + SUB_GAP]] as const) {
        if (!t) continue;
        t.setAttribute('text-anchor', place.anchor);
        t.setAttribute('x', String(place.dx));
        t.setAttribute('y', String(y));
      }
    }
    for (const l of lines) {
      const a = byId.get(l.dataset.a!)!;
      const b = byId.get(l.dataset.b!)!;
      l.setAttribute('x1', a.x!.toFixed(1));
      l.setAttribute('y1', a.y!.toFixed(1));
      l.setAttribute('x2', b.x!.toFixed(1));
      l.setAttribute('y2', b.y!.toFixed(1));
    }
  };
  const sim = forceSimulation(nodes)
    .force('link', forceLink(data.links.map((l) => ({ source: l.a, target: l.b }))).id((d) => (d as SimNode).id).distance(110).strength(0.03))
    .force('ring', ellipse)
    .force('charge', forceManyBody().strength(-140).distanceMax(220))
    .force('collide', forceCollide<SimNode>((d) => (d.type === 'me' ? 52 : 40)))
    .stop()
    .on('tick', draw);

  for (const n of nodes) {
    if (n.id === ME) continue;
    select(n.el).call(
      drag<SVGGElement, unknown>()
        .container(svg)
        .subject(() => ({ x: n.x!, y: n.y! }))
        .on('start', (e) => {
          if (!e.active) sim.alphaTarget(0.12).restart();
          n.fx = n.x;
          n.fy = n.y;
        })
        .on('drag', (e) => {
          n.fx = e.x;
          n.fy = e.y;
        })
        .on('end', (e) => {
          if (!e.active) sim.alphaTarget(0);
          n.fx = null;
          n.fy = null;
        }),
    );
  }
}
