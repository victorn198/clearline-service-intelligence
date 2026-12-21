"""Build and validate the operational snapshot. The optional text lab is independent."""

from __future__ import annotations

import argparse
import csv
import json
import os
import urllib.parse
import urllib.request
from datetime import UTC, date, datetime
from pathlib import Path
from tempfile import TemporaryDirectory

import duckdb

from .operational import (
    ARTIFACTS,
    BASE,
    COLUMNS,
    COMPLAINTS,
    LEGACY_SHA,
    MONETARY,
    digest,
    ingest_csv,
    publish,
    topic_report,
    validate,
)

ROOT = Path(__file__).resolve().parents[1]
RAW = Path(os.getenv("CLEARLINE_COMPLAINTS_CSV", ROOT / "data/raw/complaints.csv"))
API = "https://www.consumerfinance.gov/data-research/consumer-complaints/search/api/v1/"


def download(date_min, date_max, output):
    lo, hi = (date.fromisoformat(x) for x in (date_min, date_max))
    if lo > hi:
        raise ValueError("Start date must not be later than end date")
    output = Path(output)
    if output.exists():
        raise ValueError(
            "The raw extract already exists. Choose a new --output path; existing raw data is never replaced."
        )
    output.parent.mkdir(parents=True, exist_ok=True)
    query = urllib.parse.urlencode(
        {
            "date_received_min": lo.isoformat(),
            "date_received_max": hi.isoformat(),
            "format": "csv",
        }
    )
    req = urllib.request.Request(
        f"{API}?{query}", headers={"User-Agent": "Clearline portfolio research/1.0"}
    )
    with TemporaryDirectory(dir=output.parent) as temp:
        part = Path(temp) / "extract.csv"
        with (
            urllib.request.urlopen(req, timeout=120) as response,
            part.open("wb") as out,
        ):
            size = 0
            while chunk := response.read(1024 * 1024):
                size += len(chunk)
                if size > 256 * 1024 * 1024:
                    raise ValueError(
                        "Extract exceeded 256 MiB. Request a smaller date range."
                    )
                out.write(chunk)
        with part.open(encoding="utf-8-sig", newline="") as src:
            header = next(csv.reader(src), [])
        if not {
            "Date received",
            "Complaint ID",
            "Company response to consumer",
        }.issubset(header):
            raise ValueError("CFPB did not return the expected CSV header")
        # Atomic, no-clobber publication on the same volume, including concurrent runs.
        os.link(part, output)
    print(
        "Downloaded the requested CSV to local raw storage; no record text was logged."
    )


def finish(stage, target):
    validate(stage)
    target.mkdir(parents=True, exist_ok=True)
    for name in (*ARTIFACTS, "snapshot_provenance.json"):
        (stage / name).replace(target / name)


def build(source, workspace=ROOT):
    source, workspace = Path(source), Path(workspace)
    if not source.is_file():
        raise ValueError(
            "Supply a local CFPB-format CSV using --source, or request an explicit download"
        )
    workspace.mkdir(parents=True, exist_ok=True)
    initial = digest(source)
    with TemporaryDirectory(dir=workspace) as temp:
        stage = Path(temp)
        with duckdb.connect(str(stage / "clearline.duckdb")) as con:
            con.execute("SET threads=1")
            ingest_csv(con, source)
            if digest(source) != initial:
                raise ValueError("Input CSV changed during build")
            publish(
                con,
                stage,
                {
                    "kind": "provided_csv_build",
                    "input_sha256": {"complaints_csv": initial},
                    "attribution": "Provided CFPB-format CSV; upstream retrieval is not certified by this build",
                    "snapshot_date": datetime.now(UTC).date().isoformat(),
                    "upstream_raw_reverified": False,
                },
            )
        finish(stage, workspace / "public/data")
        local = workspace / "data"
        local.mkdir(exist_ok=True)
        (stage / "clearline.duckdb").replace(local / "clearline.duckdb")
    print(
        "Built and reconciled operational products. No individual narrative text was exported."
    )


def migrate(source, products):
    source, products = Path(source), Path(products)
    if digest(source) != LEGACY_SHA:
        raise ValueError(f"Expected the immutable complaint mart at commit {BASE}")
    products.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=products) as temp:
        stage = Path(temp)
        with duckdb.connect() as con:
            con.execute("SET threads=1")
            old = con.read_parquet(str(source))
            if tuple(old.columns) != COLUMNS:
                raise ValueError("Unexpected legacy complaint columns")
            old.create_view("legacy")
            con.execute(
                f"CREATE TABLE complaints AS SELECT * REPLACE(({MONETARY}) AS monetary_relief) FROM legacy"
            )
            publish(
                con,
                stage,
                {
                    "kind": "reviewed_legacy_migration",
                    "source_commit": BASE,
                    "input_sha256": {COMPLAINTS: LEGACY_SHA},
                    "snapshot_date": "2026-09-15",
                    "attribution": "Archived project snapshot attributed to the CFPB Consumer Complaint Database",
                    "upstream_raw_reverified": False,
                    "method": "Exact published company-response category; retained all complaint keys, dates, other flags and dimensions. No new upstream fetch. Operational output contains no narrative text.",
                },
            )
        finish(stage, products)


def main():
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest="cmd", required=True)
    d = commands.add_parser("download")
    d.add_argument("--date-min", default="2025-01-01")
    d.add_argument("--date-max", default="2025-01-07")
    d.add_argument("--output", type=Path, default=RAW)
    b = commands.add_parser("build")
    b.add_argument("--source", type=Path, default=RAW)
    b.add_argument("--workspace", type=Path, default=ROOT)
    m = commands.add_parser("migrate-legacy")
    m.add_argument(
        "--source",
        type=Path,
        required=True,
        help="Original complaint-level Parquet from the documented commit",
    )
    m.add_argument("--products", type=Path, required=True)
    for cmd in ("validate", "topics-audit"):
        commands.add_parser(cmd).add_argument(
            "--products", type=Path, default=ROOT / "public/data"
        )
    args = parser.parse_args()
    if args.cmd == "download":
        download(args.date_min, args.date_max, args.output)
    elif args.cmd == "build":
        build(args.source, args.workspace)
    elif args.cmd == "migrate-legacy":
        migrate(args.source, args.products)
    elif args.cmd == "validate":
        n, g = validate(args.products)
        print(f"Validated {n:,} complaints and {g} eligible company/product groups.")
    elif args.cmd == "topics-audit":
        # Recompute from existing labels, never re-open or print consumer text.
        with duckdb.connect() as con:
            con.read_parquet(str(args.products / COMPLAINTS)).create_view("complaints")
            actual = topic_report(con)
        if actual != json.loads(
            (args.products / "topic_audit.json").read_text(encoding="utf-8")
        ):
            raise ValueError("Published keyword counts do not match the complaint mart")
        print(
            f"Reconciled keyword-label distribution across {actual['sample_rows']:,} complaints."
        )


if __name__ == "__main__":
    main()
