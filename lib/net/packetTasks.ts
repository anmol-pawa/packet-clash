/**
 * Seeded packet tasks (ROADMAP 8.6). Every expected byte, checksum and decode
 * answer comes from `./packet`; decode answers are read back out of the printed
 * dump, so the text on screen and the graded answer can't drift.
 */
import type { McqQuestion } from "@/game/engine/questions";
import { randInt, rng, shuffled } from "@/lib/rng";
import { formatIp, parseIp } from "./ipv4";
import {
  PROTO, buildIpv4Header, buildTcpSegment, buildUdpDatagram, checksumWork, decodePacket, formatHexDump, hexByte, hexWord,
  parseHexDump, pseudoHeader, words, type Ipv4Fields, type TcpFields, type TcpFlag,
} from "./packet";

export const TASK_KINDS = ["ip-build", "ip-sum", "tcp-build", "tcp-sum", "decode"] as const;
export type TaskKind = (typeof TASK_KINDS)[number];

export const TASK_LABEL: Record<TaskKind, string> = {
  "ip-build": "BUILD IPv4",
  "ip-sum": "IP CHECKSUM",
  "tcp-build": "BUILD TCP",
  "tcp-sum": "TCP CHECKSUM",
  decode: "DECODE DUMP",
};

export interface Field {
  name: string;
  /** Byte offset and length in the header. */
  at: number;
  size: number;
  /** How the value is encoded; shown after grading. */
  why: string;
  /** Pre-filled and not editable (the checksum is zero while the header is assembled). */
  locked?: boolean;
}

export interface BuildTask {
  kind: "ip-build" | "tcp-build";
  title: string;
  /** What the header has to say, in words and decimal. */
  brief: [string, string][];
  fields: Field[];
  answer: number[];
}

export interface SumTask {
  kind: "ip-sum" | "tcp-sum";
  title: string;
  brief: [string, string][];
  /** The bytes to checksum as shown, with the checksum field zeroed. */
  dump: string[];
  answer: number;
  /** Worked solution, one step a line. */
  steps: string[];
}

export interface DecodeTask {
  kind: "decode";
  title: string;
  dump: string[];
  questions: McqQuestion[];
}

export type PacketTask = BuildTask | SumTask | DecodeTask;

type Rand = () => number;
const pick = <T,>(r: Rand, xs: readonly T[]): T => xs[randInt(r, 0, xs.length - 1)];
const random32 = (r: Rand) => Math.floor(r() * 2 ** 32);

const privateIp = (r: Rand) => parseIp(pick(r, [`10.${randInt(r, 0, 255)}.${randInt(r, 0, 255)}.${randInt(r, 1, 254)}`, `172.${randInt(r, 16, 31)}.${randInt(r, 0, 255)}.${randInt(r, 1, 254)}`, `192.168.${randInt(r, 0, 255)}.${randInt(r, 1, 254)}`]));
/** Addresses from the documentation ranges (RFC 5737). */
const publicIp = (r: Rand) => parseIp(`${pick(r, ["192.0.2", "198.51.100", "203.0.113"])}.${randInt(r, 1, 254)}`);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const PAYLOADS = ["PING\r\n", "HELLO", "GET /\r\n", "QUIT\r\n", "OK\n", "PASS"];
const PROTO_NAME: Record<number, string> = { [PROTO.ICMP]: "ICMP", [PROTO.TCP]: "TCP", [PROTO.UDP]: "UDP" };

function ipFields(r: Rand): Ipv4Fields {
  return {
    src: privateIp(r),
    dst: publicIp(r),
    ttl: pick(r, [32, 63, 64, 127, 128, 255]),
    protocol: pick(r, [PROTO.ICMP, PROTO.TCP, PROTO.UDP]),
    id: randInt(r, 1, 0xffff),
    dontFragment: r() < 0.6,
    payloadLength: randInt(r, 20, 1400),
    dscp: r() < 0.25 ? 46 : 0,
  };
}

const ipBrief = (f: Ipv4Fields): [string, string][] => [
  ["Version", "IPv4, no options"],
  ["DSCP / ECN", f.dscp ? `DSCP ${f.dscp} (expedited forwarding), ECN 0` : "DSCP 0, ECN 0"],
  ["Payload", `${f.payloadLength} bytes of ${PROTO_NAME[f.protocol]}`],
  ["Identification", `${f.id}`],
  ["Flags", f.dontFragment ? "Don't Fragment set, offset 0" : "no flags, offset 0"],
  ["TTL", `${f.ttl}`],
  ["Source", formatIp(f.src)],
  ["Destination", formatIp(f.dst)],
];

function ipBuild(seed: number): BuildTask {
  const f = ipFields(rng(seed));
  const total = 20 + f.payloadLength;
  return {
    kind: "ip-build",
    title: "Assemble the IPv4 header, byte by byte",
    brief: ipBrief(f),
    answer: buildIpv4Header(f).map((b, i) => (i === 10 || i === 11 ? 0 : b)),
    fields: [
      { name: "Version + IHL", at: 0, size: 1, why: "Version 4 in the high nibble; header length 5 words (20 bytes) in the low one." },
      { name: "DSCP + ECN", at: 1, size: 1, why: "DSCP is the top six bits, so the byte is DSCP × 4 plus the two ECN bits." },
      { name: "Total length", at: 2, size: 2, why: `Header plus payload: 20 + ${f.payloadLength} = ${total} = 0x${hexWord(total)}.` },
      { name: "Identification", at: 4, size: 2, why: `${f.id} = 0x${hexWord(f.id)}.` },
      { name: "Flags + offset", at: 6, size: 2, why: "Three flag bits (reserved, DF, MF) then a 13-bit offset. DF alone is 0x4000." },
      { name: "TTL", at: 8, size: 1, why: `${f.ttl} = 0x${hexByte(f.ttl)}. Each router lowers it by one.` },
      { name: "Protocol", at: 9, size: 1, why: "ICMP is 1, TCP is 6, UDP is 17 (0x11)." },
      { name: "Header checksum", at: 10, size: 2, why: "Zero while the header is assembled; it is computed last.", locked: true },
      { name: "Source address", at: 12, size: 4, why: `One byte per octet of ${formatIp(f.src)}.` },
      { name: "Destination address", at: 16, size: 4, why: `One byte per octet of ${formatIp(f.dst)}.` },
    ],
  };
}

interface TcpCase {
  src: number;
  dst: number;
  tcp: TcpFields;
}

function tcpCase(r: Rand): TcpCase {
  const flags = pick<TcpFlag[]>(r, [["SYN"], ["SYN", "ACK"], ["PSH", "ACK"], ["FIN", "ACK"]]);
  const synAck = flags.includes("SYN") && flags.includes("ACK");
  const service = pick(r, [22, 80, 443, 5432]);
  const eph = randInt(r, 49152, 65535);
  return {
    src: synAck ? publicIp(r) : privateIp(r),
    dst: synAck ? privateIp(r) : publicIp(r),
    tcp: {
      sport: synAck ? service : eph,
      dport: synAck ? eph : service,
      seq: random32(r),
      ack: flags.includes("ACK") ? random32(r) : 0,
      flags,
      window: pick(r, [64240, 65535, 29200, 8192, 502]),
      payload: flags.includes("PSH") ? ascii(pick(r, PAYLOADS)) : [],
    },
  };
}

const tcpBrief = ({ src, dst, tcp }: TcpCase): [string, string][] => [
  ["IP addresses", `${formatIp(src)} → ${formatIp(dst)}`],
  ["Ports", `${tcp.sport} → ${tcp.dport}`],
  ["Sequence", `${tcp.seq}`],
  ["Acknowledgment", tcp.flags.includes("ACK") ? `${tcp.ack}` : "none (ACK flag clear, send 0)"],
  ["Flags", tcp.flags.join(" + ")],
  ["Window", `${tcp.window}`],
  ["Options", "none; urgent pointer 0"],
  ["Payload", tcp.payload.length ? `${tcp.payload.length} bytes` : "none"],
];

const hex32 = (n: number) => n.toString(16).padStart(8, "0");

function tcpBuild(seed: number): BuildTask {
  const c = tcpCase(rng(seed));
  const t = c.tcp;
  const header = buildTcpSegment(c.src, c.dst, t).slice(0, 20).map((b, i) => (i === 16 || i === 17 ? 0 : b));
  return {
    kind: "tcp-build",
    title: "Assemble the 20-byte TCP header",
    brief: tcpBrief(c),
    answer: header,
    fields: [
      { name: "Source port", at: 0, size: 2, why: `${t.sport} = 0x${hexWord(t.sport)}.` },
      { name: "Destination port", at: 2, size: 2, why: `${t.dport} = 0x${hexWord(t.dport)}.` },
      { name: "Sequence number", at: 4, size: 4, why: `${t.seq} = 0x${hex32(t.seq)}.` },
      { name: "Acknowledgment number", at: 8, size: 4, why: `${t.ack} = 0x${hex32(t.ack)}.` },
      { name: "Data offset", at: 12, size: 1, why: "5 words (20 bytes) in the high nibble, reserved bits 0: 0x50." },
      { name: "Flags", at: 13, size: 1, why: "CWR 80, ECE 40, URG 20, ACK 10, PSH 08, RST 04, SYN 02, FIN 01: add the ones that are set." },
      { name: "Window", at: 14, size: 2, why: `${t.window} = 0x${hexWord(t.window)}.` },
      { name: "Checksum", at: 16, size: 2, why: "Zero while the segment is assembled; it is computed last.", locked: true },
      { name: "Urgent pointer", at: 18, size: 2, why: "Unused without the URG flag." },
    ],
  };
}

function sumSteps(bytes: number[]): string[] {
  const w = checksumWork(bytes);
  return [
    `Add the 16-bit words: ${w.words.map(hexWord).join(" + ")} = ${w.total.toString(16)}.`,
    `Wrap the carries back into the low 16 bits: ${hexWord(w.folded)}.`,
    `Take the ones' complement: ${hexWord(w.checksum)}.`,
  ];
}

function ipSum(seed: number): SumTask {
  const f = ipFields(rng(seed));
  const header = buildIpv4Header(f).map((b, i) => (i === 10 || i === 11 ? 0 : b));
  return {
    kind: "ip-sum",
    title: "Compute the IPv4 header checksum",
    brief: [["Checksum field", "bytes 10–11, shown as 0000"]],
    dump: formatHexDump(header),
    answer: checksumWork(header).checksum,
    steps: sumSteps(header),
  };
}

function tcpSum(seed: number): SumTask {
  const c = tcpCase(rng(seed));
  const segment = buildTcpSegment(c.src, c.dst, c.tcp).map((b, i) => (i === 16 || i === 17 ? 0 : b));
  const pseudo = pseudoHeader(c.src, c.dst, PROTO.TCP, segment.length);
  const covered = [...pseudo, ...segment];
  return {
    kind: "tcp-sum",
    title: "Compute the TCP checksum (pseudo-header included)",
    brief: [
      ["Source IP", formatIp(c.src)],
      ["Destination IP", formatIp(c.dst)],
      ["Protocol", "6 (TCP)"],
      ["Segment", `${segment.length} bytes, below, checksum as 0000`],
    ],
    dump: formatHexDump(segment),
    answer: checksumWork(covered).checksum,
    steps: [
      `Pseudo-header (source, destination, 00, protocol, TCP length): ${words(pseudo).map(hexWord).join(" ")}.`,
      ...(segment.length % 2 ? ["The segment has an odd number of bytes, so pad one zero byte on the right for the sum (it is not sent)."] : []),
      ...sumSteps(covered),
    ],
  };
}

function choice(r: Rand, id: string, prompt: string, right: string, wrong: string[], explain: string): McqQuestion {
  const others = shuffled(r, [...new Set(wrong)].filter((w) => w !== right)).slice(0, 3);
  const choices = shuffled(r, [right, ...others]);
  return { id, kind: "mcq", topic: "interview", type: "TRANSPORT", difficulty: 2, prompt, choices, answer: choices.indexOf(right), explain };
}

function decode(seed: number): DecodeTask {
  const r = rng(seed);
  const useTcp = r() < 0.7;
  const c = tcpCase(r);
  const udpPayload = ascii(pick(r, PAYLOADS));
  const transport = useTcp
    ? buildTcpSegment(c.src, c.dst, c.tcp)
    : buildUdpDatagram(c.src, c.dst, randInt(r, 49152, 65535), pick(r, [53, 123, 161, 514]), udpPayload);
  const header = buildIpv4Header({ ...ipFields(r), src: c.src, dst: c.dst, protocol: useTcp ? PROTO.TCP : PROTO.UDP, payloadLength: transport.length, dscp: 0 });
  // Some dumps arrive damaged: one TTL bit flips after the checksum was written.
  if (r() < 0.3) header[8] ^= 1 << randInt(r, 0, 5);
  const dump = formatHexDump([...header, ...transport]);
  const d = decodePacket(parseHexDump(dump));
  const q = (n: string, prompt: string, right: string, wrong: string[], explain: string) => choice(r, `pkt-decode-${n}:${seed}`, prompt, right, wrong, explain);
  const reversed = (ip: string) => ip.split(".").reverse().join(".");
  const flags = (f: readonly string[]) => f.join(" + ");
  const questions = [
    q("src", "What is the source IP address?", d.src, [d.dst, reversed(d.src), reversed(d.dst)], "Bytes 12–15 of the IPv4 header are the source, 16–19 the destination."),
    q("proto", "Which protocol does the IP header say it carries?", PROTO_NAME[d.protocol], ["ICMP", "TCP", "UDP", "IGMP"], `Byte 9 is ${d.protocol} (0x${hexByte(d.protocol)}).`),
    q("dport", "What is the destination port?", `${d.dport}`, [`${d.sport}`, `${((d.dport & 255) << 8) | (d.dport >> 8)}`, `${d.dport + 1}`, `${d.totalLength}`], `The second 16-bit word after the 20-byte IP header: 0x${hexWord(d.dport)}, read big-endian.`),
    useTcp
      ? q("flags", "Which TCP flags are set?", flags(d.flags), ["SYN", "ACK + SYN", "ACK + PSH", "ACK + FIN", "RST", "ACK"], "Byte 13 of the TCP header: ACK 10, PSH 08, RST 04, SYN 02, FIN 01.")
      : q("len", "What does the UDP length field say?", `${8 + d.payloadLength}`, [`${d.payloadLength}`, `${d.totalLength}`, `${20 + d.payloadLength}`], "The UDP length counts its own 8-byte header plus the data."),
    q("payload", "How many bytes of application data are in this packet?", `${d.payloadLength}`, [`${d.totalLength}`, `${d.totalLength - 20}`, `${d.payloadLength + (useTcp ? 20 : 8)}`, `${d.payloadLength + 2}`], `Total length ${d.totalLength}, minus 20 bytes of IP header and ${useTcp ? 20 : 8} of ${useTcp ? "TCP" : "UDP"} header.`),
    q("sum", "Is the IPv4 header checksum correct?", d.headerChecksumOk ? "Yes, keep the packet" : "No, a router would drop it", ["Yes, keep the packet", "No, a router would drop it"], d.headerChecksumOk ? "The ten header words, checksum included, add to ffff in ones'-complement arithmetic." : "The header words no longer add to ffff: a bit changed in transit, so the packet is silently discarded."),
  ];
  return { kind: "decode", title: `Decode this IPv4 packet`, dump, questions };
}

export function buildTask(kind: "ip-build" | "tcp-build", seed: number): BuildTask;
export function buildTask(kind: "ip-sum" | "tcp-sum", seed: number): SumTask;
export function buildTask(kind: "decode", seed: number): DecodeTask;
export function buildTask(kind: TaskKind, seed: number): PacketTask;
export function buildTask(kind: TaskKind, seed: number): PacketTask {
  if (kind === "ip-build") return ipBuild(seed);
  if (kind === "ip-sum") return ipSum(seed);
  if (kind === "tcp-build") return tcpBuild(seed);
  if (kind === "tcp-sum") return tcpSum(seed);
  return decode(seed);
}

export interface FieldResult extends Field {
  ok: boolean;
  expected: string;
}

/** Grades entered bytes (two hex digits each, "" if empty) field by field. */
export function gradeBytes(task: BuildTask, entered: readonly string[]): FieldResult[] {
  return task.fields.filter((f) => !f.locked).map((f) => {
    const want = task.answer.slice(f.at, f.at + f.size).map(hexByte);
    return { ...f, expected: want.join(" "), ok: want.every((b, i) => (entered[f.at + i] ?? "").toLowerCase() === b) };
  });
}

export const gradeSum = (task: SumTask, entered: string): boolean => /^[0-9a-f]{4}$/i.test(entered) && parseInt(entered, 16) === task.answer;
