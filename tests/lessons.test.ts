import { describe, expect, it } from "vitest";
import { TLS13_HANDSHAKE, diffieHellman, modPow } from "@/lib/net/security";
import { dnsCost, pageLoadRtts } from "@/lib/net/application";
import { ENCAP_STEPS, LESSONS, WORKED, lessonsFor, markLessonsSeen, showLessonsFirst } from "@/content/lessons";
import { TOWNS } from "@/content/world";
import { URL_JOURNEY, connectRtts, journeyRtts } from "@/lib/net/journey";
import { ipv6Figure, natFigure, ospfFigure, wlanFigure, lbFigure, socketFigure, l7Route, ipv6Demo, natDemo, ospfDemo, wlanDemo, lbDemo, socketDemo, FABRIC_SPINES, fabricDemo, fabricFigure, BUCKET_CAPACITY, BUCKET_TIMES, bucketDemo, bucketFigure, RING_KEYS, RING_NODES, ringDemo, ringFigure, CHANNEL_CELL, CHANNEL_MODES, channelFigure, STP_DEMO_BRIDGES, STP_DEMO_LINKS, stpDemo, stpFigure, ACL_DEMO_LINES, ACL_DEMO_PROBES, aclFigure, aclHit, BUDGET_ROWS, CONNECT_ROWS, JOURNEY_LABELS, budgetFigure, connectFigure, journeyFigure, CERT_CHAIN, DH_DEMO, TLS_FLOW, certChainFigure, dhFigure, tlsFigure, DNS_COLUMNS, DNS_FLOW, DORA_LINES, HTTP_DEMO, HTTP_ROWS, dnsFigure, doraFigure, httpCells, httpFigure, TCP_FLOW, WINDOW_DEMO, bellmanFordFigure, bgpFigure, countToInfinityFigure, cwndFigure, dijkstraFigure, stateTrail, tcpFlowFigure, windowFigure, windowSends, BURST, CRC_DEMO, HAMMING_DEMO, OSI_LAYERS, TCPIP_LAYERS, TDM_FRAMES, crcFigure, csmaFigure, delaysFigure, fragFigure, hammingFigure, lpmFigure, subnetFigure, vlsmFigure, layerStackFigure, macLearningFigure, packetOrder, switchingFigure } from "@/game/art/lessons";
import { tokenBucket } from "@/lib/net/ratelimit";
import { etherChannelOutcome } from "@/lib/net/lab";
import { totalBytes } from "@/game/engine/encap";
import { tcpSteps } from "@/game/engine/tcpMachine";
import { bandwidthDelayProduct } from "@/lib/net/basics";
import { hammingSyndrome } from "@/lib/net/errors";
import { ACTIVE_OPEN_CLOSE, PASSIVE_OPEN_CLOSE, TCP_TRANSITIONS } from "@/lib/net/transport";
import { evaluateAcl, parseAclLine } from "@/lib/net/acl";
import { parseSprite } from "@/lib/pixel";

describe("lesson content", () => {
  it("gives gym 1 its four concept cards with unique ids", () => {
    expect(lessonsFor(1).map((l) => l.figure)).toEqual(["layers", "encap", "switching", "delays"]);
    const ids = Object.values(LESSONS).flat().map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const gym of Object.keys(LESSONS)) expect(TOWNS.some((t) => t.gym === Number(gym))).toBe(true);
    for (const l of Object.values(LESSONS).flat()) {
      expect(l.paras.length).toBeGreaterThan(0);
      expect(l.caption.length).toBeGreaterThan(0);
    }
  });

  it("works Kurose & Ross's circuit vs packet example: 10 circuit users, P(>10 of 35) ≈ 0.0004", () => {
    expect(WORKED.krCircuit).toBe(10);
    expect(WORKED.krOverload).toBeCloseTo(0.0004, 4);
    const card = lessonsFor(1).find((l) => l.id === "switching")!;
    expect(card.example!.lines.join(" ")).toContain("= 10 users");
    expect(card.example!.lines.join(" ")).toContain("≈ 0.0004");
  });

  it("works the one-hop delays: 1500 B at 10 Mbps = 1.2 ms, 2,000 km at 2×10⁸ m/s = 10 ms, BDP 100,000 bits", () => {
    expect(WORKED.dTrans).toBeCloseTo(0.0012, 12);
    expect(WORKED.dProp).toBeCloseTo(0.01, 12);
    expect(WORKED.bdp).toBeCloseTo(100_000, 6);
    expect(bandwidthDelayProduct(1e9, 0.05)).toBe(5e7); // 1 Gbps × 50 ms = 50 Mbit in flight
    const lines = lessonsFor(1).find((l) => l.id === "delays")!.example!.lines;
    expect(lines).toEqual([
      "Transmission: 1,500 B × 8 ÷ 10 Mbps = 1.2 ms",
      "Propagation: 2,000 km ÷ 2×10⁸ m/s = 10 ms",
      "Bandwidth-delay product: 10 Mbps × 10 ms = 100,000 bits in flight",
    ]);
  });

  it("walks an HTTP message down all five layers, each PDU bigger than the last", () => {
    expect(ENCAP_STEPS.map((s) => s.pdu)).toEqual(["message", "segment", "packet", "frame", "bits"]);
    const sizes = ENCAP_STEPS.map(totalBytes);
    sizes.slice(1).forEach((b, i) => expect(b).toBeGreaterThan(sizes[i]));
    // TCP 20 + IP 20 + Ethernet 18 on top of the message (no padding: the payload is over 46 bytes)
    expect(sizes[3] - sizes[0]).toBe(58);
    const line = lessonsFor(1).find((l) => l.id === "encapsulation")!.example!.lines[0];
    expect(line).toBe(ENCAP_STEPS.map((s) => `${s.pdu} ${totalBytes(s)} B`).join(" → "));
  });

  it("maps OSI's top three layers onto the application layer and the rest one to one", () => {
    expect(OSI_LAYERS).toHaveLength(7);
    expect(OSI_LAYERS.filter((l) => l.tcpip === "APPLICATION").map((l) => l.name)).toEqual(["Application", "Presentation", "Session"]);
    expect([...new Set(OSI_LAYERS.map((l) => l.tcpip))]).toEqual(TCPIP_LAYERS);
  });

  it("gives gym 2 its four cards: CRC, Hamming, CSMA/CD, MAC learning", () => {
    expect(lessonsFor(2).map((l) => l.figure)).toEqual(["crc", "hamming", "csmacd", "macLearn"]);
  });

  it("divides Kurose & Ross's 101110 by 1001 to get remainder 011 and sends 101110011", () => {
    expect(CRC_DEMO).toEqual({ data: "101110", gen: "1001" });
    expect(WORKED.crcRes.remainder).toBe("011");
    expect(WORKED.crcRes.codeword).toBe("101110011");
    expect(WORKED.crcRecv).toBe(true);
    const lines = lessonsFor(2).find((l) => l.id === "crc")!.example!.lines;
    expect(lines[1]).toContain("remainder 011");
    expect(lines[2]).toContain("Sent: 101110011");
  });

  it("encodes 1011 as Hamming 0110011 and locates a flipped bit 6 by syndrome 6", () => {
    expect(HAMMING_DEMO.code).toBe("0110011");
    expect(WORKED.hamFlipped).toBe("0110001");
    expect(WORKED.hamSyndrome).toBe(6);
    expect(hammingSyndrome(HAMMING_DEMO.code)).toBe(0);
    const lines = lessonsFor(2).find((l) => l.id === "hamming")!.example!.lines;
    expect(lines[1]).toContain("2 + 4 = 6");
  });

  it("works the CSMA/CD minimum frame (10 Mbps, 2.5 km → 250 bits) and the backoff ranges", () => {
    expect(WORKED.cdMinBits).toBe(250);
    const lines = lessonsFor(2).find((l) => l.id === "csma-cd")!.example!.lines;
    expect(lines[1]).toContain("= 250 bits");
    expect(lines[2]).toContain("one of 2 values (0, 1)");
    expect(lines[2]).toContain("one of 8 (0 … 7)");
  });

  it("lets the switch learn A and B: the first frame floods to ports 2, 3, 4, the reply goes to port 1 only", () => {
    const lines = lessonsFor(2).find((l) => l.id === "mac-learning")!.example!.lines;
    expect(lines[0]).toContain("floods to ports 2, 3, 4");
    expect(lines[1]).toContain("goes only to port 1");
  });

  it("gives gym 3 its four cards: subnetting, VLSM, longest-prefix match, fragmentation", () => {
    expect(lessonsFor(3).map((l) => l.figure)).toEqual(["subnet", "vlsm", "lpm", "frag", "ipv6", "nat"]);
  });

  it("borrows 2 bits from 192.168.1.0/24: four /26 subnets, subnet 2 hosts .65 to .126, broadcast .127", () => {
    expect(WORKED.subNets.map((s) => s.network & 255)).toEqual([0, 64, 128, 192]);
    const lines = lessonsFor(3).find((l) => l.id === "subnetting")!.example!.lines;
    expect(lines[0]).toContain("192.168.1.0/26, 192.168.1.64/26, 192.168.1.128/26, 192.168.1.192/26");
    expect(lines[1]).toBe("Each has 64 addresses, 62 usable for hosts.");
    expect(lines[2]).toContain("network 192.168.1.64, hosts 192.168.1.65 to 192.168.1.126, broadcast 192.168.1.127");
  });

  it("allocates 100, 50, 20 and 2 hosts from a /24 as /25, /26, /27 and /30 at .0, .128, .192, .224", () => {
    const lines = lessonsFor(3).find((l) => l.id === "vlsm")!.example!.lines;
    expect(lines[0]).toContain("192.168.1.0/25 (128 addresses, 126 usable)");
    expect(lines[1]).toContain("192.168.1.128/26");
    expect(lines[2]).toContain("192.168.1.192/27");
    expect(lines[3]).toContain("192.168.1.224/30 (4 addresses, 2 usable)");
    expect(lines[4]).toBe("Together they use 228 of 256 addresses.");
  });

  it("routes 10.1.2.7 by the /24 among four matching routes", () => {
    expect(WORKED.lpmMatches).toHaveLength(4);
    expect(WORKED.lpmWinner.nextHop).toBe("R3");
    const lines = lessonsFor(3).find((l) => l.id === "longest-prefix")!.example!.lines;
    expect(lines[0]).toBe("Matching routes: 0.0.0.0/0, 10.0.0.0/8, 10.1.0.0/16, 10.1.2.0/24.");
    expect(lines[1]).toBe("Longest is 10.1.2.0/24, so the packet goes to R3.");
  });

  it("fragments Kurose & Ross's 4000-byte datagram into lengths 1500, 1500, 1040 at offsets 0, 185, 370", () => {
    expect(WORKED.fragList.map((f) => [f.totalLength, f.offset, f.more])).toEqual([[1500, 0, true], [1500, 185, true], [1040, 370, false]]);
    const lines = lessonsFor(3).find((l) => l.id === "fragmentation")!.example!.lines;
    expect(lines[0]).toContain("at most 1480 B of data per fragment");
    expect(lines[3]).toBe("Fragment 3: length 1040, offset 370, MF = 0.");
    expect(lines[4]).toBe("Offset 185 × 8 = 1480 bytes of data come before fragment 2.");
  });

  it("gives gym 4 its four cards: Dijkstra, Bellman-Ford, count to infinity, BGP", () => {
    expect(lessonsFor(4).map((l) => l.figure)).toEqual(["dijkstra", "bellman", "cti", "bgp", "ospf"]);
  });

  it("settles K&R's graph (relabelled A–F) from A in the order A, D, B, E, C, F with A→F via D, E", () => {
    expect(WORKED.dijRes.order).toEqual(["A", "D", "B", "E", "C", "F"]);
    const lines = lessonsFor(4).find((l) => l.id === "dijkstra")!.example!.lines;
    expect(lines[1]).toBe("After settling D, C improves from 5 to 4 through D and E becomes 2.");
    expect(lines[2]).toBe("Final costs: A = 0, B = 2, C = 3, D = 1, E = 2, F = 4.");
    expect(lines[3]).toBe("Least-cost path to F: A → D → E → F, cost 4, so A forwards F-bound packets to D.");
  });

  it("runs Bellman-Ford to F: costs by round, settled after 3 rounds", () => {
    expect(WORKED.bfRounds).toHaveLength(5);
    const lines = lessonsFor(4).find((l) => l.id === "bellman-ford")!.example!.lines;
    expect(lines[0]).toBe("Round 1: A = ∞, B = ∞, C = 5, D = ∞, E = 2, F = 0.");
    expect(lines[1]).toBe("Round 2: A = 10, B = 8, C = 3, D = 3, E = 2, F = 0.");
    expect(lines[2]).toBe("Round 3: A = 4, B = 5, C = 3, D = 3, E = 2, F = 0.");
    expect(lines[4]).toContain("settled after 3 rounds");
  });

  it("counts to infinity in 15 rounds without poison and 2 with it", () => {
    expect(WORKED.ctiPlain.slice(0, 4).map((h) => [h.dist.B, h.dist.C])).toEqual([[1, 2], [3, 2], [3, 4], [5, 4]]);
    const lines = lessonsFor(4).find((l) => l.id === "count-to-infinity")!.example!.lines;
    expect(lines[1]).toBe("That takes 15 rounds before both reach RIP's infinity of 16.");
    expect(lines[2]).toBe("With poisoned reverse: (1, 2) → (16, 2) → (16, 16), done in 2 rounds.");
  });

  it("builds AS_PATH 3 2 1 at AS4 and has AS1 reject 4 3 2 1", () => {
    expect(WORKED.bgpPaths[2]).toEqual([3, 2, 1]);
    const lines = lessonsFor(4).find((l) => l.id === "bgp-as-path")!.example!.lines;
    expect(lines).toEqual(["AS2 receives AS_PATH 1.", "AS3 receives AS_PATH 2 1.", "AS4 receives AS_PATH 3 2 1.", "If AS4 passed it on to AS1, the path would be 4 3 2 1. It contains AS1, so AS1 rejects it."]);
  });

  it("gives gym 5 its three cards: handshake and teardown, sliding windows, congestion control", () => {
    expect(lessonsFor(5).map((l) => l.figure)).toEqual(["tcpflow", "window", "cwnd"]);
  });

  it("draws the handshake with seq 100/300 and the data ack 301", () => {
    const lines = lessonsFor(5).find((l) => l.id === "tcp-connection")!.example!.lines;
    expect(lines.slice(0, 3)).toEqual(["Client sends SYN, seq 100.", "Server sends SYN+ACK, seq 300, ack 101.", "Client sends ACK, seq 101, ack 301."]);
    expect(lines[3]).toBe("The client then sends 200 bytes starting at seq 101; the server acknowledges 301 (101 + 200).");
    expect(WORKED.dataAck).toBe(301);
  });

  it("walks both sides through the real TCP states, every step a legal transition", () => {
    expect(stateTrail("client")).toEqual(ACTIVE_OPEN_CLOSE.slice(0, 6).concat("CLOSED"));
    expect(stateTrail("server")).toEqual(PASSIVE_OPEN_CLOSE.slice(1));
    for (const side of ["client", "server"] as const) {
      const trail = side === "client" ? stateTrail(side) : ["CLOSED" as const, ...stateTrail(side)];
      trail.slice(1).forEach((to, i) => expect(TCP_TRANSITIONS.some(([from, , t]) => from === trail[i] && t === to)).toBe(true));
    }
    expect(TCP_FLOW.filter((e) => e.phase === "open")).toHaveLength(3);
    expect(TCP_FLOW.filter((e) => e.phase === "close")).toHaveLength(4);
  });

  it("sends 12 packets with Go-Back-N and 9 with Selective Repeat when packet 2 of 8 is lost in a window of 4", () => {
    expect(WORKED.gbnSends.map((s) => s.pkt)).toEqual([0, 1, 2, 3, 4, 5, 2, 3, 4, 5, 6, 7]);
    expect(WORKED.srSends.map((s) => s.pkt)).toEqual([0, 1, 2, 3, 4, 5, 2, 6, 7]);
    expect([WORKED.gbnSends.length, WORKED.srSends.length]).toEqual([WORKED.gbnCount, WORKED.srCount]);
    // every packet is delivered, and the lost one is the only one dropped by the network
    for (const proto of ["gbn", "sr"] as const) {
      const sends = windowSends(proto);
      expect(sends.filter((s) => s.kind === "lost")).toHaveLength(1);
      expect(new Set(sends.map((s) => s.pkt)).size).toBe(WINDOW_DEMO.packets);
    }
  });

  it("matches K&R's utilisation numbers: 0.00027 stop-and-wait, three times that with a window of 3", () => {
    expect(WORKED.uStop).toBeCloseTo(0.00027, 5);
    expect(WORKED.uThree).toBeCloseTo(3 * WORKED.uStop, 12);
    expect(WORKED.pipeWindow).toBe(3751);
    const lines = lessonsFor(5).find((l) => l.id === "sliding-window")!.example!.lines;
    expect(lines[2]).toContain("stop-and-wait 0.027%, window of 3 0.080%");
  });

  it("plots Reno's cwnd: 1, 2, 4, 8, then +1 to 13, halve to 6, timeout to 1", () => {
    expect(WORKED.cw.cwnd).toEqual([1, 2, 4, 8, 9, 10, 11, 12, 13, 6, 7, 8, 9, 10, 1, 2, 4, 5]);
    const lines = lessonsFor(5).find((l) => l.id === "congestion-control")!.example!.lines;
    expect(lines[0]).toBe("Slow start: cwnd = 1, 2, 4, 8 MSS, capped at ssthresh 8.");
    expect(lines[1]).toBe("Additive increase: 9, 10, 11, 12, 13 MSS, one more each RTT.");
    expect(lines[2]).toBe("Triple duplicate ACK at cwnd 13: ssthresh = 6, cwnd = 6.");
    expect(lines[3]).toBe("Timeout at cwnd 10: ssthresh = 5, cwnd = 1, then slow start again.");
  });

  it("opens the lessons before a gym only until they've been seen once", () => {
    expect(showLessonsFirst(1, [])).toBe(true);
    expect(showLessonsFirst(1, markLessonsSeen([], 1))).toBe(false);
    expect(showLessonsFirst(2, [1])).toBe(true);
    expect(showLessonsFirst(2, [1, 2])).toBe(false);
    expect(showLessonsFirst(3, [1, 2])).toBe(true);
    expect(showLessonsFirst(4, [1, 2, 3])).toBe(true);
    expect(showLessonsFirst(9, [])).toBe(false); // no cards yet
    expect(markLessonsSeen([3, 1], 1)).toEqual([1, 3]);
  });
});

describe("gym 6 lessons", () => {
  it("has three cards: DNS, HTTP round trips, DHCP", () => {
    expect(lessonsFor(6).map((l) => l.figure)).toEqual(["dns", "http", "dora"]);
  });

  it("draws the iterative lookup with as many messages as the solver counts", () => {
    expect(DNS_FLOW).toHaveLength(dnsCost("iterative", "none").messages);
    // every query out of the local resolver is answered by the same server
    const asked = DNS_FLOW.filter((m) => m.from === 1 && m.to > 1).map((m) => m.to);
    const answered = DNS_FLOW.filter((m) => m.to === 1 && m.from > 1).map((m) => m.from);
    expect(answered).toEqual(asked);
    expect(asked.map((i) => DNS_COLUMNS[i])).toEqual(["ROOT", "TLD", "AUTH"]);
    const lines = lessonsFor(6).find((l) => l.id === "dns-resolution")!.example!.lines;
    expect(lines[1]).toContain("3 (root, TLD, authoritative)");
    expect(lines[1]).toContain("8 messages");
    expect(lines[2]).toContain("2 servers, 6 messages");
    expect(lines[3]).toContain("0 servers, 2 messages");
  });

  it("lays out each HTTP row with one cell per RTT", () => {
    for (const { mode } of HTTP_ROWS) expect(httpCells(mode, HTTP_DEMO.objects)).toHaveLength(pageLoadRtts(mode, HTTP_DEMO.objects));
    const lines = lessonsFor(6).find((l) => l.id === "http-versions")!.example!.lines;
    expect(lines).toEqual([
      "Non-persistent, one connection at a time: 2 + 2 × 4 = 10 RTTs.",
      "Non-persistent with 4 parallel connections: 2 + 2 × 1 = 4 RTTs.",
      "Persistent: 2 + 4 × 1 = 6 RTTs.",
      "Pipelined (or multiplexed): 2 + 1 = 3 RTTs.",
    ]);
  });

  it("walks DORA in order and puts T1/T2 at 4 h and 7 h of an 8 h lease", () => {
    const lines = lessonsFor(6).find((l) => l.id === "dhcp-dora")!.example!.lines;
    expect(lines).toEqual(["Order: Discover → Offer → Request → Acknowledge.", "T1 = 50% × 8 h = 4 h: renew with the same server.", "T2 = 87.5% × 8 h = 7 h: rebind with any server.", "At 8 h the lease expires."]);
    expect(Object.keys(DORA_LINES)).toEqual(["Discover", "Offer", "Request", "Acknowledge"]);
  });
});

describe("gym 7 lessons", () => {
  it("has three cards: TLS, certificate chain, Diffie-Hellman", () => {
    expect(lessonsFor(7).map((l) => l.figure)).toEqual(["tls", "pki", "dh"]);
  });

  it("draws the TLS 1.3 handshake in the solver's order, encrypted after ServerHello", () => {
    expect(TLS_FLOW.map((m) => m.step)).toEqual(TLS13_HANDSHAKE.map((_, i) => i));
    expect(TLS_FLOW.map((m) => m.dir)).toEqual(["right", "left", "left", "left", "right", "both"]);
    expect(TLS_FLOW.map((m) => m.encrypted)).toEqual([false, false, true, true, true, true]);
    const lines = lessonsFor(7).find((l) => l.id === "tls-handshake")!.example!.lines;
    expect(lines).toHaveLength(7);
    expect(lines[0]).toBe("1. ClientHello (with a key share)");
  });

  it("chains each certificate to the issuer above it, ending at a self-signed root", () => {
    expect(CERT_CHAIN[0].signedBy).toBe("ITSELF");
    CERT_CHAIN.slice(1).forEach((c, i) => expect(c.signedBy).toBe(CERT_CHAIN[i].subject));
  });

  it("works the p = 23, g = 5 exchange to the shared key 2", () => {
    const { p, g, a, b } = DH_DEMO;
    expect(diffieHellman(p, g, a, b)).toEqual({
      publicA: 8,
      publicB: 19,
      secret: 2,
    });
    expect(modPow(8, b, p)).toBe(2);
    const lines = lessonsFor(7).find((l) => l.id === "diffie-hellman")!.example!.lines;
    expect(lines).toEqual(["Alice sends 5^6 mod 23 = 8.", "Bob sends 5^15 mod 23 = 19.", "Alice computes 19^6 mod 23 = 2; Bob computes 8^15 mod 23 = 2."]);
  });
});

describe("gym 8 lessons", () => {
  it("has three cards: journey, round-trip budget, TLS vs QUIC", () => {
    expect(lessonsFor(8).map((l) => l.figure)).toEqual(["journey", "budget", "connect"]);
  });

  it("labels every journey step and lists them in the solver's order", () => {
    URL_JOURNEY.forEach((st) => expect(JOURNEY_LABELS[st.id]).toBeTruthy());
    const lines = lessonsFor(8).find((l) => l.id === "url-journey")!.example!.lines;
    expect(lines).toHaveLength(9);
    expect(lines[0]).toBe("1. Parse the URL and check local caches.");
  });

  it("budgets 7 round trips cold, 6 with the TLD cached, 4 with the answer cached, 3 in the browser and 1 warm over QUIC", () => {
    expect(BUDGET_ROWS.map((r) => journeyRtts(r.cache, r.transport).total)).toEqual([7, 6, 4, 3, 1]);
    const lines = lessonsFor(8).find((l) => l.id === "rtt-budget")!.example!.lines;
    expect(lines[0]).toBe("Cold: DNS 4 + TCP and TLS 2 + request 1 = 7 RTT.");
    expect(lines[4]).toBe("Warm QUIC with 0-RTT data: 0 + 0 + 1 = 1 RTT.");
  });

  it("sets up TCP with TLS 1.2 in 3 round trips, TLS 1.3 in 2, QUIC in 1 and 0-RTT QUIC in 0", () => {
    expect(CONNECT_ROWS.map((r) => connectRtts(r.transport))).toEqual([3, 2, 1, 0]);
  });
});

describe("gym 10 lessons", () => {
  it("has the STP card, and its example comes from the solver", () => {
    expect(lessonsFor(10).map((l) => l.figure)).toEqual(["stp", "channel"]);
    const r = stpDemo();
    expect(r.root).toBe("SW2"); // lowest MAC at equal priority
    expect(r.pathCost).toEqual({ SW1: 19, SW2: 0, SW3: 19, SW4: 23 });
    const roles = (b: string) => r.ports.filter((p) => p.bridge === b).map((p) => `${p.peer}:${p.role}`).sort();
    expect(roles("SW4")).toEqual(["SW1:blocked", "SW3:root"]);
    expect(roles("SW2")).toEqual(["SW1:designated", "SW3:designated"]);
    // a ring of 4 switches keeps 3 links: exactly one port is blocked
    expect(r.ports.filter((p) => p.role === "blocked")).toHaveLength(STP_DEMO_LINKS.length - (STP_DEMO_BRIDGES.length - 1));
    const lines = lessonsFor(10)[0].example!.lines;
    expect(lines[0]).toContain("SW2 is the root");
    expect(lines[1]).toContain("through SW1 for 38");
    expect(lines[1]).toContain("through SW3 for 23");
    expect(lines[2]).toContain("blocked");
  });

  it("has the EtherChannel card, and its grid matches the mode rules", () => {
    const card = lessonsFor(10)[1];
    expect(card.figure).toBe("channel");
    expect(card.example!.lines[0]).toContain("active with passive: forms");
    expect(card.example!.lines[1]).toContain("nobody-initiates");
    expect(card.example!.lines[2]).toContain("protocol-mismatch");
    expect(card.example!.lines[3]).toContain("on-needs-on");
    // forms exactly where the independent rule says: same protocol and one initiator, or on/on
    const forms = (a: string, b: string) => (a === "on" || b === "on" ? a === b : (["active", "passive"].includes(a) === ["active", "passive"].includes(b)) && ["active", "desirable"].some((m) => m === a || m === b));
    for (const a of CHANNEL_MODES) for (const b of CHANNEL_MODES) expect(etherChannelOutcome(a, b) === "forms").toBe(forms(a, b));
    expect(Object.keys(CHANNEL_CELL)).toHaveLength(4);
  });
});

describe("gym 13 lessons", () => {
  it("has the ACL card, and its example comes from the solver", () => {
    expect(lessonsFor(13).map((l) => l.figure)).toEqual(["acl", "wlan"]);
    expect(ACL_DEMO_LINES).toHaveLength(3);
  });

  it("stops probe A at line 1 (deny), B at line 2 (permit) and C at the implicit deny", () => {
    expect(ACL_DEMO_PROBES.map((_, i) => aclHit(i))).toEqual([0, 1, 3]);
    expect(WORKED.aclVerdicts.map((v) => v.action)).toEqual(["deny", "permit", "deny"]);
    const lines = lessonsFor(13)[0].example!.lines;
    expect(lines[0]).toContain("deny (line 1)");
    expect(lines[1]).toContain("permit (line 2)");
    expect(lines[2]).toContain("deny (the implicit deny)");
  });

  it("would let probe A through if line 2 came first: order matters", () => {
    const swapped = [ACL_DEMO_LINES[1], ACL_DEMO_LINES[0], ACL_DEMO_LINES[2]].map(parseAclLine);
    expect(evaluateAcl(swapped, ACL_DEMO_PROBES[0].packet)).toEqual({ action: "permit", line: 0 });
  });
});

describe("gym 14 lessons", () => {
  it("has the ring card, and its example comes from the loadbalance solver", () => {
    const card = lessonsFor(14)[0];
    expect(lessonsFor(14).map((l) => l.figure)[0]).toBe("ring");
    const d = ringDemo();
    expect(d.ringMoved).toBe(3);
    expect(d.modMoved).toBe(10);
    expect(card.example!.lines[1]).toContain("3 of 12");
    expect(card.example!.lines[2]).toContain("10 of 12");
  });

  it("moves keys only to the new node, and the ring moves far fewer keys than mod N", () => {
    const d = ringDemo();
    const moved = d.owners.filter((o) => o.before !== o.after);
    expect(moved).toHaveLength(d.ringMoved);
    expect(moved.every((o) => o.after === "D")).toBe(true);
    expect(d.owners.filter((o) => o.before === o.after).every((o) => RING_NODES.includes(o.before))).toBe(true);
    expect(d.ringMoved).toBeLessThan(d.modMoved);
    expect(d.points).toHaveLength((RING_NODES.length + 1) * 3);
    expect(d.owners).toHaveLength(RING_KEYS.length);
  });
});

describe("gym 14 token bucket card", () => {
  it("is the second card, and its example comes from the rate-limit solver", () => {
    expect(lessonsFor(14).map((l) => l.figure)).toEqual(["ring", "bucket", "lb", "socket"]);
    const d = bucketDemo();
    expect(d.allowed).toEqual(tokenBucket(BUCKET_TIMES, BUCKET_CAPACITY, 1));
    expect(d.allowed.slice(0, 6)).toEqual([true, true, true, true, false, false]);
    expect(d.allowed.slice(6, 10)).toEqual([true, true, true, false]);
    expect(d.allowed.slice(10)).toEqual([true, true]);
    const lines = lessonsFor(14)[1].example!.lines;
    expect(lines[0]).toContain("4 are allowed and 2 are rejected");
    expect(lines[1]).toContain("3 allowed, 1 rejected");
    expect(lines[2]).toContain("9 of 12");
  });

  it("never holds more than capacity, and a request is allowed exactly when a whole token is on hand", () => {
    const d = bucketDemo();
    d.before.forEach((lvl, i) => {
      expect(lvl).toBeLessThanOrEqual(BUCKET_CAPACITY);
      expect(d.allowed[i]).toBe(lvl >= 1);
    });
    expect(d.before[10]).toBe(BUCKET_CAPACITY);
  });
});

describe("gym 15 leaf-spine card", () => {
  it("is the first card of the gym and its numbers come from the datacenter solvers", () => {
    expect(lessonsFor(15).map((l) => l.figure)).toEqual(["fabric"]);
    const d = fabricDemo();
    expect(d).toMatchObject({ downPerLeaf: 44, leaves: 32, servers: 1408, pathsBetweenLeaves: FABRIC_SPINES, links: 16 });
    expect(d.ratio).toBeCloseTo(2.75, 10);
    const lines = lessonsFor(15)[0].example!.lines;
    expect(lines[0]).toContain("44 face servers");
    expect(lines[1]).toContain("32 leaves, 1408 servers");
    expect(lines[2]).toContain("4 equal-cost paths");
    expect(lines[2]).toContain("2.75:1");
  });
});

describe("lesson figures", () => {
  it("are valid sprites with an outline colour and several shades", () => {
    for (const def of [layerStackFigure(), switchingFigure(), delaysFigure(), crcFigure(), hammingFigure(), csmaFigure(), macLearningFigure(), subnetFigure(), vlsmFigure(), lpmFigure(), fragFigure(), dijkstraFigure(), bellmanFordFigure(), countToInfinityFigure(), bgpFigure(), tcpFlowFigure(), windowFigure(), cwndFigure(), dnsFigure(), httpFigure(), doraFigure(), tlsFigure(), certChainFigure(), dhFigure(), journeyFigure(), budgetFigure(), connectFigure(), aclFigure(), stpFigure(), channelFigure(), ringFigure(), bucketFigure(), fabricFigure(), ipv6Figure(), natFigure(), ospfFigure(), wlanFigure(), lbFigure(), socketFigure()]) {
      const g = parseSprite(def);
      expect(g.width).toBeGreaterThan(60);
      expect(g.width).toBeLessThanOrEqual(160); // fits an iPhone at 2× scale
      expect(Object.values(def.palette)).toContain("#140f26");
      expect(new Set(g.pixels.filter(Boolean)).size).toBeGreaterThanOrEqual(8);
    }
  });

  it("sends the same burst both ways: packet switching fills the link back to back and finishes first", () => {
    const order = packetOrder();
    expect(order).toHaveLength(BURST.reduce((a, b) => a + b, 0));
    BURST.forEach((n, u) => expect(order.filter((x) => x === u)).toHaveLength(n));
    // TDM needs a slot for every user in every frame, so idle slots go out empty
    expect(order.length).toBeLessThan(TDM_FRAMES * BURST.length);
  });
});

describe("animated TCP state machine", () => {
  const steps = tcpSteps();
  const legal = (from: string, to: string) => TCP_TRANSITIONS.some(([f, , t]) => f === from && t === to);

  it("starts at CLOSED / LISTEN and ends with the client's TIME_WAIT timeout", () => {
    expect(steps[0]).toMatchObject({ client: "CLOSED", server: "LISTEN", seg: null });
    expect(steps[steps.length - 2]).toMatchObject({ client: "TIME_WAIT", server: "CLOSED" });
    expect(steps[steps.length - 1]).toMatchObject({ client: "CLOSED", server: "CLOSED", seg: null });
    expect(steps).toHaveLength(TCP_FLOW.length + 2);
  });

  it("only makes transitions the TCP state machine allows", () => {
    for (let i = 1; i < steps.length; i++)
      for (const side of ["client", "server"] as const)
        if (steps[i][side] !== steps[i - 1][side]) expect(legal(steps[i - 1][side], steps[i][side]), `${side} step ${i}`).toBe(true);
  });

  it("walks each side through exactly the textbook state lists", () => {
    for (const side of ["client", "server"] as const) {
      const seen = steps.map((s) => s[side]).filter((s, i, a) => i === 0 || s !== a[i - 1]);
      expect(seen).toEqual(side === "client" ? ACTIVE_OPEN_CLOSE : PASSIVE_OPEN_CLOSE.slice(1));
    }
  });

  it("explains every step and the lesson links to the page", () => {
    for (const s of steps) expect(s.note.length).toBeGreaterThan(30);
    expect(lessonsFor(5).find((l) => l.id === "tcp-connection")?.tool?.href).toBe("/tcp");
  });
});

describe("lesson cards added in 7.2c", () => {
  const lines = (gym: number, id: string) => lessonsFor(gym).find((l) => l.id === id)!.example!.lines;

  it("IPv6: SLAAC from MAC 00:1A:2B:3C:4D:5E is the RFC 4291 EUI-64 with bit 7 flipped", () => {
    const d = ipv6Demo();
    expect(d.eui64).toBe("21a:2bff:fe3c:4d5e");
    expect(d.linkLocal).toBe("fe80::21a:2bff:fe3c:4d5e");
    expect(d.global).toBe("2001:db8:acad:1:21a:2bff:fe3c:4d5e");
    expect(d.solicited).toBe("ff02::1:ff3c:4d5e");
    expect(d.subnet5).toBe("2001:db8:acad:5::/64");
    expect(d.subnets).toBe(65536);
    expect(lines(3, "ipv6-slaac")[4]).toContain("65,536");
  });

  it("NAT: the four terms and a 3-address pool leave 2 of 5 hosts denied without overload", () => {
    const d = natDemo();
    expect(d.entry).toEqual({ insideLocal: "192.168.1.10:51000", insideGlobal: "203.0.113.5:51000", outsideLocal: "198.51.100.7:443", outsideGlobal: "198.51.100.7:443" });
    expect(d.pool).toBe(3);
    expect(d.denied).toBe(2);
    expect(lines(3, "nat-pat")[2]).toContain("2 denied");
  });

  it("OSPF: default reference 100 Mbps costs 10/1/1/1, reference 10 Gbps costs 1000/100/10/1; path cost at ref 10G", () => {
    const d = ospfDemo();
    expect(d.rows[0].costs).toEqual([10, 1, 1, 1]);
    expect(d.rows[1].costs).toEqual([1000, 100, 10, 1]);
    expect(d.path).toBe(10 + 100 + 10);
    expect([d.dr, d.bdr]).toEqual(["R3", "R2"]); // highest router IDs at equal priority
  });

  it("Wi-Fi: channels 1, 6, 11 are 2412, 2437, 2462 MHz and do not overlap; 1 and 4 do", () => {
    const d = wlanDemo();
    expect(d.freqs).toEqual([2412, 2437, 2462]);
    expect(d.clear).toBe(true);
    expect(d.oneFour).toBe(true);
    expect(d.clearCount).toBe(3);
  });

  it("load balancing: weights 5,1,1 split seven requests 5,1,1 and L7 routes by longest listed prefix", () => {
    expect(lbDemo().split).toEqual([5, 1, 1]);
    expect(l7Route("/api/users")).toBe("API POOL");
    expect(l7Route("/img/logo.png")).toBe("IMAGE POOL");
    expect(l7Route("/index.html")).toBe("WEB POOL");
    expect(l7Route("/other")).toBe("WEB POOL");
  });

  it("sockets: backlog 1024 clamps to somaxconn 128, 1024 fds minus 8 = 1016, 10,000 x 1 MiB = 10,000 MiB, 50 us = 20,000/s", () => {
    expect(socketDemo()).toEqual({ backlog: 128, conns: 1016, stackMiB: 10000, perSec: 20000 });
    expect(lines(14, "socket-limits").join(" ")).toContain("1,016 connections");
  });

  it("every gym with a lesson still has a town, and the six new cards exist", () => {
    const ids = Object.values(LESSONS).flat().map((l) => l.id);
    for (const id of ["ipv6-slaac", "nat-pat", "ospf-cost-dr", "wlan-channels", "l4-vs-l7", "socket-limits"]) expect(ids).toContain(id);
  });
});
