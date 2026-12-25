import type { Metadata } from "next";
import { TheoriesView } from "@/views/theories";

export const metadata: Metadata = { title: "Theories" };

export default function Page() {
  return <TheoriesView />;
}
