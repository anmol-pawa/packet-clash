import { describe, expect, it } from "vitest";
import { WAN_BANK } from "@/content/questions/wanBank";
import { NTP_GENERATORS, ntpDelayGen, ntpOffsetGen, ntpStratumGen } from "@/content/questions/ntpGenerators";
import { GENERATORS } from "@/content/questions/generators";
import { BANK } from "@/content/questions/bank";
import { answerText, correctResponse, grade, type McqQuestion, type NumericQuestion } from "@/game/engine/questions";
import { buildExchange, clientStratum, ntpDelay, ntpOffset } from "@/lib/net/ntp";

const seeds = Array.from({ length: 80 }, (_, i) => i * 7919 + 11);

describe("ntp solver", () => {
  it("adds one to the server stratum and caps at 16", () => {
    expect(clientStratum(0)).toBe(1);
    expect(clientStratum(2)).toBe(3);
    expect(clientStratum(15)).toBe(16);
    expect(() => clientStratum(16)).toThrow();
  });
  it("matches the worked example of RFC 5905 style arithmetic", () => {
    // Client 10 ms behind, 20 ms each way, 5 ms processing.
    const x = { t1: 1000, t2: 1030, t3: 1035, t4: 1035 };
    expect(ntpOffset(x)).toBe(15);
    expect(ntpDelay(x)).toBe(35 - 5);
  });
  it("recovers the true offset and delay from a built exchange", () => {
    const x = buildExchange(5000, 12, 30, 4);
    expect(ntpOffset(x)).toBe(12);
    expect(ntpDelay(x)).toBe(60);
    expect(ntpOffset(buildExchange(5000, -25, 7, 1))).toBe(-25);
  });
});

describe("ntp generators", () => {
  it("are registered", () => {
    for (const g of NTP_GENERATORS) expect(GENERATORS).toContain(g);
  });
  it("stratum answer is the server stratum plus one", () => {
    for (const s of seeds) {
      const q = ntpStratumGen.generate(s) as McqQuestion;
      const server = Number(/reports stratum (\d+)/.exec(q.prompt)![1]);
      expect(q.choices[q.answer]).toBe(String(Math.min(server + 1, 16)));
      expect(new Set(q.choices).size).toBe(4);
    }
  });
  it("offset and delay are re-solved from the printed timestamps", () => {
    for (const s of seeds) {
      for (const [g, f] of [[ntpOffsetGen, ntpOffset], [ntpDelayGen, ntpDelay]] as const) {
        const q = g.generate(s) as NumericQuestion;
        const n = [...q.prompt.matchAll(/= (-?\d+)/g)].map((m) => Number(m[1])).slice(0, 4);
        const [t1, t2, t3, t4] = n;
        expect(q.answer, g.id).toBe(f({ t1, t2, t3, t4 }));
        expect(Number.isInteger(q.answer)).toBe(true);
      }
    }
  });
});

describe("WAN, FTP, LLDP, NTP, AAA, CDN and cloud cards", () => {
  it("keeps every answer pinned", () => {
    const expected: Record<string, string> = {
      "wan-mpls-label": "Between the Layer 2 header and the IP header",
      "wan-mpls-swap": "Looks up the label, swaps it for the outgoing label and forwards",
      "wan-pe-ce": "The customer's own router at the site, which connects to the provider",
      "wan-php": "The second-to-last router removes the label, so the egress router does one lookup, not two",
      "wan-sdwan": "A central controller sets policy and steers traffic over several transports, such as broadband, LTE and MPLS",
      "wan-sdwan-why": "To use cheaper broadband links alongside MPLS and choose a path per application by measured quality",
      "wan-metro-eline": "E-Line",
      "wan-metro-elan": "E-LAN",
      "wan-mesh-links": "15 links for the full mesh against 5 for hub-and-spoke",
      "wan-leased-vs-vpn": "It is cheaper and quick to set up, but gives no guaranteed bandwidth or latency across the Internet",
      "ftp-tftp-port": "UDP 69",
      "ftp-tftp-auth": "It has no authentication and no directory listing, and it acknowledges one block at a time",
      "ftp-ports": "TCP 21 for control; the data connection is separate",
      "ftp-passive": "The client opens both the control and data connections, so no inbound connection to the client is needed",
      "ftp-secure": "SFTP",
      "ftp-cisco": "copy running-config tftp:",
      "lldp-standard": "LLDP is the open IEEE 802.1AB standard, while CDP is Cisco-proprietary",
      "lldp-ethertype": "0x88CC",
      "lldp-tlvs": "Chassis ID, Port ID and Time to Live",
      "lldp-timers": "30 seconds and 120 seconds",
      "lldp-med": "Letting switches and IP phones exchange voice VLAN, PoE and location data",
      "ntp-unsync": "The device is unsynchronised and its clock should not be trusted",
      "ntp-master": "Makes the router serve time from its own clock as a stratum 4 source",
      "ntp-verify": "show ntp status",
      "ntp-offset": "((T2 - T1) + (T3 - T4)) / 2",
      "ntp-servers": "So clients can outvote a server whose clock is wrong",
      "aaa-meaning": "Authentication, authorization and accounting",
      "aaa-radius-ports": "UDP 1812 and UDP 1813",
      "aaa-tacacs": "It runs over TCP 49, encrypts the whole message body and separates authentication, authorization and accounting",
      "aaa-radius-enc": "Only the user's password",
      "aaa-fallback": "Login fails, because the local method is tried only when the server cannot be reached",
      "aaa-8021x": "The switch or access point the client plugs or connects into",
      "aaa-accounting": "Accounting",
      "cdn-anycast": "Several edges announce the same IP prefix, and BGP routing delivers each user to the closest one",
      "cdn-nocache": "no-store forbids keeping a copy; no-cache allows storing it but requires revalidation before each reuse",
      "cdn-smaxage": "Cache-Control: max-age=60, s-maxage=3600",
      "cdn-304": "304 Not Modified, with no body",
      "cdn-vary": "It must keep separate cached copies for gzip, brotli and uncompressed clients",
      "cdn-hitratio": "100,000",
      "cdn-purge": "Put a content hash in the file name and serve it with a long max-age, so a new build gets a new URL",
      "cdn-shield": "Funnels misses from many edges through one cache layer, so the origin sees one request per object",
      "cdn-geodns": "DNS sees the recursive resolver's location, not the user's, unless EDNS Client Subnet is used",
      "cloud-peering": "No, because peering is not transitive; A and C need their own peering or a transit gateway",
      "cloud-overlap": "Routes would be ambiguous: a destination address could belong to either network",
      "cloud-tgw": "A central hub that routes between many VPCs and on-premises links, so spokes need one attachment each",
      "cloud-privatelink": "Exposing one service to other VPCs privately and one-way, even if their CIDR blocks overlap",
      "cloud-directconnect": "It gives a private circuit with steadier latency and throughput, but it is not encrypted by default",
      "cloud-natgw": "Lets them start outbound connections to the Internet while blocking inbound connections that they did not start",
      "cloud-gwendpoint": "A route-table entry points the storage prefix at the endpoint, so traffic stays on the provider's network and avoids the NAT gateway",
      "cloud-sg-nacl": "A security group is stateful and allows rules only; a network ACL is stateless and evaluates numbered allow and deny rules",
    };
    expect(WAN_BANK.map((q) => q.id).sort()).toEqual(Object.keys(expected).sort());
    for (const q of WAN_BANK) expect(answerText(q), q.id).toBe(expected[q.id]);
    for (const q of WAN_BANK) {
      expect(grade(q, correctResponse(q)), q.id).toBe(true);
      expect(new Set((q as McqQuestion).choices).size, q.id).toBe(4);
      expect(BANK.some((b) => b.id === q.id), q.id).toBe(true);
    }
  });
  it("is not given away by the longest choice", () => {
    let longest = 0;
    for (const q of WAN_BANK) {
      const lens = (q as McqQuestion).choices.map((c) => c.length);
      if (lens.indexOf(Math.max(...lens)) === (q as McqQuestion).answer) longest++;
    }
    expect(longest / WAN_BANK.length).toBeLessThan(0.45);
  });
  it("computes the cache-hit example", () => {
    expect(Math.round(2_000_000 * 0.05)).toBe(100_000);
    expect(6 * 5 / 2).toBe(15);
  });
});
