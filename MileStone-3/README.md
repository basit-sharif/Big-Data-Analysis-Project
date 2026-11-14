# Milestone 3: Sentify

**Sentify** is a website where you **paste any YouTube video link**. It then:

1. fetches the video's comments,
2. runs them through **Milestone 1**: cleaning, language tagging, XLM-RoBERTa AI sentiment, topics and viewer requests,
3. scores the video against its channel's typical video,
4. feeds that score into the **Milestone 2** budget engine to plan how to promote the video.

You sign in with **Google**, and every analysis is saved per user in **TiDB Cloud**. The original dashboards for Milestones 1 and 2 are still there too.

The original write-up is in `Milestone-3_Report.docx`.

## How it fits together

```
Browser ──► Next.js website (MileStone-3/website)
              │  Google sign-in (Auth.js) guards every page
              │  POST /api/analyze ──► Python pipeline service (MileStone-3/service)
              │                          YouTube Data API → clean → XLM-RoBERTa → topics, requests, score
              │  GET /api/jobs/:id ◄── progress, then the result
              │  saves the result + every comment ──► TiDB Cloud (app_analyses, app_comments)
              └─ result page: Milestone 1 insights + Milestone 2 promotion plan (engine runs in the browser)
```

- **Python service (`service/`):** a FastAPI app that runs Milestone 1 on one video.
  - The rules (language words, video formats, topics, car names, request words) are copied **word for word from the Milestone 1 notebooks** into `m1_rules.py` by a script.
  - It uses the same AI model as Milestone 1, on the Mac's GPU.
  - It analyses up to 2,000 of the most relevant comments, usually in under a minute.
  - Only the website can call it: every request needs a shared secret token.
- **The bridge into Milestone 2:** the video's performance score uses Milestone 1's formula (views, engagement and AI comment mood vs a typical full-length video on the same channel). It scales YouTube's response curve (limited to 0.5–1.5×), and the Milestone 2 engine then re-splits the budget. The plan says:
  - how much to spend promoting the video,
  - which campaign to run, who to target and on which day,
  - what the ad should say, based on this video's own comment concerns.
- **Privacy:** each user only ever sees their own analyses. A link to someone else's analysis shows "not found".
- **Terms & Privacy:** public pages at `/terms` and `/privacy`, linked from the footer and the sign-in screen. Saved analyses are deleted automatically after 30 days (`src/lib/retention.ts`). Users can delete one analysis, or all their data from History.

## Pages

| Page | What it shows |
|---|---|
| **Analyse** (`/`) | Paste a link, watch the 4 steps run live, and see your recent analyses |
| **Video analysis** (`/analyses/:id`) | Sentiment overall and by language, topics, viewer requests, the performance score, the **promotion plan** (with a budget slider), and every comment with its AI label |
| **History** (`/history`) | All your saved analyses |
| **Overview** (`/project`) | The headline results of the whole project |
| **YouTube study** (`/content`) | Milestone 1 on 7,915 PakWheels comments |
| **Ads** (`/ads`) | Milestone 2 KPIs from 10M ad records in TiDB |
| **Big Data** (`/big-data`) | Pandas vs MapReduce vs Spark |
| **Optimizer** (`/optimizer`) | The Milestone 2 budget engine, live |

## Run it

You need **two terminals**, Python 3.11+ and Node.js 20+.

**1. The pipeline service** (loads the AI model, then serves on port 8000):
```bash
cd MileStone-3/service
python3 -m pip install -r requirements.txt     # once
python3 -m uvicorn app:app --port 8000
```
It reads `SERVICE_TOKEN` from `service/.env`, and the YouTube API key from `MileStone-1/.env`.

**2. The website:**
```bash
cd MileStone-3/website
npm install                                    # once
npm run dev                                    # http://localhost:3000
```

### Settings (`website/.env`, git-ignored)

| Setting | What it is |
|---|---|
| `DATABASE_URL` | TiDB Cloud connection string (see below) |
| `PIPELINE_URL`, `PIPELINE_TOKEN` | Where the Python service runs, and the same token as in `service/.env` |
| `AUTH_SECRET` | Random secret that signs the sign-in cookie (already generated) |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Your Google OAuth client (see below) |
| `ALLOWED_EMAILS` | Optional: only these Google accounts may sign in, e.g. `me@gmail.com,teacher@gmail.com` |

### Google sign-in setup (once)

1. Open [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials). Use the same project as your YouTube API key.
2. If asked, set up the **OAuth consent screen**:
   - User type: **External**.
   - App name: "Sentify".
   - Add your email as a **test user**.
   - Links: App home page `http://localhost:3000`, Privacy policy `http://localhost:3000/privacy`, Terms of service `http://localhost:3000/terms`. Once deployed, use the public `https://` addresses instead; Google needs these to publish the app beyond test users.
3. **Create credentials → OAuth client ID → Web application.**
   - Authorized JavaScript origin: `http://localhost:3000`
   - Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
4. Copy the client ID and secret into `website/.env` as `AUTH_GOOGLE_ID=…` and `AUTH_GOOGLE_SECRET=…`, then restart the website.

When you deploy (e.g. to Vercel), add the deployed address as another origin and redirect URI.

## Database: TiDB Cloud Starter

1. Create a free **Starter** cluster (MySQL-compatible) at [tidbcloud.com](https://tidbcloud.com). Click **Connect**, generate a password, and paste the `mysql://` string into `website/.env` as `DATABASE_URL`. Whatever database name the URL ends in, the project uses its own `bigdata_project` database.
2. Load the Milestone 1 and 2 data (needs `python3 -m pip install pymysql pandas certifi`):
   ```bash
   cd MileStone-3/website
   python3 db/load_data.py --size 10m   # all 10M ad records, about 12 minutes, loaded in pieces of 500,000
   python3 db/load_data.py --check      # shows what is loaded
   ```
   This (re)creates the Milestone 1 and 2 tables from `db/schema.sql` and adds a TiFlash columnar copy of the ads table. The app's own tables (`app_analyses`, `app_comments`) are created if missing and never deleted.

Free Starter quota per cluster: 5 GiB row storage, 5 GiB columnar storage and 50 million request units a month.

## Code map

```
service/
├── app.py            FastAPI app: job queue, token check, loads the AI model once
├── pipeline.py       Milestone 1 Steps 1–4 for one video, plus the channel's typical video
└── m1_rules.py       rules copied word for word from the Milestone 1 notebooks
website/
├── db/schema.sql     TiDB tables and views; db/load_data.py loads them
└── src/
    ├── auth.ts       Google sign-in (Auth.js);  proxy.ts sends signed-out visitors to /signin
    ├── app/api/      analyze (start a job) and jobs/[jobId] (progress, then save to TiDB)
    ├── app/          the pages
    ├── lib/data.ts   Milestone 1/2 data (TiDB, or sample data);  lib/analyses.ts saved analyses
    ├── lib/engine.ts Milestone 2 budget engine;  lib/promotion.ts the video-score bridge
    └── components/   views and charts
```
