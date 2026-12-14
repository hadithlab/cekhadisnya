-- Skema basis data cekhadisnya (PostgreSQL 14+)
-- Aman dijalankan berulang kali.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS books (
  code                TEXT PRIMARY KEY,            -- 'bukhari'
  name_id             TEXT NOT NULL,               -- 'Sahih al-Bukhari'
  short_name          TEXT NOT NULL,               -- 'al-Bukhari' (dipakai di rujukan "HR. ...")
  name_ar             TEXT NOT NULL DEFAULT '',
  sort_order          INT  NOT NULL DEFAULT 100,
  translation_enabled BOOLEAN NOT NULL DEFAULT TRUE, -- tampilkan & cari terjemahan Indonesia kitab ini
  source              TEXT NOT NULL DEFAULT 'hadith-api', -- 'hadith-api' | 'manual'
  is_sahih            BOOLEAN NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sections (
  book        TEXT NOT NULL REFERENCES books(code) ON DELETE CASCADE,
  section_no  INT  NOT NULL,
  name_en     TEXT NOT NULL DEFAULT '',
  name_id     TEXT,                                 -- nama bab Indonesia, diisi lewat dashboard
  PRIMARY KEY (book, section_no)
);

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('admin','editor')),
  password_hash TEXT NOT NULL,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  last_login    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hadiths (
  id            BIGSERIAL PRIMARY KEY,
  book          TEXT NOT NULL REFERENCES books(code) ON DELETE CASCADE,
  hadith_no     NUMERIC NOT NULL,                   -- hadithnumber dataset (bisa desimal)
  arabic_no     TEXT,                               -- arabicnumber, mis. '1907.01' (Fu'ad 'Abd al-Baqi untuk Muslim)
  section_no    INT,
  in_section_no INT,
  text_ar       TEXT NOT NULL,                      -- berharakat, untuk tampilan
  text_norm     TEXT NOT NULL,                      -- ternormalisasi, untuk pencarian Arab
  text_key      TEXT NOT NULL DEFAULT '',           -- kata ternormalisasi tanpa awalan/akhiran, untuk indeks kata
  text_id       TEXT,                               -- terjemahan Indonesia
  text_id_norm  TEXT,                               -- terjemahan ternormalisasi (tanpa nama perawi)
  id_checked    BOOLEAN NOT NULL DEFAULT FALSE,     -- terjemahan sudah diperiksa editor (tetap tampil walau kitabnya dinonaktifkan)
  id_machine    BOOLEAN NOT NULL DEFAULT FALSE,     -- terjemahan dibuat mesin (AI) dan belum disunting
  grades        JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{name, grade}]
  notes         TEXT,                               -- catatan editor (tidak tampil publik)
  status        TEXT NOT NULL DEFAULT 'imported' CHECK (status IN ('imported','edited','verified')),
  hidden        BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by    INT REFERENCES users(id) ON DELETE SET NULL,
  tsv_ar        TSVECTOR GENERATED ALWAYS AS (to_tsvector('simple', text_key)) STORED,
  tsv           TSVECTOR GENERATED ALWAYS AS (to_tsvector('simple', coalesce(text_id_norm, ''))) STORED,
  UNIQUE (book, hadith_no)
);

-- migrasi untuk basis data versi awal
ALTER TABLE hadiths ADD COLUMN IF NOT EXISTS text_key TEXT NOT NULL DEFAULT '';
ALTER TABLE hadiths ADD COLUMN IF NOT EXISTS id_machine BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE hadiths ADD COLUMN IF NOT EXISTS tsv_ar TSVECTOR GENERATED ALWAYS AS (to_tsvector('simple', text_key)) STORED;

CREATE INDEX IF NOT EXISTS hadiths_norm_trgm ON hadiths USING GIN (text_norm gin_trgm_ops);
CREATE INDEX IF NOT EXISTS hadiths_tsv ON hadiths USING GIN (tsv);
CREATE INDEX IF NOT EXISTS hadiths_tsv_ar ON hadiths USING GIN (tsv_ar);
CREATE INDEX IF NOT EXISTS hadiths_book_no ON hadiths (book, hadith_no);
CREATE INDEX IF NOT EXISTS hadiths_status ON hadiths (status);

CREATE TABLE IF NOT EXISTS hadith_revisions (
  id         BIGSERIAL PRIMARY KEY,
  hadith_id  BIGINT NOT NULL REFERENCES hadiths(id) ON DELETE CASCADE,
  user_id    INT REFERENCES users(id) ON DELETE SET NULL,
  action     TEXT NOT NULL,                         -- create | edit | hide | restore | revert
  before     JSONB,
  after      JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS revisions_hadith ON hadith_revisions (hadith_id, created_at DESC);
CREATE INDEX IF NOT EXISTS revisions_recent ON hadith_revisions (created_at DESC);

CREATE TABLE IF NOT EXISTS app_settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key        TEXT PRIMARY KEY,
  count      INT NOT NULL,
  reset_at   TIMESTAMPTZ NOT NULL
);
