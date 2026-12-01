# Story graph hierarchy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the About story graph show three levels (me → five areas → work), each work grouped under its own area.

**Architecture:**
- Work nodes get an `area` field.
- The validator enforces that every work has an area and an explained line to it.
- `layout.ts` replaces the force simulation with a geometric sector layout. It also exports `linkTier` and `areaBands`.
- The component draws the orbits, bands and tiered lines.

**Tech Stack:** Astro 7, TypeScript, Zod, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-graph-hierarchy-design.md`

## Global Constraints

- **Every line has a why in en and ko.** No line without one.
- **Descriptions:** en matches `^[A-Z][a-z]+ing\b[^.]*\.$`, and ko ends in `일.`
- **Labels never overlap and never leave the picture,** in wide/narrow × en/ko (estimate in `labelBoxes`).
- **Never show the GAD paper's venue or review status.** No years in `sub`.
- **Commits:**
  - Author: `78074242+DiuDiuus@users.noreply.github.com`
  - Trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  - No push without Jiwoo's go-ahead.

## Review Focus

1. **An area with no work yet:** its dot must not sit on a neighbour's dot.
2. **A work whose area line is missing:** the build must fail, not draw a work hanging free.
3. **Dragging on wide screens:** area labels must stay centred above or below their dot while moving.
4. **Hovering a dashed line's ends:** it must still turn rose and solid enough to see (`is-hot`).
5. **Korean labels on narrow:** they must not touch the centre circle.

---

### Task 1: Areas in the data, validator and layout

**Files:**
- Modify:
  - `src/content/schemas.ts`
  - `src/lib/graph/validate.ts`
  - `src/lib/graph/layout.ts`
  - `src/content/graph.yaml`
- Test:
  - `tests/unit/graph-validate.test.ts`
  - `tests/unit/graph-layout.test.ts`
  - `tests/unit/graph-live.test.ts`

**Interfaces:**
- **Produces:**
  - `NodeType = 'theme' | 'work'`.
  - `GraphNode.area?: string`; `seed` is removed.
  - `linkTier(from: string, to: string, g: GraphData): 'me' | 'area' | 'across'`.
  - `areaBands(g: GraphData, p: LayoutPreset): { id: string; points: [number, number][] }[]`.
  - `LayoutPreset` loses `labelMode`.
  - `DOT = { me: 44, theme: 9, work: 5.5 }`.
  - `FONT = { theme 15/600, work 13/500, sub 11/400 }`.

- [ ] **Step 1: Write the failing validator tests.**
  - The fixture's work gets `area: 'a'` and loses `seed`.
  - New tests:
    - `reports a work without an area` (message contains `w` and `area`).
    - `reports an area that is not an area dot` (area `w2` or `ghost`).
    - `reports a work with no line to its area` (remove `a → w`; message contains `w` and `a`).
  - Site graph counts: `[15, 24, 4]`.
  - Areas in order: `['finrisk','gad','energy','syn','text']`.
- [ ] **Step 2: Write the failing layout tests.**
  - `puts each work right outside its own area`: the nearest area by ellipse angle is its own.
  - `keeps areas on the inner ring and work on the outer ring`: normalised radius within 0.01 of 1.
  - `gives an area with no work its own slot`: in a fixture, the area angles differ by at least one slot.
  - `sorts lines into three kinds`: site graph gives me 5, area 10, across 9.
  - `draws one band per area that covers exactly its own work`.
  - Narrow test renamed: `shows only area names on narrow screens`.
  - Live test drags `curtail` instead of `sizebias`.
- [ ] **Step 3: Run and watch them fail.**
  - Run: `npx vitest run tests/unit/graph-validate.test.ts tests/unit/graph-layout.test.ts tests/unit/graph-live.test.ts`
  - Expected: FAIL. The new tests fail (missing exports / problems not reported), and the counts fail.
- [ ] **Step 4: Implement.**
  - Schema: `area` optional; `seed` removed; type enum `theme|work`.
  - Validator rules as tested.
  - `layout.ts`: geometric sector layout as in the spec. No d3-force. Areas use `'center'` labels and work `'outer'`.
  - `graph.yaml`: the spec's nodes, 24 lines, 4 stories, and the header comment updated.
- [ ] **Step 5: Run `npm test` and expect it all to pass.**
- [ ] **Step 6: Commit.** `feat: story graph in three levels — five areas, each work under its own`

### Task 2: Draw the levels

**Files:**
- Modify:
  - `src/components/StoryGraph.astro`
  - `src/styles/global.css`
  - `src/i18n/ui.ts`
  - `src/scripts/story-graph.ts`
- Test: `tests/dist/site.test.ts`

**Interfaces:**
- **Consumes:** `linkTier`, `areaBands`, `DOT` and `FONT` from Task 1.

- [ ] **Step 1: Write the failing dist tests.**
  - Per svg:
    - 16 `sg-node`.
    - 24 `<line class="sg-link`.
    - Classes `sg-to-me` ×5, `sg-to-area` ×10, `sg-across` ×9.
    - 2 `<ellipse class="sg-orbit"`.
    - 5 `<polyline class="sg-band"`.
  - The legend has no `sg-key-interest`, and has a dashed `sg-key-across` line.
  - CSS: `.sg-across` has `stroke-dasharray`.
- [ ] **Step 2: Run `npm run test:dist`.** Expected: FAIL on the counts and classes above.
- [ ] **Step 3: Implement.**
  - Component: orbits → bands → lines with tier class → nodes.
  - CSS:
    - Tier colours `#5b6177`/1.7, `#a9a296`/1.1, `#c3bcb0`/1 dashed 3 4.
    - Orbit `#d3ccc0` dashed 2 5.
    - Band `#ece6dc` width 13, round caps.
    - Area 15/600, work 13/500 in `--fg-2`, sub 11.
    - No `.sg-interest` rules.
  - i18n: `legendArea` replaces `legendKeyword`, `legendAcross` is added, and `legendInterest` is removed (en and ko).
  - Script: while dragging, area labels use `'center'` and work labels `'outer'`.
- [ ] **Step 4: Run `npm test && npm run test:dist`.** Expect it all to pass.
- [ ] **Step 5: Check the page in the browser** (wide 1280 and phone 390, en and ko): no clipped or overlapping labels.
- [ ] **Step 6: Commit.** `feat: draw the story graph's levels — orbits, area bands and three kinds of line`
