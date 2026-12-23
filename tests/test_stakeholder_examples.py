"""Verify the fixed examples shown beside filtered operational KPIs."""
from pathlib import Path

import duckdb

DATA = Path(__file__).resolve().parents[1] / "public" / "data" / "mart_complaints.parquet"


def test_denominators_and_sample_coverage_from_shipped_mart():
    rows = duckdb.connect().from_parquet(str(DATA))
    scopes = [
        ("received_date between date '2025-01-01' and date '2025-01-07'", (74076, 73756, 320, 541, 34560, 89, 20330), (1563, 103, 69351)),
        ("received_date between date '2025-01-05' and date '2025-01-07'", (34010, 33862, 148, 233, 15831, 17, 9417), (1039, 46, 30959)),
    ]
    for where, expected, pairs in scopes:
        scoped = rows.filter(where)
        assert scoped.aggregate("""
            count(*), count(*) filter(where timely=1), count(*) filter(where timely=0),
            sum(monetary_relief), count(*) filter(where company_response='Closed with non-monetary relief'),
            count(*) filter(where company_response='Untimely response'), sum(has_narrative)
        """).fetchone() == expected
        assert scoped.aggregate("count(*) filter(where timely in (0,1))").fetchone()[0] == expected[0]
        pair_sizes = scoped.aggregate("company, product, count(*) as n", "company, product")
        assert pair_sizes.aggregate("count(*), count(*) filter(where n>=25), sum(n) filter(where n>=25)").fetchone() == pairs
