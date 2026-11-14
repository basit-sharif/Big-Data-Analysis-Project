import type { Metadata } from "next";
import { ContentView } from "@/components/views/content-view";
import {
  getCarDemand, getDayScores, getFormatScores, getM1Summary, getRecommendations, getSentimentByLanguage,
  getTitleStyles, getTopics,
} from "@/lib/data";

export const metadata: Metadata = { title: "YouTube content" };

export default async function ContentPage() {
  const [m1, languages, formats, styles, days, topics, demand, recs] = await Promise.all([
    getM1Summary(), getSentimentByLanguage(), getFormatScores(), getTitleStyles(), getDayScores(),
    getTopics(), getCarDemand(), getRecommendations(),
  ]);
  return <ContentView m1={m1} languages={languages} formats={formats} styles={styles} days={days} topics={topics} demand={demand} recs={recs} />;
}
