-- wgbonus shared store - D1 schema
-- Paste this into the D1 database's console once (see worker/README.md).

CREATE TABLE IF NOT EXISTS attacks (
  id               TEXT PRIMARY KEY,
  cas              TEXT,
  typ              TEXT,
  cil_id           INTEGER,
  cil_zeme         TEXT,
  cil_aliance      TEXT,
  cil_hrac         TEXT,
  utocnik_id       INTEGER,
  utocnik_zeme     TEXT,
  utocnik_hrac     TEXT,
  druh             TEXT,
  uspech           INTEGER,
  zabito_vojaci    INTEGER,
  zabito_tanky     INTEGER,
  zabito_stihacky  INTEGER,
  zabito_bunkry    INTEGER,
  zabito_agenti    INTEGER,
  zabito_celkem    INTEGER,
  zakladny         INTEGER,
  ztraty_utocnik   INTEGER,
  ztraty_obrance   INTEGER,
  xp               INTEGER,
  ztraty_vojaci    INTEGER,
  ztraty_tanky     INTEGER,
  ztraty_stihacky  INTEGER,
  ztraty_mechove   INTEGER,
  zabrano_km2      INTEGER,
  zabrano_budovy   INTEGER,
  prestiz_utocnik  INTEGER,
  prestiz_obrance  INTEGER,
  hodnost_utocnik  INTEGER,
  hodnost_obrance  INTEGER,
  hodnost_utocnik_jiste INTEGER,
  hodnost_obrance_jiste INTEGER,
  pripravenost_pokles REAL,
  spokojenost_pokles  REAL,
  sesvacenost_utocnik   REAL,
  sesvacenost_utocnik_h REAL,
  sesvacenost_obrance   REAL,
  sesvacenost_obrance_h REAL,
  xp_utocnik       REAL,
  xp_utocnik_h     REAL,
  raw              TEXT,
  vlozeno          TEXT
);

CREATE INDEX IF NOT EXISTS attacks_typ  ON attacks (typ);
CREATE INDEX IF NOT EXISTS attacks_cas  ON attacks (cas);
CREATE INDEX IF NOT EXISTS attacks_cil  ON attacks (cil_id);

CREATE TABLE IF NOT EXISTS konflikty (
  id               TEXT PRIMARY KEY,
  cas              TEXT,
  typ              TEXT,
  utocnik_id       INTEGER,
  obrance_id       INTEGER,
  obrance_aliance  TEXT,
  prestiz_utocnik  INTEGER,
  prestiz_obrance  INTEGER,
  zakladny         INTEGER,
  jednotky         INTEGER,
  rozloha          INTEGER,
  budovy           INTEGER,
  vlozeno          TEXT
);

-- The join onto attacks happens on defender + minute, so index both.
CREATE INDEX IF NOT EXISTS konflikty_cas ON konflikty (cas);
CREATE INDEX IF NOT EXISTS konflikty_obr ON konflikty (obrance_id);

-- Columns added after the first deploy (pripravenost_pokles,
-- spokojenost_pokles, utocnik_*, druh, hodnost_*_jiste, zabito_agenti,
-- ztraty_<unit>, zabrano_*, rozloha, budovy) do
-- NOT need ALTER TABLE by
-- hand: the worker adds whatever is missing on the first upload. GET /health
-- lists them under "chybi_sloupce" until then.

-- Our alliance's wars (Konflikty → Války aliance, or the alliance page), for
-- the first hour of war. id = "ali|proti|od"; konec fills in when it ends.
-- The worker also creates this table itself on its first request.
CREATE TABLE IF NOT EXISTS valky (
    id      TEXT PRIMARY KEY,
    cas     TEXT,
    ali     TEXT,
    proti   TEXT,
    od      TEXT,
    konec   TEXT,
    vlozeno TEXT
);
