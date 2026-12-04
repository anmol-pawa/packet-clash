/**
 * NTP arithmetic (RFC 5905): stratum from the upstream server, and the on-wire
 * offset and round-trip delay from the four timestamps of one exchange.
 * Timestamps share one unit (milliseconds in the generators).
 */

/** Stratum 16 means "unsynchronised"; 1-15 are usable. */
export const NTP_UNSYNC = 16;

/** The stratum a client reports after syncing to a server at `serverStratum` (16 when the chain runs out). */
export function clientStratum(serverStratum: number): number {
  if (!Number.isInteger(serverStratum) || serverStratum < 0 || serverStratum > 15) {
    throw new RangeError("a usable server stratum is 0-15");
  }
  return Math.min(serverStratum + 1, NTP_UNSYNC);
}

export interface NtpExchange {
  /** T1: client sends the request (client clock). */
  t1: number;
  /** T2: server receives it (server clock). */
  t2: number;
  /** T3: server sends the reply (server clock). */
  t3: number;
  /** T4: client receives the reply (client clock). */
  t4: number;
}

/** Offset of the server clock relative to the client: ((T2-T1) + (T3-T4)) / 2. Positive = the client is behind. */
export function ntpOffset(x: NtpExchange): number {
  return (x.t2 - x.t1 + (x.t3 - x.t4)) / 2;
}

/** Round-trip delay with the server's processing time removed: (T4-T1) - (T3-T2). */
export function ntpDelay(x: NtpExchange): number {
  return x.t4 - x.t1 - (x.t3 - x.t2);
}

/**
 * Build an exchange from a known truth: the client is `offset` behind the server,
 * each one-way trip takes `oneWay`, and the server holds the packet for `processing`.
 * With equal one-way times the measured offset equals `offset` exactly.
 */
export function buildExchange(t1: number, offset: number, oneWay: number, processing: number): NtpExchange {
  const t2 = t1 + oneWay + offset;
  const t3 = t2 + processing;
  const t4 = t3 + oneWay - offset;
  return { t1, t2, t3, t4 };
}
