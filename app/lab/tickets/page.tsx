import type { Metadata } from "next";
import Link from "next/link";
import { TroubleTickets } from "@/components/lab/TroubleTickets";

export const metadata: Metadata = { title: "Trouble tickets — Packet Clash" };

/** `/lab/tickets`: multi-step incidents to diagnose. */
export default function TicketsPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-3 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-4">
      <header className="flex items-center justify-between font-pixel text-[10px] text-[#9d93d6]">
        <Link href="/lab" className="back-link py-2 hover:text-white">◀ LAB</Link>
        <h1 className="text-xs text-[#ffd257] sm:text-sm">TROUBLE TICKETS</h1>
      </header>
      <TroubleTickets />
    </main>
  );
}
