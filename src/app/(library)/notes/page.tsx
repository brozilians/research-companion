import type { Metadata } from "next";
import { NotesView } from "@/views/notes";

export const metadata: Metadata = { title: "Notes" };

export default function Page() {
  return <NotesView />;
}
