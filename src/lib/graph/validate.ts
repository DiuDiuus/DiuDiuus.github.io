export type Loc = { en: string; ko?: string };
/** theme: a broad research area on the inner ring; work: a project or paper on the outer ring. */
export type NodeType = 'theme' | 'work';
export type GraphNode = {
  id: string;
  type: NodeType;
  label: string;
  sub?: Loc;
  desc: Loc;
  /** Work only: the id of the area (a theme) it belongs to. It is drawn just outside that area. */
  area?: string;
  link?: { collection: 'projects' | 'research'; id: string };
};
export type GraphLink = { from: string; to: string; why: Loc };
export type GraphStory = { name: Loc; path: string[] };
export type GraphData = { thread: Loc; nodes: GraphNode[]; links: GraphLink[]; stories: GraphStory[] };

/** The centre of the graph. It is never listed in `nodes`, only used as a line end. */
export const ME = 'me';

const pairKey = (a: string, b: string) => [a, b].sort().join('|');

/** Every problem in the graph data, in words. An empty list means the data is good. */
export function validateGraph(g: GraphData, known: { projects: string[]; research: string[] }): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const n of g.nodes) {
    if (n.id === ME) problems.push(`node id "${ME}" is reserved for the centre of the graph`);
    else if (ids.has(n.id)) problems.push(`duplicate node id "${n.id}"`);
    ids.add(n.id);
    if (n.link) {
      const pool = known[n.link.collection];
      if (!pool.includes(n.link.id)) {
        problems.push(`node "${n.id}" links to ${n.link.collection}/${n.link.id}, which the site does not have`);
      }
    }
  }
  const exists = (id: string) => id === ME || (ids.has(id) && id !== ME);
  const types = new Map(g.nodes.map((n) => [n.id, n.type]));
  const lines = new Set<string>();
  for (const l of g.links) {
    for (const end of [l.from, l.to]) {
      if (!exists(end)) problems.push(`line ${l.from} → ${l.to}: unknown node "${end}"`);
    }
    const key = pairKey(l.from, l.to);
    if (lines.has(key)) problems.push(`line ${l.from} → ${l.to} is listed twice`);
    lines.add(key);
  }
  for (const n of g.nodes) {
    if (n.type !== 'work') {
      if (n.area) problems.push(`node "${n.id}" is not work, so it cannot have an area`);
      continue;
    }
    if (!n.area) problems.push(`work "${n.id}" has no area`);
    else if (types.get(n.area) !== 'theme') problems.push(`work "${n.id}": its area "${n.area}" is not an area dot`);
    else if (!lines.has(pairKey(n.id, n.area))) problems.push(`work "${n.id}" has no line to its area "${n.area}"`);
  }
  for (const s of g.stories) {
    for (const id of s.path) if (!exists(id)) problems.push(`story "${s.name.en}": unknown node "${id}"`);
    for (let i = 1; i < s.path.length; i++) {
      if (!lines.has(pairKey(s.path[i - 1], s.path[i]))) {
        problems.push(`story "${s.name.en}": no line between "${s.path[i - 1]}" and "${s.path[i]}"`);
      }
    }
  }
  return problems;
}
