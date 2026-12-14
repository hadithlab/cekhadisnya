export function normalizeArabic(s: string): string;
export function stripTakhrij(s: string): string;
export function isArabicText(s: string): boolean;
export function tokenizeArabic(text: string): { words: string[]; toks: { n: string; w: number }[] };
export interface ArabicQuery { qNorm: string; qToks: string[]; qTri: Set<string> }
export function prepareArabicQuery(raw: string, opts?: { strip?: boolean }): ArabicQuery;
export function scoreArabic(q: ArabicQuery, textAr: string): null | { score: number; wStart: number; wEnd: number; missing: string[]; variants: string[] };
export function arabicKeys(norm: string): string;
export function looseKey(t: string): string;
