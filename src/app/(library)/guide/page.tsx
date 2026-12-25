import type { Metadata } from "next";
import { GuideView } from "@/views/guide";

export const metadata: Metadata = { title: "Field guide" };

export default function Page() {
  return <GuideView />;
}
