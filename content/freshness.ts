/**
 * Time-sensitive facts, stamped (ROADMAP 7.3). Figures drift, so each one
 * carries the month it was checked, a hedged wording and where it came from.
 * Update the stamp and the wording together when a fact is re-checked.
 */
export const FRESHNESS_STAMP = "as of December 2026";

export interface FreshFact {
  id: string;
  topic: string;
  /** What we say in lessons and explanations, always hedged ("about", "roughly"). */
  statement: string;
  /** Where to re-check it. */
  source: string;
}

export const FRESH_FACTS: readonly FreshFact[] = [
  { id: "ccna-blueprint", topic: "CCNA 200-301", statement: "The live blueprint is v1.1 (August 2024), with six domains weighted 20/20/25/10/15/10. Cisco has announced a v2.0 revision for early 2027 under the same exam number.", source: "Cisco Learning Network exam topics page" },
  { id: "http3-share", topic: "HTTP/3", statement: "About four in ten websites answer over HTTP/3 (W3Techs measured roughly 41% in October 2026); share of traffic differs by method and is lower.", source: "W3Techs, Cloudflare Radar" },
  { id: "ipv6-share", topic: "IPv6", statement: "About half of the users who reach Google do so over IPv6 (first daily readings above 50% in March 2026, monthly averages near 48% in autumn 2026); the share varies hugely by country.", source: "Google IPv6 statistics, APNIC Labs" },
  { id: "ech", topic: "TLS ECH", statement: "Encrypted Client Hello is a Proposed Standard (RFC 9849, March 2026) with DNS key distribution in RFC 9848; Chrome and Firefox have shipped it, Safari support is not confirmed here.", source: "RFC Editor, browser release notes" },
  { id: "pq-tls", topic: "Post-quantum TLS", statement: "Browsers and large CDNs offer hybrid X25519MLKEM768 key exchange in TLS 1.3 (ML-KEM is FIPS 203); signatures and certificates are not yet post-quantum in practice.", source: "NIST FIPS 203, IETF TLS hybrid draft, browser release notes" },
  { id: "rpki", topic: "RPKI", statement: "Roughly two thirds of IPv4 prefixes in the global table had a valid ROA in late 2026; enforcement (ROV on routers) lags well behind publication.", source: "NIST RPKI Monitor, APNIC Labs, IPinfo" },
  { id: "aspa", topic: "BGP path validation", statement: "ASPA-based AS_PATH verification is still an IETF draft, not yet an RFC.", source: "IETF datatracker, draft-ietf-sidrops-aspa-verification" },
  { id: "gateway-api", topic: "Kubernetes ingress", statement: "The Ingress API is frozen and Gateway API is the recommended successor; the community ingress-nginx controller's maintenance was announced to end in March 2026 (checked January 2027).", source: "Kubernetes blog, ingress-nginx retirement (November 2025)" },
  { id: "kube-proxy", topic: "kube-proxy modes", statement: "The nftables backend has been generally available since Kubernetes 1.33; IPVS mode was deprecated in 1.35 and its removal is planned for a later release. iptables remains a common default (checked January 2027).", source: "Kubernetes blog (IPVS removal plan), KEP-5495" },
  { id: "istio-ambient", topic: "Service mesh", statement: "Istio's sidecarless ambient mode has been generally available since Istio 1.24 (November 2024); some waypoint features are less mature (checked January 2027).", source: "istio.io ambient GA announcement" },
];
