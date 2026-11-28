"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * The signed-in user's Google photo.
 * Google's image server (lh3.googleusercontent.com) often refuses requests that carry a Referer
 * from another site, so the photo is loaded with no referrer. If it still fails (expired link,
 * rate limit, offline), we show the user's initial instead of a broken image.
 */
export function Avatar({ src, name, email }: { src: string | null; name: string | null; email: string }) {
  const [failed, setFailed] = useState(false);
  const initial = (name ?? email).trim()[0]?.toUpperCase() ?? "?";
  const label = name ? `${name} (${email})` : email;

  if (!src || failed) {
    return (
      <span title={label} aria-label={label} role="img"
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-sm font-medium text-on-accent">
        {initial}
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt={label}
      title={label}
      width={32}
      height={32}
      unoptimized
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-8 w-8 shrink-0 rounded-full object-cover"
    />
  );
}
