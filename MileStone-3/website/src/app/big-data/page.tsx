import type { Metadata } from "next";
import { BigDataView } from "@/components/views/bigdata-view";
import { getBenchmark } from "@/lib/data";

export const metadata: Metadata = { title: "Big Data race" };

export default async function BigDataPage() {
  return <BigDataView bench={await getBenchmark()} />;
}
