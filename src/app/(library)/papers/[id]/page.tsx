import type { Metadata } from "next";
import { PaperView } from "@/views/papers";

export const metadata: Metadata = { title: "Paper" };

export default async function Page({ params }: PageProps<"/papers/[id]">) {
  const { id } = await params;
  return <PaperView id={id} />;
}
