import type { Metadata } from "next";
import { TheoryView } from "@/views/theories";

export const metadata: Metadata = { title: "Theory" };

export default async function Page({ params }: PageProps<"/theories/[slug]">) {
  const { slug } = await params;
  return <TheoryView slug={decodeURIComponent(slug)} />;
}
