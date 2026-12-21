"""Make or verify the browser's anonymous SQLite projection of the two released marts."""
import argparse
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sqlite3
from tempfile import NamedTemporaryFile

import duckdb

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public" / "data"
# Opaque suffix avoids static hosts interpreting an application-level gzip stream as HTTP encoding.
DB_FILE = "complaints-browser.bin"
INDEX_FILE = "operational-index.json"
MART = "mart_complaints.parquet"
RESPONSE = "mart_response_performance.parquet"
# No complaint identifier, consumer text, address, or timestamp other than day.
COLS = ("received_date", "product", "company", "state", "issue", "topic",
        "company_response", "timely", "has_narrative", "monetary_relief",
        "key_complete", "source_id_unique")
TEXT_COUNT = 7
ORDER = "product, company, state, issue, topic, company_response, received_date, timely, has_narrative, monetary_relief, key_complete, source_id_unique"


def require(ok, msg):
    if not ok:
        raise ValueError(msg)


def digest(file):
    return sha256(file.read_bytes()).hexdigest()


def projected(data):
    with duckdb.connect(config={"threads": 1}) as db:
        # Select a closed projection. IDs are used to check uniqueness, never serialized.
        fields = ", ".join(COLS[1:-2])
        rows = db.execute(f"""
          SELECT received_date::VARCHAR AS received_date, {fields},
             (complaint_id IS NOT NULL AND received_date IS NOT NULL AND product IS NOT NULL
              AND company IS NOT NULL AND issue IS NOT NULL)::INTEGER AS key_complete,
             (complaint_id IS NOT NULL AND count(*) OVER (PARTITION BY complaint_id)=1)::INTEGER AS source_id_unique
          FROM read_parquet(?) ORDER BY {ORDER}
        """, [str(data / MART)]).fetchall()
        counts = {MART: len(rows), RESPONSE: db.execute("SELECT count(*) FROM read_parquet(?)", [str(data / RESPONSE)]).fetchone()[0]}
    require(bool(rows), "Empty operational snapshot")
    return rows, counts


def atomic_write(path, content):
    with NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        temp = Path(tmp.name)
        try:
            tmp.write(content)
        except BaseException:
            tmp.close()
            temp.unlink(missing_ok=True)
            raise
    try:
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)


def process(data, write=False):
    data = Path(data)
    rows, counts = projected(data)
    source = {name: {"sha256": digest(data / name), "rows": n} for name, n in counts.items()}
    db = sqlite3.connect(":memory:")
    try:
        db.execute("PRAGMA temp_store=MEMORY")
        if write:
            schema = ", ".join(col + (" TEXT" if i < TEXT_COUNT else " INTEGER") for i,col in enumerate(COLS))
            db.execute("CREATE TABLE complaints (" + schema + ")")
            db.executemany("INSERT INTO complaints VALUES (" + ",".join("?" for _ in COLS) + ")", rows)
            db.commit()
            packed = gzip.compress(db.serialize(), compresslevel=6, mtime=0)
            index = {"schema": 1, "file": DB_FILE, "sha256": sha256(packed).hexdigest(),
                     "source": source, "columns": list(COLS)}
            atomic_write(data / DB_FILE, packed)
            atomic_write(data / INDEX_FILE, (json.dumps(index, indent=2)+"\n").encode())
        else:
            index = json.loads((data / INDEX_FILE).read_text(encoding="utf-8"))
            require(index.get("schema") == 1 and index.get("file") == DB_FILE and index.get("columns") == list(COLS),
                    "Unsupported or altered operational index contract")
            require(index.get("source") == source, "Operational index does not match the released marts")
            packed = (data / DB_FILE).read_bytes()
            require(index.get("sha256") == sha256(packed).hexdigest(), "Browser database hash mismatch")
            db.deserialize(gzip.decompress(packed))
            tables = db.execute("SELECT type,name FROM sqlite_master ORDER BY name").fetchall()
            require(tables == [("table","complaints")], "Unexpected object in browser database")
            require([r[1] for r in db.execute("PRAGMA table_info(complaints)")] == list(COLS),
                    "Unexpected browser fields")
            stored = db.execute("SELECT * FROM complaints ORDER BY rowid")
            # DuckDB returns rows in explicit order; comparison checks missing, extra and altered rows.
            require(all(tuple(stored_row) == source_row for stored_row,source_row in zip(stored,rows,strict=True)),
                    "Browser values differ from the source-derived projection")
        return index
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument("--write", action="store_true")
    modes.add_argument("--check", action="store_true")
    parser.add_argument("--data-dir", type=Path, default=DATA)
    args = parser.parse_args()
    index = process(args.data_dir, args.write)
    print(f'Operational index OK: {index["source"][MART]["rows"]:,} rows, no identifiers or narratives')
