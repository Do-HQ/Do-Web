import { notFound } from "next/navigation";
import { NotePage } from "@/components/jotter/jotter-view";

export const metadata = { title: "Squiggle" };

export default async function JotterNotePage({ params }: { params: Promise<{ noteId: string }> }) {
  const { noteId } = await params;
  if (!/^[0-9a-fA-F-]{36}$/.test(noteId)) notFound();
  return <NotePage id={noteId} />;
}
