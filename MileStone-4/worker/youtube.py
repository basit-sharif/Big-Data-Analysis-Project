"""Uploading to YouTube with the Data API v3, using plain HTTPS requests.

    1. refresh_access_token()  swaps the stored refresh token for a 1-hour access token
    2. upload_video()          YouTube's *resumable* upload protocol: start a session with the metadata,
                               then send the file in 8 MB pieces. If a piece fails, ask YouTube how much
                               it already has and continue from there, so a dropped connection doesn't
                               restart a big upload.
    3. set_thumbnail()         the custom thumbnail (only allowed on verified channels)
"""
from __future__ import annotations

import base64
import time
from typing import BinaryIO, Callable

import requests
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

import config

TIMEOUT = (15, 120)  # connect, read (seconds)


class PublishError(Exception):
    """retry_in: seconds to wait before trying again, or None if trying again won't help."""

    def __init__(self, message: str, retry_in: int | None = None):
        super().__init__(message)
        self.retry_in = retry_in


def decrypt_token(stored: str) -> str:
    """Undo the website's AES-256-GCM encryption ("v1:" + base64url(iv | ciphertext | tag))."""
    if not stored.startswith("v1:"):
        raise PublishError("The stored YouTube token is in an unknown format. Reconnect YouTube.")
    raw = base64.urlsafe_b64decode(stored[3:] + "=" * (-len(stored[3:]) % 4))
    key = base64.b64decode(config.TOKEN_KEY or "")
    if len(key) != 32:
        raise PublishError("TOKEN_KEY is missing or wrong on the worker. It must match the website's TOKEN_KEY.")
    try:
        return AESGCM(key).decrypt(raw[:12], raw[12:], None).decode()
    except Exception as e:  # noqa: BLE001
        raise PublishError("Couldn't decrypt the YouTube token: the worker's TOKEN_KEY differs from the website's.") from e


def refresh_access_token(refresh_token: str) -> str:
    if not (config.CLIENT_ID and config.CLIENT_SECRET):
        raise PublishError("The worker has no Google OAuth client (AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET).")
    try:
        r = requests.post(
            "https://oauth2.googleapis.com/token",
            data={"client_id": config.CLIENT_ID, "client_secret": config.CLIENT_SECRET, "refresh_token": refresh_token, "grant_type": "refresh_token"},
            timeout=TIMEOUT,
        )
    except requests.RequestException as e:
        raise PublishError(f"Couldn't reach Google to refresh the token: {e}", retry_in=120) from e
    body = _json(r)
    if r.ok and body.get("access_token"):
        return body["access_token"]
    if body.get("error") == "invalid_grant":
        raise PublishError(
            "YouTube access has expired or was revoked. Reconnect on the Channel page, then retry. "
            "(While the Google OAuth app is in Testing mode, Google expires this access after 7 days.)"
        )
    if r.status_code >= 500:
        raise PublishError(f"Google's token server had an error ({r.status_code}).", retry_in=120)
    raise PublishError(f"Google refused to refresh the token: {body.get('error_description') or body.get('error') or r.status_code}")


def upload_video(
    access_token: str,
    stream: BinaryIO,
    size: int,
    content_type: str,
    metadata: dict,
    progress: Callable[[int, int], None] | None = None,
) -> dict:
    """Returns YouTube's video resource ({"id": ..., "status": {...}, ...})."""
    auth = {"Authorization": f"Bearer {access_token}"}
    try:
        r = requests.post(
            f"{config.API_BASE}/upload/youtube/v3/videos",
            params={"uploadType": "resumable", "part": "snippet,status"},
            headers={**auth, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Length": str(size), "X-Upload-Content-Type": content_type},
            json=metadata,
            timeout=TIMEOUT,
        )
    except requests.RequestException as e:
        raise PublishError(f"Couldn't reach YouTube: {e}", retry_in=120) from e
    if not r.ok or "Location" not in r.headers:
        raise _api_error(r, "start the upload")
    session = r.headers["Location"]

    sent = 0
    while sent < size:
        chunk = stream.read(min(config.CHUNK_BYTES, size - sent))
        if not chunk:
            raise PublishError("The video file ended early while reading it from storage.", retry_in=300)
        offset = 0  # how much of this chunk YouTube has confirmed
        for attempt in range(5):
            piece = chunk[offset:]
            start = sent + offset
            try:
                r = requests.put(
                    session,
                    headers={**auth, "Content-Length": str(len(piece)), "Content-Range": f"bytes {start}-{start + len(piece) - 1}/{size}"},
                    data=piece,
                    timeout=(15, 600),
                )
            except requests.RequestException:
                r = None
            if r is not None and r.status_code in (200, 201):
                if progress:
                    progress(size, size)
                return _json(r)
            if r is not None and r.status_code == 308:
                got = _received(r)
                if got >= sent + len(chunk):
                    break  # whole chunk confirmed
                offset = max(0, got - sent)  # YouTube has only part of it: send the rest
                continue
            if r is not None and r.status_code in (404, 410):
                raise PublishError("YouTube's upload session expired part way through.", retry_in=60)
            if r is not None and r.status_code < 500 and r.status_code != 429:
                raise _api_error(r, "upload the video")
            # Network error or a 5xx: wait, ask how much arrived, and carry on from there
            time.sleep(min(2 ** attempt, 30))
            got = _query_received(session, auth, size)
            if got is None:
                continue
            if got >= sent + len(chunk):
                break
            offset = max(0, got - sent)
        else:
            raise PublishError("The upload kept failing part way through.", retry_in=300)
        sent += len(chunk)
        if progress:
            progress(sent, size)
    # Every byte was confirmed with a 308 but no final 200: ask once more for the result
    r = requests.put(session, headers={**auth, "Content-Range": f"bytes */{size}"}, timeout=TIMEOUT)
    if r.status_code in (200, 201):
        return _json(r)
    raise _api_error(r, "finish the upload")


def set_thumbnail(access_token: str, video_id: str, image: bytes, content_type: str) -> None:
    r = requests.post(
        f"{config.API_BASE}/upload/youtube/v3/thumbnails/set",
        params={"videoId": video_id, "uploadType": "media"},
        headers={"Authorization": f"Bearer {access_token}", "Content-Type": content_type},
        data=image,
        timeout=TIMEOUT,
    )
    if not r.ok:
        raise _api_error(r, "set the thumbnail")


# ---------------- helpers ----------------


def _json(r: requests.Response) -> dict:
    try:
        return r.json()
    except ValueError:
        return {}


def _received(r: requests.Response) -> int:
    """From a 308 response's Range header ("bytes=0-8388607"): how many bytes YouTube has."""
    rng = r.headers.get("Range", "")
    return int(rng.rsplit("-", 1)[1]) + 1 if "-" in rng else 0


def _query_received(session: str, auth: dict, size: int) -> int | None:
    try:
        r = requests.put(session, headers={**auth, "Content-Length": "0", "Content-Range": f"bytes */{size}"}, timeout=TIMEOUT)
    except requests.RequestException:
        return None
    if r.status_code == 308:
        return _received(r)
    if r.status_code in (200, 201):
        return size
    return None


RETRY_LATER = {
    "quotaExceeded": ("YouTube's daily API quota for this project is used up (it resets at midnight Pacific time).", 3600),
    "dailyLimitExceeded": ("YouTube's daily API quota for this project is used up.", 3600),
    "rateLimitExceeded": ("YouTube asked us to slow down.", 300),
    "userRateLimitExceeded": ("YouTube asked us to slow down.", 300),
    "uploadLimitExceeded": ("This channel has reached YouTube's upload limit for now.", 3600),
    "backendError": ("YouTube had an internal error.", 300),
}
FINAL = {
    "youtubeSignupRequired": "This Google account has no YouTube channel. Create one at youtube.com, reconnect, then retry.",
    "invalidTitle": "YouTube rejected the title.",
    "invalidDescription": "YouTube rejected the description.",
    "invalidTags": "YouTube rejected the tags.",
    "invalidCategoryId": "YouTube rejected the category.",
    "invalidFilename": "YouTube rejected the file name.",
    "forbidden": "YouTube refused the request (forbidden).",
    "authError": "YouTube didn't accept the access token. Reconnect YouTube, then retry.",
    "insufficientPermissions": "Upload permission is missing. Reconnect YouTube and allow uploads, then retry.",
}


def _api_error(r: requests.Response, doing: str) -> PublishError:
    body = _json(r)
    err = body.get("error") if isinstance(body.get("error"), dict) else {}
    reason = (err.get("errors") or [{}])[0].get("reason", "") if err else ""
    message = err.get("message") or r.text[:300] or r.reason
    if reason in RETRY_LATER:
        text, wait = RETRY_LATER[reason]
        return PublishError(f"{text} Will retry.", retry_in=wait)
    if reason in FINAL:
        return PublishError(f"{FINAL[reason]} ({message})")
    if "has not been used" in message or "is disabled" in message:
        return PublishError("The YouTube Data API v3 is not enabled in the Google Cloud project. Enable it, then retry.")
    if r.status_code == 401:
        return PublishError(f"YouTube didn't accept the access token while trying to {doing}.", retry_in=120)
    if r.status_code >= 500 or r.status_code == 429:
        return PublishError(f"YouTube had an error ({r.status_code}) while trying to {doing}.", retry_in=300)
    return PublishError(f"YouTube couldn't {doing}: {message} ({r.status_code}{', ' + reason if reason else ''})")
