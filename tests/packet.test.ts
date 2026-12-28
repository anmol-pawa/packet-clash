import { describe, expect, it } from "vitest";
import { parseIp } from "@/lib/net/ipv4";
import {
  PROTO, buildIpv4Header, buildTcpSegment, buildUdpDatagram, checksumWork, decodePacket, flagByte, flagNames,
  formatHexDump, hexByte, hexWord, ipv4Checksum, parseHexDump, pseudoHeader, tcpChecksum, words,
} from "@/lib/net/packet";
import { TASK_KINDS, buildTask, gradeBytes, gradeSum } from "@/lib/net/packetTasks";

/** A second implementation of the checksum: end-around carry is arithmetic mod 65535. */
const reference = (bytes: number[]) => {
  let n = 0;
  bytes.forEach((b, i) => (n += i % 2 ? b : b * 256));
  return 0xffff - (n % 65535 || 65535);
};
const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);

/** The widely reproduced worked example of an IPv4 header: checksum b861. */
const TEXTBOOK = parseHexDump(["4500 0073 0000 4000 4011 b861 c0a8 0001", "c0a8 00c7"]);

describe("headers and checksums", () => {
  it("matches the worked IPv4 header example", () => {
    expect(ipv4Checksum(TEXTBOOK)).toBe(0xb861);
    expect(buildIpv4Header({ src: parseIp("192.168.0.1"), dst: parseIp("192.168.0.199"), ttl: 64, protocol: PROTO.UDP, id: 0, dontFragment: true, payloadLength: 95, dscp: 0 })).toEqual(TEXTBOOK);
    expect(checksumWork(TEXTBOOK.map((b, i) => (i === 10 || i === 11 ? 0 : b)))).toMatchObject({ total: 0x2479c, folded: 0x479e, checksum: 0xb861 });
  });

  it("lays out the pseudo-header and pads an odd segment", () => {
    expect(pseudoHeader(parseIp("192.0.2.1"), parseIp("198.51.100.2"), PROTO.TCP, 25)).toEqual([192, 0, 2, 1, 198, 51, 100, 2, 0, 6, 0, 25]);
    expect(words([0x12, 0x34, 0x56])).toEqual([0x1234, 0x5600]);
  });

  it("computes TCP checksums that agree with an independent sum", () => {
    const src = parseIp("10.0.0.1");
    const dst = parseIp("203.0.113.9");
    const seg = buildTcpSegment(src, dst, { sport: 50000, dport: 443, seq: 1, ack: 2, flags: ["PSH", "ACK"], window: 502, payload: [1, 2, 3] });
    const blank = seg.map((b, i) => (i === 16 || i === 17 ? 0 : b));
    const want = reference([...pseudoHeader(src, dst, PROTO.TCP, seg.length), ...blank]);
    expect(seg[16] * 256 + seg[17]).toBe(want);
    expect(tcpChecksum(src, dst, seg)).toBe(want);
  });

  it("names TCP flag bits", () => {
    expect(flagByte(["SYN", "ACK"])).toBe(0x12);
    expect(flagByte(["FIN", "ACK"])).toBe(0x11);
    expect(flagNames(0x18)).toEqual(["ACK", "PSH"]);
  });

  it("round-trips hex dumps", () => {
    const bytes = Array.from({ length: 37 }, (_, i) => (i * 7) % 256);
    expect(parseHexDump(formatHexDump(bytes))).toEqual(bytes);
    expect(() => parseHexDump(["0x0000:  45zz"])).toThrow();
  });
});

describe("decoding", () => {
  const src = parseIp("10.1.1.1");
  const dst = parseIp("192.0.2.53");
  const udp = buildUdpDatagram(src, dst, 51000, 53, [65, 66, 67]);
  const packet = [...buildIpv4Header({ src, dst, ttl: 64, protocol: PROTO.UDP, id: 7, dontFragment: false, payloadLength: udp.length, dscp: 0 }), ...udp];

  it("reads a UDP packet and checks both sums", () => {
    expect(decodePacket(packet)).toMatchObject({ src: "10.1.1.1", dst: "192.0.2.53", sport: 51000, dport: 53, payloadLength: 3, headerChecksumOk: true, transportChecksumOk: true });
  });

  it("spots damage", () => {
    const ttl = packet.map((b, i) => (i === 8 ? b - 1 : b));
    expect(decodePacket(ttl).headerChecksumOk).toBe(false);
    const data = packet.map((b, i) => (i === packet.length - 1 ? b ^ 1 : b));
    expect(decodePacket(data)).toMatchObject({ headerChecksumOk: true, transportChecksumOk: false });
    expect(() => decodePacket(packet.slice(0, 25))).toThrow();
  });
});

describe("generated tasks", () => {
  it("accepts the right bytes and rejects any single wrong field", () => {
    for (const kind of ["ip-build", "tcp-build"] as const) {
      for (const seed of SEEDS) {
        const t = buildTask(kind, seed);
        expect(t.answer).toHaveLength(20);
        expect(t.fields.reduce((n, f) => n + f.size, 0)).toBe(20);
        const right = t.answer.map(hexByte);
        expect(gradeBytes(t, right).every((r) => r.ok)).toBe(true);
        for (const f of gradeBytes(t, right)) {
          const wrong = right.map((b, i) => (i === f.at ? hexByte(parseInt(b, 16) ^ 1) : b));
          expect(gradeBytes(t, wrong).filter((r) => !r.ok).map((r) => r.name)).toEqual([f.name]);
        }
      }
    }
  });

  it("answers IP and TCP checksum tasks correctly", () => {
    for (const seed of SEEDS) {
      const ip = buildTask("ip-sum", seed);
      expect(ip.answer).toBe(reference(parseHexDump(ip.dump)));
      const tcp = buildTask("tcp-sum", seed);
      const bytes = parseHexDump(tcp.dump);
      const value = (label: string) => tcp.brief.find(([k]) => k === label)![1];
      expect(tcp.answer).toBe(reference([...pseudoHeader(parseIp(value("Source IP")), parseIp(value("Destination IP")), 6, bytes.length), ...bytes]));
      expect(gradeSum(tcp, hexWord(tcp.answer))).toBe(true);
      expect(gradeSum(tcp, hexWord(tcp.answer ^ 1))).toBe(false);
      expect(gradeSum(tcp, "")).toBe(false);
      expect(tcp.steps.at(-1)).toContain(hexWord(tcp.answer));
    }
  });

  it("asks decode questions whose answers match the dump", () => {
    let damaged = 0;
    let udp = 0;
    for (const seed of SEEDS) {
      const t = buildTask("decode", seed);
      const d = decodePacket(parseHexDump(t.dump));
      expect(d.transportChecksumOk).toBe(true);
      if (!d.headerChecksumOk) damaged++;
      if (d.protocol === PROTO.UDP) udp++;
      const said = (n: string) => {
        const q = t.questions.find((x) => x.id.startsWith(`pkt-decode-${n}:`));
        return q?.choices[q.answer];
      };
      expect(said("src")).toBe(d.src);
      expect(said("dport")).toBe(`${d.dport}`);
      expect(said("payload")).toBe(`${d.payloadLength}`);
      expect(said("sum")?.startsWith(d.headerChecksumOk ? "Yes" : "No")).toBe(true);
      if (d.protocol === PROTO.TCP) expect(said("flags")?.split(" + ").sort()).toEqual([...d.flags].sort());
      for (const q of t.questions) {
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(new Set(q.choices).size).toBe(q.choices.length);
        // no two options that are the same flag set in another order
        expect(new Set(q.choices.map((c) => c.split(" + ").sort().join())).size).toBe(q.choices.length);
        expect(q.choices.length).toBeGreaterThanOrEqual(2);
      }
    }
    expect(damaged).toBeGreaterThan(30);
    expect(udp).toBeGreaterThan(30);
  });

  it("is deterministic per seed", () => {
    for (const kind of TASK_KINDS) expect(buildTask(kind, 99)).toEqual(buildTask(kind, 99));
  });
});
