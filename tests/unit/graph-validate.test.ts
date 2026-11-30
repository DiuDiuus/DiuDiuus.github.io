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
    { id: 'a', type: 'theme', label: 'Alpha', desc: t('Doing alpha.'), seed: 0 },
    { id: 'b', type: 'theme', label: 'Beta', desc: t('Doing beta.'), seed: 90 },
    { id: 'w', type: 'work', label: 'Work', sub: t('Somewhere'), desc: t('Building work.'), seed: 45, link: { collection: 'projects', id: 'p1' } },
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
    g.nodes.push({ id: 'a', type: 'work', label: 'Again', desc: t('Doing it again.'), seed: 10 });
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

  it('keeps "me" reserved for the centre', () => {
    const g = valid();
    g.nodes.push({ id: 'me', type: 'theme', label: 'Me', desc: t('Being me.'), seed: 0 });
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
  it('has 18 dots around me, 28 lines and 4 stories', () => {
    const g = graph();
    expect([g.nodes.length, g.links.length, g.stories.length]).toEqual([18, 28, 4]);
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
