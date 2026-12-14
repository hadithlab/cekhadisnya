export const BOOKS: { code: string; sort?: number; legacy_sort?: number; src?: string; file?: string; name_id: string; short_name: string; name_ar: string; is_sahih?: boolean; translation_enabled?: boolean }[];
export function splitMergedWords(texts: string[]): { texts: string[]; fixed: number };
export const DATA_DIR: string;
export const PART_SIZE: number;
export function getJson(endpoint: string): Promise<any>;
export function loadIndex(): Promise<{ editions: any; info: any; at: number }>;
export function readLocalBook(code: string): any | null;
export function fetchRemoteBook(code: string): Promise<any>;
export function importBook(sql: any, code: string, index?: unknown, opts?: { part?: number }): Promise<{ code: string; rows: number; skipped: number; total: number; parts: number; part: number }>;
