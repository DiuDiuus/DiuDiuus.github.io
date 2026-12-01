# Story graph hierarchy (short design)

Approved by Jiwoo on 2026-12-01 ("이대로 반영") from the B draft, version 5, artifact JUX4PdtUhC64cVHce4Q948.

## Why

The professor's feedback: in About → "How it connects", the levels (층위) should be visible. Today the eight keywords
are of mixed size (Size bias next to Graph anomaly detection) and every line looks the same, so nothing reads as a level.

## What changes

- **Three levels:** me → five areas → ten works and papers.
  - Areas: Financial risk, Graph anomaly detection, Energy systems, Synthetic data, Text mining.
  - Financial risk absorbs Early warning, Ranking for review and Financial crime. Size bias leaves the graph.
- **Every work has one area** (new `area` field). It sits directly outside its area, and a pale band groups the works of
  one area.
  - Illicit-address ranking → Graph anomaly detection.
  - Doubly structured synthesis → Energy systems.
- **Three kinds of line:**
  - me → area: dark and thicker.
  - area → its own work: lighter.
  - everything else: dashed, for links across areas.
- **Every line keeps a why. Lines without one are removed.**
  - New whys: me → Financial risk "what I care about / 늘 관심을 두는 문제" (moved from me → Financial crime), and
    Text mining → Rank-informed calibration "correcting text indices over time / 텍스트 지수를 시점에 맞게 바로잡음".
  - Removed: curtailment ↔ GAD, and every Size bias line.
  - All other whys are carried over from today's lines.
- **Phone:** only area names show, as today.

## Approaches

- **A, B and C were drafted.**
  - A: rings only.
  - B: sectors and bands.
  - C: a tree.
- **B was picked.** It keeps today's centred picture and adds visible grouping.
- **Areas were then reduced from eight mixed-size keywords to five broad ones** at Jiwoo's suggestion.

## Left to the builder (my calls, flagged to Jiwoo)

- **Financial risk description (new copy):** "Catching financial risk early, from failing banks to laundered Bitcoin." /
  "부실해질 은행부터 세탁된 비트코인까지, 금융 위험을 일찍 잡아내는 일."
- **Financial risk ↔ Illicit-address ranking keeps** "addresses ordered by risk / 위험 순서로 줄 세운 주소". This is the
  ranking why, not the money-laundering one, so that story 4 reads as a ranking story.
- **Stories:**
  1. Financial risk → graphs: finrisk, gad, attrib, trace.
  2. Synthetic data → the power grid: syn, synsys, sensors, energy, curtail.
  3. Text → fair measurement: unchanged.
  4. Early warning → risk ranking: vews, bank, finrisk, trace.
- **Legend:**
  - "area / 영역"
  - "work · paper / 일 · 논문"
  - a dashed line "across areas / 영역을 넘나드는 연결"
  - The interest dot and its key go: no interest dots remain.
- **Layout is now geometric, not a force simulation.**
  - Each work gets an equal slot (360° / number of works), starting at the left (-180°) and going clockwise.
  - Each area sits at the middle of its works' slots. An area with no work still gets one slot.
- **Sizes follow the draft:**
  - Dots: area 9, work 5.5.
  - Labels: area 15/600, work 13/500, sub 11.
  - Narrow inner ring: ry 200.
