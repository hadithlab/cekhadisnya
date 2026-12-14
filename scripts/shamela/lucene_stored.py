#!/usr/bin/env python3
"""Pembaca minimal "stored fields" indeks Lucene 9/10 (Lucene90StoredFieldsFormat, mode BEST_COMPRESSION).

Hanya pustaka standar Python. Membaca segmen biasa (.fdt/.fdm) maupun gabungan (.cfs/.cfe).
Dipakai untuk mengambil teks halaman kitab dari indeks Maktabah Syamilah 4 (folder store/page).
"""
import os, sys, struct, zlib, glob, json

CODEC_MAGIC = 0x3FD76C17


class Buf:
    def __init__(self, data, pos=0, end=None):
        self.d = data
        self.p = pos
        self.end = len(data) if end is None else end

    def byte(self):
        b = self.d[self.p]; self.p += 1; return b

    def bytes(self, n):
        b = self.d[self.p:self.p + n]; self.p += n; return bytes(b)

    def vint(self):
        b = self.byte(); v = b & 0x7F; s = 7
        while b & 0x80:
            b = self.byte(); v |= (b & 0x7F) << s; s += 7
        return v

    vlong = vint

    def zint(self):
        v = self.vint(); return (v >> 1) ^ -(v & 1)

    def le_int(self):
        v = struct.unpack_from('<i', self.d, self.p)[0]; self.p += 4; return v

    def le_long(self):
        v = struct.unpack_from('<q', self.d, self.p)[0]; self.p += 8; return v

    def le_short(self):
        v = struct.unpack_from('<H', self.d, self.p)[0]; self.p += 2; return v

    def be_int(self):
        v = struct.unpack_from('>I', self.d, self.p)[0]; self.p += 4; return v

    def string(self):
        n = self.vint(); return self.bytes(n).decode('utf-8', 'replace')

    def index_header(self):
        magic = self.be_int()
        if magic != CODEC_MAGIC:
            raise ValueError('bukan header Lucene: %x' % magic)
        codec = self.string(); version = self.be_int()
        self.bytes(16)                       # segment id
        suffix_len = self.byte(); self.bytes(suffix_len)
        return codec, version


# ---------- StoredFieldsInts ----------
def read_ints(b, count):
    if count == 1:
        return [b.vint()]
    bpv = b.byte()
    if bpv == 0:
        v = b.vint(); return [v] * count
    out = [0] * count
    k = 0
    if bpv == 8:
        while k <= count - 128:
            for i in range(16):
                l = b.le_long() & 0xFFFFFFFFFFFFFFFF
                for j in range(8):
                    out[k + j * 16 + i] = (l >> (56 - 8 * j)) & 0xFF
            k += 128
        while k < count:
            out[k] = b.byte(); k += 1
    elif bpv == 16:
        while k <= count - 128:
            for i in range(32):
                l = b.le_long() & 0xFFFFFFFFFFFFFFFF
                for j in range(4):
                    out[k + j * 32 + i] = (l >> (48 - 16 * j)) & 0xFFFF
            k += 128
        while k < count:
            out[k] = b.le_short(); k += 1
    elif bpv == 32:
        while k <= count - 128:
            for i in range(64):
                l = b.le_long() & 0xFFFFFFFFFFFFFFFF
                out[k + i] = (l >> 32) & 0xFFFFFFFF
                out[k + 64 + i] = l & 0xFFFFFFFF
            k += 128
        while k < count:
            out[k] = b.le_int() & 0xFFFFFFFF; k += 1
    else:
        raise ValueError('bitsPerValue tak dikenal: %d' % bpv)
    return out


# ---------- DeflateWithPresetDict ----------
def deflate_decompress(b, original_length):
    dict_len = b.vint(); block_len = b.vint()
    n = b.vint()
    if n:
        dct = zlib.decompress(b.bytes(n), -15)
    else:
        dct = b''
    if len(dct) != dict_len:
        raise ValueError('kamus %d != %d' % (len(dct), dict_len))
    out = [dct]
    got = dict_len
    while got < original_length:
        n = b.vint()
        if n == 0:
            break
        d = zlib.decompressobj(-15, zdict=dct) if dict_len else zlib.decompressobj(-15)
        blk = d.decompress(b.bytes(n)) + d.flush()
        out.append(blk); got += len(blk)
    data = b''.join(out)
    if len(data) != original_length:
        raise ValueError('panjang %d != %d' % (len(data), original_length))
    return data


def read_tlong(b):
    header = b.byte()
    bits = header & 0x1F
    if header & 0x20:
        bits |= b.vlong() << 5
    l = (bits >> 1) ^ -(bits & 1)
    enc = header & 0xC0
    if enc == 0xC0: l *= 86400000
    elif enc == 0x80: l *= 3600000
    elif enc == 0x40: l *= 1000
    return l


def decode_doc(raw, nfields):
    b = Buf(raw); fields = []
    for _ in range(nfields):
        info = b.vlong(); num = info >> 3; t = info & 7
        if t == 0: v = b.string()
        elif t == 1: v = b.bytes(b.vint())
        elif t == 2: v = b.zint()
        elif t == 3: v = struct.unpack('<f', b.bytes(4))[0]   # disederhanakan; jarang dipakai
        elif t == 4: v = read_tlong(b)
        elif t == 5: v = struct.unpack('<d', b.bytes(8))[0]
        else: raise ValueError('tipe field %d' % t)
        fields.append((num, v))
    return fields


def iter_fdt(data, start, end, chunk_size, want=None):
    """Iterasi (docId, fields) dari berkas .fdt (data[start:end]). want(fields)->bool untuk menyaring awal."""
    b = Buf(data, start, end)
    b.index_header()
    stop = end - 16                      # footer
    while b.p < stop:
        doc_base = b.vint()
        token = b.vint()
        ndocs = token >> 2
        sliced = token & 1
        nstored = read_ints(b, ndocs)
        lengths = read_ints(b, ndocs)
        total = sum(lengths)
        if sliced:
            parts = []; done = 0
            while done < total:
                part = min(chunk_size, total - done)
                parts.append(deflate_decompress(b, part)); done += part
            raw = b''.join(parts)
        else:
            raw = deflate_decompress(b, total) if total else b''
        off = 0
        for i in range(ndocs):
            doc = raw[off:off + lengths[i]]; off += lengths[i]
            yield doc_base + i, nstored[i], doc


def segment_files(store_dir):
    """Daftar segmen: (nama, bytes_berkas, {ext: (start, end)})."""
    segs = []
    for si in sorted(glob.glob(os.path.join(store_dir, '_*.si'))):
        name = os.path.basename(si)[:-3]
        cfe = os.path.join(store_dir, name + '.cfe')
        if os.path.exists(cfe):
            eb = Buf(open(cfe, 'rb').read()); eb.index_header()
            n = eb.vint(); entries = {}
            for _ in range(n):
                fid = eb.string(); off = eb.le_long(); ln = eb.le_long()
                entries[fid] = (off, off + ln)
            segs.append((name, os.path.join(store_dir, name + '.cfs'), entries))
        else:
            segs.append((name, None, {'.fdt': os.path.join(store_dir, name + '.fdt'), '.fdm': os.path.join(store_dir, name + '.fdm')}))
    return segs


def open_segment(seg):
    """Kembalikan (data_fdt, start, end, chunk_size). Memakai mmap agar hemat memori."""
    import mmap
    name, cfs, entries = seg
    if cfs:
        f = open(cfs, 'rb'); mm = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
        fdm_s, fdm_e = entries['.fdm']; fdt_s, fdt_e = entries['.fdt']
        mb = Buf(mm, fdm_s, fdm_e); mb.index_header(); chunk = mb.vint()
        return mm, fdt_s, fdt_e, chunk
    fdm = open(entries['.fdm'], 'rb').read(); mb = Buf(fdm); mb.index_header(); chunk = mb.vint()
    f = open(entries['.fdt'], 'rb'); mm = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
    return mm, 0, len(mm), chunk


if __name__ == '__main__':
    # mode uji: cetak beberapa dokumen pertama tiap segmen
    store = sys.argv[1]
    for seg in segment_files(store):
        mm, s, e, chunk = open_segment(seg)
        print('==', seg[0], 'chunk', chunk, file=sys.stderr)
        for i, (doc, nf, raw) in enumerate(iter_fdt(mm, s, e, chunk)):
            fields = decode_doc(raw, nf)
            print(doc, [(n, (v[:80] if isinstance(v, str) else v)) for n, v in fields])
            if i >= 3: break
