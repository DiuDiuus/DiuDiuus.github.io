import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import type { LayoutPreset, Placed } from './layout';

/** How hard each dot is pulled back to where the build put it. */
const HOME = 0.4;

export type LiveNode = SimulationNodeDatum & { id: string; type: Placed['type']; homeX: number; homeY: number };

/**
 * The simulation behind dragging on wide screens. It starts asleep (alpha 0) on the built picture, and a
 * spring pulls every dot back to its built place, so a click or a drag never leaves the picture rearranged.
 */
export function makeLiveSimulation(placed: Placed[], links: { from: string; to: string }[], p: LayoutPreset) {
  const cx = p.width / 2;
  const cy = p.height / 2;
  const nodes: LiveNode[] = placed.map((n) => ({
    id: n.id,
    type: n.type,
    x: n.x,
    y: n.y,
    homeX: n.x,
    homeY: n.y,
    ...(n.type === 'me' ? { fx: cx, fy: cy } : {}),
  }));
  const ring = (t: LiveNode['type']) => (t === 'work' ? 'work' : 'theme');
  const ellipse = (alpha: number) => {
    for (const n of nodes) {
      if (n.type === 'me') continue;
      const r = ring(n.type);
      const dx = (n.x! - cx) / p.rx[r];
      const dy = (n.y! - cy) / p.ry[r];
      const d = Math.hypot(dx, dy) || 1e-6;
      const k = ((1 - d) / d) * 0.9 * alpha;
      n.vx! += dx * k * p.rx[r];
      n.vy! += dy * k * p.ry[r];
    }
  };
  const sim = forceSimulation(nodes)
    .force('link', forceLink(links.map((l) => ({ source: l.from, target: l.to }))).id((d) => (d as LiveNode).id).distance(110).strength(0.03))
    .force('ring', ellipse)
    .force('charge', forceManyBody().strength(-140).distanceMax(220))
    .force('collide', forceCollide<LiveNode>((d) => (d.type === 'me' ? 52 : 40)))
    .force('homeX', forceX<LiveNode>((d) => d.homeX).strength(HOME))
    .force('homeY', forceY<LiveNode>((d) => d.homeY).strength(HOME))
    .alpha(0)
    .stop();
  return { sim, nodes };
}
