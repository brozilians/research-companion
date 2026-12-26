import type { Metadata } from "next";
import { ConnectView } from "@/views/connect";

export const metadata: Metadata = { title: "Set up Claude" };

export default function Page() {
  return <ConnectView />;
}
