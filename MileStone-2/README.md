# Milestone 2: Digital Advertising Budget Optimizer

A budget recommendation engine that answers **where PakWheels should spend the next Rs 1 million** across Facebook, Instagram, Google, TikTok and YouTube. It builds on Milestone 1: the YouTube budget promotes the video Milestone 1 recommended first.

## Notebooks (run in order)

| Step | Notebook | What it does | Saves |
|---|---|---|---|
| 1 | `Step-1_Generate_data.ipynb` | Simulates 22 months of ad data with 12 columns (date, campaign, platform, impressions, clicks, spend, conversions, revenue, age, gender, city, device) at 4 sizes | `data/ads_10k.csv`, `ads_100k.csv`, `ads_1m.csv`, `ads_10m.csv` |
| 2 | `Step-2_Benchmark_Pandas_MapReduce_Spark.ipynb` | Times the same KPI job in Pandas, MapReduce (`mapreduce_kpis.py`) and Spark, and checks they give the same answer | (results shown in the notebook) |
| 3 | `Step-3_Performance_and_budget_engine.ipynb` | Spark calculates CTR, CPC, CPA, conversion rate and ROAS; the engine fits diminishing-returns curves and splits the budget | `Step-3_budget_plan.csv` |

`mapreduce_kpis.py` is the MapReduce job (mapper, combiner and reducer). Step 2 writes it. It also runs as a Hadoop Streaming job:

```bash
cat data/ads_10k.csv | python3 mapreduce_kpis.py map | sort | python3 mapreduce_kpis.py reduce
```

## Key results

| 10M records | Pandas | MapReduce | Spark |
|---|---|---|---|
| Time | 7.79 s | 1.99 s | **1.38 s** |

- **Small files:** Pandas wins (0.01 s at 10k records).
- **Large files:** Pandas needed 4.1 GB of memory for 10M records, so 100M would not fit in a 16 GB laptop.
- **Recommended split for Rs 1M over 4 weeks:** Instagram 28%, Google 24%, YouTube 22%, Facebook 21%, TikTok 5%. The current split is 31% Facebook and 21% TikTok.
- **Expected gain:** about 7.2% more revenue (Rs 300,000 over 4 weeks) than keeping the current split.
- **Self-check:** the engine found the true diminishing-returns values built into the data to within 0.07 on every platform.

The data is **simulated**, so the exact percentages reflect our assumptions. The same notebooks work on a real ad-platform export with the same 12 columns.

The full write-up is in `Milestone-2_Report.docx`.

## How to run

```bash
python3 -m pip install -r requirements.txt
```

Spark needs **Java 17 or newer** (check with `java -version`). Run the three notebooks in order.

Step 1 creates the data files. They need about 1 GB of disk, and the 760 MB `ads_10m.csv` is not stored in the repo. On a computer with less than 8 GB of memory, change `DATA_FILE` in Step 3 to `"data/ads_1m.csv"`.
