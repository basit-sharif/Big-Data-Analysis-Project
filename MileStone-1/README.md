# Milestone 1: Pakistani Social Media Content Detective

An AI-assisted marketing recommendation engine that tells **PakWheels** (2.86M YouTube subscribers) **what to post next on YouTube**. It reads viewers' comments in English, Urdu and Roman Urdu, labels their mood with AI, and turns the patterns into a ranked list of next videos.

## Notebooks (run in order)

| Step | Notebook | What it does | Saves |
|---|---|---|---|
| 1 | `Step-1_Data-collection_main.ipynb` | Fetches 114 car-review videos and 8,460 comments with the YouTube Data API v3 | `videos.csv`, `comments.csv` |
| 2 | `Step-2_Clean_data.ipynb` | Removes spam, emoji-only and duplicate comments (7,915 left) and tags each comment's language | `comments_clean.csv` |
| 3 | `Step-3_Sentiment_analysis.ipynb` | Labels each comment positive, neutral or negative with XLM-RoBERTa | `Step-3_comments_with_sentiment.csv` |
| 4 | `Step-4_Recommendation_engine.ipynb` | Scores video formats, titles and timing, finds viewer requests and complaint topics, and ranks the next videos | `Step-4_recommendations.csv` |

## Key results

- **Sentiment:** 37.1% of comments are negative, 33.5% neutral and 29.5% positive. Positive comments get about twice as many likes.
- **Top recommendation:** an *MG HS Super Hybrid expert review*. It has the most viewer requests and isn't on the channel yet.
- **Title style:** titles in Roman Urdu got 133k median views against 92k for the rest.

The full write-up is in `Milestone-1_Report.docx`.

## How to run

```bash
python3 -m pip install -r requirements.txt
```

Create a `.env` file in this folder containing `YOUTUBE_API_KEY=your-key`. On Google Colab, add the key under **Secrets** instead. Then run the notebooks in order.
