import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { graphSchema } from '../../src/content/schemas';
import { validateGraph, type GraphData } from '../../src/lib/graph/validate';

const t = (en: string) => ({ en });
const valid = (): GraphData => ({
  thread: t('The thread.'),
  nodes: [
    { id: 'a', type: 'theme', label: 'Alpha', desc: t('Doing alpha.') },
    { id: 'b', type: 'theme', label: 'Beta', desc: t('Doing beta.') },
    { id: 'w', type: 'work', label: 'Work', sub: t('Somewhere'), desc: t('Building work.'), area: 'a', link: { collection: 'projects', id: 'p1' } },
  ],
  links: [
    { from: 'me', to: 'a', why: t('because') },
    { from: 'a', to: 'w', why: t('because') },
    { from: 'w', to: 'b', why: t('because') },
  ],
  stories: [{ name: t('A to B'), path: ['a', 'w', 'b'] }],
});
const known = { projects: ['p1'], research: ['r1'] };

describe('validateGraph', () => {
  it('accepts a well-formed graph', () => {
    expect(validateGraph(valid(), known)).toEqual([]);
  });

  it('reports a line to a node that does not exist', () => {
    const g = valid();
    g.links.push({ from: 'a', to: 'ghost', why: t('x') });
    const problems = validateGraph(g, known);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('ghost');
  });

  it('reports a duplicate node id', () => {
    const g = valid();
    g.nodes.push({ id: 'a', type: 'work', label: 'Again', desc: t('Doing it again.'), area: 'b' });
    expect(validateGraph(g, known).join('\n')).toMatch(/duplicate.*\ba\b/i);
  });

  it('reports a link to a project or paper the site does not have', () => {
    const g = valid();
    g.nodes[2].link = { collection: 'projects', id: 'nope' };
    expect(validateGraph(g, known).join('\n')).toContain('nope');
  });

  it('reports a story step with no line between its two nodes', () => {
    const g = valid();
    g.stories[0].path = ['a', 'b'];
    const msg = validateGraph(g, known).join('\n');
    expect(msg).toContain('a');
    expect(msg).toMatch(/\ba\b.*\bb\b/);
  });

  it('reports a work without an area', () => {
    const g = valid();
    delete g.nodes[2].area;
    expect(validateGraph(g, known).join('\n')).toMatch(/\bw\b.*\barea\b/);
  });

  it('reports an area that is not an area dot', () => {
    for (const area of ['ghost', 'w2']) {
      const g = valid();
      g.nodes.push({ id: 'w2', type: 'work', label: 'Other', desc: t('Doing other work.'), area: 'a' });
      g.links.push({ from: 'a', to: 'w2', why: t('because') });
      g.nodes[2].area = area;
      if (area === 'w2') g.links.push({ from: 'w2', to: 'w', why: t('because') });
      expect(validateGraph(g, known).join('\n'), area).toMatch(new RegExp(`\\bw\\b.*\\b${area}\\b`));
    }
  });

  it('reports a work with no line to its area, so no work hangs free', () => {
    const g = valid();
    g.links = g.links.filter((l) => !(l.from === 'a' && l.to === 'w'));
    g.stories = [];
    const problems = validateGraph(g, known);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/\bw\b.*\ba\b/);
  });

  it('reports an area given to something that is not work', () => {
    const g = valid();
    g.nodes[1].area = 'a';
    expect(validateGraph(g, known).join('\n')).toMatch(/\bb\b.*\barea\b/);
  });

  it('keeps "me" reserved for the centre', () => {
    const g = valid();
    g.nodes.push({ id: 'me', type: 'theme', label: 'Me', desc: t('Being me.') });
    expect(validateGraph(g, known).join('\n')).toMatch(/\bme\b.*reserved|reserved.*\bme\b/i);
  });
});

describe('the site graph', () => {
  const content = join(__dirname, '../../src/content');
  const ids = (dir: string) => readdirSync(join(content, dir)).filter((f) => f.endsWith('.yaml')).map((f) => f.replace(/\.yaml$/, ''));
  const graph = () => graphSchema.parse(parse(readFileSync(join(content, 'graph.yaml'), 'utf8')).main) as GraphData;

  it('has no broken references', () => {
    expect(validateGraph(graph(), { projects: ids('projects'), research: ids('research') })).toEqual([]);
  });
  it('has 15 dots around me, 24 lines and 4 stories', () => {
    const g = graph();
    expect([g.nodes.length, g.links.length, g.stories.length]).toEqual([15, 24, 4]);
  });
  it('groups the work under five broad areas', () => {
    const g = graph();
    expect(g.nodes.filter((n) => n.type === 'theme').map((n) => n.label)).toEqual([
      'Financial risk',
      'Graph anomaly detection',
      'Energy systems',
      'Synthetic data',
      'Text mining',
    ]);
    const area = (id: string) => g.nodes.find((n) => n.id === id)!.area;
    expect([area('trace'), area('sensors'), area('calib')]).toEqual(['gad', 'energy', 'text']);
  });
  it('keeps the whys Jiwoo chose for the new lines', () => {
    const why = (a: string, b: string) => graph().links.find((l) => l.from === a && l.to === b)?.why;
    expect(why('me', 'finrisk')).toEqual({ en: 'what I care about', ko: '늘 관심을 두는 문제' });
    expect(why('text', 'calib')).toEqual({ en: 'correcting text indices over time', ko: '텍스트 지수를 시점에 맞게 바로잡음' });
  });
  it('writes every description as one sentence that starts with an -ing word', () => {
    for (const n of graph().nodes) {
      expect(n.desc.en, n.id).toMatch(/^[A-Z][a-z]+ing\b[^.]*\.$/);
      expect(n.desc.ko, n.id).toMatch(/일\.$/);
    }
  });
  it('keeps the Ph.D. paper anonymous and shows no years', () => {
    const g = graph();
    expect(g.nodes.find((n) => n.id === 'attrib')!.sub!.en).toBe('Ph.D. research');
    for (const n of g.nodes) expect(`${n.sub?.en ?? ''} ${n.sub?.ko ?? ''}`, n.id).not.toMatch(/\b(19|20)\d\d\b|’\d\d/);
  });
});
