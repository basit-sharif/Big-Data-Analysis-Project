# Milestone 2: Digital Advertising Budget Optimizer

A budget recommendation engine that answers **where PakWheels should spend the next Rs 1 million** across Facebook, Instagram, Google, TikTok and YouTube.

## Link to Milestone 1

This milestone reads Milestone 1's files from `../MileStone-1/` and uses its **real results** in three places:

| From Milestone 1 (real data) | Used here for |
|---|---|
| Posting-day scores of 94 videos (views, engagement, AI comment mood). Tuesday is best. | **Step 1:** YouTube ads convert ×1.21 on Tuesday, down to ×0.91 on Thursday. **Step 3:** Spark finds Tuesday again in 10M records. |
| Viewer demand for the 5 recommended videos (requests + likes ÷ 10) | **Step 3:** splits YouTube's budget across those videos |
| Top video, title and topics viewers complain about | **Step 3:** what the YouTube ads promote and say |

## Notebooks (run in order)

| Step | Notebook | What it does | Saves |
|---|---|---|---|
| 1 | `Step-1_Generate_data.ipynb` | Recomputes Milestone 1's posting-day scores, then simulates 22 months of ad data with 12 columns (date, campaign, platform, impressions, clicks, spend, conversions, revenue, age, gender, city, device) at 4 sizes | `data/ads_10k.csv`, `ads_100k.csv`, `ads_1m.csv`, `ads_10m.csv` |
| 2 | `Step-2_Benchmark_Pandas_MapReduce_Spark.ipynb` | Times the same KPI job in Pandas, MapReduce (`mapreduce_kpis.py`) and Spark, and checks they give the same answer | (results shown in the notebook) |
| 3 | `Step-3_Performance_and_budget_engine.ipynb` | Spark calculates CTR, CPC, CPA, conversion rate and ROAS (including by weekday); the engine fits diminishing-returns curves, splits the budget, and splits YouTube's money across Milestone 1's videos | `Step-3_budget_plan.csv` |

`mapreduce_kpis.py` is the MapReduce job (mapper, combiner and reducer). Step 2 writes it. It also runs as a Hadoop Streaming job:

```bash
cat data/ads_10k.csv | python3 mapreduce_kpis.py map | sort | python3 mapreduce_kpis.py reduce
```

## Key results

| 10M records | Pandas | MapReduce | Spark |
|---|---|---|---|
| Time | 7.91 s | 1.70 s | **1.34 s** |

- **Small files:** Pandas wins (0.01 s at 10k records).
- **Large files:** Pandas needed 4.1 GB of memory for 10M records, so 100M would not fit in a 16 GB laptop.
- **Recommended split for Rs 1M over 4 weeks:** Instagram 28%, Google 24%, YouTube 23%, Facebook 20%, TikTok 5%. The current split is 31% Facebook and 21% TikTok.
- **Expected gain:** about 7.1% more revenue (Rs 300,000 over 4 weeks) than keeping the current split.
- **YouTube's Rs 230,000:** MG HS Super Hybrid Rs 62k, Chery Tiggo 9 Rs 56k, Jaecoo J5 Rs 53k, BYD Atto 2 Rs 35k, Jaecoo J7 Rs 24k, run heaviest on Tuesdays.
- **Self-check:** the engine found the true diminishing-returns values built into the data to within 0.07 on every platform.

The data is **simulated**, so the exact percentages reflect our assumptions. The same notebooks work on a real ad-platform export with the same 12 columns.

The full write-up is in `Milestone-2_Report.docx`.

## How to run

```bash
python3 -m pip install -r requirements.txt
```

Spark needs **Java 17 or newer** (check with `java -version`). Run the three notebooks in order.

Step 1 creates the data files. They need about 1 GB of disk, and the 760 MB `ads_10m.csv` is not stored in the repo. On a computer with less than 8 GB of memory, change `DATA_FILE` in Step 3 to `"data/ads_1m.csv"`.
