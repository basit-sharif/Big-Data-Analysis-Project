"""Sentify scheduler: publishes due videos to YouTube.

Run it (from MileStone-4/worker):
    python3 worker.py init-db     create the database tables (once)
    python3 worker.py             keep running: check for due posts every 30 seconds (local demo)
    python3 worker.py once        check once and exit (for GitHub Actions or any cron)
    python3 worker.py check       test the database and storage settings

Each check:
    1. records a heartbeat, so the dashboard shows the scheduler is online
    2. puts back posts that were stuck "pending" for 30+ minutes (e.g. the worker crashed mid-upload)
    3. claims each due post (status scheduled -> pending) with one atomic UPDATE, so two workers
       never upload the same post
    4. uploads it: reads the video from storage, sends it to YouTube, sets the thumbnail, then
       marks it published with the YouTube link, or schedules a retry / marks it failed

YouTube scheduling: a PUBLIC post for later is due straight away (the website sets next_attempt_at
to now). It is uploaded as private with publishAt = the chosen time, and YouTube itself makes it
public at that exact minute (status "uploaded"). So the scheduler only has to run now and then,
not at the exact time. Unlisted and private posts are uploaded at their time (YouTube can only
schedule private -> public).
"""
from __future__ import annotations

import signal
import sys
import time
import traceback
from datetime import datetime, timezone

import config
import db
import storage
import youtube
from youtube import PublishError

RETRY_DELAYS = [120, 600, 1800]  # after attempt 1, 2, 3 (seconds), unless YouTube suggests longer
STUCK_MINUTES = 30


def log(msg: str) -> None:
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {msg}", flush=True)


def event(conn, post_id: str, level: str, message: str) -> None:
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO post_events (id, post_id, at, level, message) VALUES (%s, %s, UTC_TIMESTAMP(3), %s, %s)",
            (db.new_id(), post_id, level, message[:2000]),
        )


def heartbeat(conn, mode: str, published: int = 0, failed: int = 0) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """INSERT INTO worker_heartbeat (name, last_seen, mode, published, failed) VALUES (%s, UTC_TIMESTAMP(), %s, %s, %s)
               ON DUPLICATE KEY UPDATE last_seen = UTC_TIMESTAMP(), mode = VALUES(mode),
                 published = published + VALUES(published), failed = failed + VALUES(failed)""",
            (config.WORKER_NAME, mode, published, failed),
        )


def recover_stuck(conn) -> None:
    with conn.cursor() as cur:
        cur.execute(
            f"SELECT id FROM posts WHERE status = 'pending' AND locked_at < UTC_TIMESTAMP() - INTERVAL {STUCK_MINUTES} MINUTE"
        )
        for row in cur.fetchall():
            cur.execute(
                "UPDATE posts SET status = 'scheduled', next_attempt_at = UTC_TIMESTAMP(), locked_at = NULL, updated_at = UTC_TIMESTAMP() WHERE id = %s AND status = 'pending'",
                (row["id"],),
            )
            event(conn, row["id"], "warn", f"The upload stopped without finishing for {STUCK_MINUTES}+ minutes (the scheduler probably restarted). Trying again.")
            log(f"recovered stuck post {row['id']}")


def due_posts(conn, limit: int = 10) -> list[str]:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id FROM posts WHERE status = 'scheduled' AND next_attempt_at <= UTC_TIMESTAMP() ORDER BY next_attempt_at LIMIT %s",
            (limit,),
        )
        return [r["id"] for r in cur.fetchall()]


def claim(conn, post_id: str) -> bool:
    """Atomically move one post from scheduled to pending. False if another worker got it first."""
    with conn.cursor() as cur:
        cur.execute(
            """UPDATE posts SET status = 'pending', attempts = attempts + 1, locked_at = UTC_TIMESTAMP(), updated_at = UTC_TIMESTAMP()
               WHERE id = %s AND status = 'scheduled' AND next_attempt_at <= UTC_TIMESTAMP()""",
            (post_id,),
        )
        return cur.rowcount == 1


def load(conn, post_id: str) -> dict:
    with conn.cursor() as cur:
        cur.execute(
            """SELECT s.*, v.storage_key AS video_key, v.content_type AS video_type, v.size_bytes AS video_size, v.name AS video_name,
                      a.channel_id, a.channel_title AS account_channel, a.refresh_token_enc, a.is_demo AS account_demo,
                      (a.owner IS NOT NULL) AS has_account,
                      (s.scheduled_at > UTC_TIMESTAMP() + INTERVAL 2 MINUTE) AS release_ok
               FROM posts s
               JOIN videos v ON v.id = s.video_id
               LEFT JOIN youtube_accounts a ON a.owner = s.owner
               WHERE s.id = %s""",
            (post_id,),
        )
        return cur.fetchone()


def publish(conn, post: dict) -> None:
    """Upload one claimed post. Raises PublishError on failure."""
    if not post["has_account"]:
        raise PublishError("No YouTube channel is connected. Connect one on the Channel page, then retry.")
    channel = post["account_channel"]
    # A public post whose time is still a few minutes away: let YouTube release it at the exact time
    release = post["privacy"] == "public" and bool(post["release_ok"])
    event(conn, post["id"], "info", f"Attempt {post['attempts']}: uploading “{post['video_name']}” to {channel}"
          + (" (YouTube will publish it at the scheduled time)." if release else "."))

    if post["account_demo"]:
        # Demo channel: do every step except talking to YouTube
        with storage.open_file(post["video_key"]) as (f, size):
            read = 0
            while chunk := f.read(config.CHUNK_BYTES):
                read += len(chunk)
        if read != size:
            raise PublishError("The video in storage is incomplete.", retry_in=300)
        if post["thumbnail_key"]:
            storage.read_all(post["thumbnail_key"])
        time.sleep(1.5)
        vid = "demo-" + db.new_id()[:11]
        finish(conn, post, vid, None, channel, demo=True, release=release)
        event(conn, post["id"], "info", f"Demo upload finished: read {size / 1e6:.1f} MB from storage. Nothing was sent to YouTube.")
        return

    token = youtube.refresh_access_token(youtube.decrypt_token(post["refresh_token_enc"]))
    tags = [t for t in (post["tags"] or "").split(",") if t]
    metadata = {
        "snippet": {"title": post["title"], "description": post["description"] or "", "tags": tags, "categoryId": post["category_id"]},
        "status": {"privacyStatus": post["privacy"], "selfDeclaredMadeForKids": bool(post["made_for_kids"]), "embeddable": True},
    }
    last = [0.0]

    def progress(done: int, total: int) -> None:
        if done == total or time.time() - last[0] > 10:
            last[0] = time.time()
            log(f"  {post['id']}: {done / 1e6:.1f} / {total / 1e6:.1f} MB")

    if release:
        # YouTube publishes it at this exact time; until then it is private
        metadata["status"]["privacyStatus"] = "private"
        metadata["status"]["publishAt"] = post["scheduled_at"].strftime("%Y-%m-%dT%H:%M:%SZ")

    with storage.open_file(post["video_key"]) as (f, size):
        result = youtube.upload_video(token, f, size, post["video_type"], metadata, progress)
    vid = result.get("id")
    if not vid:
        raise PublishError("YouTube finished the upload but returned no video ID.", retry_in=300)
    url = f"https://www.youtube.com/watch?v={vid}"
    finish(conn, post, vid, url, channel, demo=False, release=release)
    if release:
        event(conn, post["id"], "info", f"Uploaded to YouTube: {url}. It stays private until {post['scheduled_at']:%Y-%m-%d %H:%M} UTC, "
              "when YouTube itself makes it public.")
    else:
        event(conn, post["id"], "info", f"Uploaded to YouTube: {url}")

    actual = (result.get("status") or {}).get("privacyStatus")
    expected = "private" if release else post["privacy"]
    if actual and actual != expected:
        event(conn, post["id"], "warn",
              f"YouTube set the video to {actual}, not {post['privacy']}. YouTube keeps API uploads private until the Google Cloud project passes its API audit.")

    if post["thumbnail_key"]:
        try:
            image = storage.read_all(post["thumbnail_key"])
            ctype = "image/png" if post["thumbnail_key"].endswith(".png") else "image/jpeg"
            youtube.set_thumbnail(token, vid, image, ctype)
            event(conn, post["id"], "info", "Custom thumbnail set.")
        except Exception as e:  # noqa: BLE001 - the video is live; a thumbnail problem shouldn't fail the post
            event(conn, post["id"], "warn", f"The video is published, but the thumbnail wasn't set: {e}. "
                  "Custom thumbnails need a verified YouTube channel (youtube.com/verify).")


def finish(conn, post: dict, video_id: str, url: str | None, channel: str, demo: bool, release: bool = False) -> None:
    """Mark the post done. With YouTube scheduling it is "uploaded" and goes live at scheduled_at."""
    with conn.cursor() as cur:
        cur.execute(
            f"""UPDATE posts SET status = %s, youtube_video_id = %s, youtube_url = %s, channel_title = %s, is_demo = %s,
                 published_at = {'scheduled_at' if release else 'UTC_TIMESTAMP()'}, locked_at = NULL, last_error = NULL,
                 updated_at = UTC_TIMESTAMP()
               WHERE id = %s""",
            ("uploaded" if release else "published", video_id, url, channel, 1 if demo else 0, post["id"]),
        )


def fail(conn, post: dict, err: Exception) -> bool:
    """Schedule a retry, or mark failed for good. Returns True if it failed for good."""
    retry_in = err.retry_in if isinstance(err, PublishError) else 300
    msg = str(err) if isinstance(err, PublishError) else f"Unexpected error: {err}"
    final = retry_in is None or post["attempts"] >= config.MAX_ATTEMPTS
    with conn.cursor() as cur:
        if final:
            cur.execute(
                "UPDATE posts SET status = 'failed', last_error = %s, locked_at = NULL, updated_at = UTC_TIMESTAMP() WHERE id = %s",
                (msg[:2000], post["id"]),
            )
        else:
            wait = max(retry_in, RETRY_DELAYS[min(post["attempts"] - 1, len(RETRY_DELAYS) - 1)])
            cur.execute(
                """UPDATE posts SET status = 'scheduled', last_error = %s, locked_at = NULL,
                     next_attempt_at = UTC_TIMESTAMP() + INTERVAL %s SECOND, updated_at = UTC_TIMESTAMP() WHERE id = %s""",
                (msg[:2000], wait, post["id"]),
            )
    if final:
        event(conn, post["id"], "error", msg + ("" if retry_in is None else f" Gave up after {post['attempts']} attempts."))
    else:
        event(conn, post["id"], "warn", f"{msg} Retrying in {max(1, round(wait / 60))} min.")
    return final


def run_once(mode: str = "once") -> dict:
    """One full check. Safe to call from a loop, a cron job or an HTTP request."""
    conn = db.connect()
    stats = {"published": 0, "failed": 0, "retrying": 0}
    try:
        heartbeat(conn, mode)
        recover_stuck(conn)
        for post_id in due_posts(conn):
            if not claim(conn, post_id):
                continue
            post = load(conn, post_id)
            log(f"publishing {post_id} “{post['title']}” (attempt {post['attempts']})")
            try:
                publish(conn, post)
                stats["published"] += 1
                log(f"  published {post_id}")
            except Exception as e:  # noqa: BLE001
                if not isinstance(e, (PublishError, storage.MissingFile)):
                    traceback.print_exc()
                if isinstance(e, storage.MissingFile):
                    e = PublishError(str(e))
                conn.ping(reconnect=True)
                if fail(conn, post, e):
                    stats["failed"] += 1
                    log(f"  failed {post_id}: {e}")
                else:
                    stats["retrying"] += 1
                    log(f"  will retry {post_id}: {e}")
        heartbeat(conn, mode, stats["published"], stats["failed"])
    finally:
        conn.close()
    return stats


def loop() -> None:
    stop = {"now": False}

    def handle(*_):
        stop["now"] = True
        log("stopping after this check…")

    signal.signal(signal.SIGINT, handle)
    signal.signal(signal.SIGTERM, handle)
    log(f"Sentify scheduler '{config.WORKER_NAME}' started: storage={config.STORAGE_DRIVER}, checking every {config.POLL_SECONDS}s. Ctrl+C to stop.")
    while not stop["now"]:
        try:
            stats = run_once("loop")
            if any(stats.values()):
                log(f"check done: {stats}")
        except Exception as e:  # noqa: BLE001 - keep the loop alive through network blips
            log(f"check failed: {e}")
        for _ in range(config.POLL_SECONDS * 2):
            if stop["now"]:
                break
            time.sleep(0.5)


def check() -> None:
    conn = db.connect()
    with conn.cursor() as cur:
        cur.execute("SELECT DATABASE() AS db, UTC_TIMESTAMP() AS now")
        row = cur.fetchone()
        cur.execute("SELECT status, COUNT(*) AS n FROM posts GROUP BY status")
        counts = {r["status"]: r["n"] for r in cur.fetchall()}
    conn.close()
    print(f"database:  {row['db']} (server time {row['now']} UTC, local {datetime.now(timezone.utc):%H:%M:%S} UTC)")
    print(f"posts:     {counts or 'none yet'}")
    print(f"storage:   {config.STORAGE_DRIVER}" + (f" ({config.LOCAL_STORAGE_DIR})" if config.STORAGE_DRIVER == "local" else f" ({config.env('S3_BUCKET')} at {config.env('S3_ENDPOINT')})"))
    print(f"youtube:   OAuth client {'set' if config.CLIENT_ID and config.CLIENT_SECRET else 'MISSING'}, TOKEN_KEY {'set' if config.TOKEN_KEY else 'MISSING'}")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "loop"
    if cmd == "init-db":
        name, tables = db.init_schema()
        print(f"Database '{name}' ready with tables: {', '.join(tables)}")
    elif cmd == "once":
        log(f"check done: {run_once('once')}")
    elif cmd == "check":
        check()
    elif cmd == "loop":
        loop()
    else:
        sys.exit(__doc__)
