"use client";

import { ChartCard, DataTable } from "@/components/chart-card";
import { Heatmap, HBars, SegmentedBar } from "@/components/charts/html-charts";
import { Columns, Lines } from "@/components/charts/recharts";
import { Card, Grid, PageHeader, Section, StatTile, Swatch } from "@/components/ui";
import { PLATFORMS } from "@/lib/engine";
import { PLATFORM_COLOR, PLATFORM_INK, num, pct, rs, rsCompact, WEEKDAYS } from "@/lib/format";
import type { AudienceDimension, AudienceRow, CampaignKpi, CampaignPlatformRow, KpiRow, MonthRow, PlatformKpi, WeekdayRow } from "@/lib/types";

const DIMS: { key: AudienceDimension; title: string }[] = [
  { key: "age", title: "Age" },
  { key: "gender", title: "Gender" },
  { key: "city", title: "City" },
  { key: "device", title: "Device" },
];

export function AdsView({ overall, platforms, campaigns, grid, audience, monthly, weekday, m1BestDay, records }: {
  overall: KpiRow;
  platforms: PlatformKpi[];
  campaigns: CampaignKpi[];
  grid: CampaignPlatformRow[];
  audience: Record<AudienceDimension, AudienceRow[]>;
  monthly: MonthRow[];
  weekday: WeekdayRow[];
  m1BestDay: string;
  records: number;
}) {
  const ordered = PLATFORMS.map((p) => platforms.find((x) => x.platform === p)!);
  const best = [...platforms].sort((a, b) => b.roas - a.roas)[0];
  const worst = [...platforms].sort((a, b) => a.roas - b.roas)[0];
  const campaignNames = [...new Set(grid.map((g) => g.campaign))];
  const yt = WEEKDAYS.map((d) => ({ day: d, cvr: weekday.find((w) => w.platform === "YouTube" && w.weekday === d)?.cvr ?? 0 }));
  const ytBest = [...yt].sort((a, b) => b.cvr - a.cvr)[0];
  const ytWorst = [...yt].sort((a, b) => a.cvr - b.cvr)[0];

  return (
    <div>
      <PageHeader eyebrow="Milestone 2 · Ad performance" title="How is every rupee of advertising doing?">
        22 months of simulated PakWheels advertising: {records >= 1e6 ? `${records / 1e6} million` : records.toLocaleString()} records across five platforms and five campaigns.
        Spark worked out every KPI from the summed totals.
      </PageHeader>

      <Grid>
        <StatTile label="Ad spend" value={rsCompact(overall.spend)} note="January 2025 to October 2026" />
        <StatTile label="Revenue" value={rsCompact(overall.revenue)} note={`${num(overall.conversions)} conversions`} />
        <StatTile label="ROAS" value={overall.roas.toFixed(2)} note="Revenue ÷ ad spend" />
        <StatTile label="Cost per conversion (CPA)" value={rs(overall.cpa)} note={`CTR ${pct(overall.ctr, 2)} · CPC ${rs(overall.cpc, 2)}`} />
      </Grid>

      <Section title="By platform" intro={`${best.platform} earns the most per rupee but got only ${best.share.toFixed(0)}% of the budget. ${worst.platform} got ${worst.share.toFixed(0)}% for the lowest return.`}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.3fr]">
          <ChartCard
            title="ROAS by platform"
            subtitle="Rupees earned per rupee of ads"
            table={{ columns: [{ key: "p", label: "Platform" }, { key: "r", label: "ROAS", align: "right" }], rows: ordered.map((p) => ({ p: p.platform, r: p.roas.toFixed(2) })) }}
          >
            <HBars data={[...ordered].sort((a, b) => b.roas - a.roas).map((p) => ({ label: p.platform, value: p.roas }))} format={(v) => v.toFixed(2)} labelWidth="6.5rem" />
            <div className="mt-6">
              <p className="mb-2 text-sm text-ink-2">Share of past spend</p>
              <SegmentedBar parts={ordered.map((p) => ({ label: p.platform, value: p.spend, color: PLATFORM_COLOR[p.platform], ink: PLATFORM_INK[p.platform] }))} format={(v, s) => `${s.toFixed(0)}% · ${rsCompact(v)}`} />
            </div>
          </ChartCard>
          <Card>
            <h3 className="mb-4 text-base font-semibold text-ink">All KPIs</h3>
            <DataTable
              table={{
                columns: [
                  { key: "p", label: "Platform" }, { key: "ctr", label: "CTR", align: "right" }, { key: "cpc", label: "CPC", align: "right" },
                  { key: "cpa", label: "CPA", align: "right" }, { key: "cvr", label: "Conv. rate", align: "right" }, { key: "roas", label: "ROAS", align: "right" },
                ],
                rows: [
                  ...ordered.map((p) => ({
                    p: <span className="flex items-center gap-2"><Swatch color={PLATFORM_COLOR[p.platform]} />{p.platform}</span>,
                    ctr: pct(p.ctr, 2), cpc: rs(p.cpc, 2), cpa: rs(p.cpa), cvr: pct(p.cvr, 2),
                    roas: <span className={p.platform === best.platform ? "font-semibold" : ""}>{p.roas.toFixed(2)}</span>,
                  })),
                  { p: <span className="font-semibold">All platforms</span>, ctr: pct(overall.ctr, 2), cpc: rs(overall.cpc, 2), cpa: rs(overall.cpa), cvr: pct(overall.cvr, 2), roas: <span className="font-semibold">{overall.roas.toFixed(2)}</span> },
                ],
              }}
            />
            <p className="mt-4 text-xs leading-5 text-muted">CTR = clicks ÷ impressions · CPC = spend ÷ clicks · CPA = spend ÷ conversions · Conv. rate = conversions ÷ clicks · ROAS = revenue ÷ spend</p>
          </Card>
        </div>
      </Section>

      <Section title="Which campaign works where?" intro="ROAS of each campaign on each platform. This decides what to run on each platform.">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
          <ChartCard title="ROAS by campaign and platform" subtitle="Darker = more revenue per rupee">
            <Heatmap
              rows={campaignNames}
              cols={PLATFORMS}
              value={(r, c) => grid.find((g) => g.campaign === r && g.platform === c)?.roas ?? 0}
              format={(v) => v.toFixed(1)}
              rowLabel="Campaign"
            />
          </ChartCard>
          <ChartCard
            title="Campaign ROAS"
            subtitle="All platforms together"
            table={{ columns: [{ key: "c", label: "Campaign" }, { key: "s", label: "Spend", align: "right" }, { key: "a", label: "CPA", align: "right" }, { key: "r", label: "ROAS", align: "right" }], rows: campaigns.map((c) => ({ c: c.campaign, s: rsCompact(c.spend), a: rs(c.cpa), r: c.roas.toFixed(2) })) }}
          >
            <HBars
              data={[...campaigns].sort((a, b) => b.roas - a.roas).map((c) => ({ label: c.campaign, value: c.roas, tip: [{ label: "ROAS", value: c.roas.toFixed(2) }, { label: "CPA", value: rs(c.cpa) }, { label: "conversions", value: num(c.conversions) }] }))}
              format={(v) => v.toFixed(2)}
              labelWidth="8rem"
            />
          </ChartCard>
        </div>
      </Section>

      <Section title="Who responds best?" intro="ROAS by audience group across all platforms.">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {DIMS.map((d) => {
            const rows = audience[d.key].map((r) => ({ label: String(r[d.key]), value: r.roas, tip: [{ label: "ROAS", value: r.roas.toFixed(2) }, { label: "CPA", value: rs(r.cpa) }, { label: "spend", value: rsCompact(r.spend) }] }));
            return (
              <ChartCard key={d.key} title={d.title} table={{ columns: [{ key: "g", label: d.title }, { key: "r", label: "ROAS", align: "right" }], rows: rows.map((r) => ({ g: r.label, r: r.value.toFixed(2) })) }}>
                <HBars data={rows.sort((a, b) => b.value - a.value)} format={(v) => v.toFixed(2)} labelWidth="5.5rem" />
              </ChartCard>
            );
          })}
        </div>
      </Section>

      <Section title="Month by month" intro="Spend and ROAS on two separate charts. ROAS moves between 3.8 and 4.6, and months with more spend tend to have lower ROAS (correlation −0.64): that is diminishing returns.">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartCard title="Ad spend per month" table={{ columns: [{ key: "m", label: "Month" }, { key: "s", label: "Spend", align: "right" }, { key: "r", label: "ROAS", align: "right" }], rows: monthly.map((m) => ({ m: m.month, s: rsCompact(m.spend), r: m.roas.toFixed(2) })) }}>
            <Columns data={monthly} x="month" y="spend" name="spend" format={(v) => rsCompact(v)} axisFormat={(v) => (v === 0 ? "0" : `${+(v / 1e6).toFixed(2)}M`)} />
          </ChartCard>
          <ChartCard title="ROAS per month" subtitle="Axis starts at 3.5 to show the movement">
            <Lines data={monthly} x="month" series={[{ key: "roas", label: "ROAS", color: "var(--s1)" }]} valueFormat={(v) => v.toFixed(2)} yFormat={(v) => v.toFixed(1)} yDomain={[3.5, 5]} yTicks={[3.5, 4, 4.5, 5]} endLabels={false} height={260} />
          </ChartCard>
        </div>
      </Section>

      <Section title="Best day for YouTube adverts" intro={`Milestone 1 found PakWheels' YouTube audience responds best on ${m1BestDay}s. That real finding went into the simulation, and Spark finds it again in 10 million records.`}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
          <ChartCard
            title="YouTube conversion rate by weekday"
            subtitle={`${ytBest.day} ${pct(ytBest.cvr, 2)} vs ${ytWorst.day} ${pct(ytWorst.cvr, 2)}`}
            table={{ columns: [{ key: "d", label: "Day" }, { key: "c", label: "Conv. rate", align: "right" }], rows: yt.map((y) => ({ d: y.day, c: pct(y.cvr, 2) })) }}
          >
            <Columns data={yt} x="day" y="cvr" name="conversion rate" format={(v) => `${v.toFixed(1)}%`} highlight={(r) => r.day === ytBest.day} xFormat={(d) => d.slice(0, 3)} color="var(--s5)" />
          </ChartCard>
          <Card>
            <h3 className="text-base font-semibold text-ink">Other platforms stay flat</h3>
            <p className="mt-1 text-sm text-ink-2">Best day vs worst day, conversion rate</p>
            <ul className="mt-4 space-y-3">
              {PLATFORMS.map((p) => {
                const rows = weekday.filter((w) => w.platform === p);
                const hi = Math.max(...rows.map((r) => r.cvr)), lo = Math.min(...rows.map((r) => r.cvr));
                return (
                  <li key={p} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2 text-ink-2"><Swatch color={PLATFORM_COLOR[p]} />{p}</span>
                    <span className={`tabular ${p === "YouTube" ? "font-semibold text-ink" : "text-ink-2"}`}>+{((hi / lo - 1) * 100).toFixed(0)}%</span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-xs leading-5 text-muted">Only YouTube was given a weekday effect (from Milestone 1). The gaps on the other platforms are random noise.</p>
          </Card>
        </div>
      </Section>
    </div>
  );
}
