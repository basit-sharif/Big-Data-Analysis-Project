"""Milestone 1, applied to one YouTube video.

The steps match the Milestone 1 notebooks:
  Step 1  collect:   video details + its comments (YouTube Data API v3)
  Step 2  clean:     remove empty, link-spam, emoji-only and duplicate comments; tag the language
  Step 3  sentiment: XLM-RoBERTa (cardiffnlp/twitter-xlm-roberta-base-sentiment)
  Step 4  insights:  format and title style, topics and concerns, viewer requests, and a performance
                     score against this channel's typical video (the bridge into Milestone 2)
"""
from __future__ import annotations

import re
import statistics
import time
from datetime import datetime, timezone
from typing import Callable

import os
import socket

import httplib2
import pandas as pd
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError

import m1_rules as M1

# The typical comment mood of a PakWheels car-review video in Milestone 1 (% positive - % negative).
# A single video's own channel has no labelled comments to compare with, so we use this benchmark.
M1_TYPICAL_MOOD = -6.6
CHANNEL_SAMPLE = 200  # how many of the channel's latest uploads we look at for its "typical video"
MIN_SECONDS = 180     # full-length videos only, like Milestone 1 (no Shorts or teasers)

VIDEO_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
LABEL_FIX = {"label_0": "negative", "label_1": "neutral", "label_2": "positive"}  # Milestone 1 Step 3

Progress = Callable[[str, int, int], None]


class PipelineError(Exception):
    """An error we can show to the user as it is."""


def video_id_from_url(url: str) -> str:
    """Accepts youtube.com/watch?v=, youtu.be/, /shorts/, /embed/, /live/ links, or a bare 11-character ID."""
    url = url.strip()
    if VIDEO_ID.match(url):
        return url
    m = re.search(r"(?:v=|youtu\.be/|/shorts/|/embed/|/live/|/v/)([A-Za-z0-9_-]{11})", url)
    if not m:
        raise PipelineError("That doesn't look like a YouTube video link.")
    return m.group(1)


# ---------------------------------------------------------------- Step 1: collect
def collect(youtube, video_id: str, max_comments: int, progress: Progress):
    res = youtube.videos().list(part="snippet,statistics,contentDetails", id=video_id).execute(num_retries=2)
    if not res.get("items"):
        raise PipelineError("Video not found. It may be private or deleted.")
    v = res["items"][0]
    stats, snip = v["statistics"], v["snippet"]
    video = {
        "id": video_id,
        "title": snip["title"],
        "channel": snip["channelTitle"],
        "channel_id": snip["channelId"],
        "published": snip["publishedAt"],
        "thumbnail": (snip.get("thumbnails", {}).get("high") or snip.get("thumbnails", {}).get("default") or {}).get("url"),
        "views": int(stats.get("viewCount", 0)),
        "likes": int(stats.get("likeCount", 0)),
        "comment_count": int(stats.get("commentCount", 0)),
    }
    age = datetime.now(timezone.utc) - datetime.fromisoformat(video["published"].replace("Z", "+00:00"))
    video["age_days"] = age.days

    # The most relevant comments first (YouTube stops "relevance" order at about 1,000), then the
    # newest ones (time order, as in Milestone 1) until we have max_comments, skipping duplicates.
    found: dict[str, dict] = {}
    wanted = min(max_comments, max(video["comment_count"], 1))
    try:
        for order in ("relevance", "time"):
            page = None
            while len(found) < max_comments:
                res = youtube.commentThreads().list(
                    part="snippet", videoId=video_id, maxResults=100, pageToken=page,
                    textFormat="plainText", order=order,
                ).execute(num_retries=2)
                for item in res["items"]:
                    if item["id"] in found:
                        continue
                    c = item["snippet"]["topLevelComment"]["snippet"]
                    found[item["id"]] = {
                        "comment": c["textDisplay"],
                        "comment_likes": c.get("likeCount", 0),
                        "replies": item["snippet"].get("totalReplyCount", 0),
                        "published": c["publishedAt"],
                    }
                progress("collect", min(len(found), max_comments), wanted)
                page = res.get("nextPageToken")
                if not page:
                    break
            if len(found) >= max_comments:
                break
    except HttpError as e:
        if e.resp.status == 403 and "commentsDisabled" in str(e):
            raise PipelineError("Comments are turned off for this video.") from e
        raise
    comments = list(found.values())
    if not comments:
        raise PipelineError("This video has no comments to analyse.")
    return video, pd.DataFrame(comments[:max_comments])


def seconds(iso: str) -> int:
    """ISO 8601 duration (PT1H2M3S) -> seconds."""
    m = re.fullmatch(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", iso or "")
    if not m:
        return 0
    d, h, mi, s = (int(x or 0) for x in m.groups())
    return d * 86400 + h * 3600 + mi * 60 + s


def channel_typical(youtube, channel_id: str, skip_video: str):
    """Median views and engagement of the channel's full-length videos that are at least 7 days old,
    like Milestone 1's 'typical video' (Step 4, Cell 4)."""
    ch = youtube.channels().list(part="contentDetails,statistics", id=channel_id).execute(num_retries=2)["items"][0]
    uploads = ch["contentDetails"]["relatedPlaylists"]["uploads"]
    ids, page = [], None
    while len(ids) < CHANNEL_SAMPLE:
        res = youtube.playlistItems().list(part="contentDetails", playlistId=uploads, maxResults=50, pageToken=page).execute(num_retries=2)
        ids += [i["contentDetails"]["videoId"] for i in res["items"]]
        page = res.get("nextPageToken")
        if not page:
            break
    ids = [i for i in ids[:CHANNEL_SAMPLE] if i != skip_video]
    views, engagement = [], []
    now = datetime.now(timezone.utc)
    for i in range(0, len(ids), 50):
        for v in youtube.videos().list(part="snippet,statistics,contentDetails", id=",".join(ids[i:i + 50])).execute(num_retries=2).get("items", []):
            published = datetime.fromisoformat(v["snippet"]["publishedAt"].replace("Z", "+00:00"))
            s = v["statistics"]
            n = int(s.get("viewCount", 0))
            too_young = (now - published).days < M1.MIN_AGE_DAYS
            too_short = seconds(v["contentDetails"].get("duration", "")) < MIN_SECONDS
            if too_young or too_short or n == 0:
                continue
            views.append(n)
            engagement.append((int(s.get("likeCount", 0)) + int(s.get("commentCount", 0))) / n * 100)
    if not views:
        return None
    return {
        "views": statistics.median(views),
        "engagement_rate": statistics.median(engagement),
        "mood": M1_TYPICAL_MOOD,
        "videos_used": len(views),
        "subscribers": int(ch["statistics"].get("subscriberCount", 0)) if not ch["statistics"].get("hiddenSubscriberCount") else None,
    }


# ---------------------------------------------------------------- Step 2: clean (Milestone 1 Step 2, Cells 2-3)
def clean(comments: pd.DataFrame) -> pd.DataFrame:
    c = comments.dropna(subset=["comment"]).copy()
    c["comment"] = c["comment"].astype(str).str.strip().str.replace(r"\s+", " ", regex=True)
    c = c[~c["comment"].str.contains(r"http|www\.", case=False)]                 # link spam
    c = c[c["comment"].apply(lambda t: sum(ch.isalpha() for ch in t)) >= 3]       # emoji-only / very short
    c["comment_lower"] = c["comment"].str.lower()
    c = c.drop_duplicates(subset="comment_lower").drop(columns="comment_lower").reset_index(drop=True)
    c["language"] = c["comment"].apply(M1.detect_language)
    return c


# ---------------------------------------------------------------- Step 3: sentiment (Milestone 1 Step 3)
def label_sentiment(model, comments: pd.DataFrame, progress: Progress) -> pd.DataFrame:
    texts = comments["comment"].tolist()
    labels, scores, chunk = [], [], 64
    for i in range(0, len(texts), chunk):
        for r in model(texts[i:i + chunk], batch_size=32, truncation=True, max_length=128):
            labels.append(LABEL_FIX.get(r["label"].lower(), r["label"].lower()))
            scores.append(round(r["score"], 2))
        progress("sentiment", min(i + chunk, len(texts)), len(texts))
    out = comments.copy()
    out["sentiment"], out["confidence"] = labels, scores
    return out


# ---------------------------------------------------------------- Step 4: insights (Milestone 1 Step 4)
def pct(series: pd.Series, value: str) -> float:
    return round(float((series == value).mean() * 100), 1) if len(series) else 0.0


def insights(video: dict, comments: pd.DataFrame, typical: dict | None) -> dict:
    s = comments["sentiment"]
    sentiment = {k: pct(s, k) for k in ["positive", "neutral", "negative"]}
    mood = sentiment["positive"] - sentiment["negative"]
    title = video["title"]

    by_language = []
    for lang, g in comments.groupby("language"):
        by_language.append({"language": lang, "comments": len(g), **{k: pct(g["sentiment"], k) for k in ["positive", "neutral", "negative"]}})
    by_language.sort(key=lambda r: -r["comments"])

    # Topics and concerns (Step 4, Cell 8)
    text = comments["comment"].str.lower()
    topics = []
    for topic, (pattern, advice) in M1.TOPICS.items():
        about = comments[text.str.contains(pattern)]
        neg, pos = pct(about["sentiment"], "negative"), pct(about["sentiment"], "positive")
        topics.append({
            "topic": topic, "comments": len(about), "share": round(len(about) / len(comments) * 100, 1),
            "negative": neg, "positive": pos, "mood": round(pos - neg, 1), "advice": advice,
            "negative_comments": int(round(len(about) * neg / 100)),
        })
    topics.sort(key=lambda t: -t["comments"])
    concerns = sorted([t for t in topics if t["share"] >= 1 and t["mood"] < mood], key=lambda t: -t["negative_comments"])

    # Viewer requests (Step 4, Cell 7)
    short = text.str.split().str.len() <= 30
    is_request = short & text.str.contains(M1.REQUEST_WORDS) & text.str.contains(M1.VIDEO_WORDS)
    requests = comments[is_request]
    asks = {}
    for _, r in requests.iterrows():
        low = r["comment"].lower()
        asked = next((f for f, p in M1.ASKED_FORMATS.items() if re.search(p, low)), None)
        for car, pattern in M1.CAR_NAMES.items():
            if re.search(pattern, low):
                a = asks.setdefault(car, {"car": car, "requests": 0, "likes": 0, "asked_for": {}, "example": r["comment"]})
                a["requests"] += 1
                a["likes"] += int(r["comment_likes"])
                if asked:
                    a["asked_for"][asked] = a["asked_for"].get(asked, 0) + 1
    demand = []
    for a in asks.values():
        a["demand"] = round(a["requests"] + a["likes"] / 10, 1)
        a["asked_for"] = ", ".join(sorted(a["asked_for"], key=lambda f: -a["asked_for"][f]))
        demand.append(a)
    demand.sort(key=lambda a: -a["demand"])

    # Performance score against the channel's typical video (Step 4, Cell 5 formula)
    engagement = (video["likes"] + video["comment_count"]) / video["views"] * 100 if video["views"] else 0.0
    score = None
    if typical:
        parts = {
            "views": video["views"] / typical["views"] if typical["views"] else 1.0,
            "engagement": engagement / typical["engagement_rate"] if typical["engagement_rate"] else 1.0,
            "mood": (100 + mood) / (100 + typical["mood"]),
        }
        score = {**{k: round(v, 3) for k, v in parts.items()}, "score": round(sum(parts.values()) / 3, 3)}

    likes = comments.groupby("sentiment")["comment_likes"].mean()
    top = lambda label: [  # noqa: E731
        {"comment": r.comment, "likes": int(r.comment_likes), "language": r.language}
        for r in comments[comments["sentiment"] == label].nlargest(3, "comment_likes").itertuples()
    ]
    return {
        "format": M1.video_format(title),
        "title_style": {
            "question": "?" in title,
            "roman_urdu": M1.detect_language(title) == "Roman Urdu",
            "celebrity": any(c in title.lower() for c in M1.CELEBRITIES),
        },
        "sentiment": sentiment,
        "mood": round(mood, 1),
        "avg_likes": {k: round(float(likes.get(k, 0)), 2) for k in ["positive", "neutral", "negative"]},
        "by_language": by_language,
        "topics": topics,
        "concerns": [t["topic"] for t in concerns],
        "requests": {"comments": int(is_request.sum()), "cars": demand[:10]},
        "engagement_rate": round(engagement, 3),
        "typical": typical,
        "score": score,
        "top_comments": {"positive": top("positive"), "negative": top("negative")},
    }


# ---------------------------------------------------------------- everything
def run(url: str, api_key: str, model, max_comments: int, progress: Progress) -> dict:
    timings = {}
    t = time.time()
    video_id = video_id_from_url(url)
    # www.googleapis.com serves the same YouTube API and also resolves on networks where
    # youtube.googleapis.com does not (we hit that on our own connection).
    endpoint = os.environ.get("YOUTUBE_API_ENDPOINT", "https://www.googleapis.com/")
    youtube = build("youtube", "v3", developerKey=api_key, cache_discovery=False, client_options={"api_endpoint": endpoint})
    progress("collect", 0, max_comments)
    try:
        video, raw = collect(youtube, video_id, max_comments, progress)
        typical = channel_typical(youtube, video["channel_id"], video_id)
    except (httplib2.ServerNotFoundError, socket.error, TimeoutError) as e:
        raise PipelineError("Couldn't reach YouTube. Check the internet connection and try again.") from e
    except HttpError as e:
        if e.resp.status == 403 and "quota" in str(e).lower():
            raise PipelineError("The YouTube API's daily quota is used up. Try again tomorrow.") from e
        raise
    timings["collect_s"] = round(time.time() - t, 2)

    t = time.time()
    progress("clean", 0, len(raw))
    comments = clean(raw)
    if comments.empty:
        raise PipelineError("No usable comments left after cleaning (only links, emojis or duplicates).")
    timings["clean_s"] = round(time.time() - t, 2)

    t = time.time()
    comments = label_sentiment(model, comments, progress)
    timings["sentiment_s"] = round(time.time() - t, 2)

    t = time.time()
    progress("insights", 0, 1)
    result = insights(video, comments, typical)
    timings["insights_s"] = round(time.time() - t, 2)

    return {
        "video": video,
        "counts": {"fetched": len(raw), "clean": len(comments)},
        **result,
        "comments": comments.assign(published=comments["published"].str.replace("T", " ").str.replace("Z", ""))[
            ["comment", "comment_likes", "replies", "published", "language", "sentiment", "confidence"]
        ].to_dict(orient="records"),
        "timings": timings,
        "model": "cardiffnlp/twitter-xlm-roberta-base-sentiment",
    }
