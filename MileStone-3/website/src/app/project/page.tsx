import { OverviewView } from "@/components/views/overview-view";
import { DATA_SOURCE, getBenchmark, getCurves, getM1Summary, getOverallKpis, getRecommendations } from "@/lib/data";

export const metadata = { title: "Project overview" };

export default async function ProjectOverview() {
  const [m1, overall, curves, recs, bench] = await Promise.all([
    getM1Summary(), getOverallKpis(), getCurves(), getRecommendations(), getBenchmark(),
  ]);
  const last = bench.runs[bench.runs.length - 1];
  return <OverviewView m1={m1} overall={overall} curves={curves} topVideo={recs[0]} speedup={last.pandas / last.spark} source={DATA_SOURCE} />;
}
