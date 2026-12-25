import type { Metadata } from "next";
import { PapersView } from "@/views/papers";

export const metadata: Metadata = { title: "Papers" };

export default function Page() {
  return <PapersView />;
}
