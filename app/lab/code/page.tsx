import type { Metadata } from "next";
import Link from "next/link";
import { CodeSession } from "@/components/lab/CodeSession";

export const metadata: Metadata = { title: "Code reading — Packet Clash" };

/** `/lab/code`: spot the bug or fill the blank in socket code. */
export default function CodePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-3 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-4">
      <header className="flex items-center justify-between font-pixel text-[10px] text-[#9d93d6]">
        <Link href="/lab" className="back-link py-2 hover:text-white">◀ LAB</Link>
        <h1 className="text-xs text-[#ffd257] sm:text-sm">CODE READING</h1>
      </header>
      <CodeSession />
    </main>
  );
}
