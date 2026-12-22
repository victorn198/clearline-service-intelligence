"""Exercise the CLI with invented rows and independently check the published quantity."""

import csv
import json
import subprocess
import sys
from pathlib import Path

import duckdb
import pytest

from pipeline import operational as op
from pipeline.__main__ import build, migrate

ROOT = Path(__file__).resolve().parents[1]
HEADERS = (
    "Date received",
    "Complaint ID",
    "Product",
    "Sub-product",
    "Issue",
    "Sub-issue",
    "Company",
    "State",
    "Submitted via",
    "Company response to consumer",
    "Timely response?",
    "Consumer complaint narrative",
)
PRIVATE = "synthetic_credit_report_narrative_for_privacy_test"
FILES = (*op.ARTIFACTS, "snapshot_provenance.json")


def source_file(path, edit=None):
    rows = []
    for i in range(49):
        rows.append(
            dict(
                zip(
                    HEADERS,
                    (
                        "01/02/2025" if i % 2 else "2025-01-01",
                        i + 1,
                        "Fixture product",
                        "",
                        "Incorrect credit report",
                        "",
                        "Sample A" if i < 25 else "Sample B",
                        "XX",
                        "Web",
                        (
                            "  CLOSED WITH MONETARY RELIEF  "
                            if i < 4
                            else "Closed with non-monetary relief"
                            if i < 19
                            else ""
                            if i == 19
                            else "Closed with explanation"
                        ),
                        ("" if i >= 25 or i == 24 else "No" if i == 0 else "Yes"),
                        PRIVATE if i % 2 == 0 else "",
                    ),
                    strict=True,
                )
            )
        )
    if edit:
        edit(rows)
    with path.open("w", encoding="utf-8", newline="") as out:
        w = csv.DictWriter(out, fieldnames=HEADERS)
        w.writeheader()
        w.writerows(rows)
    return path


def cli(*args, optimized=False):
    return subprocess.run(
        [
            sys.executable,
            *(["-O"] if optimized else []),
            "-m",
            "pipeline",
            *map(str, args),
        ],
        cwd=ROOT,
        text=True,
        capture_output=True,
        check=False,
    )


def test_fixture_cli_anonymous_reconciled_artifacts(tmp_path):
    src = source_file(tmp_path / "input.csv")
    work = tmp_path / "build"
    products = work / "public" / "data"
    result = cli("build", "--source", src, "--workspace", work)
    assert result.returncode == 0, result.stderr
    assert PRIVATE not in result.stdout
    assert cli("validate", "--products", products, optimized=True).returncode == 0
    assert cli("topics-audit", "--products", products).returncode == 0
    with duckdb.connect(str(work / "data/clearline.duckdb"), read_only=True) as c:
        assert c.execute("show tables").fetchall() == [
            ("company_product_signal",),
            ("complaints",),
        ]
        assert tuple(c.table("complaints").columns) == op.COLUMNS
        n, explicit, late, unknown, alpha_known = c.execute("""
            select count(*),sum(monetary_relief),count(*) filter(where timely=0),
            count(*) filter(where timely is null),count(timely) filter(where company='Sample A')
            from complaints""").fetchone()
        assert (n, explicit, late, unknown, alpha_known) == (49, 4, 1, 25, 24)
        assert c.execute(
            "select count(*) from complaints where lower(company_response) like '%non-monetary%' and monetary_relief=1"
        ).fetchone() == (0,)
        assert c.execute(
            "select company, complaints, monetary_relief_rate, timely_rate from company_product_signal"
        ).fetchall() == [
            ("Sample A", 25, pytest.approx(4 / 25), pytest.approx(23 / 24))
        ]
    dash = json.loads((products / "dashboard.json").read_text())
    assert all(m["previous"] is None for page in dash["pages"] for m in page["metrics"])
    assert dash["meta"]["period"] == "2025-01-01 — 2025-01-02"
    for name in ("dashboard.json", "topic_audit.json", "snapshot_provenance.json"):
        data = (products / name).read_text()
        assert PRIVATE not in data and "narrative_excerpt" not in data
    receipt = json.loads((products / "snapshot_provenance.json").read_text())
    assert receipt["input_sha256"] == {"complaints_csv": op.digest(src)}
    assert receipt["upstream_raw_reverified"] is False


@pytest.mark.parametrize(
    "bad_field,bad_value",
    [
        ("Complaint ID", "1"),
        ("Date received", "not a date"),
        ("Timely response?", "possibly"),
    ],
)
def test_invalid_raw_leaves_existing_snapshot_and_database_unchanged(
    tmp_path, bad_field, bad_value
):
    src = source_file(tmp_path / "raw.csv")
    work = tmp_path / "workspace"
    build(src, work)
    paths = [work / "public/data" / name for name in FILES] + [
        work / "data/clearline.duckdb"
    ]
    previous = [op.digest(p) for p in paths]
    source_file(src, lambda rows: rows[1].update({bad_field: bad_value}))
    with pytest.raises(ValueError):
        build(src, work)
    assert [op.digest(p) for p in paths] == previous


def test_eligible_group_with_no_flag_is_unknown_not_zero(tmp_path):
    src = source_file(
        tmp_path / "raw.csv",
        lambda rows: [r.update({"Timely response?": ""}) for r in rows],
    )
    build(src, tmp_path / "w")
    with duckdb.connect() as c:
        row = c.read_parquet(str(tmp_path / "w/public/data" / op.RESPONSE)).fetchone()
        assert row[0] == "Sample A" and row[3] is None


def test_recomputed_metric_not_just_matching_hashes(tmp_path):
    src = source_file(tmp_path / "raw.csv")
    work = tmp_path / "w"
    build(src, work)
    products = work / "public/data"
    grouped = products / op.RESPONSE
    corrected = tmp_path / "wrong.parquet"
    with duckdb.connect() as c:
        c.read_parquet(str(grouped)).project(
            "* replace(1.0 as monetary_relief_rate)"
        ).write_parquet(str(corrected))
    corrected.replace(grouped)
    proof = json.loads((products / "snapshot_provenance.json").read_text())
    proof["output_sha256"][op.RESPONSE] = op.digest(grouped)
    op.write_json(products / "snapshot_provenance.json", proof)
    out = cli("validate", "--products", products, optimized=True)
    assert out.returncode != 0 and "do not reconcile" in out.stderr


def test_bundled_snapshot_response_taxonomy():
    products = ROOT / "public/data"
    assert op.validate(products) == (74076, 103)
    with duckdb.connect() as c:
        c.read_parquet(str(products / op.COMPLAINTS)).create_view("observed")
        assert c.execute("""
            select count(*) filter(where company_response='Closed with monetary relief'),
                   count(*) filter(where company_response='Closed with non-monetary relief'),
                   sum(monetary_relief), sum(monetary_relief) filter(where company_response='Closed with non-monetary relief'),
                   sum(monetary_relief) filter(where received_date between '2025-01-05' and '2025-01-07'),
                   sum(monetary_relief) filter(where received_date between '2025-01-02' and '2025-01-04')
            from observed""").fetchone() == (541, 34560, 541, 0, 233, 256)


def test_migration_rejects_noncanonical_input(tmp_path):
    wrong = tmp_path / "file.parquet"
    wrong.write_bytes(b"not the canonical input")
    with pytest.raises(ValueError, match="immutable"):
        migrate(wrong, tmp_path / "outputs")
