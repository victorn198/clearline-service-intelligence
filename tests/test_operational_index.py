"""The complete derivative must reconcile to its sources, independent of self-recorded hashes."""
import gzip
from hashlib import sha256
import json
import sqlite3
from pathlib import Path
from shutil import copyfile
import pytest
from tools.build_operational_index import process, MART, RESPONSE, INDEX_FILE, DB_FILE

RELEASE = Path(__file__).resolve().parents[1] / "public" / "data"

@pytest.fixture
def release(tmp_path):
    for name in (MART, RESPONSE, INDEX_FILE, DB_FILE):
        copyfile(RELEASE/name, tmp_path/name)
    return tmp_path

def test_unchanged_release_matches_both_marts(release):
    out = process(release)
    assert set(out["source"]) == {MART, RESPONSE}
    assert "complaint_id" not in out["columns"] and "narrative" not in out["columns"]

def test_changed_source_receipt_is_not_accepted(release):
    path = release/INDEX_FILE
    info = json.loads(path.read_text())
    info["source"][RESPONSE]["rows"] += 1
    path.write_text(json.dumps(info))
    with pytest.raises(ValueError, match="released marts"):
        process(release)

def test_self_consistent_but_wrong_row_still_fails(release):
    path, receipt = release/DB_FILE, release/INDEX_FILE
    db = sqlite3.connect(":memory:")
    try:
        db.deserialize(gzip.decompress(path.read_bytes()))
        db.execute("update complaints set monetary_relief=1-monetary_relief where rowid=1")
        db.commit()
        altered = gzip.compress(db.serialize(), mtime=0)
    finally:
        db.close()
    path.write_bytes(altered)
    info = json.loads(receipt.read_text())
    info["sha256"] = sha256(altered).hexdigest()
    receipt.write_text(json.dumps(info))
    with pytest.raises(ValueError, match="Browser values differ"):
        process(release)
