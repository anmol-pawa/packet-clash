import { BANK } from "./questions/bank";
import { GENERATORS } from "./questions/generators";
import { LESSONS } from "./lessons";

/**
 * The curriculum coverage matrix behind docs/COVERAGE.md.
 *
 * Each row names a blueprint or interview topic and the content that covers it:
 * lesson ids, hand-written question id prefixes (`prefix-…`), generator ids
 * and, optionally, a lab. `tests/coverage.test.ts` checks that every reference
 * resolves, that each row's counts meet its stated minimum, and that
 * docs/COVERAGE.md is the file `renderCoverage()` produces
 * (`UPDATE_COVERAGE=1 npx vitest run tests/coverage.test.ts` rewrites it).
 */

export interface CoverageRow {
  topic: string;
  lessons?: readonly string[];
  /** Bank question id prefixes (the part before the first "-"). */
  bank?: readonly string[];
  /** Exact generator ids (computed, seeded problems). */
  gens?: readonly string[];
  /** Other interactive content: labs, captures, tools. */
  other?: string;
  /** A known hole, with the roadmap box that closes it. */
  gap?: string;
}

export interface CoverageSection {
  title: string;
  /** Where the topic list comes from, with the date it was last checked. */
  source: string;
  rows: readonly CoverageRow[];
}

export const COVERAGE: readonly CoverageSection[] = [
  {
    title: "CCNA 200-301: 1 Network Fundamentals (20%)",
    source: "Exam blueprint v1.1 as last known; the freshness pass (box 7.3) re-checks the version.",
    rows: [
      { topic: "Network components: routers, L2/L3 switches, APs, controllers, endpoints", lessons: ["layer-stack"], bank: ["router", "devices", "hub", "switch"], gens: ["gen-protocol-layer", "gen-sort-layers"] },
      { topic: "Topology architectures: 2-tier, 3-tier, spine-leaf, WAN, SOHO, on-prem and cloud", lessons: ["leaf-spine"], bank: ["dc", "wan"], gens: ["gen-sde-leafspine", "gen-sde-oversub", "gen-sde-fattree"] },
      { topic: "Physical interfaces and cabling: copper, fibre, PoE, duplex, collisions", lessons: ["csma-cd"], bank: ["ccna", "csma", "ethernet"], gens: ["gen-poe", "gen-cable", "gen-csma-backoff", "gen-min-frame"] },
      { topic: "TCP versus UDP", lessons: ["tcp-connection"], bank: ["tcp", "udp", "syn"], gens: ["gen-seq-ack", "gen-handshake-field"] },
      { topic: "IPv4 addressing and subnetting", lessons: ["subnetting", "vlsm"], bank: ["ipv4", "special"], gens: ["gen-subnet-hosts", "gen-prefix-for-hosts", "gen-network-address", "gen-broadcast-address", "gen-subnet-count", "gen-nth-subnet", "gen-vlsm", "gen-aggregate"] },
      { topic: "Private addressing (RFC 1918) and APIPA", bank: ["rfc1918", "apipa"], gens: ["gen-network-address"] },
      { topic: "IPv6 addressing: types, compression, EUI-64, subnetting", lessons: ["ipv6-slaac"], bank: ["ipv6", "v6"], gens: ["gen-ipv6-compress", "gen-ccna-eui64", "gen-ccna-v6type", "gen-ccna-v6subnet"] },
      { topic: "Wireless principles: channels, SSIDs, RF bands, overlap", lessons: ["wlan-channels"], bank: ["wlan"], gens: ["gen-ccna-wlanoverlap", "gen-ccna-wlanfreq"] },
      { topic: "Virtualization, containers and cloud basics", bank: ["dc"], gens: ["gen-sde-vxlan", "gen-sde-vpcips", "gen-sde-podcidr"] },
    ],
  },
  {
    title: "CCNA 200-301: 2 Network Access (20%)",
    source: "As above.",
    rows: [
      { topic: "VLANs, trunks, native VLAN, DTP, inter-VLAN routing", bank: ["vlan", "native", "dtp", "router"], gens: ["gen-vlan-domains"] },
      { topic: "Discovery protocols: CDP and LLDP", bank: ["cdp", "lldp"] },
      { topic: "EtherChannel: LACP, PAgP, static", lessons: ["etherchannel-modes"], bank: ["etherchannel"], gens: ["gen-ccna-etherchannel"] },
      { topic: "Spanning tree: root election, port roles, RSTP", lessons: ["stp-root-election"], bank: ["stp", "rstp"], gens: ["gen-stp-root", "gen-stp-blocked", "gen-ccna-stp-root", "gen-ccna-stp-port", "gen-ccna-stp-pathcost"] },
      { topic: "Wireless architectures: autonomous, lightweight, cloud AP modes, WLC", bank: ["wlan"], gap: "AP modes and WLC connections have only a handful of cards: box 7.2c." },
      { topic: "Layer 2 switching: MAC learning, flooding, frames", lessons: ["mac-learning"], bank: ["switch", "frame"], gens: ["gen-mac-flood", "gen-mac-last-frame", "gen-frame-class"] },
    ],
  },
  {
    title: "CCNA 200-301: 3 IP Connectivity (25%)",
    source: "As above.",
    rows: [
      { topic: "Routing table, route selection, administrative distance, metrics", lessons: ["longest-prefix"], bank: ["iprt", "default", "static"], gens: ["gen-route-select", "gen-ad-compare", "gen-floating-ad", "gen-lpm"] },
      { topic: "OSPFv2: neighbours, DR/BDR election, cost, areas", lessons: ["ospf-cost-dr"], bank: ["ospf"], gens: ["gen-ospf-path", "gen-ospf-dr"] },
      { topic: "First-hop redundancy: HSRP, VRRP, GLBP", bank: ["fhrp", "hsrp", "glbp"], gens: ["gen-ccna-hsrpelect", "gen-ccna-hsrpmac"] },
      { topic: "EIGRP (off the current blueprint, kept for the interview and legacy angle)", bank: ["eigrp"], gens: ["gen-eigrp-metric"] },
      { topic: "Routing protocol concepts: link state, distance vector, count to infinity", lessons: ["dijkstra", "bellman-ford", "count-to-infinity"], bank: ["ls", "rip", "dijkstra"], gens: ["gen-least-cost", "gen-first-hop", "gen-dijkstra-order", "gen-hop-limited", "gen-dv-rounds", "gen-count-to-infinity"] },
      { topic: "BGP and autonomous systems", lessons: ["bgp-as-path"], bank: ["bgp", "ebgp", "isc"], gens: ["gen-isc-bestpath", "gen-isc-leak", "gen-isc-hijack"] },
    ],
  },
  {
    title: "CCNA 200-301: 4 IP Services (10%)",
    source: "As above.",
    rows: [
      { topic: "NAT and PAT", lessons: ["nat-pat"], bank: ["nat"], gens: ["gen-ccna-natterm", "gen-ccna-natpool"] },
      { topic: "NTP", bank: ["ntp"], gens: ["gen-ccna-ntpstratum", "gen-ccna-ntpoffset", "gen-ccna-ntpdelay"] },
      { topic: "DHCP and DHCP relay", lessons: ["dhcp-dora"], bank: ["dhcp"], gens: ["gen-dhcp-timers"] },
      { topic: "DNS", lessons: ["dns-resolution"], bank: ["dns"], gens: ["gen-dns-cost"] },
      { topic: "SNMP and syslog", bank: ["snmp", "syslog"], gens: ["gen-ccna-syslog"] },
      { topic: "QoS: classification, marking, queuing, policing", bank: ["qos"], gens: ["gen-ccna-dscp"] },
      { topic: "SSH, and ICMP tools: ping and traceroute", bank: ["ssh", "ping", "traceroute"], gens: ["gen-ping-rate", "gen-traceroute", "gen-ping-payload"] },
      { topic: "TFTP and FTP file transfer", bank: ["mail", "ftp"] },
    ],
  },
  {
    title: "CCNA 200-301: 5 Security Fundamentals (15%)",
    source: "As above.",
    rows: [
      { topic: "Threats, vulnerabilities, exploits and mitigation", bank: ["attack", "firewall", "sec"] },
      { topic: "Access control lists", lessons: ["acl-matching"], bank: ["acl"], gens: ["gen-wildcard", "gen-wildcard-count", "gen-acl-verdict", "gen-acl-line"] },
      { topic: "Layer 2 security: port security, DHCP snooping, DAI", bank: ["port", "dai"], gens: ["gen-ccna-secport"] },
      { topic: "Device access, AAA, VPNs", bank: ["vpn", "sec", "aaa"] },
      { topic: "Wireless security: WPA2, WPA3, 802.1X", bank: ["sec"] },
    ],
  },
  {
    title: "CCNA 200-301: 6 Automation and Programmability (10%)",
    source: "As above.",
    rows: [
      { topic: "Controllers, SDN planes, REST, JSON, config management", bank: ["auto"], gens: ["gen-ccna-jsonip", "gen-ccna-jsoncount", "gen-ccna-restverb", "gen-ccna-plane"] },
    ],
  },
  {
    title: "SDE interviews: transport and application protocols",
    source: "Typical big-tech, startup and remote loops; the freshness pass (box 7.3) dates the HTTP/3, QUIC and TLS facts.",
    rows: [
      { topic: "TCP internals: handshake, teardown, TIME_WAIT, flow and congestion control", lessons: ["tcp-connection", "sliding-window", "congestion-control"], bank: ["handshake", "time", "flow", "fast", "aimd", "gbn", "tp"], gens: ["gen-rwnd", "gen-cwnd", "gen-gbn-sr", "gen-sde-mathis", "gen-sde-wscale", "gen-sde-slowstart", "gen-sde-timewait", "gen-sde-bufferbloat"] },
      { topic: "UDP, QUIC and HTTP/3, head-of-line blocking", lessons: ["http-versions", "tls-quic"], bank: ["http", "udp"], gens: ["gen-http-load", "gen-sde-slowphase"] },
      { topic: "DNS in depth: caching, TTL, resolvers, amplification", lessons: ["dns-resolution"], bank: ["dns"], gens: ["gen-dns-cost", "gen-sde-dnsspace", "gen-sde-amplify"] },
      { topic: "TLS, certificates and PKI", lessons: ["tls-handshake", "cert-chain", "diffie-hellman"], bank: ["tls13", "sym", "hybrid", "cert", "hash", "mac", "https", "fresh"], gens: ["gen-dh", "gen-rsa", "gen-sde-hsts"] },
      { topic: "Load balancing, consistent hashing, health checks", lessons: ["consistent-hash-ring", "l4-vs-l7"], bank: ["lb"], gens: ["gen-sde-wrr", "gen-sde-leastconn", "gen-sde-iphash", "gen-sde-modmoved", "gen-sde-ringmoved"] },
      { topic: "CDNs, caching and anycast", bank: ["lb", "sd", "cdn", "isc"], gens: ["gen-web-cache", "gen-sde-cdn", "gen-sde-firstbyte", "gen-isc-rtt", "gen-isc-p95", "gen-isc-dnssec"] },
      { topic: "Time-sensitive facts, dated: HTTP/3 and IPv6 adoption, ECH, post-quantum TLS, RPKI, CCNA blueprint version", bank: ["fresh"] },
      { topic: "Rate limiting and resilience: token bucket, backoff, circuit breaker", lessons: ["token-bucket"], bank: ["rl"], gens: ["gen-sde-tokenbucket", "gen-sde-fixedwindow", "gen-sde-backoff", "gen-sde-breaker", "gen-sde-retryamp"] },
      { topic: "Real-time media and push: WebRTC, RTP, WebSocket, polling", bank: ["rt"], gens: ["gen-sde-rtpjitter", "gen-sde-rtplost", "gen-sde-jitterbuf", "gen-sde-voip", "gen-sde-polling", "gen-sde-longpoll"] },
    ],
  },
  {
    title: "SDE interviews: systems, cloud and debugging",
    source: "As above.",
    rows: [
      { topic: "Sockets and server concurrency: backlog, fd limits, epoll loops", lessons: ["socket-limits"], bank: ["sock"], gens: ["gen-sde-backlog", "gen-sde-fdlimit", "gen-sde-threadmem", "gen-sde-looprate"] },
      { topic: "Debugging with real tools: curl, ss, dig, tcpdump, traceroute", bank: ["dbg"], gens: ["gen-sde-ttfb-curl", "gen-sde-jumphop", "gen-sde-mss", "gen-sde-pmtud", "gen-sde-ss"], other: "Packet-capture reading (`content/captures`)" },
      { topic: "Cloud networking: VPC CIDR planning, NAT gateways, peering, egress", bank: ["dc", "cloud"], gens: ["gen-sde-vpcips", "gen-sde-podcidr", "gen-sde-egress"] },
      { topic: "Data-centre fabrics: leaf-spine, oversubscription, VXLAN", lessons: ["leaf-spine"], bank: ["dc"], gens: ["gen-sde-oversub", "gen-sde-leafspine", "gen-sde-fattree", "gen-sde-vxlan"] },
      { topic: "Service mesh, zero trust and mTLS", bank: ["man", "dc", "websec"], gens: ["gen-man-mesh"] },
      { topic: "Kubernetes networking: CNI, Services, NetworkPolicy, Gateway API, eBPF", bank: ["man", "dc"], gens: ["gen-man-netpol", "gen-man-route", "gen-man-etp", "gen-sde-podcidr"] },
      { topic: "gRPC balancing and HTTP/3 rollout", bank: ["man", "rt"], gens: ["gen-man-grpclb", "gen-man-quicamp"] },
      { topic: "Web security: same-origin, CORS, cookies, HSTS, DDoS", bank: ["websec", "xss", "cookie"], gens: ["gen-sde-sameorigin", "gen-sde-samesite", "gen-sde-preflight", "gen-sde-hsts"] },
      { topic: "System-design capacity maths: QPS, bandwidth, fleet size, Little's law", bank: ["sd"], gens: ["gen-sde-peakqps", "gen-sde-bandwidth", "gen-sde-fleet", "gen-sde-little"] },
      { topic: "What happens when you type a URL", lessons: ["url-journey", "rtt-budget"], bank: ["journey", "url", "onlink"], gens: ["gen-journey-order", "gen-first-byte"] },
      { topic: "Mock interview loop", bank: ["iv"] },
    ],
  },
];

/** Hand-written bank questions whose id starts with `prefix-`. */
export const bankCount = (prefix: string): number => BANK.filter((q) => q.id === prefix || q.id.startsWith(`${prefix}-`)).length;

/** Every lesson id, across all gyms. */
export const lessonIds = (): Set<string> => new Set(Object.values(LESSONS).flat().map((l) => l.id));

const genIds = (): Set<string> => new Set(GENERATORS.map((g) => g.id));

export interface RowStats {
  lessons: number;
  questions: number;
  gens: number;
  /** Which of the three kinds of content the row has. */
  level: "strong" | "ok" | "thin";
}

export function rowStats(r: CoverageRow): RowStats {
  const lessons = r.lessons?.length ?? 0;
  const questions = (r.bank ?? []).reduce((n, p) => n + bankCount(p), 0);
  const gens = r.gens?.length ?? 0;
  const kinds = (lessons > 0 ? 1 : 0) + (questions >= 4 ? 1 : 0) + (gens > 0 ? 1 : 0);
  return { lessons, questions, gens, level: kinds >= 3 ? "strong" : kinds === 2 ? "ok" : "thin" };
}

/** Names in `r` that do not resolve to real content. */
export function unresolved(r: CoverageRow): string[] {
  const lessons = lessonIds();
  const gens = genIds();
  return [
    ...(r.lessons ?? []).filter((l) => !lessons.has(l)).map((l) => `lesson ${l}`),
    ...(r.bank ?? []).filter((p) => bankCount(p) === 0).map((p) => `bank ${p}-`),
    ...(r.gens ?? []).filter((g) => !gens.has(g)).map((g) => `generator ${g}`),
  ];
}

export function renderCoverage(): string {
  const out: string[] = [
    "# Curriculum coverage",
    "",
    "Generated from `content/coverage.ts` by `tests/coverage.test.ts`; do not edit by hand. Regenerate with `UPDATE_COVERAGE=1 npx vitest run tests/coverage.test.ts`.",
    "",
    "Columns: lesson cards, hand-written questions (counted by id prefix), seeded generators, and a status. **strong** = lesson, 4+ questions and a generator; **ok** = two of the three; **thin** = at most one.",
    "",
  ];
  const gaps: string[] = [];
  for (const s of COVERAGE) {
    out.push(`## ${s.title}`, "", `_${s.source}_`, "", "| Topic | Lessons | Questions | Generators | Status |", "| --- | --- | --- | --- | --- |");
    for (const r of s.rows) {
      const st = rowStats(r);
      const lessons = r.lessons?.map((l) => `\`${l}\``).join(", ") || "none";
      const extra = r.other ? ` ${r.other}.` : "";
      out.push(`| ${r.topic}${extra} | ${lessons} | ${st.questions} (${(r.bank ?? []).join(", ") || "none"}) | ${st.gens} | ${st.level} |`);
      if (r.gap) gaps.push(`- **${r.topic}**: ${r.gap}`);
    }
    out.push("");
  }
  out.push("## Known holes", "", ...gaps, "");
  return out.join("\n");
}
