/**
 * RPKI route origin validation (RFC 6811, IPv4). A ROA authorises one origin AS
 * to announce a prefix up to a maximum length. A route is judged against every
 * ROA that covers it: valid, invalid or not-found.
 */
import { parseCidr, type Cidr } from "./ipv4";

export interface Roa {
  prefix: string;
  /** Longest prefix length the origin may announce (defaults to the ROA's own length). */
  maxLength?: number;
  asn: number;
}

export interface Route {
  prefix: string;
  /** The origin AS: the last AS in the AS_PATH. */
  originAs: number;
}

export type RovState = "valid" | "invalid" | "not-found";

/** True when `outer` contains every address of `inner` (same or shorter prefix, same leading bits). */
function covers(outer: Cidr, inner: Cidr): boolean {
  if (outer.prefix > inner.prefix) return false;
  const mask = outer.prefix === 0 ? 0 : (0xffffffff << (32 - outer.prefix)) >>> 0;
  return ((inner.network & mask) >>> 0) === outer.network;
}

/** RFC 6811 section 2: not-found when no ROA covers the route, valid when a covering ROA matches origin and length, invalid otherwise. */
export function validateRoute(route: Route, roas: readonly Roa[]): RovState {
  const r = parseCidr(route.prefix);
  let covered = false;
  for (const roa of roas) {
    const p = parseCidr(roa.prefix);
    const max = roa.maxLength ?? p.prefix;
    if (max < p.prefix || max > 32) throw new RangeError(`bad maxLength for ${roa.prefix}`);
    if (!covers(p, r)) continue;
    covered = true;
    // AS 0 is "no valid origin" (RFC 6483): such a ROA covers but never matches.
    if (roa.asn !== 0 && roa.asn === route.originAs && r.prefix <= max) return "valid";
  }
  return covered ? "invalid" : "not-found";
}
