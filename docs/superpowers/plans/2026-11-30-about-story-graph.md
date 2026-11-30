# About Story Graph Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace About's Featured list with an interactive "How it connects" network graph (me at the centre, research keywords, work and papers, with a reason on every line). Also add the TRACE and AI data-center curtailment papers to Research, and make Tesser "AI Researcher".

**Architecture:**
- The graph data lives in one YAML entry (`src/content/graph.yaml`, collection `graph`, entry `main`). It is checked by a pure validator.
- A pure, deterministic d3-force layout runs **at build time** in Node, for two presets (WIDE 980×540 and NARROW for ≤1023px).
- `StoryGraph.astro` server-renders both SVGs, the story chips, the info strip and a plain-text story list. A small bundled script then adds hover, tap, keyboard and story highlighting. Dragging (d3-drag plus a live d3-force simulation) is added only on wide screens with a mouse when reduced motion is off.

**Tech Stack:** Astro 7.4 (static, GitHub Pages), TypeScript, d3-force / d3-selection / d3-drag (new deps), Vitest (`tests/unit`, `tests/dist`), lightningcss.

**Spec:** `docs/superpowers/specs/2026-11-30-about-story-graph-design.md`. Prototype: `docs/superpowers/mockups/2026-11-30-story-graph-prototype.html`. Its `nodes`, `links`, `stories`, `seed` angles and the ring/label rules are the starting data and layout.

## Global Constraints

- **Branch:** start from `main` after the Contact page is merged (`feat/about-graph`).
- **Commits:** use the repo's noreply author, and end each message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never commit `source-materials/` or the private Dropbox digest.
- **Copy rules:**
  - Node labels are English on both languages.
  - `sub`, `desc`, `why`, story names and the thread line are localized `{en, ko}`.
  - Every `desc` is one sentence starting with an -ing verb.
- **Never write:**
  - a status for the curtailment paper (no "submitted", "under review" or venue)
  - the GAD paper's venue or results (its node `sub` is exactly `Ph.D. research`)
  - the 2019 internship or the criminology M.A.
  - phone numbers or the plain email
  - a forbidden-word list inside the repo (the privacy check is allow-list based)
- **Look:**
  - Colours: `--fg` #1b2238, `--rose` #e895a8, `--muted` #686c7e, links #c4bfb6, paper #f7f4ef.
  - Me: r 36, "Jiwoo" / "Kim" in Fraunces 16px.
  - Theme dot: r 8, ink; label 14.5px 600.
  - Interest dot: r 8, rose.
  - Work dot: r 6.5, white with a 1.5px ink stroke; label 13.5px 500, sub 11.5px muted.
  - Hot line: rose, 2.2px. Dimmed: opacity .16.
  - Labels sit on the outer side of the dot with a 4px paper halo (`paint-order: stroke`).
- **No years** in the graph. No numbers, bars or link weights.
- **Breakpoint:** `≥1024px` shows WIDE; `≤1023px` shows NARROW (keyword and interest labels only; work nodes are dots). No drag on NARROW.
- **Reduced motion:** no drag and no CSS transitions. Tap and hover highlighting still work.
- **Script size:** the graph script is ≤ 40 KB gzipped. No CDN.
- **Keep the existing About intro, facts, photo and reveal script.** Skills and Languages move below the graph.
- Out of scope here: the CV PDF update (waits for the owner's LaTeX source) and the switch to diudiuus.com (waits for GitHub's DNS check).

## Review Focus

1. **Korean `sub` strings are longer than English** (e.g. "Greta · 연세대"): labels must not overlap in the KO page either. → Task 2: the overlap test runs for both languages' subs.
2. **Touch devices have no hover.** A tap selects; a tap on empty space or the same dot clears; a tap must never start a drag. → Task 3: drag is attached only under `(min-width: 1024px) and (hover: hover) and (prefers-reduced-motion: no-preference)`. Test that exact query string in the built script.
3. **Keyboard users:** Tab must reach every dot in story order, Enter/Space selects, Esc clears, and the ink focus ring shows. → Task 3: every `.sg-node` has `tabindex="0"`, `role="button"` and an `aria-label`. DOM order equals the story order list. Test both.
4. **No JavaScript:** the graph picture and all four stories stay readable. → Task 3: the built HTML holds both SVGs and an `<ol class="sg-stories">` with 4 items and every step's reason.
5. **A content typo:** a link to a missing node, a `link:` to a missing project or paper, or a story step with no line must fail the build, not render a broken graph. → Task 1: validator unit tests. Task 3: the view calls the validator and throws.

---

### Task 1: Graph data, validator, new papers, Tesser title

**Files:**
- Create: `src/content/graph.yaml`, `src/lib/graph/validate.ts`, `src/content/research/trace-2026.yaml`, `src/content/research/datacenter-curtailment.yaml`
- Modify: `src/content/schemas.ts` (add `graphSchema`; `researchSchema.venue` → `optional`), `src/content.config.ts` (collection `graph` via `file('src/content/graph.yaml')`), `src/views/ResearchView.astro` (meta shows `venue · year`, or `year` alone when there is no venue), `src/content/experience/tesser.yaml`
- Test: `tests/unit/graph-validate.test.ts`, `tests/unit/schemas.test.ts`, `tests/dist/site.test.ts`

**Interfaces:**
- Produces:
  - `graphSchema` → entry `main`:
    ```
    { thread: {en,ko?},
      nodes: Array<{ id, type: 'theme'|'work'|'interest', label, sub?: {en,ko?}, desc: {en,ko?}, seed: number /* degrees, 0 = right, clockwise */, link?: { collection: 'projects'|'research', id } }>,
      links: Array<{ from, to, why: {en,ko?} }>,
      stories: Array<{ name: {en,ko?}, path: string[] }> }
    ```
    The centre node `me` is implicit. It is valid only as `from`/`to`.
  - `src/lib/graph/validate.ts`:
    - `export type GraphData` (the parsed entry)
    - `export function validateGraph(g: GraphData, known: { projects: string[]; research: string[] }): string[]`. It returns human-readable problems, and `[]` when the data is valid.

- [ ] **Step 1: Write the failing tests.** In `graph-validate.test.ts`, build a tiny valid graph (2 themes, 1 work, 3 links, 1 story) and assert:
  - `validateGraph(valid, known)` → `[]`
  - a link to an unknown id → one problem containing that id
  - a duplicate node id → a problem
  - `link: {collection:'projects', id:'nope'}` → a problem
  - a story whose consecutive ids have no line between them → a problem naming both ids
  - a node id `me` in `nodes` → a problem (reserved)

  In `schemas.test.ts`: research without `venue` parses.

  In dist:
  - The Research page lists `Transaction-Aware Graph Aggregation for Explainable Ranking of Illicit Bitcoin Addresses` with `IEEE BigData 2026, GTA³ Workshop · 2026` and authors `Kim, J., & Im, J.`.
  - It lists `Size bias, cutoff crossover, and exact overshoot laws in the quantized curtailment of AI data centers` with meta exactly `2026` (no venue).
  - Neither the Research page nor any built file contains `ubmitted` or `nder review`.
  - `experience/index.html` contains `AI Researcher`, and `ko/experience/index.html` contains `AI 연구원`.
- [ ] **Step 2: Run, expect failure.** Run `npx vitest run tests/unit/graph-validate.test.ts tests/unit/schemas.test.ts`. Expected: FAIL (module missing; venue required).
- [ ] **Step 3: Implement:**
  - the schema, collection, validator and the two research YAMLs (`kind: paper`, `year: 2026`, `authors: "Kim, J., & Im, J."`, `links: []`, en titles as above, ko titles left empty so they fall back)
  - the ResearchView meta change
  - Tesser `en.role: AI Researcher`, `ko.role: AI 연구원`
  - `graph.yaml` filled from the prototype's 18 nodes (without `me`), 28 links and 4 stories, plus `thread`. Change `curtail`'s sub to `{en: AI data centers, ko: AI 데이터센터}`. Add `link`s: `synsys`→projects/synthetic-data-generation, `medical`→projects/medical-literature-recommendation, `semi`→projects/semiconductor-risk-index, `vews`→projects/financial-early-warning, `sensors`→research/sensors-2024-synthesis, `trace`→research/trace-2026, `curtail`→research/datacenter-curtailment. Write Korean drafts for every `sub`, `desc`, `why`, story name and `thread`, with the same one-sentence style.
- [ ] **Step 4: Run, expect pass.** Run `npm test && npm run test:dist`. Expected: all pass.
- [ ] **Step 5: Commit.** `feat: graph data and validator; TRACE and curtailment papers; Tesser is AI Researcher`

### Task 2: Deterministic build-time layout

**Files:**
- Create: `src/lib/graph/layout.ts`, `src/lib/graph/text-width.ts`
- Modify: `package.json` (deps `d3-force`, `d3-selection`, `d3-drag` and their `@types/*` dev deps)
- Test: `tests/unit/graph-layout.test.ts`

**Interfaces:**
- Consumes: `GraphData` (Task 1).
- Produces:
  - `export const WIDE: LayoutPreset = { width: 980, height: 540, rx: { theme: 175, work: 300 }, ry: { theme: 118, work: 212 }, workLabels: true }`
  - `export const NARROW: LayoutPreset = { width: 400, height: 640, … , workLabels: false }`. The builder tunes the numbers until the tests pass.
  - `export type Placed = { id; type: 'me'|'theme'|'work'|'interest'; x; y; anchor: 'start'|'middle'|'end'; dx; ky }`
  - `export function layoutGraph(g: GraphData, p: LayoutPreset): Placed[]`. It starts every node at its `seed` angle on its ellipse, runs 500 ticks of `forceLink(distance 110, strength .03)`, the elliptical ring force, `forceManyBody(-140, distanceMax 220)` and `forceCollide(me 52 / others 40)`, then clamps to the bounds and assigns label sides.
    - Label sides: |x−cx| ≤ 40 → middle (above if y < cy, else below); otherwise outer side, `dx` ±13.
    - The prototype has the exact numbers.
  - `export function labelBoxes(placed: Placed[], g: GraphData, p: LayoutPreset, lang: 'en'|'ko'): Box[]`. It uses `estimateTextWidth(text, px, weight)` from `text-width.ts`, a per-character width table for DM Sans plus 1em per Hangul syllable.
- [ ] **Step 1: Write the failing tests.**
  - Two calls on the same data give deep-equal output.
  - `me` is at (width/2, height/2).
  - For WIDE × {en, ko} and NARROW × {en, ko}, no two label+dot boxes overlap (2px tolerance) and every box is inside `[0,width]×[0,height]`.
  - NARROW boxes exist only for `theme`/`interest`/`me`.
- [ ] **Step 2: Run, expect failure.** Run `npx vitest run tests/unit/graph-layout.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement.** If a real-data overlap remains, fix it by changing `seed` angles in `graph.yaml`, never by loosening the test.
- [ ] **Step 4: Run, expect pass.** Run `npm test`.
- [ ] **Step 5: Commit.** `feat: deterministic story-graph layout for wide and narrow screens`

### Task 3: StoryGraph on About (markup, script, styles, docs)

**Files:**
- Create: `src/components/StoryGraph.astro`, `src/scripts/story-graph.ts`
- Modify:
  - `src/views/AboutView.astro`: remove Featured; add `<StoryGraph lang>`; Skills | Languages in `.about-below`
  - `src/i18n/ui.ts`: keys `howItConnects` ('How it connects' / 'How it connects'), `allProjects` ('All projects →' / '전체 프로젝트 →'), `followStory` ('Follow a story' / '이야기 따라가기'), `legendKeyword` ('keyword' / '키워드'), `legendWork` ('work · paper' / '일 · 논문'), `legendInterest` ('interest' / '관심사'), `connectedTo` ('Connected to' / '이어진 것'), `viewProject` ('View project →' / '프로젝트 보기 →'), `viewPaper` ('View paper →' / '논문 보기 →'), `graphHint` ('Hover or tap a dot to see how it connects.' / '점에 마우스를 올리거나 누르면 어떻게 이어지는지 보여요.'); remove `featured`/`seeAll` if unused
  - `src/styles/global.css`
  - `src/layouts/SiteLayout.astro`: in the reveal targets, replace `.featured-row` with `.story-graph`
  - `README.md`: new section `## 이야기 그래프 고치기`, which explains `src/content/graph.yaml` (nodes, lines, stories; build fails on broken references). Drop the `featured:` line.
- Delete: `src/components/FeaturedRow.astro`, the `featured()` helper and its use, and `featured:` from the project YAMLs and schema.
- Test: `tests/dist/site.test.ts`

**Interfaces:**
- Consumes: Tasks 1–2 (`validateGraph`, `layoutGraph`, `WIDE`, `NARROW`, `labelBoxes` not needed at runtime).
- Markup contract (tests rely on it):
  - `<section class="story-graph">` holds a `.label` with `howItConnects` and an `<a href={tabPath('projects',lang)}>` (`allProjects`).
  - Then `<svg class="sg-wide" viewBox="0 0 980 540" role="img" aria-label=…>` and `<svg class="sg-narrow" …>`.
  - Each SVG has 28 `<line class="sg-link" data-a data-b>` and 19 `<g class="sg-node" data-id tabindex="0" role="button" aria-label="{label}: {desc}">`, in story order.
  - `.sg-below` holds the story `<button class="chip" data-story>`s, the legend, and `<div class="sg-info" aria-live="polite">`, which contains the thread and the hint.
  - `<ol class="sg-stories">` holds the 4 stories and their steps with reasons (visible without JS; visually hidden once the script adds `.js-ready`).
  - `<script type="application/json" id="sg-data">` holds the per-language labels, subs, descs, whys, links and both layouts.
- Script behaviour (spec §5):
  - hover / tap / Enter / Space → focus a node: neighbours stay, the rest is `.dimmed`, the touching lines are `.hot`; `.sg-info` shows the label, sub, desc, a "Connected to" list and an optional `viewProject`/`viewPaper` link
  - Esc, a tap on the background or the same node again → clear
  - a chip → the story path and its steps; the same chip again → clear
  - all DOM text via `textContent`, never `innerHTML`
  - drag only under the Review Focus #2 query, with a live simulation (`alphaTarget .12`) seeded from the WIDE positions; `me` fixed

- [ ] **Step 1: Write the failing dist tests:**
  - In both About pages:
    - 2 SVGs
    - per SVG, 19 `class="sg-node"` and 28 `class="sg-link"`
    - 0 `featured-row`
    - the `All projects →` link (`/projects/`, `/ko/projects/`)
    - the Skills label comes after `class="story-graph"`
    - `<ol class="sg-stories">` with 4 `<li class="sg-story">`
    - the GAD node `aria-label` starts with `Graph anomaly detection:`
    - the `attrib` sub is exactly `Ph.D. research`
  - The KO page contains the Korean thread string from `graph.yaml`.
  - Node `data-id` order equals the order of first appearance in stories, followed by any remaining nodes.
  - CSS:
    - `.sg-narrow{display:none}` base
    - inside `@media (width<=1023px)`, `.sg-wide{display:none}` and `.sg-narrow{display:block}`
    - a `prefers-reduced-motion: reduce` block that zeroes the graph transitions
  - The JS chunk that contains `sg-data` is under 40 KB when gzipped (`zlib.gzipSync`), contains `(min-width: 1024px) and (hover: hover) and (prefers-reduced-motion: no-preference)`, and has no `innerHTML`.
  - Replace the old `lists three featured projects…` test.
- [ ] **Step 2: Run, expect failure.** Run `npm run test:dist`. Expected: FAIL (no `story-graph`).
- [ ] **Step 3: Implement** the component, script, CSS (prototype styles; `.about-below { display:grid; grid-template-columns:minmax(0,1fr) 300px; gap:48px }`, one column ≤767px), About and README changes, and the deletions.
- [ ] **Step 4: Run, expect pass.** Run `npm test && npm run test:dist`.
- [ ] **Step 5: Browser check** with `astro-preview`, EN and KO:
  - at 1440×900, 1100, 1024, 1023, 768, 375 and 320 px: no overlaps, no clipping and no horizontal scroll
  - hover, tap, drag (wide only), Tab/Enter/Esc, the story chips and the View links all work
  - with reduced motion emulated, there is no drag
- [ ] **Step 6: Commit.** `feat: About story graph replaces Featured`
