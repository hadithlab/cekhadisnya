export const BOOKS: { code: string; name_id: string; short_name: string; name_ar: string; is_sahih?: boolean; translation_enabled?: boolean }[];
export function getJson(endpoint: string): Promise<any>;
export function loadIndex(): Promise<{ editions: any; info: any; at: number }>;
export function importBook(sql: any, code: string, index?: { editions: any; info: any }): Promise<{ code: string; rows: number; skipped: number }>;
