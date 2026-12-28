/**
 * IPv4, TCP and UDP headers as bytes (ROADMAP 8.6): build them, checksum them
 * and decode them from a hex dump. Layouts follow RFC 791 (IPv4), RFC 9293
 * (TCP, including the pseudo-header) and RFC 768 (UDP). No options.
 */
import { internetChecksum, onesComplementSum } from "./errors";
import { formatIp } from "./ipv4";

export const PROTO = { ICMP: 1, TCP: 6, UDP: 17 } as const;

/** TCP flag bits, high to low, as they sit in byte 13 of the header. */
export const TCP_FLAGS = ["CWR", "ECE", "URG", "ACK", "PSH", "RST", "SYN", "FIN"] as const;
export type TcpFlag = (typeof TCP_FLAGS)[number];

export const flagByte = (flags: readonly TcpFlag[]): number => flags.reduce((b, f) => b | (0x80 >> TCP_FLAGS.indexOf(f)), 0);
export const flagNames = (byte: number): TcpFlag[] => TCP_FLAGS.filter((_, i) => byte & (0x80 >> i));

export const hexByte = (b: number): string => b.toString(16).padStart(2, "0");
export const hexWord = (w: number): string => w.toString(16).padStart(4, "0");

const be16 = (n: number) => [(n >>> 8) & 255, n & 255];
const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const read16 = (b: readonly number[], at: number) => b[at] * 256 + b[at + 1];
const read32 = (b: readonly number[], at: number) => read16(b, at) * 65536 + read16(b, at + 2);

/** Big-endian 16-bit words; an odd last byte is padded with a zero byte on the right. */
export function words(bytes: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < bytes.length; i += 2) out.push(bytes[i] * 256 + (bytes[i + 1] ?? 0));
  return out;
}

export interface ChecksumWork {
  words: number[];
  /** Plain sum of the words, carries not yet wrapped. */
  total: number;
  /** After wrapping every carry back into the low 16 bits. */
  folded: number;
  checksum: number;
}

export function checksumWork(bytes: readonly number[]): ChecksumWork {
  const w = words(bytes);
  const folded = onesComplementSum(w);
  return { words: w, total: w.reduce((a, b) => a + b, 0), folded, checksum: internetChecksum(w) };
}

export interface Ipv4Fields {
  src: number;
  dst: number;
  ttl: number;
  protocol: number;
  id: number;
  dontFragment: boolean;
  payloadLength: number;
  /** DSCP code point, 0–63 (ECN is left at 0). */
  dscp: number;
}

const zeroed = (bytes: readonly number[], at: number) => bytes.map((b, i) => (i === at || i === at + 1 ? 0 : b));

/** The header checksum: computed over the header with its own checksum field as zero. */
export const ipv4Checksum = (header: readonly number[]): number => internetChecksum(words(zeroed(header, 10)));

export function buildIpv4Header(f: Ipv4Fields): number[] {
  const bytes = [0x45, f.dscp << 2, ...be16(20 + f.payloadLength), ...be16(f.id), ...be16(f.dontFragment ? 0x4000 : 0), f.ttl, f.protocol, 0, 0, ...be32(f.src), ...be32(f.dst)];
  bytes.splice(10, 2, ...be16(ipv4Checksum(bytes)));
  return bytes;
}

/** What TCP and UDP checksums cover besides the segment: addresses, a zero byte, the protocol and the segment length. */
export const pseudoHeader = (src: number, dst: number, protocol: number, length: number): number[] => [...be32(src), ...be32(dst), 0, protocol, ...be16(length)];

/** Checksum of a TCP segment (header + payload); its checksum field is treated as zero. */
export const tcpChecksum = (src: number, dst: number, segment: readonly number[]): number =>
  internetChecksum(words([...pseudoHeader(src, dst, PROTO.TCP, segment.length), ...zeroed(segment, 16)]));

/** As TCP's, except that a computed 0 is sent as FFFF, because 0 means "no checksum" in UDP over IPv4. */
export const udpChecksum = (src: number, dst: number, datagram: readonly number[]): number =>
  internetChecksum(words([...pseudoHeader(src, dst, PROTO.UDP, datagram.length), ...zeroed(datagram, 6)])) || 0xffff;

export interface TcpFields {
  sport: number;
  dport: number;
  seq: number;
  ack: number;
  flags: TcpFlag[];
  window: number;
  payload: number[];
}

export function buildTcpSegment(src: number, dst: number, f: TcpFields): number[] {
  const seg = [...be16(f.sport), ...be16(f.dport), ...be32(f.seq), ...be32(f.ack), 0x50, flagByte(f.flags), ...be16(f.window), 0, 0, 0, 0, ...f.payload];
  seg.splice(16, 2, ...be16(tcpChecksum(src, dst, seg)));
  return seg;
}

export function buildUdpDatagram(src: number, dst: number, sport: number, dport: number, payload: number[]): number[] {
  const d = [...be16(sport), ...be16(dport), ...be16(8 + payload.length), 0, 0, ...payload];
  d.splice(6, 2, ...be16(udpChecksum(src, dst, d)));
  return d;
}

/** A tcpdump -x style dump: offset, then 16 bytes a line in groups of two. */
export function formatHexDump(bytes: readonly number[]): string[] {
  const lines: string[] = [];
  for (let at = 0; at < bytes.length; at += 16) {
    const row = bytes.slice(at, at + 16);
    const groups = words(row).map((w, i) => (2 * i + 1 < row.length ? hexWord(w) : hexByte(w >> 8)));
    lines.push(`0x${hexWord(at)}:  ${groups.join(" ")}`);
  }
  return lines;
}

export function parseHexDump(lines: readonly string[]): number[] {
  return lines.flatMap((line) => {
    const hex = line.replace(/^\s*0x[0-9a-f]+:/i, "").replace(/\s+/g, "");
    if (hex.length % 2 || /[^0-9a-f]/i.test(hex)) throw new Error(`not a hex dump line: ${line}`);
    return (hex.match(/../g) ?? []).map((h) => parseInt(h, 16));
  });
}

export interface Decoded {
  src: string;
  dst: string;
  ttl: number;
  protocol: number;
  totalLength: number;
  dontFragment: boolean;
  headerChecksum: number;
  headerChecksumOk: boolean;
  sport: number;
  dport: number;
  /** Bytes after the transport header. */
  payloadLength: number;
  /** TCP only. */
  flags: TcpFlag[];
  seq?: number;
  ack?: number;
  window?: number;
  transportChecksumOk: boolean;
}

/** Decodes an IPv4 packet carrying TCP or UDP. Lengths come from the headers, as a real stack reads them. */
export function decodePacket(bytes: readonly number[]): Decoded {
  if (bytes.length < 20 || bytes[0] >> 4 !== 4) throw new Error("not an IPv4 packet");
  const ihl = (bytes[0] & 15) * 4;
  const totalLength = read16(bytes, 2);
  if (ihl < 20 || totalLength > bytes.length || totalLength < ihl) throw new Error("bad IPv4 lengths");
  const protocol = bytes[9];
  const segment = bytes.slice(ihl, totalLength);
  const srcN = read32(bytes, 12);
  const dstN = read32(bytes, 16);
  const tcp = protocol === PROTO.TCP;
  if (!tcp && protocol !== PROTO.UDP) throw new Error(`protocol ${protocol} is not decoded`);
  const headerLength = tcp ? (segment[12] >> 4) * 4 : 8;
  if (segment.length < headerLength || headerLength < 8) throw new Error("truncated transport header");
  const pseudo = pseudoHeader(srcN, dstN, protocol, segment.length);
  const summed = onesComplementSum(words([...pseudo, ...segment])) === 0xffff;
  return {
    src: formatIp(srcN),
    dst: formatIp(dstN),
    ttl: bytes[8],
    protocol,
    totalLength,
    dontFragment: (bytes[6] & 0x40) !== 0,
    headerChecksum: read16(bytes, 10),
    headerChecksumOk: onesComplementSum(words(bytes.slice(0, ihl))) === 0xffff,
    sport: read16(segment, 0),
    dport: read16(segment, 2),
    payloadLength: segment.length - headerLength,
    flags: tcp ? flagNames(segment[13]) : [],
    ...(tcp ? { seq: read32(segment, 4), ack: read32(segment, 8), window: read16(segment, 14) } : {}),
    transportChecksumOk: summed || (!tcp && read16(segment, 6) === 0),
  };
}
