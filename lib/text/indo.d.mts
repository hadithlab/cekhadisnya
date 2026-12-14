export function idStem(w: string): string;
export function idQueryTokens(text: string): { n: string; w: number; orig: string }[];
export function idDocTokens(text: string): { words: string[]; toks: { n: string; w: number }[] };
export function normalizeIndo(text: string): string;
export function scoreIndo(uq: string[], idf: (n: string) => number, textId: string): null | { score: number; wStart: number; wEnd: number; hitWords: number[]; missing: string[] };
