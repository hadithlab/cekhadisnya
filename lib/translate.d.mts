export const TRANSLATE_PROMPT: string;
export const MAX_BATCH_CHARS: number;
export const MAX_BATCH_ITEMS: number;
export function makeBatches<T extends { no: number; ar: string }>(list: T[]): T[][];
export function translateBatch(items: { no: number; ar: string }[], opts: { key: string; model?: string; base?: string; retries?: number; signal?: AbortSignal }): Promise<Map<number, string>>;
