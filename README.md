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
- Times the same job in **Pandas, MapReduce and Spark**. At 10M records Spark is about 5.6× faster than Pandas.
- Calculates CTR, CPC, CPA, conversion rate and ROAS by platform, campaign and audience.
- Fits a diminishing-returns curve for each platform and splits the budget: **Instagram 28%, Google 24%, YouTube 22%, Facebook 21%, TikTok 5%**. That is about 7% more expected revenue than the current split.
- Links back to Milestone 1: the YouTube budget promotes Milestone 1's top recommended video.

Folder: [`MileStone-2/`](MileStone-2/) · 3 notebooks · report: `Milestone-2_Report.docx`

## How to run

Each milestone has its own `requirements.txt`. In that folder:

```bash
python3 -m pip install -r requirements.txt
```

Then run the notebooks in order (Step-1, Step-2, …).

- **Milestone 1** needs a YouTube API key in a `.env` file.
- **Milestone 2** needs Java 17 or newer for Spark. Its Step 1 creates the data files, including the 760 MB `ads_10m.csv`, which is not stored in the repo.
