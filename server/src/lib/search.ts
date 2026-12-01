/**
 * Search-text helpers for Khmer.
 *
 * Khmer is written without spaces between words and is often typed with invisible
 * zero-width characters (ZWSP) as word hints, so the same name can be stored and typed
 * in several ways. People also type prices and barcodes with Khmer digits (០-៩).
 * These helpers make those variants compare equal. They are pure so they can be unit tested.
 */

const ZERO_WIDTH = /[\u200B-\u200D\u2060\uFEFF]/g;
const KHMER_DIGIT = /[\u17E0-\u17E9]/g;
const KHMER_LETTER = /[\u1780-\u17FF]/;

/** NFC, no zero-width characters, Khmer digits to ASCII, single spaces. */
export function normalizeSearchQuery(q: string): string {
  return q
    .normalize('NFC')
    .replace(ZERO_WIDTH, '')
    .replace(KHMER_DIGIT, (d) => String(d.charCodeAt(0) - 0x17e0))
    .replace(/\s+/g, ' ')
    .trim();
}

export const hasKhmer = (s: string): boolean => KHMER_LETTER.test(s);

/** Removes all whitespace, so "ទឹក ដោះគោ" and "ទឹកដោះគោ" match each other. */
export const compactSearch = (s: string): string => s.replace(/\s+/g, '');
