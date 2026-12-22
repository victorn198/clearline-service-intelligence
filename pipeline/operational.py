"""One complaint per row; no individual prose in the operational database or products."""

from __future__ import annotations

import hashlib
import json
import re
from datetime import date
from pathlib import Path

import duckdb

from .topics import TOPIC_RULES

ROOT = Path(__file__).resolve().parents[1]
BASE = "4068649bc511238b718398078e59584ac4ae4aff"
LEGACY_SHA = "3588b661dad8d04771a6c1c22cb8610f58fab2ba9cce227a04d2214ae6b197ad"
COMPLAINTS = "mart_complaints.parquet"
RESPONSE = "mart_response_performance.parquet"
ARTIFACTS = (COMPLAINTS, RESPONSE, "dashboard.json", "topic_audit.json")
COLUMNS = (
    "received_date",
    "product",
    "sub_product",
    "issue",
    "sub_issue",
    "company",
    "state",
    "submitted_via",
    "company_response",
    "topic",
    "timely",
    "has_narrative",
    "monetary_relief",
    "complaint_id",
)
RESPONSE_COLUMNS = (
    "company",
    "product",
    "complaints",
    "timely_rate",
    "monetary_relief_rate",
    "narrative_count",
    "first_date",
    "last_date",
)
# Full match: 'Closed with non-monetary relief' is NOT monetary relief.
MONETARY = "CASE WHEN lower(trim(company_response)) = 'closed with monetary relief' THEN 1 ELSE 0 END"
RESPONSE_SQL = """SELECT company, product, count(*) complaints, avg(timely) timely_rate,
    avg(monetary_relief) monetary_relief_rate, sum(has_narrative)::BIGINT narrative_count,
    min(received_date) first_date,max(received_date) last_date
    FROM complaints GROUP BY company,product HAVING count(*)>=25"""


def write_json(path, data):
    Path(path).write_text(
        json.dumps(data, indent=2, ensure_ascii=False, default=str, allow_nan=False)
        + "\n",
        encoding="utf-8",
    )


def digest(path: Path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def records(con, sql):
    cur = con.execute(sql)
    names = [m[0] for m in cur.description]
    return [dict(zip(names, row, strict=True)) for row in cur.fetchall()]


def day(column):
    return f"""coalesce(try_cast({column} AS DATE),try_strptime(trim({column}),'%m/%d/%Y')::DATE)"""


def literal(value):
    return "'" + value.replace("'", "''") + "'"


def topic_expression(text):
    # Classify locally. Persist only this label, not text or a joinable excerpt.
    expr = "CASE "
    for label, terms in TOPIC_RULES.items():
        expr += "WHEN " + " OR ".join(
            f"contains(lower({text}),{literal(t)})" for t in terms
        )
        expr += " THEN " + literal(label) + " "
    return expr + " ELSE 'Other service issues' END"


def ingest_csv(con, source):
    con.read_csv(
        str(source),
        header=True,
        all_varchar=True,
        delimiter=",",
        ignore_errors=False,
        strict_mode=True,
    ).create_view("incoming")
    label = '"Timely response?"'
    bad = con.execute(f"""SELECT count(*) FROM incoming WHERE nullif(trim({label}),'') IS NOT NULL
        AND lower(trim({label})) NOT IN ('yes','no')""").fetchone()[0]
    if bad:
        raise ValueError(
            f"{bad} complaint(s) have an unrecognized timely-response flag"
        )
    con.execute(f"""CREATE TABLE complaints AS WITH clean AS (
        SELECT {day('"Date received"')} received_date,
          nullif(trim("Product"),'') product, "Sub-product" sub_product,
          nullif(trim("Issue"),'') issue, "Sub-issue" sub_issue, nullif(trim("Company"),'') company,
          nullif(trim("State"),'') state, "Submitted via" submitted_via,
          nullif(trim("Company response to consumer"),'') company_response,
          nullif(trim("Consumer complaint narrative"),'') private_text,
          CASE lower(trim({label})) WHEN 'yes' THEN 1 WHEN 'no' THEN 0 END timely,
          "Complaint ID"::BIGINT complaint_id
        FROM incoming)
        SELECT received_date,product,sub_product,issue,sub_issue,company,state,submitted_via,
          company_response,{topic_expression("coalesce(private_text,issue)")} AS topic,
          timely,(private_text IS NOT NULL)::INTEGER has_narrative,{MONETARY} AS monetary_relief,complaint_id
        FROM clean""")
    con.execute("DROP VIEW incoming")


def check_complaints(con):
    row = con.execute(f"""SELECT count(*), count(DISTINCT complaint_id),
       count(*) FILTER(WHERE complaint_id IS NULL OR received_date IS NULL OR nullif(trim(product),'') IS NULL
                      OR nullif(trim(issue),'') IS NULL OR nullif(trim(company),'') IS NULL),
       count(*) FILTER(WHERE timely NOT IN (0,1) OR has_narrative IS NULL OR has_narrative NOT IN (0,1)
                      OR monetary_relief IS DISTINCT FROM ({MONETARY})),
       count(*) FILTER(WHERE topic IS NULL) FROM complaints""").fetchone()
    if row[0] == 0 or row[0] != row[1] or any(row[2:]):
        raise ValueError(
            f"Invalid/duplicate complaint grain, critical values or response labels: {row}"
        )
    return row[0]


def summary(con):
    vals = records(
        con,
        """SELECT count(*) complaints,avg(timely) timely,count(DISTINCT company) companies,
        avg(has_narrative) narratives,avg(monetary_relief) relief, count(DISTINCT issue) issues,
        count(*) FILTER(WHERE timely=0) untimely,count(DISTINCT company_response) responses,
        sum(has_narrative) narrative_count,count(DISTINCT topic) topics,
        count(*)-sum(has_narrative) missing_narratives,count(DISTINCT state) states,
        count(DISTINCT product) products,count(*) AS "rows",
        max(received_date)-min(received_date)+1 AS days,
        min(received_date) first_date, max(received_date) last_date FROM complaints""",
    )[0]
    vals["top_issue_share"] = con.execute("""SELECT max(n)/sum(n) FROM(
              SELECT count(*) n FROM complaints GROUP BY issue)""").fetchone()[0]
    return vals


def topic_groups(con):
    return records(
        con,
        """SELECT topic AS name,count(*) AS value,sum(has_narrative)::BIGINT narratives,
      round(100*avg(timely),1) timely_pct FROM complaints GROUP BY topic ORDER BY value DESC,name""",
    )


def topic_report(con):
    counts = topic_groups(con)
    return {
        "method": "explainable_keyword_rules",
        "sample_rows": sum(row["value"] for row in counts),
        "scope": "All complaint rows in this snapshot; published narrative where available, otherwise issue label.",
        "rules": {k: list(v) for k, v in TOPIC_RULES.items()},
        "distribution": {row["name"]: row["value"] for row in counts},
        "limitation": "Keyword groups support triage. Coverage is not model accuracy, representativeness, truth or causality.",
    }


def dashboard(con, release):
    sums = summary(con)
    template = json.loads(
        (ROOT / "pipeline/dashboard_layout.json").read_text(encoding="utf-8")
    )
    topic = topic_groups(con)
    issues = records(
        con,
        """SELECT product,issue,count(*) complaints,round(100*avg(timely),1) timely_pct,
         sum(has_narrative)::BIGINT narratives FROM complaints GROUP BY product,issue
         ORDER BY complaints DESC,product,issue LIMIT 30""",
    )
    groups = records(
        con,
        """SELECT company,product,complaints,round(100*timely_rate,1) timely_pct,
        round(100*monetary_relief_rate,1) relief_pct,narrative_count FROM company_product_signal
        ORDER BY complaints DESC,company,product LIMIT 30""",
    )
    dimensions = {
        "service": "product",
        "issues": "issue",
        "response": "company_response",
        "context": "state",
        "trust": "product",
    }
    trends = {
        "service": "count(*)",
        "issues": "count(DISTINCT issue)",
        "response": "avg(timely)",
        "narratives": "sum(has_narrative)",
        "context": "count(DISTINCT state)",
        "trust": "count(*) FILTER(WHERE company IS NOT NULL AND issue IS NOT NULL AND product IS NOT NULL)/count(*)",
    }
    filters = {
        k: [
            x[0]
            for x in con.execute(
                f"select distinct {col} from complaints where {col} is not null order by 1"
            ).fetchall()
        ]
        for k, col in (
            ("channels", "product"),
            ("devices", "company"),
            ("countries", "state"),
        )
    }
    for page in template["pages"]:
        pid = page["id"]
        for m in page["metrics"]:
            m["value"] = sums[m["id"]]
            m["previous"] = None
        page["trend"] = records(
            con,
            f"""SELECT strftime(received_date,'%Y-%m-%d') AS label,
             {trends[pid]} AS value FROM complaints GROUP BY received_date ORDER BY received_date""",
        )
        if pid == "narratives":
            page["breakdown"] = topic
            page["detail"] = topic
        else:
            dim = dimensions[pid]
            page["breakdown"] = records(
                con,
                f"""SELECT coalesce({dim},'Unknown') AS name,count(*) AS value,
               round(100*avg(timely),1) timely_pct FROM complaints GROUP BY 1 ORDER BY value DESC,name LIMIT 15""",
            )
            page["detail"] = groups if pid == "response" else issues
    return {
        "meta": {
            "source": release["attribution"],
            "period": f"{sums['first_date']} — {sums['last_date']}",
            "builtAt": release["snapshot_date"],
            "rows": sums["rows"],
            "provenance": "snapshot_provenance.json",
            "limitations": template["limitations"],
        },
        "filters": filters,
        "pages": template["pages"],
    }


def publish(con, target, release):
    check_complaints(con)
    con.execute("CREATE TABLE company_product_signal AS " + RESPONSE_SQL)
    con.sql("SELECT * FROM complaints ORDER BY complaint_id").write_parquet(
        str(target / COMPLAINTS), compression="zstd"
    )
    con.sql(
        "SELECT * FROM company_product_signal ORDER BY company,product"
    ).write_parquet(str(target / RESPONSE), compression="zstd")
    write_json(target / "topic_audit.json", topic_report(con))
    write_json(target / "dashboard.json", dashboard(con, release))
    write_json(
        target / "snapshot_provenance.json",
        {
            **release,
            "output_sha256": {name: digest(target / name) for name in ARTIFACTS},
            "complaint_rows": con.execute("SELECT count(*) FROM complaints").fetchone()[
                0
            ],
            "response_groups": con.execute(
                "SELECT count(*) FROM company_product_signal"
            ).fetchone()[0],
        },
    )


def validate(target):
    target = Path(target)
    proof = json.loads(
        (target / "snapshot_provenance.json").read_text(encoding="utf-8")
    )
    if proof.get("kind") not in {"provided_csv_build", "reviewed_legacy_migration"}:
        raise ValueError("Invalid snapshot provenance")
    inputs = proof.get("input_sha256", {})
    if (
        not isinstance(inputs, dict)
        or len(inputs) != 1
        or not isinstance(proof.get("attribution"), str)
        or proof.get("upstream_raw_reverified") is not False
    ):
        raise ValueError("Incomplete operational snapshot receipt")
    if proof["kind"] == "reviewed_legacy_migration":
        if proof.get("source_commit") != BASE or inputs != {COMPLAINTS: LEGACY_SHA}:
            raise ValueError("Unexpected immutable legacy source")
    elif (
        set(inputs) != {"complaints_csv"}
        or not isinstance(inputs["complaints_csv"], str)
        or not re.fullmatch(r"[0-9a-f]{64}", inputs["complaints_csv"])
    ):
        raise ValueError("Invalid CSV source hash")
    date.fromisoformat(proof["snapshot_date"])
    if proof.get("output_sha256") != {n: digest(target / n) for n in ARTIFACTS}:
        raise ValueError("Operational artifact hash differs from its snapshot receipt")
    with duckdb.connect() as con:
        con.execute("SET threads=1")
        for file, name, columns in (
            (COMPLAINTS, "complaints", COLUMNS),
            (RESPONSE, "company_product_signal", RESPONSE_COLUMNS),
        ):
            table = con.read_parquet(str(target / file))
            if tuple(table.columns) != columns:
                raise ValueError(f"Invalid operational column projection for {file}")
            table.create_view(name)
        n = check_complaints(con)
        con.execute("CREATE TEMP VIEW recomputed AS " + RESPONSE_SQL)
        # Both paths include identical sorted projections; compare grouped rates with
        # floating-point tolerance and counts/dates exactly, at the declared grain.
        diffs = con.execute("""SELECT count(*) FROM recomputed a FULL JOIN company_product_signal b
           USING(company,product) WHERE a.company IS NULL OR b.company IS NULL OR
             a.complaints IS DISTINCT FROM b.complaints OR a.narrative_count IS DISTINCT FROM b.narrative_count OR
             a.first_date IS DISTINCT FROM b.first_date OR a.last_date IS DISTINCT FROM b.last_date OR
             (a.timely_rate IS NULL) <> (b.timely_rate IS NULL) OR abs(a.timely_rate-b.timely_rate)>1e-12 OR
             b.monetary_relief_rate IS NULL OR abs(a.monetary_relief_rate-b.monetary_relief_rate)>1e-12""").fetchone()[
            0
        ]
        groups, unique_groups = con.execute(
            "SELECT count(*),count(DISTINCT(company,product)) FROM company_product_signal"
        ).fetchone()
        if (
            diffs
            or groups != unique_groups
            or groups != proof["response_groups"]
            or n != proof["complaint_rows"]
        ):
            raise ValueError(
                "Company/product groups or snapshot counts do not reconcile to the complaint-level source"
            )
        for file, expected in (
            ("dashboard.json", dashboard(con, proof)),
            ("topic_audit.json", topic_report(con)),
        ):
            if json.loads((target / file).read_text(encoding="utf-8")) != expected:
                raise ValueError(f"{file} does not reconcile with the two marts")
    return n, groups
