// A rough width table for DM Sans (in em), used at build time where there is no browser to measure text.
// It leans a little wide on purpose: an overestimate leaves a gap, an underestimate lets labels touch.
const NARROW = new Set([...'iljtfr.,:;’\'!|()[]· ']);
const WIDE_LOWER = new Set([...'mw']);
const WIDE_UPPER = new Set([...'MW']);
const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힣]/;

function charEm(c: string): number {
  if (HANGUL.test(c)) return 0.98;
  if (NARROW.has(c)) return 0.3;
  if (WIDE_LOWER.has(c)) return 0.86;
  if (WIDE_UPPER.has(c)) return 0.95;
  if (c >= 'A' && c <= 'Z') return 0.66;
  if (c >= '0' && c <= '9') return 0.58;
  if (c === '-' || c === '–') return 0.42;
  if (c === '→' || c === '&') return 0.7;
  return 0.56;
}

/** Estimated rendered width in px of `text` set at `px` in DM Sans (or Pretendard for Hangul). */
export function estimateTextWidth(text: string, px: number, weight: number): number {
  const em = [...text].reduce((sum, c) => sum + charEm(c), 0);
  const bold = weight >= 600 ? 1.05 : 1;
  return em * px * bold * 1.04;
}
