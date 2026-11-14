"use client";

import { ChartCard } from "@/components/chart-card";
import { HBars } from "@/components/charts/html-charts";
import { Lines } from "@/components/charts/recharts";
import { Card, Grid, PageHeader, Section, StatTile } from "@/components/ui";
import { ENGINE_COLOR, compact, seconds } from "@/lib/format";
import type { Benchmark } from "@/lib/types";

const SIZE = (n: number) => ({ 10000: "10k", 100000: "100k", 1000000: "1M", 10000000: "10M" } as Record<number, string>)[n] ?? compact(n);

export function BigDataView({ bench }: { bench: Benchmark }) {
  const last = bench.runs[bench.runs.length - 1];
  const sparkX = last.pandas / last.spark;
  const mem10m = bench.pandas_memory_gb[bench.pandas_memory_gb.length - 1].gb;
  const workers1 = bench.workers[0].seconds, workersN = bench.workers[bench.workers.length - 1];
  const memory = [
    ...bench.pandas_memory_gb.map((m) => ({ label: `${SIZE(m.records)} records`, value: m.gb, color: "var(--s1)" })),
    { label: "100M (projected)", value: mem10m * 10, color: "var(--neg)" },
  ];

  return (
    <div>
      <PageHeader eyebrow="Milestone 2 · Big Data" title="Pandas vs MapReduce vs Spark">
        The same job (add up the five totals for each platform, then work out the KPIs) on 10,000 up to 10 million records.
        Every test ran 3 times on a {bench.cores}-core laptop, and we kept the median time. All three tools gave exactly the same totals.
      </PageHeader>

      <Grid>
        <StatTile label="Biggest file" value="10M records" note={`${bench.file_mb["10m"].toFixed(0)} MB of CSV`} />
        <StatTile label="Spark on 10M records" value={`${sparkX.toFixed(1)}× faster`} note={`than Pandas (${seconds(last.spark)} vs ${seconds(last.pandas)})`} />
        <StatTile label="Pandas memory for 10M" value={`${mem10m.toFixed(1)} GB`} note={`100M records would need about ${(mem10m * 10).toFixed(0)} GB (laptop has ${bench.ram_gb} GB)`} />
        <StatTile label="MapReduce with 10 workers" value={`${(workers1 / workersN.seconds).toFixed(1)}× faster`} note={`than with 1 worker (${workers1} s → ${workersN.seconds} s)`} />
      </Grid>

      <Section title="The race" intro="Both axes are on log scales: each step is 10× more records. Small files favour Pandas; big files favour the parallel tools.">
        <ChartCard
          title="Seconds to calculate the platform KPIs"
          subtitle="Lower is faster"
          table={{
            columns: [{ key: "r", label: "Records" }, { key: "p", label: "Pandas", align: "right" }, { key: "m", label: "MapReduce", align: "right" }, { key: "s", label: "Spark", align: "right" }],
            rows: bench.runs.map((r) => ({ r: r.records.toLocaleString(), p: seconds(r.pandas), m: seconds(r.mapreduce), s: seconds(r.spark) })),
          }}
          footer={`Spark also needs about ${bench.spark_startup_s} s to start, once per session (not included above).`}
        >
          <Lines
            data={bench.runs}
            x="records"
            series={[
              { key: "pandas", label: "Pandas", color: ENGINE_COLOR.pandas },
              { key: "mapreduce", label: "MapReduce", color: ENGINE_COLOR.mapreduce },
              { key: "spark", label: "Spark", color: ENGINE_COLOR.spark },
            ]}
            logX
            logY
            xTicks={bench.runs.map((r) => r.records)}
            yTicks={[0.01, 0.1, 1, 10]}
            xFormat={(v) => SIZE(Number(v))}
            yFormat={(v) => `${v} s`}
            valueFormat={(v) => seconds(v)}
            endLabels={false}
            height={320}
          />
        </ChartCard>
      </Section>

      <div className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard
          title="Why Pandas hits a wall: memory"
          subtitle="Pandas holds the whole table in memory"
          table={{ columns: [{ key: "l", label: "File" }, { key: "v", label: "Memory", align: "right" }], rows: memory.map((m) => ({ l: m.label, v: `${m.value.toFixed(2)} GB` })) }}
          footer="MapReduce and Spark hold only one block per worker at a time, so they can handle files bigger than memory, or spread across many computers."
        >
          <HBars data={memory} format={(v) => `${v < 1 ? v.toFixed(2) : v.toFixed(1)} GB`} reference={{ value: bench.ram_gb, label: `${bench.ram_gb} GB = this laptop's memory` }} highlight="none" labelWidth="8.5rem" />
        </ChartCard>
        <ChartCard
          title="Adding workers: MapReduce on 10M records"
          subtitle="The key idea of Big Data: to go faster, add workers"
          table={{ columns: [{ key: "w", label: "Workers" }, { key: "s", label: "Seconds", align: "right" }], rows: bench.workers.map((w) => ({ w: w.workers, s: seconds(w.seconds) })) }}
        >
          <Lines data={bench.workers} x="workers" series={[{ key: "seconds", label: "seconds", color: ENGINE_COLOR.mapreduce }]} valueFormat={(v) => seconds(v)} yFormat={(v) => `${v} s`} xFormat={(v) => `${v}`} endLabels={false} height={240} />
        </ChartCard>
      </div>

      <Section title="How our MapReduce job works" intro="Written in Python (mapreduce_kpis.py). The same mapper and reducer also run on a Hadoop cluster with Hadoop Streaming.">
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { t: "Split", d: "Cut the CSV into 32 MB blocks, like HDFS (at least one per core)." },
            { t: "Map", d: "Each worker reads its block and emits (platform, [impressions, clicks, spend, conversions, revenue])." },
            { t: "Combine", d: "Each worker adds up its own pairs first, so it sends 5 totals, not millions of pairs." },
            { t: "Shuffle", d: "Group every worker's results by platform." },
            { t: "Reduce", d: "Add up each platform's values, then work out the KPIs." },
          ].map((s, i) => (
            <li key={s.t}>
              <Card className="h-full">
                <span className="text-xs font-semibold text-accent">Step {i + 1}</span>
                <p className="mt-1 font-semibold text-ink">{s.t}</p>
                <p className="mt-1.5 text-sm leading-6 text-ink-2">{s.d}</p>
              </Card>
            </li>
          ))}
        </ol>
      </Section>
    </div>
  );
}
