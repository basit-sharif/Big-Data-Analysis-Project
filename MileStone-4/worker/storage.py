"""Reads the files the website stored: Backblaze B2 (any S3-compatible bucket) or the local demo folder."""
from __future__ import annotations

import re
from contextlib import contextmanager
from typing import BinaryIO, Iterator

import config

KEY = re.compile(r"^users/[0-9a-f]{16}/(images|videos|thumbnails)/[0-9a-f]{32}\.[a-z0-9]{2,5}$")
_client = None


def _s3():
    global _client
    if _client is None:
        import boto3
        from botocore.config import Config

        _client = boto3.client(
            "s3",
            endpoint_url=config.env("S3_ENDPOINT"),
            region_name=config.env("S3_REGION") or "auto",
            aws_access_key_id=config.env("S3_ACCESS_KEY_ID"),
            aws_secret_access_key=config.env("S3_SECRET_ACCESS_KEY"),
            # Newer boto3 adds CRC checksums by default; B2 and R2 don't need them
            config=Config(request_checksum_calculation="when_required", response_checksum_validation="when_required",
                          retries={"max_attempts": 5, "mode": "standard"}),
        )
    return _client


class MissingFile(Exception):
    pass


@contextmanager
def open_file(key: str) -> Iterator[tuple[BinaryIO, int]]:
    """Yields (stream, size). The stream is read in chunks, so a 1 GB video never sits in memory."""
    if not KEY.match(key):
        raise MissingFile(f"Bad storage key: {key}")
    if config.STORAGE_DRIVER == "s3":
        try:
            obj = _s3().get_object(Bucket=config.env("S3_BUCKET"), Key=key)
        except Exception as e:  # noqa: BLE001
            code = getattr(e, "response", {}).get("Error", {}).get("Code", "")
            if code in ("NoSuchKey", "404"):
                raise MissingFile("The file is no longer in storage.") from e
            raise
        body = obj["Body"]
        try:
            yield body, int(obj["ContentLength"])
        finally:
            body.close()
    else:
        path = config.LOCAL_STORAGE_DIR.joinpath(*key.split("/"))
        if not path.is_file():
            raise MissingFile(f"The file is no longer in storage ({path}).")
        with path.open("rb") as f:
            yield f, path.stat().st_size


def read_all(key: str) -> bytes:
    with open_file(key) as (f, _):
        return f.read()
