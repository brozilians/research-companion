import type { Metadata } from "next";
import { NewResearchView } from "@/views/new-research";

export const metadata: Metadata = { title: "New research" };

export default function Page() {
  return <NewResearchView />;
}
