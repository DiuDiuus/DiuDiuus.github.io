import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { graphSchema } from '../../src/content/schemas';
import { layoutGraph, WIDE } from '../../src/lib/graph/layout';
import { makeLiveSimulation, releaseDrag } from '../../src/lib/graph/live';
import type { GraphData } from '../../src/lib/graph/validate';

const graph = () =>
  graphSchema.parse(parse(readFileSync(join(__dirname, '../../src/content/graph.yaml'), 'utf8')).main) as GraphData;
const setup = () => {
  const g = graph();
  const placed = layoutGraph(g, WIDE);
  const home = new Map(placed.map((n) => [n.id, { x: n.x, y: n.y }]));
  const { sim, nodes } = makeLiveSimulation(placed, g.links, WIDE);
  const drift = () => Math.max(...nodes.map((n) => Math.hypot(n.x! - home.get(n.id)!.x, n.y! - home.get(n.id)!.y)));
  return { sim, nodes, drift };
};

describe('live drag simulation', () => {
  it('starts asleep, so loading the page moves nothing', () => {
    expect(setup().sim.alpha()).toBe(0);
  });

  it('keeps the built picture when a drag gesture never moves', () => {
    const { sim, drift } = setup();
    sim.alpha(0.12).alphaTarget(0.12);
    sim.tick(120);
    sim.alphaTarget(0);
    let ticks = 0;
    while (sim.alpha() >= sim.alphaMin() && ticks++ < 2000) sim.tick();
    expect(drift()).toBeLessThan(3);
  });

  // the browser's drag: the simulation wakes from alpha 0 towards 0.12, the dot follows the mouse, then is let go
  const browserDrag = (id: string, by: [number, number]) => {
    const s = setup();
    const at = (other: string) => s.nodes.find((n) => n.id === other)!;
    const home = new Map(s.nodes.map((n) => [n.id, { x: n.x!, y: n.y! }]));
    const moved = at(id);
    s.sim.alphaTarget(0.12);
    for (let k = 1; k <= 60; k++) {
      moved.fx = home.get(id)!.x + (by[0] * k) / 60;
      moved.fy = home.get(id)!.y + (by[1] * k) / 60;
      s.sim.tick();
    }
    const pulled = new Map(s.nodes.map((n) => [n.id, Math.hypot(n.x! - home.get(n.id)!.x, n.y! - home.get(n.id)!.y)]));
    moved.fx = null;
    moved.fy = null;
    releaseDrag(s.sim);
    let ticks = 0;
    while (s.sim.alpha() >= s.sim.alphaMin() && ticks++ < 3000) s.sim.tick();
    return { ...s, pulled };
  };

  it("pulls a dragged dot's neighbours along, as the browser drives it", () => {
    const { pulled } = browserDrag('semi', [180, -120]);
    const moves = ['text', 'medical', 'calib', 'finrisk'].map((id) => pulled.get(id)!);
    expect(Math.max(...moves), moves.map((v) => v.toFixed(1)).join(', ')).toBeGreaterThan(12);
  });

  it('brings every dot home after a browser drag, so the bands and rings still line up', () => {
    expect(browserDrag('semi', [180, -120]).drift()).toBeLessThan(2);
  });

  it('settles every dot back near its place after a drag', () => {
    const { sim, nodes, drift } = setup();
    const moved = nodes.find((n) => n.id === 'curtail')!;
    sim.alpha(0.3).alphaTarget(0.12);
    moved.fx = moved.x! + 90;
    moved.fy = moved.y! + 60;
    sim.tick(60);
    moved.fx = null;
    moved.fy = null;
    sim.alphaTarget(0);
    // like the browser's timer: keep ticking only until the simulation falls asleep
    let ticks = 0;
    while (sim.alpha() >= sim.alphaMin() && ticks++ < 2000) sim.tick();
    expect(drift()).toBeLessThan(6);
  });
});
