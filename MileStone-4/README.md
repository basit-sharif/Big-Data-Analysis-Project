# Project 4: Sentify

**Sentify** is a website that publishes product videos to YouTube on a schedule:

1. **Products:** add a product and upload photos of it from different angles.
2. **Videos:** make a promo video from those photos with any outside tool (CapCut, Canva, an AI video generator…), then upload the finished file.
3. **Channel:** connect your YouTube channel with Google OAuth 2.0.
4. **Schedule:** set the title, description, tags, thumbnail, visibility and a date and time.
5. **Done:** a background **scheduler** uploads the video to YouTube, with nobody online, and the dashboard shows the status and the YouTube link.
   - **Public videos use YouTube's own scheduling.** The scheduler uploads them as soon as they're scheduled, as private with `publishAt`, and **YouTube makes them public at the exact minute**. So the scheduler doesn't have to be running at that moment: a free job that runs every few minutes is enough.
   - **Unlisted and private videos** are uploaded at their chosen time, because YouTube can only schedule private → public.

As the project brief says, Sentify doesn't generate videos itself.

**Link to Milestone 3.** This site is live at [sentify-studio.vercel.app](https://sentify-studio.vercel.app); the analyser is a separate site.
- The header has **Analyse a video ↗**, which opens Sentify Analysis (Milestone 3, [sentify-analysis.vercel.app](https://sentify-analysis.vercel.app)).
- Every published video has **Analyse comments ↗**, which opens the analyser with that video's link already filled in (`/?url=…`). You then click Analyse there to get AI comment sentiment, topics, viewer requests and a promotion plan.

## How it fits together

```
Browser ──► Next.js website (MileStone-4/website)             Google sign-in guards every page
  │           products, photos, videos, schedules ──► TiDB Cloud (database "sentify_videos")
  │           "Connect YouTube" ──► Google OAuth ──► refresh token, encrypted (AES-256-GCM) ──► TiDB
  │
  └─ uploads files straight to storage with signed, expiring links
                 ▼
         Backblaze B2 bucket (S3-compatible)            (local demo: MileStone-4/storage)
                 ▲
Python scheduler (MileStone-4/worker) ── every 30 s: find due posts in TiDB
                                          ├─ read the video from B2
                                          ├─ YouTube Data API v3: resumable upload in 8 MB pieces
                                          ├─ set the thumbnail
                                          └─ save the YouTube link, or retry / mark failed
```

**Statuses:**

| Status | Meaning |
|---|---|
| **Scheduled** | Waiting for its time. This includes public videos already uploaded and waiting for YouTube to release them. |
| **Pending** | Due, uploading now, or waiting to retry. |
| **Published** | Live on YouTube, with its link. |
| **Failed** | Gave up, with the reason. You can edit it or press *Retry*. |

Every step is written to the post's **Activity** log.

**Reliability:**
- **Claiming a post:** the scheduler claims a post with one atomic `UPDATE … WHERE status = 'scheduled'`, so two schedulers never upload the same video.
- **Retries:** network errors, YouTube server errors and quota errors retry after 2, 10 and 30 minutes (4 attempts in all).
- **Errors that won't fix themselves** fail straight away with a clear message. Examples: revoked access, no channel, or a title YouTube rejects.
- **Stuck uploads:** a post left "pending" for 30 minutes (e.g. the scheduler restarted mid-upload) goes back in the queue.

**Security:**
- Every query is limited to the signed-in user's own rows; other users get 404.
- Storage links are signed and expire.
- YouTube tokens are encrypted before they are saved.
- Sentify asks YouTube only for `youtube.upload` and `youtube.readonly`.

## Run it locally

Needs Node.js 20+ and Python 3.11+.

**Settings:** `website/.env` is already filled in from Milestone 3 (TiDB and Google sign-in). It also has a new `TOKEN_KEY`. `.env.example` lists every option. The worker reads the same file.

**Terminal 1, the website** (http://localhost:3000):
```bash
cd MileStone-4/website
npm install          # once
npm run dev
```

**Terminal 2, the scheduler:**
```bash
cd MileStone-4/worker
python3 -m pip install -r requirements.txt   # once
python3 worker.py init-db                    # once: creates the tables
python3 worker.py                            # keeps running, checks every 30 seconds
```

Other worker commands:
- `python3 worker.py check` tests the settings.
- `python3 worker.py once` runs one check and exits.

**Try it before YouTube is set up:**
1. On the **Channel** page choose **Use a demo channel**. It does every step except the upload to YouTube: it reads the whole video from storage and marks the post published.
2. With no Backblaze keys, files are saved in `MileStone-4/storage/`.

## Set up Backblaze B2 (storage)

This project uses the private bucket **`Sentify`** in region **`eu-central-003`**. Its settings are already in `website/.env`:
```
STORAGE_DRIVER=s3
S3_ENDPOINT=https://s3.eu-central-003.backblazeb2.com
S3_REGION=eu-central-003
S3_BUCKET=Sentify
S3_ACCESS_KEY_ID=<keyID>
S3_SECRET_ACCESS_KEY=<applicationKey>
```

**One step is left: CORS.** Browsers upload straight to the bucket, so the bucket must allow `PUT` from the website. Until it does, uploads in the browser fail with a CORS error. The ready-made CORS options on the bucket page allow downloads only, so add a custom rule. Either:
- in the web UI: **Buckets → Sentify → CORS Rules → Custom rules**, or
- with the [B2 command-line tool](https://www.backblaze.com/docs/cloud-storage-command-line-tools):
  ```bash
  b2 bucket update --cors-rules '[{"corsRuleName":"sentifyUploads","allowedOrigins":["http://localhost:3000"],"allowedHeaders":["content-type","range"],"allowedOperations":["s3_put","s3_get","s3_head"],"exposeHeaders":["ETag","Content-Length","Content-Range"],"maxAgeSeconds":3600}]' Sentify allPrivate
  ```

For the live site, the rule must also allow **`https://sentify-studio.vercel.app`**. Run the command again with both addresses: `"allowedOrigins":["http://localhost:3000","https://sentify-studio.vercel.app"]`.

**Notes:**
- **Use a bucket-only key.** The key in `.env` now works on the whole account. A safer key: **Application Keys → Add a New Application Key**, allow access to bucket `Sentify` only, with read and write access.
- **Deleting really frees space.** Backblaze keeps every version of a file by default, and a plain delete only hides it. Sentify deletes every version, so deleted files stop using space.

The storage code speaks the S3 API, so Cloudflare R2 (named in the project brief) works too: change only the `S3_` values.

## Set up YouTube

Sentify reuses Milestone 3's Google OAuth client. In the [Google Cloud console](https://console.cloud.google.com/), open that project:

1. **APIs & Services → Library → YouTube Data API v3 → Enable.**
2. **Google Auth Platform → Data Access → Add scopes:** `.../auth/youtube.upload` and `.../auth/youtube.readonly`.
3. **Audience:** while the app is in *Testing*, add every Google account that will connect a channel as a **test user**.
4. **Clients → your web client → Authorized redirect URIs**, add:
   - `http://localhost:3000/api/youtube/callback`
   - for the live site: `https://sentify-studio.vercel.app/api/youtube/callback` and `https://sentify-studio.vercel.app/api/auth/callback/google`
   - also add `https://sentify-studio.vercel.app` under **Authorized JavaScript origins**
5. Restart the website. **Channel → Connect YouTube** now works.

**YouTube limits to know before a demo:**
- **Videos stay private.** YouTube locks videos uploaded through the API by an *unaudited* Google Cloud project to **private**, whatever visibility you choose. Sentify still uploads them, and the Activity log notes it. You need YouTube's [API audit](https://support.google.com/youtube/contact/yt_api_form) for public uploads.
- **Daily quota.** The default is 10,000 units a day, and one upload costs about 1,600, so roughly **6 uploads a day**. Over the quota, posts wait and retry.
- **Access expires weekly.** While the OAuth app is in *Testing*, Google expires its YouTube access after **7 days**. Uploads then fail with "Reconnect YouTube"; reconnect and press *Retry*.
- **Custom thumbnails** only work on [verified channels](https://www.youtube.com/verify).
- **Changing a time after upload.** Once a public video is uploaded and waiting for YouTube, change its time in YouTube Studio: Sentify only has permission to upload, not to edit. Otherwise the video still publishes and a warning is logged.

## Deploy for free

| Part | Where | Cost |
|---|---|---|
| Website | **Vercel** Hobby | Free |
| Database | TiDB Cloud Starter (already used) | Free |
| Files | Backblaze B2 (10 GB) | Free tier |
| Scheduler | **Render** free web service, woken every minute by **cron-job.org**, or **GitHub Actions** | Free |

**The website on Vercel** (live at **https://sentify-studio.vercel.app**):
1. Import the GitHub repo and set **Root Directory** to `MileStone-4/website`.
2. Add the variables from `.env`, including the `S3_` ones. The local storage folder doesn't work on Vercel.
3. Add the two production redirect URIs from the YouTube section.

**The scheduler, option A: Render + cron-job.org.** This is the closest to real time.
1. Render → **New Web Service** → this repo → **Root Directory** `MileStone-4/worker` → it builds from the `Dockerfile` → instance type **Free**.
2. Add these environment variables:
   - `DATABASE_URL`, `TOKEN_KEY`, `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`, all the same as the website.
   - the `S3_` values.
   - `WORKER_TOKEN`, a long random string.
3. A free Render service sleeps after about 15 minutes without traffic. So create a free job at [cron-job.org](https://cron-job.org) that runs **every minute** and opens `https://YOUR-WORKER.onrender.com/tick?token=YOUR_WORKER_TOKEN`. Each call wakes the service and publishes whatever is due. While it's awake, it also checks on its own every 30 seconds.

**The scheduler, option B: GitHub Actions (what we use: no card needed).** There's no server at all. GitHub runs scheduled jobs at most every 5 minutes, and often later at busy times, which is fine because YouTube itself releases public videos at the exact time; only unlisted and private posts can go out a few minutes late. The workflow is `.github/workflows/sentify-scheduler.yml` at the repo root. It runs `python worker.py once` every 5 minutes, and **Actions → Sentify scheduler → Run workflow** runs it straight away. Add the values from `worker/render.env` as repository secrets (**Settings → Secrets and variables → Actions**): `DATABASE_URL`, `TOKEN_KEY`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`. With the GitHub CLI, one command does it: `gh secret set -f MileStone-4/worker/render.env`.

Free plans change often, so check each provider's pricing page before relying on it.

## Files

| Path | What it is |
|---|---|
| `website/src/app/` | Pages: Dashboard, Products, Videos, Schedule (`/posts`), Channel, Terms, Privacy |
| `website/src/lib/actions.ts` | Every change a user can make (server actions), with validation |
| `website/src/lib/storage.ts` | Backblaze B2 / S3 signed links, or the local demo folder |
| `website/src/app/api/youtube/` | The OAuth connect and callback routes |
| `worker/worker.py` | The scheduler: claim, upload, retry, heartbeat |
| `worker/youtube.py` | YouTube resumable upload, thumbnails and error handling |
| `worker/app.py` | The scheduler as a small web service with `/tick` and `/health`, for free hosting |
| `worker/schema.sql` | The database tables |
