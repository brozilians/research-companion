import type { Metadata } from "next";
import { AskView } from "@/views/ask";

export const metadata: Metadata = { title: "Ask Claude" };

export default function Page() {
  return <AskView />;
}
