"""Load the Milestone 1 and 2 data into TiDB Cloud Starter.

Usage (from MileStone-3/website):
    python3 db/load_data.py              # loads ads_1m.csv (1 million ad records, ~1 minute)
    python3 db/load_data.py --size 10m   # loads ads_10m.csv (10 million records, ~760 MB upload)
    python3 db/load_data.py --check      # only test the connection and show what is loaded

It reads DATABASE_URL from .env.local or .env (see .env.example). It creates the database, runs db/schema.sql
(which drops and recreates the tables), and loads:
  - Milestone 1 results and the 7,915 AI-labelled comments  (../../MileStone-1)
  - Milestone 2 ad records                                   (../../MileStone-2/data)
  - Milestone 2 results: response curves, benchmark, engine settings (src/data/sample-data.json)
Needs: python3 -m pip install pymysql pandas certifi
"""
import argparse
import json
import os
import sys
import tempfile
import time
from pathlib import Path
from urllib.parse import unquote, urlparse

import certifi
import pandas as pd
import pymysql

HERE = Path(__file__).resolve().parent
WEBSITE = HERE.parent
ROOT = WEBSITE.parent.parent
DEFAULT_DB = "bigdata_project"
BUILT_IN = {"test", "sys", "mysql", "information_schema", "performance_schema", "metrics_schema"}


def database_url():
    url = os.environ.get("DATABASE_URL")
    for env_file in [WEBSITE / ".env.local", WEBSITE / ".env"]:  # the same files Next.js reads
        if url or not env_file.exists():
            continue
        for line in env_file.read_text().splitlines():
            if line.strip().startswith("DATABASE_URL="):
                url = line.split("=", 1)[1].strip().strip('"').strip("'")
    if not url or "USER:PASSWORD" in url:
        sys.exit("No DATABASE_URL found. Copy .env.example to .env.local (or .env) and paste your TiDB connection string.")
    return url


def connect(url):
    u = urlparse(url)
    db = u.path.lstrip("/") or DEFAULT_DB
    if db.lower() in BUILT_IN:
        db = DEFAULT_DB  # keep the project out of TiDB's built-in databases
    conn = pymysql.connect(
        host=u.hostname, port=u.port or 4000, user=unquote(u.username or ""), password=unquote(u.password or ""),
        ssl_ca=certifi.where(), ssl_verify_cert=True, ssl_verify_identity=True,
        local_infile=True, autocommit=True, charset="utf8mb4", connect_timeout=20, read_timeout=600, write_timeout=600,
    )
    with conn.cursor() as cur:
        cur.execute(f"CREATE DATABASE IF NOT EXISTS `{db}`")
    conn.select_db(db)
    return conn, db, u.hostname


def run_schema(cur):
    sql = "\n".join(line for line in (HERE / "schema.sql").read_text().splitlines() if not line.strip().startswith("--"))
    for statement in [s.strip() for s in sql.split(";") if s.strip()]:
        cur.execute(statement)


def insert(cur, table, rows, columns):
    if not rows:
        return
    cols = ", ".join(f"`{c}`" for c in columns)
    marks = ", ".join(["%s"] * len(columns))
    for i in range(0, len(rows), 2000):
        cur.executemany(f"INSERT INTO {table} ({cols}) VALUES ({marks})", rows[i:i + 2000])


def load_results(cur, sample):
    m1, m2 = sample["milestone1"], sample["milestone2"]
    s = m1
    insert(cur, "m1_summary", [(
        s["channel"], s["subscribers"], s["videos_collected"], s["review_videos"], s["comments_collected"], s["comments_clean"],
        s["sentiment"]["positive"], s["sentiment"]["neutral"], s["sentiment"]["negative"],
        s["avg_likes"]["positive"], s["avg_likes"]["neutral"], s["avg_likes"]["negative"],
        s["typical_video"]["views"], s["typical_video"]["engagement_rate"], s["typical_video"]["comment_mood"],
        s["best_day"], s["best_hour"],
    )], ["channel", "subscribers", "videos_collected", "review_videos", "comments_collected", "comments_clean",
         "positive_pct", "neutral_pct", "negative_pct", "avg_likes_positive", "avg_likes_neutral", "avg_likes_negative",
         "typical_views", "typical_engagement", "typical_mood", "best_day", "best_hour"])

    def rows_of(items, cols):
        return [tuple(item[c] for c in cols) for item in items]

    tables = [
        ("m1_sentiment_by_language", m1["by_language"], ["language", "comments", "positive", "neutral", "negative"]),
        ("m1_format_scores", m1["by_format"], ["format", "videos", "median_views", "engagement_rate", "comment_mood", "score"]),
        ("m1_title_styles", m1["by_style"], ["feature", "videos_with", "views_with", "views_without", "score_with", "score_without"]),
        ("m1_day_scores", m1["by_day"], ["day", "videos", "median_views", "score"]),
        ("m1_topics", m1["topics"], ["topic", "comments", "share", "negative", "positive", "mood"]),
        ("m1_car_demand", m1["demand"], ["car", "requests", "likes", "demand", "on_channel"]),
        ("m1_recommendations", m1["recommendations"], ["rank", "video_idea", "suggested_title", "why", "example_request", "post_on", "cover"]),
        ("m2_benchmark_workers", m2["benchmark"]["workers"], ["workers", "seconds"]),
    ]
    for table, items, cols in tables:
        insert(cur, table, rows_of(items, cols), cols)

    curves = [(p, c["a"], c["b"], c["max_weekly_spend"], c["avg_weekly_spend"], c["past_share"], c["average_roas"],
               m2["true_slope"].get(p)) for p, c in m2["curves"].items()]
    insert(cur, "m2_curves", curves, ["platform", "a", "b", "max_weekly_spend", "avg_weekly_spend", "past_share", "average_roas", "true_slope"])

    b = m2["benchmark"]
    memory = {m["records"]: m["gb"] for m in b["pandas_memory_gb"]}
    file_mb = dict(zip([10_000, 100_000, 1_000_000, 10_000_000], [b["file_mb"][k] for k in ["10k", "100k", "1m", "10m"]]))
    insert(cur, "m2_benchmark_runs",
           [(r["records"], r["pandas"], r["mapreduce"], r["spark"], memory[r["records"]], file_mb[r["records"]]) for r in b["runs"]],
           ["records", "pandas", "mapreduce", "spark", "pandas_memory_gb", "file_mb"])
    e = m2["engine"]
    insert(cur, "m2_engine_settings", [(e["budget"], e["weeks"], e["min_share"], e["step"], b["spark_startup_s"], b["ram_gb"], b["cores"])],
           ["budget", "weeks", "min_share", "step", "spark_startup_s", "ram_gb", "cores"])


def load_comments(cur):
    path = ROOT / "MileStone-1" / "Step-3_comments_with_sentiment.csv"
    df = pd.read_csv(path)
    df["published"] = pd.to_datetime(df["published"]).dt.strftime("%Y-%m-%d %H:%M:%S")
    cols = ["video_id", "title", "comment", "comment_likes", "replies", "published", "language", "sentiment", "confidence"]
    insert(cur, "m1_comments", list(df[cols].itertuples(index=False, name=None)), cols)
    return len(df)


CHUNK_ROWS = 500_000  # TiDB Starter caps one statement at 1 GiB of memory, so load in ~38 MB pieces


def chunks(path, rows=CHUNK_ROWS):
    """Yield the CSV (without its header) as temporary files of `rows` lines each."""
    with open(path, "rb") as f:
        f.readline()  # header
        while True:
            lines = [line for _, line in zip(range(rows), f)]
            if not lines:
                return
            with tempfile.NamedTemporaryFile("wb", suffix=".csv", delete=False) as tmp:
                tmp.writelines(lines)
            try:
                yield tmp.name, len(lines)
            finally:
                os.remove(tmp.name)


def load_ads(conn, size):
    path = ROOT / "MileStone-2" / "data" / f"ads_{size}.csv"
    if not path.exists():
        sys.exit(f"{path} not found. Run MileStone-2/Step-1_Generate_data.ipynb first.")
    cols = "(date, campaign, platform, impressions, clicks, spend, conversions, revenue, age, gender, city, device)"
    sql = (f"LOAD DATA LOCAL INFILE %s INTO TABLE m2_ads FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '\"' "
           f"LINES TERMINATED BY '\\n' {cols}")
    done, start = 0, time.time()
    for piece, n in chunks(path):
        for attempt in (1, 2):  # each piece is its own transaction; retry once on a dropped connection
            try:
                conn.ping(reconnect=True)
                with conn.cursor() as cur:
                    cur.execute(sql, (piece,))
                break
            except (pymysql.err.OperationalError, pymysql.err.InterfaceError, AttributeError) as e:
                if attempt == 2:
                    raise
                print(f"  connection dropped ({e}); retrying this piece")
        done += n
        print(f"  {done:>11,} rows loaded  ({time.time() - start:.0f} s)", flush=True)
    return "LOAD DATA LOCAL INFILE, in pieces of 500,000 rows"


def show(cur):
    cur.execute("SELECT records, start_date, end_date FROM m2_period")
    n, start, end = cur.fetchone()
    cur.execute("SELECT COUNT(*) FROM m1_comments")
    comments = cur.fetchone()[0]
    print(f"  m2_ads: {n:,} records ({start} to {end}); m1_comments: {comments:,}")
    cur.execute("SELECT platform, ROUND(spend), ROUND(ctr, 2), ROUND(cpa), ROUND(roas, 2), ROUND(share, 1) FROM m2_platform_kpis ORDER BY platform")
    print("  platform     spend (Rs)   CTR%    CPA   ROAS  share%")
    for row in cur.fetchall():
        print(f"  {row[0]:10s} {row[1]:>12,.0f} {row[2]:>6} {row[3]:>6,.0f} {row[4]:>6} {row[5]:>6}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--size", choices=["10k", "100k", "1m", "10m"], default="1m", help="which ads file to load (default 1m)")
    ap.add_argument("--check", action="store_true", help="only test the connection and show what is loaded")
    args = ap.parse_args()

    conn, db, host = connect(database_url())
    with conn.cursor() as cur:
        cur.execute("SELECT VERSION()")
        print(f"Connected to {host} (database `{db}`), {cur.fetchone()[0]}")
        if args.check:
            try:
                show(cur)
            except pymysql.err.MySQLError as e:
                print(f"  Nothing loaded yet ({e.args[-1]})")
            return

        start = time.time()
        print("1/5 Creating tables and views (db/schema.sql)")
        run_schema(cur)
        print("2/5 Loading Milestone 1 and 2 results")
        load_results(cur, json.loads((WEBSITE / "src" / "data" / "sample-data.json").read_text()))
        print(f"3/5 Loading Milestone 1 comments: {load_comments(cur):,}")
        t = time.time()
        print(f"4/5 Loading ads_{args.size}.csv into m2_ads ...")
        how = load_ads(conn, args.size)
        print(f"  done in {time.time() - t:.0f} s ({how})")
        print("5/5 Adding a TiFlash columnar copy of m2_ads for fast aggregations")
        try:
            cur.execute("ALTER TABLE m2_ads SET TIFLASH REPLICA 1")
            print("  requested (TiDB builds it in the background)")
        except pymysql.err.MySQLError as e:
            print(f"  skipped: {e.args[-1]}")
        print(f"\nLoaded in {time.time() - start:.0f} s. What the website will read:")
        show(cur)
    conn.close()


if __name__ == "__main__":
    main()
