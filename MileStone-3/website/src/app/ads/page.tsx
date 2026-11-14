import type { Metadata } from "next";
import { AdsView } from "@/components/views/ads-view";
import {
  getAudience, getCampaignKpis, getCampaignPlatform, getM1Summary, getMonthly, getOverallKpis,
  getPeriod, getPlatformKpis, getWeekdayCvr,
} from "@/lib/data";

export const metadata: Metadata = { title: "Ad performance" };

export default async function AdsPage() {
  const [overall, platforms, campaigns, grid, audience, monthly, weekday, m1, period] = await Promise.all([
    getOverallKpis(), getPlatformKpis(), getCampaignKpis(), getCampaignPlatform(), getAudience(),
    getMonthly(), getWeekdayCvr(), getM1Summary(), getPeriod(),
  ]);
  return (
    <AdsView overall={overall} platforms={platforms} campaigns={campaigns} grid={grid} audience={audience}
      monthly={monthly} weekday={weekday} m1BestDay={m1.best_day} records={period.records} />
  );
}
