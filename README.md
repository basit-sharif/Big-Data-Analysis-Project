# Big Data Analysis Project

**Abdul Basit** (F2024376266) · Big Data Analytics Project · Dr. Raja Noshad Jamil

Both milestones use the same case study: **PakWheels**, a Pakistani car marketplace. Milestone 1 works out what PakWheels should post on YouTube. Milestone 2 works out where it should spend its advertising money.

## Milestone 1: Pakistani Social Media Content Detective

An AI-assisted recommendation engine that tells PakWheels **what to post next on YouTube**.

- Collects 8,460 comments from 114 car-review videos with the YouTube Data API.
- Cleans them and labels each comment positive, neutral or negative with the multilingual XLM-RoBERTa model. It handles English, Urdu and Roman Urdu.
- Finds which video formats, title styles and topics drive views and positive comments.
- Ranks the next videos to make. The top pick is an *MG HS Super Hybrid expert review*.

Folder: [`MileStone-1/`](MileStone-1/) · 4 notebooks · report: `Milestone-1_Report.docx`

## Milestone 2: Digital Advertising Budget Optimizer

A budget recommendation engine that answers **where PakWheels should spend the next Rs 1 million** across Facebook, Instagram, Google, TikTok and YouTube.

- Simulates 22 months of ad data (date, campaign, platform, impressions, clicks, spend, conversions, revenue, age, gender, city, device) at 10k, 100k, 1M and 10M records.
- Times the same job in **Pandas, MapReduce and Spark**. At 10M records Spark is about 5.9× faster than Pandas.
- Calculates CTR, CPC, CPA, conversion rate and ROAS by platform, campaign, audience and weekday.
- Fits a diminishing-returns curve for each platform and splits the budget: **Instagram 28%, Google 24%, YouTube 23%, Facebook 20%, TikTok 5%**. That is about 7% more expected revenue than the current split.

## How the milestones are linked

Milestone 2 reads Milestone 1's files and uses its **real results** in three places:

1. **Best posting day → simulation.** Milestone 1's day-of-week scores (Tuesday best) set how well YouTube ads convert on each weekday. Spark then finds Tuesday again in the 10M records.
2. **Viewer demand → budget.** YouTube's share of the Rs 1M is split across Milestone 1's five recommended videos, in proportion to how often viewers asked for them in the comments.
3. **Top video and viewer complaints → ad content.** What the YouTube ads promote and what they say come from Milestone 1.

Folder: [`MileStone-2/`](MileStone-2/) · 3 notebooks · report: `Milestone-2_Report.docx`

## Milestone 3: Sentify

A **Next.js website with Google sign-in**. The flow:

1. **Paste any YouTube video link.** A **Python service** fetches its comments and runs them through **Milestone 1**: cleaning, language tagging, XLM-RoBERTa sentiment, topics and viewer requests.
2. **The video is scored** against its channel's typical video.
3. **The Milestone 2 budget engine** plans how much to spend promoting the video, on which campaign, for whom and on which day.

Every analysis and comment is saved per user in **TiDB Cloud**, alongside the 10M ad records from Milestone 2.

Folder: [`MileStone-3/`](MileStone-3/) · run the service (`MileStone-3/service`) and the website (`MileStone-3/website`); see its README.

## Project 4: Sentify video publisher

An **automated product-video publishing platform**:

1. Users upload product photos from different angles.
2. They upload finished promo videos made with any outside tool.
3. They connect their **YouTube** channel with Google OAuth 2.0.
4. They pick a date and time. A **Python scheduler** then uploads each video through the **YouTube Data API** with its title, description, tags, thumbnail and visibility.

Files are stored in **Backblaze B2**, and records in **TiDB Cloud**. A dashboard tracks scheduled, pending, published and failed uploads, with the YouTube links.

Folder: [`MileStone-4/`](MileStone-4/) · run the website (`MileStone-4/website`) and the scheduler (`MileStone-4/worker`); see its README.

## How to run

Each milestone has its own `requirements.txt`. In that folder:

```bash
python3 -m pip install -r requirements.txt
```

Then run the notebooks in order (Step-1, Step-2, …).

- **Milestone 1** needs a YouTube API key in a `.env` file.
- **Milestone 2** needs Java 17 or newer for Spark. Its Step 1 creates the data files, including the 760 MB `ads_10m.csv`, which is not stored in the repo.
