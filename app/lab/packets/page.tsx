import type { Metadata } from "next";
import Link from "next/link";
import { PacketLab } from "@/components/lab/PacketLab";

export const metadata: Metadata = { title: "Packet builder — Packet Clash" };

/** `/lab/packets`: build IPv4 and TCP headers, checksum them and decode hex dumps. */
export default function PacketsPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-3 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-4">
      <header className="flex items-center justify-between font-pixel text-[10px] text-[#9d93d6]">
        <Link href="/lab" className="back-link py-2 hover:text-white">◀ LAB</Link>
        <h1 className="text-xs text-[#ffd257] sm:text-sm">PACKET BUILDER</h1>
      </header>
      <PacketLab />
    </main>
  );
}
