import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const root = join(__dirname, '../../src/content');
const projectFiles = readdirSync(join(root, 'projects')).filter((f) => f.endsWith('.yaml'));
const project = (id: string) => parse(readFileSync(join(root, 'projects', `${id}.yaml`), 'utf8'));
const allText = (p: { en: Record<string, string>; ko?: Record<string, string> }) =>
  [...Object.values(p.en), ...Object.values(p.ko ?? {})].join(' ');

describe('project cards say concretely what happened', () => {
  it.each(projectFiles)('%s states a result in English and Korean', (file) => {
    const p = parse(readFileSync(join(root, 'projects', file), 'utf8'));
    expect(p.en.result, `${file} en.result`).toBeTruthy();
    expect(p.ko?.result, `${file} ko.result`).toBeTruthy();
  });

  it('folds the data integration work into the synthetic data card and adds the boiler tube project', () => {
    expect(existsSync(join(root, 'projects', 'data-integration.yaml'))).toBe(false);
    expect(project('synthetic-data-generation').en.approach).toMatch(/statistical matching/i);
    expect(project('boiler-tube-life').org).toBe('Greta Inc.');
    expect(projectFiles).toHaveLength(7);
  });

  it('keeps the boiler tube client unnamed, as a power-plant operator', () => {
    const p = project('boiler-tube-life');
    expect(p.en.problem).toMatch(/^A power-plant operator wanted /);
    expect(p.ko.problem).toMatch(/^한 발전사는 /);
  });

  it('does not claim staff training for the Sri Lanka project, and says the similarity analysis was done', () => {
    const p = project('central-bank-communication');
    expect(allText(p)).not.toMatch(/taught|training|교육/i);
    expect(p.en.approach).toMatch(/Sentence-BERT/);
  });

  it('describes the Vietnam early warning model as predicting institution distress, through 2025', () => {
    const p = project('financial-early-warning');
    expect(allText(p)).not.toMatch(/systemic stress/i);
    expect(p.end).toBe('2025-12');
    expect(p.org).toBe('Greta Inc. · Yonsei University');
  });

  it('runs the semiconductor index over its real three-year span', () => {
    const p = project('semiconductor-risk-index');
    expect([p.start, p.end]).toEqual(['2023-09', '2025-12']);
  });

  it('only lists projects that exist on experience entries', () => {
    const ids = new Set(projectFiles.map((f) => f.replace(/\.yaml$/, '')));
    for (const f of readdirSync(join(root, 'experience')).filter((x) => x.endsWith('.yaml'))) {
      for (const id of parse(readFileSync(join(root, 'experience', f), 'utf8')).projects ?? []) {
        expect(ids.has(id), `${f} → ${id}`).toBe(true);
      }
    }
  });
});
