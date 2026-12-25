import type { Metadata } from "next";
import { ResearchersView } from "@/views/researchers";

export const metadata: Metadata = { title: "Researchers" };

export default function Page() {
  return <ResearchersView />;
}
