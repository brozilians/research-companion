import type { Metadata } from "next";
import { AreasView } from "@/views/areas";

export const metadata: Metadata = { title: "Research areas" };

export default function Page() {
  return <AreasView />;
}
