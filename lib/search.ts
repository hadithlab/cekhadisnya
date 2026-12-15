import { sql } from './db';
import { prepareArabicQuery, scoreArabic, isArabicText, looseKey } from './text/arabic.mjs';
import { idQueryTokens, scoreIndo } from './text/indo.mjs';
import { HADITH_COLS, HADITH_FROM, toPublic, rankResults, type HadithRow } from './hadith';

export type Label = 'cocok' | 'mirip' | 'lemah';
const labelOf = (s: number): Label => (s >= 0.85 ? 'cocok' : s >= 0.6 ? 'mirip' : 'lemah');

export async function searchHadith(text: string, opts: { strip?: boolean; books?: string[] } = {}) {
  const raw = text.trim().slice(0, 2000);
  if (!raw) return { lang: 'ar' as const, results: [] };
  return isArabicText(raw) ? searchArabic(raw, opts) : searchIndonesian(raw, opts);
}

async function searchArabic(raw: string, opts: { strip?: boolean; books?: string[] }) {
  const q = prepareArabicQuery(raw, { strip: opts.strip !== false });
  if (!q.qToks.length) return { lang: 'ar' as const, results: [] };
  const books = opts.books?.length ? opts.books : null;
  let rows: HadithRow[] = [];
  const scored = new Map<string, ReturnType<typeof scoreArabic>>();
  const bookFilter = books ? 'and h.book = any($2)' : '';
  if (q.qToks.length <= 2) {
    // kueri sangat pendek: cari potongan persis
    rows = (await sql.unsafe(
      `select ${HADITH_COLS} from ${HADITH_FROM} where not h.hidden and h.text_norm like $1 ${bookFilter} limit 300`,
      books ? ['%' + q.qNorm + '%', books] : ['%' + q.qNorm + '%'],
    )) as unknown as HadithRow[];
  } else {
    // 1) indeks kata: jaring kandidat lewat kata-kata paling jarang di kueri
    const keys = [...new Set(q.qToks.map(looseKey))].filter((k) => /^[\u0621-\u064A]+$/.test(k)).slice(0, 40);
    const dfRows = await sql<{ k: string; df: number }[]>`
      select k, (select count(*)::int from hadiths where tsv_ar @@ to_tsquery('simple', k)) as df from unnest(${keys}::text[]) as k`;
    const present = dfRows.filter((r) => r.df > 0).sort((a, b) => a.df - b.df);
    if (present.length) {
      // kata yang muncul di lebih dari ±5% hadis (قال، الله، رسول…) tidak dipakai menjaring
      const pick = present.filter((r, i) => i < 2 || r.df < 1800).slice(0, 6).map((r) => r.k).join(' | ');
      const all = present.map((r) => r.k).join(' | ');
      rows = (await sql.unsafe(
        `select ${HADITH_COLS} from ${HADITH_FROM}
         where not h.hidden and h.tsv_ar @@ to_tsquery('simple', $1) ${books ? 'and h.book = any($3)' : ''}
         order by ts_rank(h.tsv_ar, to_tsquery('simple', $2), 0) desc limit 250`,
        books ? [pick, all, books] : [pick, all],
      )) as unknown as HadithRow[];
    }
    // 2) cadangan trigram untuk teks hasil OCR yang banyak salah huruf
    for (const r of rows) scored.set(r.id, scoreArabic(q, r.text_ar));
    const good = [...scored.values()].some((x) => (x?.score ?? 0) >= 0.6);
    if (!good) {
      try {
        const extra = (await sql.begin(async (tx) => {
          await tx`select set_config('pg_trgm.word_similarity_threshold', '0.5', true)`;
          await tx`select set_config('statement_timeout', '3000', true)`;
          return tx.unsafe(
            `select ${HADITH_COLS} from ${HADITH_FROM}
             where not h.hidden and $1 <% h.text_norm ${bookFilter}
             order by word_similarity($1, h.text_norm) desc limit 80`,
            books ? [q.qNorm, books] : [q.qNorm],
          );
        })) as unknown as HadithRow[];
        const seen = new Set(rows.map((r) => r.id));
        rows = rows.concat(extra.filter((r) => !seen.has(r.id)));
      } catch { /* batas waktu tercapai: pakai hasil indeks kata saja */ }
    }
  }
  const results = [];
  for (const r of rows) {
    const s = scored.has(r.id) ? scored.get(r.id) : scoreArabic(q, r.text_ar);
    if (!s || s.score < 0.4) continue;
    results.push({ ...toPublic(r), score: s.score, label: labelOf(s.score), wStart: s.wStart, wEnd: s.wEnd, missing: s.missing, variants: s.variants });
  }
  rankResults(results, rows);
  return { lang: 'ar' as const, query: q.qNorm, results: results.slice(0, books ? 200 : 80) };
}

let docCount: { n: number; at: number } | null = null;

async function searchIndonesian(raw: string, opts: { books?: string[] }) {
  const qt = idQueryTokens(raw);
  const uq = [...new Set(qt.map((t) => t.n))].filter((n) => /^[a-z]+$/.test(n)).slice(0, 20);
  if (!uq.length) return { lang: 'id' as const, results: [] };
  const qWords: Record<string, string> = {};
  qt.forEach((t) => { if (!qWords[t.n]) qWords[t.n] = t.orig; });

  if (!docCount || Date.now() - docCount.at > 600_000) {
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from hadiths where text_id_norm is not null and text_id_norm <> ''`;
    docCount = { n, at: Date.now() };
  }
  const dfRows = await sql<{ t: string; df: number }[]>`
    select t, (select count(*)::int from hadiths where tsv @@ to_tsquery('simple', t)) as df from unnest(${uq}::text[]) as t`;
  const df: Record<string, number> = Object.fromEntries(dfRows.map((r) => [r.t, r.df]));
  const N = docCount.n;
  const idf = (n: string) => Math.log(1 + N / (1 + (df[n] || 0)));
  // kata yang sangat umum tidak dipakai untuk menjaring kandidat, tetapi tetap dihitung di skor
  const rare = uq.filter((n) => (df[n] || 0) > 0).sort((a, b) => (df[a] || 0) - (df[b] || 0));
  if (!rare.length) return { lang: 'id' as const, qWords, results: [] };
  const pick = rare.filter((n, i) => i < 3 || (df[n] || 0) < N * 0.2);
  const tsq = pick.join(' | ');
  const books = opts.books?.length ? opts.books : null;
  const rows = (await sql.unsafe(
    `select ${HADITH_COLS} from ${HADITH_FROM}
     where not h.hidden and h.text_id is not null and (b.translation_enabled or h.id_checked)
       and h.tsv @@ to_tsquery('simple', $1) ${books ? 'and h.book = any($2)' : ''}
     order by ts_rank(h.tsv, to_tsquery('simple', $1)) desc limit 400`,
    books ? [tsq, books] : [tsq],
  )) as unknown as HadithRow[];
  const results = [];
  for (const r of rows) {
    const s = scoreIndo(uq, idf, r.text_id || '');
    if (!s || s.score < 0.4) continue;
    results.push({ ...toPublic(r), score: s.score, label: labelOf(s.score), wStart: s.wStart, wEnd: s.wEnd, hitWords: s.hitWords, missing: s.missing.map((m) => qWords[m] || m), variants: [] as string[] });
  }
  rankResults(results, rows);
  return { lang: 'id' as const, qWords, results: results.slice(0, books ? 200 : 80) };
}

export type SearchResponse = Awaited<ReturnType<typeof searchHadith>>;
