import { INTERNET_LESSONS } from "./lessonsInternet";
import { FRESHNESS_STAMP } from "@/content/freshness";
import { etherChannelOutcome } from "@/lib/net/lab";
import { encapsulate, totalBytes } from "@/game/engine/encap";
import { fabricDemo, ipv6Demo, natDemo, NAT_POOL, NAT_HOSTS, ospfDemo, wlanDemo, lbDemo, LB_WEIGHTS, LB_REQUESTS, socketDemo, SOCK_DEMO, V6_MAC, V6_PREFIX, FABRIC_SPINES, FABRIC_LEAF_PORTS, FABRIC_SPINE_PORTS, bucketDemo, BUCKET_CAPACITY, BUCKET_RATE, BUCKET_TIMES, ringDemo, RING_KEYS, CHANNEL_MODES, stpDemo, ACL_DEMO_LINES, ACL_DEMO_PROBES, aclHit, CERT_CHAIN, DH_DEMO, BF_DEST, DHCP_DEMO, DNS_FLOW, HTTP_DEMO, BGP_CHAIN, CRC_DEMO, CTI_GRAPH, CWND_DEMO, HANDSHAKE_DEMO, WINDOW_DEMO, windowSends, ROUTE_DEMO, FRAG_DEMO, HAMMING_DEMO, LPM_DEMO, MAC_DEMO, SUBNET_DEMO, VLSM_DEMO } from "@/game/art/lessons";
import { URL_JOURNEY, connectRtts, journeyRtts } from "@/lib/net/journey";
import { diffieHellman, TLS13_HANDSHAKE } from "@/lib/net/security";
import { DHCP_DORA, dhcpTimers, dnsCost, pageLoadRtts } from "@/lib/net/application";
import { acceptsAsPath, afterLinkChange, asPaths, bellmanFordRounds, dijkstra, dijkstraSteps, nextHop, pathTo } from "@/lib/net/routing";
import { fragment, longestPrefixMatch, splitSubnets, vlsmAllocate } from "@/lib/net/addressing";
import { blockSize, broadcastOf, formatCidr, formatIp, hostRange, parseCidr, parseIp, usableHosts } from "@/lib/net/ipv4";
import { ackAfter, cwndSeries, fullPipeWindow, goBackNTransmissions, handshake, selectiveRepeatTransmissions, windowUtilization } from "@/lib/net/transport";
import { evaluateAcl, parseAclLine } from "@/lib/net/acl";
import { crc, crcOk, hammingSyndrome } from "@/lib/net/errors";
import { backoffChoices, minFrameBits } from "@/lib/net/link";
import { simulateSwitch } from "@/lib/net/switching";
import { bandwidthDelayProduct, circuitUsers, probMoreThanActive, propagationDelay, transmissionDelay } from "@/lib/net/basics";

/**
 * Concept lessons: a few short illustrated cards per gym, shown the first
 * time the player enters the gym and readable any time from the town on the
 * world map. Every number in a worked example is computed by the same
 * solvers the quiz uses (and checked in tests/lessons.test.ts).
 */

export type Figure = "layers" | "encap" | "switching" | "delays" | "crc" | "hamming" | "csmacd" | "macLearn" | "subnet" | "vlsm" | "lpm" | "frag" | "dijkstra" | "bellman" | "cti" | "bgp" | "tcpflow" | "window" | "cwnd" | "dns" | "http" | "dora" | "tls" | "pki" | "dh" | "journey" | "budget" | "connect" | "acl" | "stp" | "channel" | "ring" | "bucket" | "fabric" | "ipv6" | "nat" | "ospf" | "wlan" | "lb" | "socket" | "policy" | "hijack" | "anycast" | "dnssec" | "longhaul" | "mesh" | "grpc" | "h3" | "zerotrust" | "kube" | "ebpf";

export interface Lesson {
  id: string;
  title: string;
  figure: Figure;
  /** One-line caption under the figure. */
  caption: string;
  paras: string[];
  /** A worked example, one line per step. */
  example?: { title: string; lines: string[] };
  /** An interactive page that goes with the card. */
  tool?: { href: string; label: string };
}

const ms = (s: number) => `${+(s * 1000).toFixed(3)} ms`;
const n = (x: number) => x.toLocaleString("en-US");

/** The encapsulation card's PDU: an HTTP request on its way down the stack. */
export const ENCAP_STEPS = encapsulate("APPLICATION");

// K&R §1.3's packet-vs-circuit example: a 1 Mbps link, users needing 100 kbps, active 10% of the time
const KR_LINK = 1_000_000;
const KR_USER = 100_000;
const KR_USERS = 35;
const KR_ACTIVE = 0.1;
const krCircuit = circuitUsers(KR_LINK, KR_USER);
const krOverload = probMoreThanActive(KR_USERS, KR_ACTIVE, krCircuit);

// the delays card's hop: a 1500-byte packet, a 10 Mbps link, 2,000 km of cable at 2×10^8 m/s
const HOP_BYTES = 1500;
const HOP_RATE = 10_000_000;
const HOP_METERS = 2_000_000;
const HOP_SPEED = 2e8;
const dTrans = transmissionDelay(HOP_BYTES, HOP_RATE);
const dProp = propagationDelay(HOP_METERS, HOP_SPEED);
const bdp = bandwidthDelayProduct(HOP_RATE, dProp);

// gym 2: the CRC card divides K&R's 101110 by 1001; the Hamming card encodes 1011 and flips bit 6
const crcRes = crc(CRC_DEMO.data, CRC_DEMO.gen);
const crcRecv = crcOk(crcRes.codeword, CRC_DEMO.gen);
const hamFlipped = HAMMING_DEMO.code.replace(/./g, (ch, i) => (i === 5 ? (ch === "1" ? "0" : "1") : ch));
const hamSyndrome = hammingSyndrome(hamFlipped);
// the CSMA/CD card: 10 Mbps Ethernet over 2.5 km of cable at 2×10^8 m/s
const CD_RATE = 10_000_000;
const CD_METERS = 2500;
const cdMinBits = minFrameBits(CD_RATE, CD_METERS, HOP_SPEED);
// the learning card: A → B (unknown, floods), then B → A (A is known, forwards)
const macSteps = simulateSwitch(4, MAC_DEMO.frames);
const macVerb = (i: number) => {
  const st = macSteps[i];
  return st.action === "flood" ? `floods to ports ${st.outPorts.join(", ")}` : st.action === "forward" ? `goes only to port ${st.outPorts[0]}` : "is filtered";
};

// gym 3: borrow 2 bits from a /24, give a /24 out by VLSM, route 10.1.2.7, fragment K&R's 4000-byte datagram
const subBlock = parseCidr(SUBNET_DEMO.block);
const subNets = splitSubnets(subBlock, subBlock.prefix + SUBNET_DEMO.borrow);
const subSecond = subNets[1];
const subRange = hostRange(subSecond);
const vlsmPlan = vlsmAllocate(parseCidr(VLSM_DEMO.block), VLSM_DEMO.lans.map((l) => l.hosts))!;
const lpmDest = parseIp(LPM_DEMO.dest);
const lpmMatches = LPM_DEMO.routes.filter((r) => longestPrefixMatch([r], lpmDest));
const lpmWinner = longestPrefixMatch(LPM_DEMO.routes, lpmDest)!;
const fragList = fragment(FRAG_DEMO.total, FRAG_DEMO.mtu);

// gym 4: Dijkstra and Bellman-Ford on K&R Fig. 5.3, count-to-infinity on A-B-C, an AS_PATH along AS1..AS4
const dijSteps = dijkstraSteps(ROUTE_DEMO, "A");
const dijRes = dijkstra(ROUTE_DEMO, "A");
const dijPath = pathTo(dijRes, "A", "F")!;
const bfRounds = bellmanFordRounds(ROUTE_DEMO, BF_DEST);
const ctiPlain = afterLinkChange(CTI_GRAPH, "A", "A", "B", Infinity).history;
const ctiPoison = afterLinkChange(CTI_GRAPH, "A", "A", "B", Infinity, { poison: true }).history;
const bgpPaths = asPaths(BGP_CHAIN);
const bgpLoop = bgpPaths[bgpPaths.length - 1];
const showCost = (v: number) => (v === Infinity ? "∞" : String(v));

// gym 5: the handshake and teardown, Go-Back-N vs Selective Repeat with packet 2 lost, Reno's cwnd over 18 RTTs
const hsSegs = handshake(HANDSHAKE_DEMO.clientIsn, HANDSHAKE_DEMO.serverIsn);
const DATA_BYTES = 200;
const dataAck = ackAfter(HANDSHAKE_DEMO.clientIsn, DATA_BYTES);
const gbnSends = windowSends("gbn");
const srSends = windowSends("sr");
const sendList = (list: { pkt: number }[]) => list.map((s) => s.pkt).join(" ");
const gbnCount = goBackNTransmissions(WINDOW_DEMO.packets, WINDOW_DEMO.window, WINDOW_DEMO.lost);
const srCount = selectiveRepeatTransmissions(WINDOW_DEMO.packets);
// K&R §3.4: 8000-bit packets on a 1 Gbps link with a 30 ms round trip
const KR_BITS = 8000;
const KR_BPS = 1e9;
const KR_RTT = 0.03;
const uStop = windowUtilization(KR_BITS, KR_BPS, KR_RTT, 1);
const uThree = windowUtilization(KR_BITS, KR_BPS, KR_RTT, 3);
const pipeWindow = fullPipeWindow(KR_BITS, KR_BPS, KR_RTT);
const pct = (u: number) => `${(u * 100).toFixed(3)}%`;
const cw = cwndSeries(CWND_DEMO);
const lossRounds = Object.keys(CWND_DEMO.losses).map(Number);

// gym 6: the DNS card's cold lookup, the HTTP card's page and 4 objects, the DHCP card's 8-hour lease
const dnsCold = dnsCost("iterative", "none");
const dnsTld = dnsCost("iterative", "tld");
const dnsAnswer = dnsCost("iterative", "answer");
const httpRtts = { np: pageLoadRtts("non-persistent", HTTP_DEMO.objects), p: pageLoadRtts("persistent", HTTP_DEMO.objects), pl: pageLoadRtts("pipelined", HTTP_DEMO.objects), np4: pageLoadRtts("non-persistent", HTTP_DEMO.objects, 4) };
const dhcp = dhcpTimers(DHCP_DEMO.leaseHours * 3600);

const jCold = journeyRtts("none", "tcp-tls13");
const jTld = journeyRtts("tld", "tcp-tls13");
const jAnswer = journeyRtts("answer", "tcp-tls13");
const jBrowser = journeyRtts("browser", "tcp-tls13");
const jQuic = journeyRtts("browser", "quic-0rtt");

const dh = diffieHellman(DH_DEMO.p, DH_DEMO.g, DH_DEMO.a, DH_DEMO.b);

// gym 13: three ACL lines and the implicit deny, three probes (A matches lines 1 and 2, B line 2, C nothing)
const aclVerdicts = ACL_DEMO_PROBES.map((p, i) => ({ id: p.id, line: aclHit(i), action: evaluateAcl(ACL_DEMO_LINES.map(parseAclLine), p.packet).action }));
const aclSay = (i: number) => `${aclVerdicts[i].action} (${aclVerdicts[i].line === ACL_DEMO_LINES.length ? "the implicit deny" : `line ${aclVerdicts[i].line + 1}`})`;

// gym 10: four switches in a ring with default priorities; the lowest MAC is the root
const stp = stpDemo();
const stpRole = (bridge: string, peer: string) => stp.ports.find((p) => p.bridge === bridge && p.peer === peer)!.role;

const ringWorked = ringDemo();
const bucketWorked = bucketDemo();
const fabricWorked = fabricDemo();
const chanOutcome = (a: (typeof CHANNEL_MODES)[number], b: (typeof CHANNEL_MODES)[number]) => etherChannelOutcome(a, b);

const encapLine = ENCAP_STEPS.map((s) => `${s.pdu} ${totalBytes(s)} B`).join(" → ");

const v6Worked = ipv6Demo();
const natWorked = natDemo();
const ospfWorked = ospfDemo();
const wlanWorked = wlanDemo();
const lbWorked = lbDemo();
const sockWorked = socketDemo();

export const LESSONS: Record<number, Lesson[]> = {
  1: [
    {
      id: "layer-stack",
      title: "The layer stack",
      figure: "layers",
      caption: "OSI's 7 layers beside the Internet's 5.",
      paras: [
        "A network is built in layers. Each layer offers a service to the one above it and uses the service of the one below, so you can change one layer (say, Wi-Fi for Ethernet) without touching the rest.",
        "The OSI reference model has 7 layers. The Internet's TCP/IP stack has 5: application, transport, network, link and physical. OSI's presentation and session jobs (data formats, encryption, dialogue control) are left to the application.",
        "Hosts run all 5 layers. A router works up to the network layer, and a link-layer switch only up to the link layer.",
        "Each layer's unit of data has a name: a message (application), a segment (transport), a packet or datagram (network), a frame (link) and bits (physical).",
      ],
    },
    {
      id: "encapsulation",
      title: "Encapsulation",
      figure: "encap",
      caption: "An HTTP request going down the sender's stack.",
      paras: [
        "On the way down, each layer treats what it gets from above as its payload and puts its own header in front. TCP turns the message into a segment, IP turns the segment into a packet, and Ethernet turns the packet into a frame. Ethernet also adds a trailer, the FCS checksum, at the end.",
        "The physical layer sends the frame as bits behind a preamble. The receiver undoes it in reverse (decapsulation): each layer reads and removes its own header and passes the payload up.",
        "Headers cost bytes. A minimal TCP + IPv4 + Ethernet wrapping adds 20 + 20 + 18 = 58 bytes, so small messages carry a lot of overhead.",
      ],
      example: { title: "Sizes on the way down", lines: [encapLine] },
    },
    {
      id: "switching",
      title: "Circuit vs packet switching",
      figure: "switching",
      caption: "Two users with data, four reserved slots. Packets go on demand.",
      paras: [
        "Circuit switching (the old phone network) reserves capacity along the whole path before any data flows, as a frequency band (FDM) or a time slot in every frame (TDM). The rate is guaranteed, but a slot nobody uses goes out empty.",
        "Packet switching (the Internet) reserves nothing. Each packet uses the link's full rate when it gets its turn, and routers store and forward whole packets. Bursty users share the link well, but packets can wait in queues and be dropped when a buffer fills.",
      ],
      example: {
        title: "Kurose & Ross's example",
        lines: [
          `Link ${KR_LINK / 1e6} Mbps, each user needs ${KR_USER / 1000} kbps but is active only ${KR_ACTIVE * 100}% of the time.`,
          `Circuit switching: ${KR_LINK / 1000} ÷ ${KR_USER / 1000} = ${krCircuit} users, no more.`,
          `Packet switching with ${KR_USERS} users: more than ${krCircuit} are active at once with probability ≈ ${krOverload.toFixed(4)}.`,
        ],
      },
    },
    {
      id: "delays",
      title: "The four delays",
      figure: "delays",
      caption: "Where a packet's time goes at one router.",
      paras: [
        "Each hop adds nodal delay = processing + queuing + transmission + propagation.",
        "Processing: checking the header for bit errors and looking up the output link, usually microseconds. Queuing: waiting behind other packets. It grows sharply as the traffic intensity La/R nears 1.",
        "Transmission L/R is the time to push all L bits of the packet onto a link of rate R. It depends on the packet's size and the link's rate, not on distance.",
        "Propagation d/s is the time one bit takes to travel the link's length d at the medium's speed s (about 2×10⁸ m/s in copper or fibre). It depends on distance, not on packet size.",
      ],
      example: {
        title: "One hop",
        lines: [
          `Transmission: ${n(HOP_BYTES)} B × 8 ÷ ${HOP_RATE / 1e6} Mbps = ${ms(dTrans)}`,
          `Propagation: ${n(HOP_METERS / 1000)} km ÷ 2×10⁸ m/s = ${ms(dProp)}`,
          `Bandwidth-delay product: ${HOP_RATE / 1e6} Mbps × ${ms(dProp)} = ${n(bdp)} bits in flight`,
        ],
      },
    },
  ],
  2: [
    {
      id: "crc",
      title: "CRC: long division",
      figure: "crc",
      caption: "Dividing 101110 000 by 1001, modulo 2.",
      paras: [
        "A CRC treats the message as a polynomial and divides it by an agreed generator. With a generator of r + 1 bits you append r zeros to the message, divide, and the r-bit remainder becomes the check bits.",
        "The division uses no borrows or carries: subtracting is XOR. Line the generator up under each leading 1, XOR, and slide on. The remainder is whatever is left in the last r bits.",
        "The sender transmits message + remainder. The receiver divides what arrived by the same generator: a zero remainder means it is accepted, anything else means it was damaged. Ethernet's FCS is a CRC-32.",
      ],
      example: {
        title: "Kurose & Ross's example",
        lines: [
          `Message ${CRC_DEMO.data}, generator ${CRC_DEMO.gen} (r = ${CRC_DEMO.gen.length - 1}): divide ${CRC_DEMO.data}${"0".repeat(CRC_DEMO.gen.length - 1)}.`,
          `${crcRes.steps.length} XOR steps leave the remainder ${crcRes.remainder}.`,
          `Sent: ${crcRes.codeword}. The receiver's division ${crcRecv ? "leaves 000, so the frame is accepted" : "fails"}.`,
        ],
      },
    },
    {
      id: "hamming",
      title: "Hamming codes",
      figure: "hamming",
      caption: "Hamming(7,4): check bits at positions 1, 2 and 4.",
      paras: [
        "Parity only detects errors. A Hamming code adds several check bits so the receiver can also find which single bit flipped and flip it back. For m data bits you need r check bits with 2^r ≥ m + r + 1, so 4 data bits take 3.",
        "Number the positions from 1. Check bits sit at the powers of two (1, 2, 4, 8…) and data fills the rest. The check bit at position p makes the parity of every position whose number has bit p set even.",
        "The receiver recomputes the checks. Read together as a binary number, the failed checks are the syndrome: 0 means no error, otherwise it is the position of the flipped bit.",
      ],
      example: {
        title: "Hamming(7,4)",
        lines: [
          `Data ${HAMMING_DEMO.data} goes in positions 3, 5, 6 and 7. The checks at 1, 2 and 4 make the codeword ${HAMMING_DEMO.code}.`,
          `Flip bit 6 in transit: ${hamFlipped}. Checks 2 and 4 fail, so the syndrome is 2 + 4 = ${hamSyndrome}.`,
          `Flip position ${hamSyndrome} back and the data is recovered. Distance 3 corrects 1 error and detects 2.`,
        ],
      },
    },
    {
      id: "csma-cd",
      title: "CSMA/CD and Ethernet",
      figure: "csmacd",
      caption: "Both stations send, collide, jam and back off.",
      paras: [
        "On a shared cable a station listens first (carrier sense) and sends only if it is quiet. Two stations can still start within one propagation delay of each other, so frames collide.",
        "While sending, a station keeps listening (collision detection). On a collision it sends a short jam signal so everybody notices, stops, and waits a random time. After the n-th collision it picks K from 0 … 2ⁿ − 1 slots of 512 bit times (the range stops growing at n = 10), then listens again.",
        "A collision must reach the sender before it finishes the frame, so the frame must last at least one round trip: L ≥ 2 · tprop · R. That is why Ethernet frames are at least 64 bytes. Modern switched Ethernet has no collisions, because each link is its own collision domain.",
      ],
      example: {
        title: "Minimum frame size",
        lines: [
          `${CD_RATE / 1e6} Mbps over ${n(CD_METERS)} m at 2×10⁸ m/s: tprop = ${ms(CD_METERS / HOP_SPEED)}.`,
          `L ≥ 2 × ${ms(CD_METERS / HOP_SPEED)} × ${CD_RATE / 1e6} Mbps = ${cdMinBits} bits.`,
          `After the 1st collision K is one of ${backoffChoices(1)} values (0, 1); after the 3rd one of ${backoffChoices(3)} (0 … 7).`,
        ],
      },
    },
    {
      id: "mac-learning",
      title: "How a switch learns",
      figure: "macLearn",
      caption: "After A→B and B→A the switch knows A and B.",
      paras: [
        "A switch starts with an empty MAC table and fills it by watching. Every frame that arrives teaches it that the source MAC is reachable through the arrival port, and old entries age out.",
        "To forward, it looks up the destination. A known address goes out of that port only. An unknown or broadcast address is flooded out of every port except the one it came in on. If the destination is on the arrival port, the frame is filtered (dropped).",
        "Switches never loop frames safely on their own: with redundant links a broadcast would circulate forever. Spanning Tree elects a root bridge (lowest bridge ID), keeps a tree and blocks the other links. VLANs split one switch into several broadcast domains, and an 802.1Q trunk tags each frame with its VLAN.",
      ],
      example: {
        title: "Four ports, two frames",
        lines: [
          `A → B on port 1: the table is empty, so the frame ${macVerb(0)}. The switch learns A = port 1.`,
          `B → A on port 2: A is known, so the frame ${macVerb(1)}. It learns B = port 2.`,
          "A frame from A to a host also on port 1 would be filtered.",
        ],
      },
    },
  ],
  3: [
    {
      id: "subnetting",
      title: "Subnetting: borrow bits",
      figure: "subnet",
      caption: "A /24 lends two host bits to the network part.",
      paras: [
        "An IPv4 address has 32 bits. The prefix length /n says the first n bits name the network and the remaining 32 − n name the host. The mask is n ones followed by zeros, and it is the same thing written another way: /24 is 255.255.255.0.",
        "To cut a block into subnets you borrow host bits. Borrow b bits and you get 2^b subnets, each with 2^(32 − n − b) addresses. Two of those addresses are not for hosts: the first is the network address and the last is the broadcast.",
        "To find the network of any address, AND it with the mask. The broadcast is the network with every host bit set to 1.",
      ],
      example: {
        title: `${SUBNET_DEMO.block}, borrow ${SUBNET_DEMO.borrow}`,
        lines: [
          `2^${SUBNET_DEMO.borrow} = ${subNets.length} subnets: ${subNets.map(formatCidr).join(", ")}.`,
          `Each has ${blockSize(subSecond.prefix)} addresses, ${usableHosts(subSecond.prefix)} usable for hosts.`,
          `Subnet 2 is ${formatCidr(subSecond)}: network ${formatIp(subSecond.network)}, hosts ${formatIp(subRange[0])} to ${formatIp(subRange[1])}, broadcast ${formatIp(broadcastOf(subSecond))}.`,
        ],
      },
    },
    {
      id: "vlsm",
      title: "VLSM: right-sized subnets",
      figure: "vlsm",
      caption: "Biggest LAN first, each block aligned to its own size.",
      paras: [
        "Fixed-size subnets waste addresses: a two-router link does not need 62 host addresses. Variable-length subnet masks let every LAN get the smallest block that fits it.",
        "For N hosts you need N + 2 addresses (network and broadcast), rounded up to a power of two. Allocate the largest requirement first, at the next address that is a multiple of its block size. Doing it in that order keeps every block aligned and nothing overlaps.",
      ],
      example: {
        title: `Splitting ${VLSM_DEMO.block}`,
        lines: [
          ...vlsmPlan.map((a, i) => `${VLSM_DEMO.lans[i].name}, ${a.hosts} hosts: ${formatCidr(a.subnet)} (${blockSize(a.subnet.prefix)} addresses, ${usableHosts(a.subnet.prefix)} usable).`),
          `Together they use ${vlsmPlan.reduce((t, a) => t + blockSize(a.subnet.prefix), 0)} of ${blockSize(parseCidr(VLSM_DEMO.block).prefix)} addresses.`,
        ],
      },
    },
    {
      id: "longest-prefix",
      title: "Longest-prefix match",
      figure: "lpm",
      caption: "Four routes match; the longest prefix wins.",
      paras: [
        "A router's forwarding table holds prefixes, and one destination can match several of them. The router uses the most specific one, the match with the longest prefix. That is how a /24 exception can sit inside a /8 and a default route (0.0.0.0/0) matches everything as a last resort.",
        "Aggregation uses the same idea in reverse: neighbouring blocks that share a prefix are advertised as one shorter prefix (4 contiguous /26 blocks become one /24), which keeps tables small.",
      ],
      example: {
        title: `Destination ${LPM_DEMO.dest}`,
        lines: [
          `Matching routes: ${lpmMatches.map((r) => formatCidr(r.prefix)).join(", ")}.`,
          `Longest is ${formatCidr(lpmWinner.prefix)}, so the packet goes to ${lpmWinner.nextHop}.`,
          `${formatCidr(LPM_DEMO.routes[LPM_DEMO.routes.length - 1].prefix)} does not match: the second octet differs.`,
        ],
      },
    },
    {
      id: "fragmentation",
      title: "IP fragmentation",
      figure: "frag",
      caption: "A 4000-byte datagram crossing a 1500-byte MTU link.",
      paras: [
        "Each link has a maximum transmission unit (MTU), the largest IP datagram it carries. If a datagram is bigger, the router splits it into fragments, each with its own 20-byte header and the same identification number. Only the destination reassembles them.",
        "The fragment offset field counts in units of 8 bytes, so every fragment's data except the last must be a multiple of 8. The more-fragments (MF) flag is 1 on every fragment but the last. A datagram with DF set is not fragmented: the router drops it and sends ICMP \"fragmentation needed\".",
      ],
      example: {
        title: "Kurose & Ross's example",
        lines: [
          `${FRAG_DEMO.total} B datagram = 20 B header + ${FRAG_DEMO.total - 20} B data, MTU ${FRAG_DEMO.mtu}: at most ${Math.floor((FRAG_DEMO.mtu - 20) / 8) * 8} B of data per fragment.`,
          ...fragList.map((f, i) => `Fragment ${i + 1}: length ${f.totalLength}, offset ${f.offset}, MF = ${f.more ? 1 : 0}.`),
          `Offset ${fragList[1].offset} × 8 = ${fragList[1].offset * 8} bytes of data come before fragment 2.`,
        ],
      },
    },
    {
      id: "ipv6-slaac",
      title: "IPv6: 128 bits and self-made addresses",
      figure: "ipv6",
      caption: "Blue is the /64 network prefix, orange the interface ID the host builds for itself.",
      paras: [
        "An IPv6 address is 128 bits, written as eight groups of four hex digits. Drop leading zeros in a group, and replace one run of all-zero groups (the longest, leftmost on a tie) with a double colon, once per address. A LAN is almost always a /64: the first 64 bits name the subnet, the last 64 are the interface ID. There is no broadcast and no fragmentation by routers; the header is a fixed 40 bytes.",
        "A host can configure itself. It forms a link-local address in fe80::/10 from its interface ID, then listens for a router advertisement (RA) that carries the /64 prefix and default router. With SLAAC it appends its own interface ID: either EUI-64, which flips bit 7 of the MAC's first byte and inserts ff:fe in the middle, or a random one for privacy. DHCPv6 can add DNS servers or hand out addresses instead.",
        "ARP is gone. Neighbour discovery sends a neighbour solicitation to the solicited-node multicast address ff02::1:ff plus the last 24 bits of the target, so only hosts sharing those bits wake up. Address types to recognise: global unicast (2000::/3), link-local (fe80::/10), unique local (fc00::/7, in practice fd00::/8), multicast (ff00::/8) and loopback (::1).",
      ],
      example: {
        title: `MAC ${V6_MAC} on ${V6_PREFIX}::/64`,
        lines: [
          `EUI-64 interface ID: ${v6Worked.eui64}`,
          `Link-local address: ${v6Worked.linkLocal}`,
          `SLAAC global address: ${v6Worked.global}`,
          `Solicited-node multicast: ${v6Worked.solicited}`,
          `A /48 site prefix holds ${n(v6Worked.subnets)} /64 subnets; number 5 is ${v6Worked.subnet5}.`,
        ],
      },
    },
    {
      id: "nat-pat",
      title: "NAT and PAT: sharing public addresses",
      figure: "nat",
      caption: "The router rewrites the inside local address to an inside global one and remembers the pairing.",
      paras: [
        "Private ranges (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16) cannot be routed on the internet, so a border router translates. Cisco's four terms name the address from two points of view: inside local is the host's private address, inside global is what the outside world sees for that host, and outside local and outside global are the remote host's address as seen inside and outside (usually identical).",
        "Static NAT maps one private address to one public address, for a server that must be reachable. Dynamic NAT hands out addresses from a pool, one per active host, so when the pool is empty the next host is denied. PAT, also called overload, maps many hosts to one public address and tells their flows apart by source port. That is what a home router does, and it is why `overload` appears in the config.",
        "On the router you mark the inside and outside interfaces, define which source addresses may be translated (an ACL), then bind them to an interface address or a pool. NAT breaks the end-to-end model: inbound connections need a static entry or port forward, and some protocols embed addresses in their payload. IPv6 removes the shortage that made NAT necessary.",
      ],
      example: {
        title: "One flow and one pool",
        lines: [
          `Inside local ${natWorked.entry.insideLocal} leaves as inside global ${natWorked.entry.insideGlobal}, talking to ${natWorked.entry.outsideGlobal}.`,
          `A pool from ${NAT_POOL[0]} to ${NAT_POOL[1]} holds ${natWorked.pool} addresses.`,
          `Without overload, ${NAT_HOSTS} active hosts leave ${natWorked.denied} denied; with PAT all ${NAT_HOSTS} share one address.`,
        ],
      },
    },
  ],
  4: [
    {
      id: "dijkstra",
      title: "Link state: Dijkstra",
      figure: "dijkstra",
      caption: "Each step settles the cheapest unsettled node.",
      paras: [
        "In link-state routing (OSPF) every router floods its links and costs, so all routers hold the same map and each runs Dijkstra on it. The algorithm grows a set N' of settled nodes outward from the source.",
        "Each step: pick the node outside N' with the smallest D(v), add it to N', then for each of its neighbours w ask whether D(settled) + cost to w beats D(w). If so, update D(w) and remember the predecessor p(w). When every node is settled, the predecessors give the least-cost tree, and the first hop on each path is the forwarding-table entry.",
      ],
      example: {
        title: "Kurose & Ross Fig. 5.3 (relabelled A–F), from A",
        lines: [
          `Settle order: ${dijRes.order.join(", ")} (B and E tie at 2, the lowest label goes first).`,
          `After settling D, C improves from ${showCost(dijSteps[0].dist.C)} to ${showCost(dijSteps[1].dist.C)} through D and E becomes ${showCost(dijSteps[1].dist.E)}.`,
          `Final costs: ${ROUTE_DEMO.nodes.map((n) => `${n} = ${dijRes.dist[n]}`).join(", ")}.`,
          `Least-cost path to F: ${dijPath.join(" → ")}, cost ${dijRes.dist.F}, so A forwards F-bound packets to ${nextHop(dijRes, "A", "F")}.`,
        ],
      },
    },
    {
      id: "bellman-ford",
      title: "Distance vector: Bellman-Ford",
      figure: "bellman",
      caption: "Round h: the cheapest cost to F using at most h links.",
      paras: [
        "Distance-vector routing (RIP) has no map. Each router knows only its neighbours' costs and the distance vectors they send. It applies the Bellman-Ford equation: D(x → y) = min over neighbours v of [ c(x, v) + D(v → y) ].",
        "Run it in synchronous rounds: after round h every router knows the best path of at most h links. Good news spreads one hop per round, and the tables settle after a round that changes nothing.",
      ],
      example: {
        title: `Costs to ${BF_DEST} on the same graph`,
        lines: [
          ...bfRounds.slice(1).map((r, i) => `Round ${i + 1}: ${ROUTE_DEMO.nodes.map((n) => `${n} = ${showCost(r[n])}`).join(", ")}.`),
          `Round ${bfRounds.length - 1} changes nothing, so the tables have settled after ${bfRounds.length - 2} rounds. The result matches Dijkstra.`,
        ],
      },
    },
    {
      id: "count-to-infinity",
      title: "Count to infinity",
      figure: "cti",
      caption: "A-B-C in a line, then the A-B link fails.",
      paras: [
        "Bad news travels slowly in distance-vector routing. When A–B fails, B no longer has a direct route to A, but C still advertises \"I can reach A in 2\". B believes C and picks 3 via C. Then C hears B's 3 and updates to 4, and the two bounce the cost upwards, two units per exchange.",
        "RIP caps the damage by defining infinity as 16 hops, so the loop ends when the cost reaches 16. Poisoned reverse stops it earlier: C never advertises a route to A back to B, the neighbour it learned it from (or advertises it with cost infinity), so B cannot be fooled. Split horizon, triggered updates and hold-down timers help too.",
      ],
      example: {
        title: "Costs to A after the link fails",
        lines: [
          `Without poison, (B, C) per round: ${ctiPlain.slice(0, 5).map((h) => `(${h.dist.B}, ${h.dist.C})`).join(" → ")} → … → (${ctiPlain[ctiPlain.length - 2].dist.B}, ${ctiPlain[ctiPlain.length - 2].dist.C}).`,
          `That takes ${ctiPlain.length - 1} rounds before both reach RIP's infinity of 16.`,
          `With poisoned reverse: ${ctiPoison.map((h) => `(${h.dist.B}, ${h.dist.C})`).join(" → ")}, done in ${ctiPoison.length - 1} rounds.`,
        ],
      },
    },
    {
      id: "bgp-as-path",
      title: "BGP: paths between ASes",
      figure: "bgp",
      caption: "Each AS prepends its number; a loop is rejected.",
      paras: [
        "The internet is thousands of autonomous systems (ASes), each run by one organisation and numbered. Inside an AS an IGP such as OSPF or RIP finds the best path. Between ASes, BGP is the one protocol, running over TCP port 179.",
        "BGP is a path-vector protocol. A route carries the AS_PATH, the list of ASes it crossed, and each AS prepends its own number when it passes the route on. A router drops any route whose AS_PATH already contains its own AS, which prevents loops without counting to infinity. Among valid routes, local policy (prices, peering agreements) decides first and a short AS_PATH comes after.",
      ],
      example: {
        title: `A prefix originating in AS${BGP_CHAIN[0]}`,
        lines: [
          ...BGP_CHAIN.slice(1).map((asn, i) => `AS${asn} receives AS_PATH ${bgpPaths[i].join(" ")}.`),
          `If AS${BGP_CHAIN[BGP_CHAIN.length - 1]} passed it on to AS${BGP_CHAIN[0]}, the path would be ${bgpLoop.join(" ")}. It contains AS${BGP_CHAIN[0]}, so AS${BGP_CHAIN[0]} ${acceptsAsPath(BGP_CHAIN[0], bgpLoop) ? "accepts" : "rejects"} it.`,
        ],
      },
    },
    {
      id: "ospf-cost-dr",
      title: "OSPF: cost, neighbours and the DR",
      figure: "ospf",
      caption: "The default reference bandwidth makes every link from 100 Mbps up cost 1; raising it separates them.",
      paras: [
        "OSPF is a link-state protocol: every router in an area floods descriptions of its links, builds the same map, and runs Dijkstra to find the cheapest path. Area 0 is the backbone and other areas attach to it. Interface cost is the reference bandwidth divided by the link bandwidth, rounded down and never below 1. The default reference is 100 Mbps, so 100 Mbps, 1 Gbps and 10 Gbps links all cost 1. Set the same `auto-cost reference-bandwidth` on every router if you want faster links to win.",
        "Neighbours find each other with Hello packets (every 10 seconds on Ethernet, dead after 40), agree on area, timers and authentication, then walk Down, Init, 2-Way, ExStart, Exchange, Loading and Full. On a multi-access LAN, routers become Full only with the designated router (DR) and backup (BDR), which cuts the adjacencies from n(n-1)/2 to about 2n. Other routers stay at 2-Way with each other. Point-to-point links elect nobody.",
        "The election looks at interface priority first (default 1, 0 means never), then router ID. The router ID is the manual `router-id`, else the highest loopback address, else the highest address on an active interface. The election is not pre-emptive: a router with a higher priority that joins later waits for the current DR to fail. OSPF routes carry administrative distance 110.",
      ],
      example: {
        title: "Costs and a three-router LAN",
        lines: [
          `Reference 100 Mbps: 10 Mbps costs ${ospfWorked.rows[0].costs[0]}, then ${ospfWorked.rows[0].costs.slice(1).join(", ")} for 100 Mbps, 1 Gbps and 10 Gbps.`,
          `Reference 10,000 Mbps: ${ospfWorked.rows[1].costs.join(", ")}.`,
          `Path of 1 Gbps, 100 Mbps, 1 Gbps at that reference: ${ospfWorked.path}.`,
          `R1, R2 and R3 all have priority 1 and router IDs 1.1.1.1 to 3.3.3.3, so ${ospfWorked.dr} is the DR and ${ospfWorked.bdr} the BDR.`,
        ],
      },
    },
  ],
  5: [
    {
      id: "tcp-connection",
      title: "Handshake and teardown",
      figure: "tcpflow",
      tool: { href: "/tcp", label: "STEP THROUGH IT ▶" },
      caption: "Three segments to open, four to close.",
      paras: [
        "TCP is connection-oriented: before data flows, both sides agree on starting sequence numbers (ISNs). The client sends a SYN with its ISN, the server answers SYN+ACK with its own ISN and an ack of the client's ISN + 1, and the client's ACK completes it. A SYN or FIN consumes one sequence number, which is why every ack is \"+1\".",
        "Closing is per direction. The side that closes first sends a FIN, gets an ACK (FIN_WAIT_2), and later receives the other side's FIN, which it ACKs. It then waits in TIME_WAIT for 2·MSL so the last ACK can be retransmitted if lost and old segments die out. The other side only needs that final ACK to reach CLOSED.",
      ],
      example: {
        title: `ISNs ${HANDSHAKE_DEMO.clientIsn} (client) and ${HANDSHAKE_DEMO.serverIsn} (server)`,
        lines: [
          ...hsSegs.map((s) => `${s.from === "client" ? "Client" : "Server"} sends ${s.flags}, seq ${s.seq}${s.ack === null ? "" : `, ack ${s.ack}`}.`),
          `The client then sends ${DATA_BYTES} bytes starting at seq ${hsSegs[2].seq}; the server acknowledges ${dataAck} (${hsSegs[2].seq} + ${DATA_BYTES}).`,
        ],
      },
    },
    {
      id: "sliding-window",
      title: "Sliding windows: GBN and SR",
      figure: "window",
      caption: "The same loss, two recoveries.",
      paras: [
        "Stop-and-wait sends one packet per round trip, so a fast long link sits idle. A sliding window lets the sender keep up to N unacknowledged packets in flight; the window slides forward as acks arrive.",
        "When a packet is lost, Go-Back-N's receiver accepts only in-order packets and discards the rest, so on a timeout the sender resends the lost packet and everything after it in the window. Selective Repeat's receiver buffers out-of-order packets and acks each one, so only the lost packet is resent. GBN is simpler; SR wastes less bandwidth but needs a buffer and a window of at most half the sequence space.",
      ],
      example: {
        title: `${WINDOW_DEMO.packets} packets, window ${WINDOW_DEMO.window}, packet ${WINDOW_DEMO.lost} lost once`,
        lines: [
          `Go-Back-N sends ${sendList(gbnSends)}: ${gbnCount} transmissions.`,
          `Selective Repeat sends ${sendList(srSends)}: ${srCount} transmissions.`,
          `Utilisation (K&R §3.4: ${n(KR_BITS)}-bit packets, 1 Gbps, 30 ms RTT): stop-and-wait ${pct(uStop)}, window of 3 ${pct(uThree)}.`,
          `Filling that pipe would take ${n(pipeWindow)} packets in flight.`,
        ],
      },
    },
    {
      id: "congestion-control",
      title: "Congestion control: the sawtooth",
      figure: "cwnd",
      caption: "cwnd per round trip: double, add one, cut.",
      paras: [
        "Flow control protects the receiver (rwnd); congestion control protects the network (cwnd). The sender may have min(cwnd, rwnd) bytes in flight. cwnd starts at 1 MSS and doubles every RTT in slow start until it reaches ssthresh, then grows by 1 MSS per RTT (additive increase).",
        "On three duplicate ACKs Reno treats the loss as mild: ssthresh = cwnd/2 and cwnd = ssthresh (multiplicative decrease, fast recovery). On a timeout the network looks badly congested: ssthresh = cwnd/2 and cwnd falls to 1 MSS to slow-start again. Tahoe drops to 1 MSS in both cases. The additive-increase, multiplicative-decrease pattern draws the sawtooth.",
      ],
      example: {
        title: `Reno, ssthresh ${CWND_DEMO.ssthresh}, loss events at RTT ${lossRounds.join(" and ")}`,
        lines: [
          `Slow start: cwnd = ${cw.cwnd.slice(0, 4).join(", ")} MSS, capped at ssthresh ${CWND_DEMO.ssthresh}.`,
          `Additive increase: ${cw.cwnd.slice(4, lossRounds[0] + 1).join(", ")} MSS, one more each RTT.`,
          `Triple duplicate ACK at cwnd ${cw.cwnd[lossRounds[0]]}: ssthresh = ${cw.ssthresh[lossRounds[0] + 1]}, cwnd = ${cw.cwnd[lossRounds[0] + 1]}.`,
          `Timeout at cwnd ${cw.cwnd[lossRounds[1]]}: ssthresh = ${cw.ssthresh[lossRounds[1] + 1]}, cwnd = ${cw.cwnd[lossRounds[1] + 1]}, then slow start again.`,
        ],
      },
    },
  ],
  6: [
    {
      id: "dns-resolution",
      title: "DNS: resolving a name",
      figure: "dns",
      caption: "Eight messages for a cold lookup.",
      paras: [
        "DNS maps names to IP addresses through a hierarchy: root servers know who runs each top-level domain (.com), TLD servers know who runs each domain (example.com), and that domain's authoritative server holds the actual records (A for IPv4, AAAA for IPv6, CNAME for an alias, MX for mail, NS for the delegation). The host only talks to its local (recursive) resolver, which does the walking and caches what it learns.",
        "In an iterative lookup the local server asks each server in turn and each one answers with a referral to the next (\"ask the .com servers\"). In a recursive lookup a server asks the next one on your behalf and passes the answer back, which loads the upper servers. Caching is why the root is rarely contacted: a cached TLD server skips the root, a cached answer skips everything until its TTL expires.",
      ],
      example: {
        title: "Iterative lookup, local server with cold caches",
        lines: [
          `${DNS_FLOW.length} messages on the wire: host to local, three server queries with three replies, local to host.`,
          `Servers contacted: ${dnsCold.serversContacted} (root, TLD, authoritative), all queried by the local server; ${dnsCold.messages} messages in all.`,
          `With the TLD server cached the root is skipped: ${dnsTld.serversContacted} servers, ${dnsTld.messages} messages.`,
          `With the answer cached: ${dnsAnswer.serversContacted} servers, ${dnsAnswer.messages} messages (the host and its resolver only).`,
        ],
      },
    },
    {
      id: "http-versions",
      title: "HTTP: versions and round trips",
      figure: "http",
      caption: `A page with ${HTTP_DEMO.objects} images, counted in RTTs.`,
      paras: [
        "Round trips decide how fast a page loads. Early HTTP opened a new TCP connection for every object: 2 RTTs each (handshake, then request and reply). HTTP/1.1 made connections persistent, so after the first 2 RTTs each object costs 1 RTT; with pipelining all the requests go out together and the objects cost 1 RTT in total.",
        "HTTP/1.1 pipelining was brittle (replies must come back in order, so one slow reply blocks the rest). HTTP/2 multiplexes many independent streams over one TCP connection, with header compression, but a single lost TCP segment still stalls every stream. HTTP/3 runs over QUIC on UDP: each stream is recovered separately, so a loss only delays its own stream, and the transport and TLS 1.3 handshakes are combined, saving a round trip on a new connection.",
      ],
      example: {
        title: `One base page and ${HTTP_DEMO.objects} embedded objects, transmission times ignored`,
        lines: [
          `Non-persistent, one connection at a time: 2 + 2 × ${HTTP_DEMO.objects} = ${httpRtts.np} RTTs.`,
          `Non-persistent with ${HTTP_DEMO.objects} parallel connections: 2 + 2 × 1 = ${httpRtts.np4} RTTs.`,
          `Persistent: 2 + ${HTTP_DEMO.objects} × 1 = ${httpRtts.p} RTTs.`,
          `Pipelined (or multiplexed): 2 + 1 = ${httpRtts.pl} RTTs.`,
        ],
      },
    },
    {
      id: "dhcp-dora",
      title: "DHCP: DORA and the lease",
      figure: "dora",
      caption: "Four messages, then a timed lease.",
      paras: [
        `A host with no address cannot use the network, so it broadcasts: ${DHCP_DORA.join(", ")}. The Discover goes from 0.0.0.0 to 255.255.255.255 over UDP (client port 68, server port 67). A server Offers an address and lease, the client Requests it (broadcast, so other servers learn their offers were declined), and the server Acknowledges. The reply can also carry the subnet mask, default gateway and DNS server.`,
        "The address is leased, not owned. At T1 (50% of the lease) the client unicasts a renewal to its server; if that fails, at T2 (87.5%) it broadcasts to any server to rebind; if the lease still runs out it must stop using the address and start again with Discover. A relay agent lets one server serve many subnets by forwarding the broadcast.",
      ],
      example: {
        title: `A ${DHCP_DEMO.leaseHours}-hour lease on ${DHCP_DEMO.ip}`,
        lines: [`Order: ${DHCP_DORA.join(" → ")}.`, `T1 = 50% × ${DHCP_DEMO.leaseHours} h = ${dhcp.t1 / 3600} h: renew with the same server.`, `T2 = 87.5% × ${DHCP_DEMO.leaseHours} h = ${dhcp.t2 / 3600} h: rebind with any server.`, `At ${DHCP_DEMO.leaseHours} h the lease expires.`],
      },
    },
  ],
  7: [
    {
      id: "tls-handshake",
      title: "TLS 1.3: one round trip to keys",
      figure: "tls",
      caption: "Keys after one round trip; everything past ServerHello is encrypted.",
      paras: [
        "TLS sits between TCP and HTTP and gives HTTPS its three guarantees: confidentiality (encryption), integrity (tampering is detected) and authentication (you are talking to the real server). It does this by first agreeing on a fresh symmetric key with an asymmetric exchange, then encrypting the traffic with that fast symmetric cipher.",
        "In TLS 1.3 the client guesses a key-exchange group and sends its key share in the ClientHello. The server answers with its own share in the ServerHello, so both sides can already derive the keys. The certificate, the proof that the server owns its key (CertificateVerify) and the Finished messages all travel encrypted. Each Finished covers the whole transcript, so a tampered handshake is caught.",
      ],
      example: {
        title: "A full TLS 1.3 handshake",
        lines: [...TLS13_HANDSHAKE.map((s, i) => `${i + 1}. ${s}`), `Round trips before the client can send HTTP data: 1 (TLS 1.2 needed 2).`],
      },
    },
    {
      id: "cert-chain",
      title: "Certificates and the chain of trust",
      figure: "pki",
      caption: "Each certificate is signed by the one above; the root is already trusted.",
      paras: [
        "A certificate binds a name to a public key and is signed by a certificate authority (CA). Anyone can claim a key, so the browser checks that a CA it trusts vouched for it. The server sends its own (leaf) certificate plus the intermediate CAs; the root is not sent because the browser already has it in its trust store.",
        "The browser checks that the name matches the site and the dates are valid, then verifies each signature with the public key of the certificate above: the leaf with the intermediate's key, the intermediate with the root's. A root is self-signed, so trust must come from the store. A CA signs with its private key; verification uses its public key, and the server proves it owns the leaf's key in CertificateVerify.",
      ],
      example: {
        title: "Validating example.com",
        lines: CERT_CHAIN.map((c, i) => `${i + 1}. ${c.subject}: signed by ${c.signedBy.toLowerCase()}${i === 0 ? ", found in the trust store" : ""}.`),
      },
    },
    {
      id: "diffie-hellman",
      title: "Diffie-Hellman: a shared secret in public",
      figure: "dh",
      caption: `p = ${DH_DEMO.p}, g = ${DH_DEMO.g}: both sides end with the key ${dh.secret}.`,
      paras: [
        "Two parties agree on a prime p and a generator g in the open. Each picks a private exponent, sends g raised to it (mod p), and raises what it receives to its own exponent. Both land on g^(ab) mod p, because (g^a)^b = (g^b)^a. An eavesdropper sees p, g, g^a and g^b but recovering a means solving the discrete logarithm problem, which is hard for large primes.",
        "Plain Diffie-Hellman gives no authentication, so a man in the middle could run one exchange with each side. TLS therefore signs the exchange with the certificate's key. Real deployments use 2048-bit primes or elliptic curves (ECDHE), and a fresh exponent per connection gives forward secrecy: stealing the server's key later does not reveal old sessions.",
      ],
      example: {
        title: `p = ${DH_DEMO.p}, g = ${DH_DEMO.g}, a = ${DH_DEMO.a}, b = ${DH_DEMO.b}`,
        lines: [
          `Alice sends ${DH_DEMO.g}^${DH_DEMO.a} mod ${DH_DEMO.p} = ${dh.publicA}.`,
          `Bob sends ${DH_DEMO.g}^${DH_DEMO.b} mod ${DH_DEMO.p} = ${dh.publicB}.`,
          `Alice computes ${dh.publicB}^${DH_DEMO.a} mod ${DH_DEMO.p} = ${dh.secret}; Bob computes ${dh.publicA}^${DH_DEMO.b} mod ${DH_DEMO.p} = ${dh.secret}.`,
        ],
      },
    },
  ],
  8: [
    {
      id: "url-journey",
      title: "Typing a URL: the whole journey",
      figure: "journey",
      tool: { href: "/url", label: "STEP THROUGH IT ▶" },
      caption: "Nine steps from the address bar to pixels, in order.",
      paras: [
        "The browser first parses the URL (scheme, host, port, path), checks its HSTS list and its HTTP cache, and looks for the IP address in its own and the OS DNS cache. Only a miss goes on the wire. The first packet out is a DNS query to the recursive resolver; because the resolver is off-link, the host sends it to the default gateway and so needs the gateway's MAC address, which is what ARP is for (broadcast request, unicast reply, then cached).",
        "With the IP address the browser opens a TCP connection to port 443 (three-way handshake), runs the TLS handshake on top, then sends GET / inside the encrypted channel. Routers along the way forward on longest-prefix match and the home router's NAT rewrites the source address and port. The server, often behind a load balancer or CDN edge, answers 200 OK with the HTML, and the browser builds the DOM, fetches CSS, scripts and images over the same connection, and paints.",
      ],
      example: {
        title: "The order to remember",
        lines: URL_JOURNEY.map((st, i) => `${i + 1}. ${st.title}.`),
      },
    },
    {
      id: "rtt-budget",
      title: "The round-trip budget",
      figure: "budget",
      caption: `Cold: ${jCold.total} round trips to the first byte; fully warm over QUIC: ${jQuic.total}.`,
      paras: [
        "Latency is mostly counted in round trips, not bandwidth. Before the first byte of HTML arrives you pay for the name lookup, the connection setup and the request itself. A cold lookup walks root, TLD and the authoritative server, so every cache level saves a round trip: a cached TLD server skips the root, a cached answer leaves only the trip to the resolver, and a browser cache hit costs nothing.",
        "ARP is not in the count: it never leaves the LAN and is cached after the first packet. Each step also costs propagation and processing time, so a round trip to a distant server is far more expensive than one to a CDN edge nearby, which is one reason CDNs exist.",
      ],
      example: {
        title: "HTTPS over TCP with TLS 1.3",
        lines: [
          `Cold: DNS ${jCold.dns} + TCP and TLS ${jCold.connect} + request ${jCold.request} = ${jCold.total} RTT.`,
          `TLD server cached: ${jTld.dns} + ${jTld.connect} + ${jTld.request} = ${jTld.total} RTT.`,
          `Answer cached at the resolver: ${jAnswer.dns} + ${jAnswer.connect} + ${jAnswer.request} = ${jAnswer.total} RTT.`,
          `Address in the browser cache: ${jBrowser.dns} + ${jBrowser.connect} + ${jBrowser.request} = ${jBrowser.total} RTT.`,
          `Warm QUIC with 0-RTT data: ${jQuic.dns} + ${jQuic.connect} + ${jQuic.request} = ${jQuic.total} RTT.`,
        ],
      },
    },
    {
      id: "tls-quic",
      title: "TLS 1.2 vs TLS 1.3 vs QUIC",
      figure: "connect",
      caption: `Connection setup: ${connectRtts("tcp-tls12")}, ${connectRtts("tcp-tls13")}, ${connectRtts("quic")} and ${connectRtts("quic-0rtt")} round trips.`,
      paras: [
        `TCP needs one round trip for its handshake and TLS 1.2 adds two more, ${connectRtts("tcp-tls12")} in all. TLS 1.3 trims its own handshake to one, so TCP with TLS 1.3 takes ${connectRtts("tcp-tls13")}. The request then costs one more round trip.`,
        "QUIC runs over UDP and builds reliability, congestion control and TLS 1.3 into one protocol, so the transport and crypto handshakes happen together in a single round trip. Resuming a known server can send the request along with the first packet (0-RTT), at the price of replay risk for non-idempotent requests. QUIC streams are independent, which removes TCP's head-of-line blocking, and a connection ID lets it survive a change of IP address. HTTP/3 is HTTP over QUIC.",
        `Two newer TLS features, ${FRESHNESS_STAMP}: Encrypted Client Hello (RFC 9849) hides the real server name by encrypting the inner ClientHello, using a key published in a DNS HTTPS record; and browsers offer a hybrid X25519 + ML-KEM-768 key exchange so recorded traffic stays safe from a future quantum computer. About four in ten websites already answer over HTTP/3, so the TCP fallback still matters.`,
      ],
      example: {
        title: "Round trips before the request can be sent",
        lines: [`TCP + TLS 1.2: 1 + 2 = ${connectRtts("tcp-tls12")}.`, `TCP + TLS 1.3: 1 + 1 = ${connectRtts("tcp-tls13")}.`, `QUIC: ${connectRtts("quic")}. QUIC resumption with 0-RTT: ${connectRtts("quic-0rtt")}.`],
      },
    },
  ],
  10: [
    {
      id: "stp-root-election",
      title: "Spanning tree: one root, no loops",
      figure: "stp",
      caption: "Costs are 100 Mbps = 19 and 1 Gbps = 4. The dashed link is the one STP blocks.",
      paras: [
        "Redundant switch links create loops, and an Ethernet frame has no TTL, so a broadcast would circle forever. Spanning tree protocol (802.1D, and its faster cousin 802.1w, rapid PVST+) switches off just enough ports to leave a loop-free tree. First the switches elect a root bridge: the lowest bridge ID wins, where the ID is the priority (default 32768, plus the VLAN number) followed by the MAC address. With default priorities the lowest MAC wins, so set the priority on purpose to pick your root.",
        "Every other switch then picks one root port, the port with the lowest total path cost to the root (a 10 Mbps link costs 100, 100 Mbps 19, 1 Gbps 4, 10 Gbps 2). Ties go to the lower neighbour bridge ID. On each link, the end with the lower cost to the root is the designated port and forwards. Any port that is neither root nor designated is blocked, so it keeps listening but forwards no data.",
        "When a link fails, a blocked port moves on through listening and learning before it forwards, about 30 to 50 seconds in classic STP, and a couple of seconds in rapid STP.",
      ],
      example: {
        title: "The ring in the figure",
        lines: [
          `Default priorities tie, so the lowest MAC wins: ${stp.root} is the root.`,
          `SW4 reaches the root two ways: through SW1 for ${19 + 19}, or through SW3 for ${19 + 4}. Its root port faces SW3, at cost ${stp.pathCost.SW4}.`,
          `On the SW1 to SW4 link, SW1 (cost ${stp.pathCost.SW1}) is designated and SW4's end is ${stpRole("SW4", "SW1")}. That one blocked port breaks the loop.`,
        ],
      },
    },
    {
      id: "etherchannel-modes",
      title: "EtherChannel: bundling links",
      figure: "channel",
      caption: "Each cell is the result for the mode on the row against the mode on the column, from the same code the quiz uses.",
      paras: [
        "STP would block all but one of several parallel links between two switches. An EtherChannel (a port channel) bundles them into one logical link instead, so STP sees a single link, all the member links carry traffic, and the bundle survives a member failing. Traffic is spread per flow, by hashing fields such as source and destination MAC or IP (and ports on some platforms), so one flow stays on one member and arrives in order. That means a single big transfer never exceeds one member's speed.",
        "Two protocols can negotiate the bundle. LACP is the open one (IEEE 802.3ad, now 802.1AX) with modes active and passive; PAgP is Cisco's own, with desirable and auto. A side in active or desirable starts the negotiation, a passive or auto side only answers. So at least one end must initiate, and both ends must use the same protocol. Mode on skips negotiation and forces the bundle, so it only works against another on.",
        "Members must match: the same speed, duplex and VLAN or trunk settings, or the bundle will not form. This is the classic misconfiguration: auto on both ends, or LACP on one end and PAgP on the other, and the ports stay as separate links with STP blocking all but one.",
      ],
      example: {
        title: "Reading the grid",
        lines: [
          `active with passive: ${chanOutcome("active", "passive")}. Active asks, passive answers.`,
          `passive with passive: ${chanOutcome("passive", "passive")}. Both wait for the other to ask.`,
          `active with desirable: ${chanOutcome("active", "desirable")}. LACP and PAgP do not talk to each other.`,
          `on with active: ${chanOutcome("on", "active")}. A forced bundle needs another forced bundle.`,
        ],
      },
    },
  ],
  13: [
    {
      id: "acl-matching",
      title: "Access lists: first match wins",
      figure: "acl",
      caption: "Probe A would match two lines, but line 1 stops it first.",
      paras: [
        "An access list is an ordered list of permit and deny lines. The router checks a packet against the lines from the top and stops at the first one that matches; the rest are never read. If no line matches, the packet hits an invisible deny ip any any at the end, the implicit deny. So an ACL with only deny lines blocks everything, and the order of lines matters: put the specific exceptions above the general rules.",
        "A standard ACL (numbers 1 to 99 and 1300 to 1999) looks only at the source address. An extended ACL (100 to 199 and 2000 to 2699) also matches protocol, destination and ports. Addresses use a wildcard mask, the inverse of a subnet mask: a 0 bit must match, a 1 bit is ignored, so 0.0.0.255 means any host in a /24, and host 10.1.1.9 is the same as 10.1.1.9 0.0.0.0.",
        "Apply an ACL to an interface with ip access-group, once per direction, in or out. By convention you place an extended ACL near the source, so unwanted traffic is dropped early, and a standard ACL near the destination, because it cannot tell destinations apart.",
      ],
      example: {
        title: "Three probes against the list above",
        lines: [
          `A, TCP from 10.1.1.9 to port 22: ${aclSay(0)}. Line 2 would also match, but it is never reached.`,
          `B, TCP from 10.1.1.20 to port 22: ${aclSay(1)}.`,
          `C, UDP to port 53: ${aclSay(2)}. No line mentions UDP, so it falls through.`,
        ],
      },
    },
    {
      id: "wlan-channels",
      title: "Wi-Fi: channels, APs and controllers",
      figure: "wlan",
      caption: "Each hump is a 22 MHz-wide 2.4 GHz channel; only 1, 6 and 11 stand clear of each other.",
      paras: [
        "A wireless LAN shares the air, so devices take turns (CSMA/CA, listen first and back off, because a radio cannot hear a collision while sending). An access point (AP) advertises an SSID, the network name; each radio has its own BSSID. A client scans, authenticates, associates, then sends frames that the AP bridges onto the wired VLAN mapped to that SSID.",
        "In 2.4 GHz the channel centres are 5 MHz apart but a channel is about 22 MHz wide, so neighbours overlap. In the common North American plan only channels 1, 6 and 11 are clear of each other. 5 GHz has many more 20 MHz channels, so plans there are easier, and Wi-Fi 6 (802.11ax) works in both bands. Co-channel APs far apart still share airtime, so channel and power plans matter.",
        "Autonomous APs are configured one by one. A lightweight AP joins a wireless LAN controller (WLC) over a CAPWAP tunnel (UDP 5246 for control, 5247 for data) and takes its SSIDs, channels and power from it; the controller also handles roaming between APs. Secure the network with WPA2 or WPA3 (personal uses a shared passphrase, enterprise authenticates each user with 802.1X and a RADIUS server) rather than open or WEP.",
      ],
      example: {
        title: "Channel arithmetic in 2.4 GHz",
        lines: [
          `Centres of channels 1, 6 and 11: ${wlanWorked.freqs.join(", ")} MHz, 25 MHz apart.`,
          `Channels 1 and 6 overlap: ${wlanWorked.clear ? "no" : "yes"}. Channels 1 and 4 overlap: ${wlanWorked.oneFour ? "yes" : "no"}.`,
          `Clear channels from a plan of 1 to 11: ${wlanWorked.clearCount}.`,
        ],
      },
    },
  ],
  14: [
    {
      id: "consistent-hash-ring",
      title: "Consistent hashing: a ring of owners",
      figure: "ring",
      caption: "Dots inside the ring are keys; a white-crossed dot changed owner when D joined.",
      paras: [
        "Spreading keys over servers with hash(key) mod N works until N changes. Add one server and almost every key lands somewhere new, so a cache loses nearly everything at once and the database behind it takes the hit. Consistent hashing fixes that. Hash both the servers and the keys onto the same circle of positions; each key belongs to the first server point you meet going clockwise from it.",
        "When a server joins, it takes over only the keys between its points and the previous points on the ring, so about 1/N of the keys move, and they all move to the new server. When a server leaves, only its keys move, to the next point clockwise. Nothing else is reshuffled.",
        "With one point per server the arcs are very uneven, so each server is placed at many virtual nodes (commonly dozens to hundreds). More points smooth the load and let a bigger machine own more of them. Real systems use this for cache clusters, sharded stores such as Dynamo-style databases, and load balancers that want the same client to reach the same backend.",
      ],
      example: {
        title: "Adding a fourth node to the ring in the figure",
        lines: [
          `${RING_KEYS.length} keys, nodes A, B and C with three points each. Node D joins.`,
          `On the ring ${ringWorked.ringMoved} of ${RING_KEYS.length} keys change owner, and every one of them moves to D.`,
          `Hash mod N from 3 to 4 servers would move ${ringWorked.modMoved} of ${RING_KEYS.length}.`,
        ],
      },
    },
    {
      id: "token-bucket",
      title: "Token bucket: allow bursts, cap the average",
      figure: "bucket",
      caption: "Yellow cells are tokens on hand before each request; green passed, red was rejected.",
      paras: [
        "A rate limiter has to say yes or no to every request in microseconds, without a queue. The token bucket does it with two numbers. The bucket holds at most `capacity` tokens and refills at `rate` tokens per second. A request takes one token and is allowed; if the bucket is empty it is rejected (an API usually answers HTTP 429 with a Retry-After hint).",
        "Because an idle client refills the bucket up to its capacity, it may later send a burst of that size at once, then settle to the refill rate. The long-run average can never exceed the rate, and the largest burst can never exceed the capacity. Tune capacity for burst tolerance and rate for sustained load.",
        "Compare the neighbours. A leaky bucket drains at a fixed rate and smooths traffic into an even stream, so it shapes rather than allows bursts. A fixed window counter is cheap but lets twice the limit through around a window boundary; sliding windows fix that at a higher memory or CPU cost. Distributed limiters keep the counters in a shared store such as Redis, usually with an atomic script so two gateways cannot both spend the last token.",
      ],
      example: {
        title: "Capacity 4, refill 1 per second",
        lines: [
          `Six requests arrive at t=0: ${bucketWorked.allowed.slice(0, 6).filter(Boolean).length} are allowed and ${bucketWorked.allowed.slice(0, 6).filter((a) => !a).length} are rejected.`,
          `Four arrive at t=3, after three seconds of refill: ${bucketWorked.allowed.slice(6, 10).filter(Boolean).length} allowed, ${bucketWorked.allowed.slice(6, 10).filter((a) => !a).length} rejected.`,
          `Two arrive at t=10: the bucket refilled only to its capacity of ${BUCKET_CAPACITY}, so both pass. ${bucketWorked.allowedCount} of ${BUCKET_TIMES.length} requests were allowed (rate ${BUCKET_RATE}/s).`,
        ],
      },
    },
    {
      id: "l4-vs-l7",
      title: "Load balancers: L4 versus L7",
      figure: "lb",
      caption: "L4 chooses from addresses and ports. L7 reads the request and routes by path or host.",
      paras: [
        "A layer 4 load balancer works on TCP or UDP flows. It sees addresses and ports, picks a backend with a policy (round robin, weighted, least connections, a hash of the client address) and forwards the whole flow there, either by rewriting addresses or by proxying the connection. It never parses the payload, so it is fast and carries any protocol, and TLS can pass through untouched to the backends.",
        "A layer 7 load balancer terminates the client connection, reads the HTTP request and opens its own connection to a backend. That lets it route by host name or path, pin a user by cookie, retry another backend, terminate TLS, compress, cache and apply WAF rules. The price is more CPU and memory per request, and the backend sees the balancer's address unless it reads X-Forwarded-For or the PROXY protocol header.",
        "Both run health checks and stop sending to a backend that fails them. Big sites often chain them: an anycast or L4 tier spreads flows across a fleet of L7 proxies, which route to services. Choose L4 for raw TCP or UDP, databases and end-to-end TLS; choose L7 when the decision needs the request.",
      ],
      example: {
        title: "Weights 5, 1, 1 over seven requests",
        lines: [
          `Smooth weighted round robin sends ${LB_REQUESTS} requests to backends 1, 2 and 3 as ${lbWorked.split.join(", ")}.`,
          ...lbWorked.routes.map(([path, pool]) => `L7 sends ${path} to the ${pool.toLowerCase()}.`),
          `The L4 split used only addresses and ports (weights ${LB_WEIGHTS.join(", ")}); the L7 routes needed the HTTP path.`,
        ],
      },
    },
    {
      id: "socket-limits",
      title: "Sockets: calls, queues and limits",
      figure: "socket",
      caption: "The server listens and accepts; the client connects. Limits decide how many connections a process holds.",
      paras: [
        "A TCP server calls socket, bind to its port, listen and then accept in a loop; each accept returns a new socket for one client, while the listening socket keeps waiting. A client calls socket and connect, which triggers the three-way handshake, then reads and writes. UDP skips listen and accept: one socket sends and receives datagrams from anyone.",
        "Two queues sit behind listen. Half-open connections wait in the SYN queue, finished handshakes wait in the accept queue until the program calls accept. The backlog argument sizes the accept queue but Linux clamps it to net.core.somaxconn, so asking for more does nothing. When the queue fills, new connections are dropped or reset and clients see timeouts under a burst.",
        "Every socket is a file descriptor, so `ulimit -n` caps connections per process. One thread per connection needs a stack for each, which gets expensive at tens of thousands of clients; an event loop on epoll watches many sockets in one thread and only does work when one is ready. That is the C10K idea behind nginx, Node.js and most modern servers, and its limit is CPU time per request.",
      ],
      example: {
        title: "Limits worked from the figure",
        lines: [
          `listen(${n(SOCK_DEMO.backlog)}) with somaxconn ${SOCK_DEMO.somaxconn} gives an accept queue of ${sockWorked.backlog}.`,
          `${n(SOCK_DEMO.fdLimit)} descriptors, ${SOCK_DEMO.reserved} already used: ${n(sockWorked.conns)} connections.`,
          `${n(SOCK_DEMO.threads)} threads with ${n(SOCK_DEMO.stackKiB)} KiB stacks reserve ${n(sockWorked.stackMiB)} MiB.`,
          `One event loop at ${SOCK_DEMO.microsPerReq} microseconds per request serves ${n(sockWorked.perSec)} requests per second.`,
        ],
      },
    },
  ],
  15: [
    {
      id: "leaf-spine",
      title: "Leaf-spine: every leaf is one spine away",
      figure: "fabric",
      caption: "Orange spines, blue leaves, green servers. Every leaf links to every spine, and servers never plug into a spine.",
      paras: [
        "Old datacenters used a tree: access, aggregation, core. Traffic between two racks climbed to the top and the uplinks became the bottleneck, so spanning tree also blocked links to avoid loops. Modern fabrics use two tiers instead. Servers plug into leaf switches, and every leaf has one uplink to every spine. Leaves never link to leaves and spines never link to spines.",
        "That gives a fixed shape: any two leaves are exactly two hops apart (leaf, spine, leaf), and there are as many equal-cost paths as there are spines. The fabric runs routing (commonly BGP or OSPF on routed links) with ECMP, which hashes each flow onto one spine so packets of a flow stay in order. To add bandwidth, add spines; to add servers, add leaves, until you run out of spine ports.",
        "Sizing is port arithmetic. A leaf with P ports and U uplinks has P - U server ports. A spine with S ports has one port per leaf, so the fabric has S leaves and (P - U) x S servers. The oversubscription ratio is server bandwidth into a leaf divided by its uplink bandwidth; 1:1 is non-blocking, and 2 to 3:1 is common when traffic is not all cross-rack. Overlays such as VXLAN then run on top of this routed underlay.",
      ],
      example: {
        title: `${FABRIC_LEAF_PORTS}-port leaves, ${FABRIC_SPINES} spines, ${FABRIC_SPINE_PORTS}-port spines`,
        lines: [
          `Each leaf keeps ${FABRIC_SPINES} ports for uplinks, so ${fabricWorked.downPerLeaf} face servers.`,
          `Each spine has ${FABRIC_SPINE_PORTS} ports, one per leaf: ${fabricWorked.leaves} leaves, ${fabricWorked.servers} servers.`,
          `Any two leaves have ${fabricWorked.pathsBetweenLeaves} equal-cost paths. With 25G servers and 100G uplinks the ratio is ${fabricWorked.ratio.toFixed(2)}:1.`,
        ],
      },
    },
  ],
};

LESSONS[17] = [...INTERNET_LESSONS];

export const lessonsFor = (gym: number): Lesson[] => LESSONS[gym] ?? [];

/** Lessons open by themselves before a gym's battle until the player has read (or skipped) them once. */
export function showLessonsFirst(gym: number, seen: readonly number[]): boolean {
  return lessonsFor(gym).length > 0 && !seen.includes(gym);
}

export function markLessonsSeen(seen: readonly number[], gym: number): number[] {
  return [...new Set([...seen, gym])].sort((a, b) => a - b);
}

// exported for tests
export const WORKED = { v6Worked, natWorked, ospfWorked, wlanWorked, lbWorked, sockWorked, aclVerdicts, krCircuit, krOverload, dTrans, dProp, bdp, crcRes, crcRecv, hamFlipped, hamSyndrome, cdMinBits, subNets, vlsmPlan, lpmWinner, lpmMatches, fragList, dijSteps, dijRes, bfRounds, ctiPlain, ctiPoison, bgpPaths, hsSegs, dataAck, gbnSends, srSends, gbnCount, srCount, uStop, uThree, pipeWindow, cw };
