import type { Metadata } from "next";
import { OptimizerView } from "@/components/views/optimizer-view";
import {
  getCampaignPlatform, getCurves, getEngineSettings, getRecommendations, getTrueSlopes, getWeekdayCvr, getWeekly,
} from "@/lib/data";

export const metadata: Metadata = { title: "Budget optimizer" };

export default async function OptimizerPage() {
  const [curves, weekly, settings, grid, recs, weekday, trueSlopes] = await Promise.all([
    getCurves(), getWeekly(), getEngineSettings(), getCampaignPlatform(), getRecommendations(), getWeekdayCvr(), getTrueSlopes(),
  ]);
  const youtube = weekday.filter((w) => w.platform === "YouTube").sort((a, b) => b.cvr - a.cvr);
  return (
    <OptimizerView curves={curves} weekly={weekly} settings={settings} grid={grid} recs={recs}
      youtubeBestDay={youtube[0]?.weekday ?? "Tuesday"} trueSlopes={trueSlopes} />
  );
}
