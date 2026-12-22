"""Verify the structured release through the independent dbt projection in a disposable database."""
import json
from pathlib import Path
from shutil import which
import subprocess
from tempfile import TemporaryDirectory
import duckdb

ROOT = Path(__file__).resolve().parents[1]

def main():
    command = which("dbt")
    if not command:
        raise SystemExit("Install requirements-dbt.txt first (dbt required).")
    with TemporaryDirectory() as folder:
        root = Path(folder)
        database = root / "clearline.duckdb"
        with duckdb.connect(str(database)) as db:
            for name, file in (("complaints", "mart_complaints"), ("company_product_signal", "mart_response_performance")):
                db.read_parquet(str(ROOT / "public" / "data" / (file + ".parquet"))).create(name)
        (root / "profiles.yml").write_text("clearline:\n  target: test\n  outputs:\n    test:\n      type: duckdb\n      threads: 1\n      path: " + json.dumps(str(database)) + "\n", encoding="utf-8")
        subprocess.run([command, "build", "--project-dir", str(ROOT), "--profiles-dir", str(root), "--log-path", str(root / "logs"), "--target-path", str(root / "target")], check=True)
if __name__ == "__main__":
    main()
