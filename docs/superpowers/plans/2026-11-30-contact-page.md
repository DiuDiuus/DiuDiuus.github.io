# Contact Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Contact tab (EN `/contact/`, KO `/ko/contact/`) whose rose-shadow card form sends visitors' messages to the owner's inbox through Formspree.

**Architecture:** `contact` becomes a sixth `Tab`, so the header menu, hreflang links and language switch pick it up for free. A pure helper `sendContact()` in `src/lib/contact.ts` does the POST and is unit-tested with a fake `fetch`; `ContactForm.astro` renders a form that works without JS (plain POST to Formspree) and is enhanced by a bundled `<script>` that calls `sendContact()` and swaps in the sent / failed copy carried on `data-*` attributes.

**Tech Stack:** Astro 7.4 (static, GitHub Pages), TypeScript, Vitest (`tests/unit`, `tests/dist`), lightningcss.

**Spec:** `docs/superpowers/specs/2026-11-30-contact-page-design.md` (mockup: `docs/superpowers/mockups/2026-11-30-contact-cards.html`, option B)

## Global Constraints

- Form endpoint: `https://formspree.io/f/xeagbqrp`, method `POST`.
- Mail subject (hidden `_subject`): `New message from diudiuus.github.io`.
- Honeypot field name: `_gotcha`. Fields: `name`, `email` (type `email`), `message`; all `required`; visible `<label for>` on each.
- Page title is `Contact` in both languages; KO menu label is `Contact` too (existing rule: menu and page titles stay English on Korean pages).
- All copy exactly as spec §5 (table). `{email}` is the only placeholder.
- No plain email address, no phone number in any built file (existing `privacy` test must stay green).
- Card: background `#fffdf9`, `1px solid var(--fg)` border, `border-radius: 4px`, `box-shadow: 8px 8px 0 var(--rose)`; phone (≤767px) `6px 6px 0`. No horizontal scroll at 320px.
- No big headline type: `h1.page-title` (32px) as on other tabs. No new animation; reduced-motion rules unchanged.
- Text containing `…` must never sit directly before a closing tag in built HTML (existing test bans `…</`): keep `Sending…` in a `data-` attribute only.
- Commits use the repo's configured noreply author; end messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A visitor types an email such as `<img src=x onerror=alert(1)>@a.b` (browser validation bypassed): the "I'll reply to {email}." line must show it as text, never as HTML. → Task 2 test: the built contact script never uses `innerHTML`/`insertAdjacentHTML`.
2. Send pressed twice, or Enter held: only one message goes out. → Task 2 test: the built script sets `disabled` on the submit button.
3. Formspree refuses (422 validation, 403 unconfirmed form, offline): the visitor sees the failure line, and what they typed stays in the form. → Task 1 tests (`failed` for 422/403/throw); Task 2 test: the failed path does not call `reset()`.
4. 320px-wide phone: the 6px shadow must not push the page sideways. → Task 2 test: phone CSS gives the card `margin-right` ≥ its shadow offset.
5. JS disabled or the script fails to load: the form still posts straight to Formspree. → Task 2 test: `action` and `method` are on the `<form>` element itself.

---

### Task 1: Contact tab, copy, and the send helper

**Files:**
- Modify: `src/i18n/utils.ts` (`Tab`, `TABS`)
- Modify: `src/i18n/ui.ts` (en + ko keys)
- Create: `src/lib/contact.ts`
- Test: `tests/unit/contact.test.ts`, `tests/unit/i18n.test.ts`

**Interfaces:**
- Produces:
  - `type Tab = 'about' | 'projects' | 'research' | 'experience' | 'beyond' | 'contact'`; `TABS` ends with `'contact'`.
  - ui keys (en / ko): `nav.contact` (`Contact` / `Contact`), `contactSub`, `otherWays`, `otherWaysNote`, `sendMessage`, `formName`, `formEmail`, `formMessage`, `phName`, `phEmail`, `phMessage`, `send`, `sending`, `onlyForReply`, `sentTitle`, `sentReply` (contains `{email}`), `sendFailed` — values verbatim from spec §5 (`sentTitle` = `Sent — thank you.` / `보냈어요. 고마워요!`; `sentReply` = `I'll reply to {email}.` / `{email}로 답장할게요.`).
  - `src/lib/contact.ts`: `export const FORMSPREE_ENDPOINT = 'https://formspree.io/f/xeagbqrp'`, `export const CONTACT_SUBJECT = 'New message from diudiuus.github.io'`, `export type SendResult = 'sent' | 'failed'`, `export async function sendContact(endpoint: string, data: FormData, fetchImpl: typeof fetch = fetch): Promise<SendResult>`.

- [ ] **Step 1: Write the failing tests**

`tests/unit/contact.test.ts`:
```ts
it('posts the form to Formspree asking for JSON and reports sent on 2xx', async () => {
  const calls: [string, RequestInit][] = [];
  const fake = (async (url: string, init: RequestInit) => { calls.push([url, init]); return new Response('{"ok":true}', { status: 200 }); }) as typeof fetch;
  const data = new FormData(); data.set('email', 'a@b.co');
  expect(await sendContact(FORMSPREE_ENDPOINT, data, fake)).toBe('sent');
  expect(calls[0][0]).toBe('https://formspree.io/f/xeagbqrp');
  expect(calls[0][1].method).toBe('POST');
  expect(new Headers(calls[0][1].headers).get('Accept')).toBe('application/json');
  expect(calls[0][1].body).toBe(data);
});
it.each([422, 403, 500])('reports failed on HTTP %i', async (status) => { /* fake returns new Response('{}', { status }) → 'failed' */ });
it('reports failed when the network throws', async () => { /* fake throws new TypeError('offline') → 'failed' */ });
it('pins the mail subject', () => expect(CONTACT_SUBJECT).toBe('New message from diudiuus.github.io'));
```
`tests/unit/i18n.test.ts` (in `paths`): `tabPath('contact','en')` → `/contact/`, `tabPath('contact','ko')` → `/ko/contact/`, `switchLangPath('/ko/contact/','en')` → `/contact/`, `TABS.at(-1)` → `'contact'`; new `describe('contact copy')`: `t('ko','nav.contact')` → `Contact`; for both langs `t(lang,'sentReply')` contains `{email}` exactly once; `t('en','sending')` → `Sending…`.

- [ ] **Step 2: Run, expect failure**

Run: `npx vitest run tests/unit/contact.test.ts tests/unit/i18n.test.ts`
Expected: FAIL — cannot resolve `src/lib/contact`; `'contact'` not assignable to `Tab` / key missing.

- [ ] **Step 3: Implement** the `Tab`/`TABS` change, the ui keys (en object; ko object typed `Record<UiKey,string>` so a missing key fails the type check), and `sendContact` (POST, `headers: { Accept: 'application/json' }`, `body: data`; `res.ok ? 'sent' : 'failed'`; any throw → `'failed'`).

- [ ] **Step 4: Run, expect pass**

Run: `npm test`
Expected: all unit tests pass (previous 54 + new).

- [ ] **Step 5: Commit** — `feat: contact tab, copy and Formspree send helper`

---

### Task 2: The Contact page (both languages), form card, styles, README

**Files:**
- Create: `src/components/ContactForm.astro`, `src/views/ContactView.astro`, `src/pages/contact.astro`, `src/pages/ko/contact.astro`
- Modify: `src/styles/global.css` (new "Contact" block + phone rules), `src/layouts/SiteLayout.astro` (reveal targets: add `.contact-card`), `README.md` (new section `## 연락 폼 (Formspree)` before `## 로컬에서 보기 · 검사하기`)
- Test: `tests/dist/site.test.ts`

**Interfaces:**
- Consumes: Task 1's `Tab 'contact'`, ui keys, `FORMSPREE_ENDPOINT`, `CONTACT_SUBJECT`, `sendContact`; existing `EmailLink` (`code`, `lang`), `encodeEmail`, `SiteLayout` (`lang`, `tab`, `title`).
- Produces: pages `dist/contact/index.html`, `dist/ko/contact/index.html`.

Markup (decided here, classes are the builder's otherwise):
- `ContactView`: `SiteLayout tab="contact" title={t(lang,'nav.contact')}` → `h1.page-title` `Contact` → `p.page-sub` → `div.contact-cols` holding, in this order, `section.other-ways` (`.label` with `otherWays`, `p` with `otherWaysNote`, `EmailLink` + the CV `a.btn` exactly as in `SiteFooter`) and `ContactForm`.
- `ContactForm`: `div.contact-card` > `.label` (`sendMessage`) + `<form class="contact-form" action={FORMSPREE_ENDPOINT} method="POST" data-sending data-send data-sent data-reply>`; inputs `id="cf-name|cf-email|cf-message"` with `autocomplete="name|email|off"`, `required`, placeholders `phName/phEmail/phMessage`; `<input type="hidden" name="_subject" value={CONTACT_SUBJECT}>`; honeypot `<label class="hp" aria-hidden="true">` wrapping `<input name="_gotcha" tabindex="-1" autocomplete="off">` (off-screen, not `display:none`); `button.btn.btn-cv[type=submit]` + `span.form-note` (`onlyForReply`); `p.form-status[role=status][aria-live=polite]` (empty); a failure block `div.form-failed[hidden]` with `sendFailed` + `EmailLink`.
- Script: on `submit` → `preventDefault`, button `disabled` + text from `data-sending`; `await sendContact(form.action, new FormData(form))`; `sent` → hide the form, write `data-sent` + `data-reply` with `{email}` replaced, **via `textContent` only**, into `.form-status`; `failed` → un-hide `.form-failed`, re-enable the button with `data-send` text, keep the fields.

- [ ] **Step 1: Write the failing dist tests** — new `describe('Contact')` in `tests/dist/site.test.ts`:
```ts
const pages = [['contact/index.html', 'en'], ['ko/contact/index.html', 'ko']] as const;
it('builds Contact in both languages with the English title', () => {
  for (const [p] of pages) expect(read(p), p).toContain('<h1 class="page-title">Contact</h1>');
  expect(decode(read('ko/contact/index.html'))).toContain('채용, 협업, 질문 모두 좋아요. 메시지는 제 메일로 바로 와요.');
});
it('puts Contact last in every menu and marks it current on its page', () => {
  expect(read('index.html')).toMatch(/href="\/contact\/"[^>]*>\s*Contact/);
  expect(read('ko/projects/index.html')).toMatch(/href="\/ko\/contact\/"[^>]*>\s*Contact/);
  expect(read('contact/index.html')).toMatch(/href="\/contact\/" aria-current="page"[^>]*>\s*Contact\s*<span class="nav-indicator"/);
});
it('posts to Formspree without JS', () => {   // Review Focus 5
  for (const [p] of pages) expect(read(p), p).toMatch(/<form[^>]*action="https:\/\/formspree\.io\/f\/xeagbqrp"[^>]*method="POST"/);
});
it('has three required, labelled fields, a subject and an off-screen honeypot', () => {
  for (const [p] of pages) { const h = read(p);
    for (const id of ['cf-name', 'cf-email', 'cf-message']) { expect(h, `${p} ${id}`).toContain(`for="${id}"`); expect(h).toMatch(new RegExp(`id="${id}"[^>]*required|required[^>]*id="${id}"`)); }
    expect(h).toMatch(/type="email"[^>]*name="email"|name="email"[^>]*type="email"/);
    expect(h).toContain('name="_subject" value="New message from diudiuus.github.io"');
    expect(h).toMatch(/class="hp"[^>]*aria-hidden="true"/); expect(h).toMatch(/name="_gotcha"[^>]*tabindex="-1"|tabindex="-1"[^>]*name="_gotcha"/);
    expect(h).toMatch(/role="status"/); }
  expect(allCss()).toMatch(/\.hp\{[^}]*position:absolute/);
});
it('carries the sent and failed copy', () => {
  expect(decode(read('contact/index.html'))).toContain("I'll reply to {email}.");
  expect(decode(read('ko/contact/index.html'))).toContain('{email}로 답장할게요.');
});
it('enhances safely: text only, one send at a time, keeps text on failure', () => {   // Review Focus 1–3
  const js = walk(dist).filter((f) => f.endsWith('.js')).map((f) => readFileSync(f, 'utf8')).find((s) => s.includes('formspree') || s.includes('data-reply') || s.includes('_gotcha') || s.includes('sending'));
  // the builder points this at the chunk that holds the contact script (fallback: the inline module in contact/index.html)
  expect(js).toBeTruthy(); expect(js).not.toMatch(/innerHTML|insertAdjacentHTML/); expect(js).toContain('disabled'); expect(js).not.toMatch(/\.reset\(\)/);
});
it('draws the rose-shadow card, single column and smaller shadow on phones', () => {   // Review Focus 4
  const css = allCss();
  expect(css).toMatch(/\.contact-card\{[^}]*box-shadow:8px 8px 0 var\(--rose\)/);
  expect(css).toMatch(/\.contact-card\{[^}]*border:1px solid var\(--fg\)/);
  const phone = phoneCss(css);
  expect(phone).toMatch(/\.contact-cols\{[^}]*grid-template-columns:(1fr|minmax\(0,\s?1fr\))/);
  expect(phone).toMatch(/\.contact-card\{[^}]*box-shadow:6px 6px 0/);
  expect(phone).toMatch(/\.contact-card\{[^}]*margin-right:(6|[7-9]|\d\d)px/);
});
```
Also update `keeps the menu and page titles in English on Korean pages`: add `['ko/contact/index.html', 'Contact']` to `tabs` and `'Contact'` to the label list.

- [ ] **Step 2: Run, expect failure**

Run: `npm run test:dist`
Expected: FAIL — `dist/contact/index.html` missing (ENOENT) and menu regexes unmatched.

- [ ] **Step 3: Implement** the four files, CSS and reveal target as specified above. CSS values: `.contact-cols` = `grid-template-columns: minmax(200px, 300px) 1fr; gap: 6px 32px; margin-top: 28px; align-items: start` (same as `.item`); card padding `22px 24px`; card `.label` has no rule and `margin-top: 0`; name+email in a 2-column row (`gap: 12px`), stacked on phones; inputs `1px solid var(--chip-line)`, `border-radius: 6px`, background `#fff`, `font: inherit` at 14px, height ~38px, textarea ~6 rows; focus uses the global ink ring; `.form-note`/`.form-status` 12–13.5px `var(--muted)`/`var(--fg-2)`. README section (Korean, ~6 lines): messages arrive at the Formspree account's email and stay 30 days in the Formspree dashboard; free plan 50/month with warning mails; to change the form, edit `FORMSPREE_ENDPOINT` in `src/lib/contact.ts`.

- [ ] **Step 4: Run, expect pass**

Run: `npm test && npm run test:dist`
Expected: all unit and dist tests pass (previous 51 dist + new).

- [ ] **Step 5: Browser check** with `astro-preview` (`.claude/launch.json`): `/contact/` at desktop and 320px, `/ko/contact/`; no horizontal scroll; tab order Email → CV → Name → Email → Message → Send; with JS, submit is **not** pressed (a real submit mails the owner — only with the owner's OK).

- [ ] **Step 6: Commit** — `feat: Contact page with Formspree form (card B)`
