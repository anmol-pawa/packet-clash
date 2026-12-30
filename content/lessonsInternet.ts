/**
 * Gym 17 "Internet-scale" lesson cards (ROADMAP 9.1a). Worked numbers come from
 * the `lib/net/internet` solvers. They join `LESSONS` when the gym's town is
 * added (9.1c).
 */
import { HIJACK_DEMO, LONGHAUL_KM, POLICY_PATHS, hijackDemo, longhaulDemo, dnssecDemo, policyDemo } from "@/game/art/internetFigures";
import { firstByteMs } from "@/lib/net/internet";
import type { Lesson } from "./lessons";

const policy = policyDemo();
const hijack = hijackDemo();
const chain = dnssecDemo();
const haul = longhaulDemo();
const ms = (x: number) => `${+x.toFixed(1)} ms`;

export const INTERNET_LESSONS: readonly Lesson[] = [
  {
    id: "bgp-policy",
    title: "BGP policy and route leaks",
    figure: "policy",
    caption: "Money shapes routes: you only carry traffic for someone who pays you, or for yourself.",
    paras: [
      "Neighbouring ASes are usually customer, provider (transit) or peer. The common export rule: your own routes and your customers' routes go to everyone; routes from peers and providers go only to customers. A path that obeys it climbs, crosses at most one peering link and descends.",
      "Choosing among paths starts with local preference, your own policy, so operators rank customer routes above peer routes and peer above provider. Then come AS_PATH length, origin, MED, eBGP over iBGP, IGP cost and router ID.",
      "A route leak is an announcement that breaks the export rule, such as passing one provider's routes to another. Defences: import and export filters, maximum-prefix limits, and BGP roles with the Only to Customer attribute (RFC 9234).",
    ],
    example: {
      title: "Policy beats a shorter path",
      lines: [
        ...POLICY_PATHS.map((p) => `Via ${p.id}: local pref ${p.localPref}, AS_PATH ${p.asPath.join(" ")}.`),
        `Best is the ${policy.best.id} path, decided by ${policy.decidedBy}.`,
      ],
    },
  },
  {
    id: "bgp-hijack",
    title: "Prefix hijacks and RPKI",
    figure: "hijack",
    caption: "A more specific announcement pulls traffic away, whoever makes it.",
    paras: [
      "BGP trusts what neighbours say. If another AS announces your prefix, part of the internet may send it your traffic; if it announces a more specific piece, longest-prefix match sends it everything for that piece.",
      "With RPKI the address holder signs a ROA naming the origin AS and a maximum length. A validating router marks each route valid, invalid or not-found and normally drops invalid ones.",
      "Origin validation checks only the origin. A forged path ending in the right AS still passes; path checks such as ASPA are still an IETF draft, not an RFC (as of December 2026).",
    ],
    example: {
      title: "A /25 carved out of a signed /24",
      lines: [
        `AS${HIJACK_DEMO.routes[0].originAs} holds ${HIJACK_DEMO.routes[0].prefix} and has a ROA for it.`,
        `AS${HIJACK_DEMO.routes[1].originAs} announces ${HIJACK_DEMO.routes[1].prefix}.`,
        `Without validation, ${HIJACK_DEMO.dest} goes to AS${hijack.open}.`,
        `Dropping invalid routes, it goes to AS${hijack.filtered}.`,
      ],
    },
  },
  {
    id: "anycast-cdn",
    title: "Peering, anycast and CDN steering",
    figure: "anycast",
    caption: "Anycast announces one address from many places and lets routing choose.",
    paras: [
      "Settlement-free peering swaps traffic between two networks and their customers without payment; transit is bought reach to everything. An internet exchange point is a shared switch fabric where many networks peer, often through a route server. Transit is often billed at the 95th percentile of usage samples.",
      "With anycast, many sites announce the same prefix and each packet goes to whichever site routing prefers. It suits DNS and CDNs; a routing change can move a long TCP connection to a site that does not know it.",
      "CDNs also steer with DNS, answering with an edge near the resolver (or near the client's subnet when EDNS Client Subnet is sent). Short TTLs speed failover at the price of more queries.",
    ],
  },
  {
    id: "dnssec",
    title: "DNSSEC: signed answers",
    figure: "dnssec",
    caption: "Each parent signs a DS that points at its child's key.",
    paras: [
      "DNSSEC adds signatures (RRSIG) and public keys (DNSKEY) to DNS. The parent zone publishes a signed DS record, a digest of the child's key, so trust runs from the root key a resolver already holds down to the answer.",
      "A validating resolver finds the data secure, insecure (no DS, so no promise was made) or bogus (a promise it cannot verify). Bogus answers become SERVFAIL, so an expired signature or a botched key change takes a domain offline for validating users.",
      "It proves origin and integrity, including signed proof that a name does not exist (NSEC or NSEC3). It does not encrypt; DoT and DoH hide queries from the path.",
    ],
    example: {
      title: "Three states of example.org",
      lines: [`DS and signatures match: ${chain.ok}.`, `No DS in org: ${chain.noDs}.`, `DS present, signatures expired: ${chain.stale}.`],
    },
  },
  {
    id: "latency-budget",
    title: "Long-haul latency budgets",
    figure: "longhaul",
    caption: "Bandwidth can be bought; distance cannot.",
    paras: [
      "Light in fibre covers about 200 km per millisecond. Great-circle distance gives a floor: real cables, undersea ones included, take longer routes, and queues add more.",
      "A new HTTPS connection over TCP with TLS 1.3 needs three round trips before the first response byte; over QUIC it needs two. So a distant origin hurts several times over, and a nearby edge or a reused connection is the real fix.",
    ],
    example: {
      title: `${LONGHAUL_KM.origin.toLocaleString("en-US")} km away versus an edge ${LONGHAUL_KM.edge} km away`,
      lines: [
        `Round trip: ${ms(haul.origin)} to the origin, ${ms(haul.edge)} to the edge.`,
        `First byte, TCP and TLS 1.3: ${ms(firstByteMs(LONGHAUL_KM.origin, "tcp+tls1.3"))} against ${ms(firstByteMs(LONGHAUL_KM.edge, "tcp+tls1.3"))}.`,
        `First byte, QUIC: ${ms(firstByteMs(LONGHAUL_KM.origin, "quic"))} against ${ms(firstByteMs(LONGHAUL_KM.edge, "quic"))}.`,
      ],
    },
  },
];
