import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { graphSchema } from '../../src/content/schemas';
import { layoutGraph, WIDE } from '../../src/lib/graph/layout';
import { makeLiveSimulation } from '../../src/lib/graph/live';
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

  it('settles every dot back near its place after a drag', () => {
    const { sim, nodes, drift } = setup();
    const moved = nodes.find((n) => n.id === 'sizebias')!;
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
