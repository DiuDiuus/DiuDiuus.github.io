import { forceLink, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import type { LayoutPreset, Placed } from './layout';

/** How hard each dot is pulled back to where the build put it. */
const HOME = 0.4;
/** How hard a line pulls its other end along when one end is dragged. */
const PULL = 0.3;
/** The energy a letting-go gives the picture, enough to carry every dot all the way home. */
const RELEASE = 0.3;

export type LiveNode = SimulationNodeDatum & { id: string; type: Placed['type']; homeX: number; homeY: number };

/**
 * The simulation behind dragging on wide screens. It starts asleep (alpha 0) on the built picture, and a
 * spring pulls every dot back to its built place, so a click or a drag never leaves the picture rearranged.
 * Every line keeps its built length, so the built picture is already at rest: nothing moves until a dot is dragged.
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
  const at = new Map(nodes.map((n) => [n.id, n]));
  const built = links.map((l) => {
    const a = at.get(l.from)!;
    const b = at.get(l.to)!;
    return { source: l.from, target: l.to, length: Math.hypot(a.homeX - b.homeX, a.homeY - b.homeY) };
  });
  const sim = forceSimulation(nodes)
    .force('link', forceLink(built).id((d) => (d as LiveNode).id).distance((l) => l.length).strength(PULL))
    .force('ring', ellipse)
    .force('homeX', forceX<LiveNode>((d) => d.homeX).strength(HOME))
    .force('homeY', forceY<LiveNode>((d) => d.homeY).strength(HOME))
    .alpha(0)
    .stop();
  return { sim, nodes };
}

/** Letting go of a dragged dot: let the picture cool, but with enough energy left to get every dot home. */
export function releaseDrag(sim: ReturnType<typeof makeLiveSimulation>['sim']) {
  sim.alpha(Math.max(sim.alpha(), RELEASE)).alphaTarget(0);
}
