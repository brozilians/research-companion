import type { Metadata } from "next";
import { ResearcherView } from "@/views/researchers";

export const metadata: Metadata = { title: "Researcher" };

export default async function Page({ params }: PageProps<"/researchers/[id]">) {
  const { id } = await params;
  return <ResearcherView id={id} />;
}
