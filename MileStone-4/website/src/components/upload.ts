"use client";
// Uploading one file from the browser:
//   1. ask the server for a signed link (it checks the type and size),
//   2. PUT the file straight to storage (Backblaze B2, or the local stand-in), with progress,
//   3. the caller then registers the key with a server action, which checks the file really arrived.
import { prepareUpload } from "@/lib/actions";
import type { UploadKind } from "@/lib/storage";

export async function uploadFile(kind: UploadKind, file: File, onProgress?: (fraction: number) => void): Promise<string> {
  const type = file.type || guessType(file.name);
  const prep = await prepareUpload(kind, { type, size: file.size });
  if ("error" in prep) throw new Error(prep.error);

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", prep.url);
    for (const [k, v] of Object.entries(prep.headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(xhr.status === 403 ? "Storage refused the upload (link expired or bucket CORS not set up)." : `Upload failed (${xhr.status}). ${xhr.responseText.slice(0, 200)}`));
    xhr.onerror = () => reject(new Error("Upload failed: the storage server couldn't be reached. If you use Backblaze B2, check the bucket's CORS rules."));
    xhr.send(file);
  });
  onProgress?.(1);
  return prep.key;
}

/** Some browsers give .mkv/.mov files no type; fall back to the extension. */
export function guessType(name: string) {
  const ext = name.split(".").pop()?.toLowerCase();
  return (
    {
      mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska", avi: "video/x-msvideo", mpg: "video/mpeg", mpeg: "video/mpeg",
      jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
    }[ext ?? ""] ?? "application/octet-stream"
  );
}
