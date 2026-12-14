#!/usr/bin/env python3
"""Ambil semua halaman kitab tertentu dari indeks Syamilah (store/page) ke JSONL.
Pakai: python3 extract_books.py <store/page> <keluaran_dir> 25794 21795 [segmen...]"""
import sys, os, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lucene_stored import segment_files, open_segment, iter_fdt, decode_doc

store, outdir, *rest = sys.argv[1:]
books = [a for a in rest if a.isdigit()]
only = [a for a in rest if not a.isdigit()]
os.makedirs(outdir, exist_ok=True)
prefixes = [(b + '-').encode() for b in books]
for seg in segment_files(store):
    if only and seg[0] not in only:
        continue
    done = os.path.join(outdir, seg[0] + '.done')
    if os.path.exists(done):
        continue
    t = time.time(); n = hit = 0
    mm, s, e, chunk = open_segment(seg)
    out = {b: [] for b in books}
    for doc, nf, raw in iter_fdt(mm, s, e, chunk):
        n += 1
        head = raw[:24]
        for b, pfx in zip(books, prefixes):
            if pfx in head:
                fields = decode_doc(raw, nf)
                key = next((v for k, v in fields if isinstance(v, str) and v.startswith(b + '-')), None)
                if key is None:
                    continue
                out[b].append({'key': key, 'fields': [[k, v if not isinstance(v, bytes) else v.hex()] for k, v in fields]})
                hit += 1
    for b, rows in out.items():
        if rows:
            with open(os.path.join(outdir, f'{b}.{seg[0]}.jsonl'), 'w', encoding='utf-8') as f:
                for r in rows:
                    f.write(json.dumps(r, ensure_ascii=False) + '\n')
    open(done, 'w').write(f'{n} {hit} {time.time()-t:.1f}\n')
    print(seg[0], 'dokumen', n, 'cocok', hit, f'{time.time()-t:.1f}s', flush=True)
print('SELESAI', flush=True)
