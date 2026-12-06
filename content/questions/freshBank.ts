/**
 * Freshness-pass cards (ROADMAP 7.3): time-sensitive facts, each stamped in its
 * explanation (see content/freshness.ts). Answers are pinned in tests/fresh.test.ts;
 * the route-origin-validation cards are checked against lib/net/rpki.ts.
 */
import type { Difficulty, Question } from "@/game/engine/questions";
import { FRESHNESS_STAMP } from "../freshness";

type Topic = "ccna" | "interview";

function card(topic: Topic, id: string, difficulty: Difficulty, slot: number, prompt: string, right: string, wrong: [string, string, string], explain: string): Question {
  const choices = [...wrong];
  choices.splice(slot, 0, right);
  return { id, kind: "mcq", topic, type: "APPLICATION", difficulty, prompt, choices, answer: slot, explain };
}
const ccna = (id: string, d: Difficulty, slot: number, prompt: string, right: string, wrong: [string, string, string], explain: string) => card("ccna", id, d, slot, prompt, right, wrong, explain);
const iv = (id: string, d: Difficulty, slot: number, prompt: string, right: string, wrong: [string, string, string], explain: string) => card("interview", id, d, slot, prompt, right, wrong, explain);

const S = FRESHNESS_STAMP;

export const FRESH_BANK: readonly Question[] = [
  ccna("fresh-ccna-weights", 1, 2, "On the CCNA 200-301 blueprint, which domain carries the largest weight?", "IP Connectivity, at 25%",
    ["Network Fundamentals, at 30%", "Security Fundamentals, at 25%", "Network Access, at 15%"],
    `The six domains weigh 20 (fundamentals), 20 (access), 25 (IP connectivity), 10 (IP services), 15 (security) and 10 (automation). Routing is the biggest slice. Checked ${S}: v1.1 is the live blueprint and Cisco has announced a v2.0 revision for early 2027, so re-check the weights on Cisco's page before you book.`),
  ccna("fresh-ccna-stp", 2, 0, "Which spanning-tree protection features did CCNA blueprint v1.1 name explicitly?", "Root guard, loop guard, BPDU filter and BPDU guard",
    ["Only PortFast and UplinkFast, which are Cisco-proprietary timers", "Only storm control and port security on access ports", "VTP pruning and DTP negotiation between trunk neighbours"],
    `The v1.1 revision (August 2024) spelled out the four STP protection tools next to the existing STP objectives, and also leaned further into automation tooling such as Terraform and REST API authentication types. Checked ${S}.`),
  iv("fresh-http3-share", 1, 1, "Roughly what share of websites answered over HTTP/3 in late 2026?", "About four in ten",
    ["Under one in twenty", "Nearly all of them", "About one in a hundred"],
    `W3Techs measured roughly 41% of sites on HTTP/3 in October 2026. Measuring traffic instead of sites gives a lower figure, and bots mostly stay on HTTP/2 or 1.1. Treat it as a ballpark ${S}; HTTP/2 over TCP still serves most of the rest, so servers must keep supporting it.`),
  iv("fresh-http3-fallback", 2, 3, "Why does a browser that knows a site supports HTTP/3 still keep an HTTP/2 or HTTP/1.1 path ready?", "UDP may be filtered or throttled, so it must fall back to TCP",
    ["HTTP/3 cannot carry cookies or request bodies, only plain GET requests", "HTTP/3 requires the server to be reached over IPv6 before it starts", "TLS 1.3 is not allowed inside QUIC, so a TCP path must carry the keys"],
    "Servers advertise HTTP/3 with an Alt-Svc header or an HTTPS DNS record, and clients race or fall back to TCP when UDP port 443 is filtered. QUIC itself carries TLS 1.3, cookies and bodies without trouble."),
  iv("fresh-ipv6-share", 1, 0, "About what fraction of users reach Google over IPv6 in late 2026?", "About half, but it varies a lot by country",
    ["Around a tenth, almost all of it in one single country", "Around nine in ten, in every country alike", "Under one percent, seen only in research labs"],
    `Google's counter first crossed 50% on some days in March 2026 and monthly averages sat near 48% that autumn; France and Germany are far above, China far below. ${S}. Also note that this is a share of users, not of servers or of every site.`),
  iv("fresh-ech-hides", 2, 1, "What does TLS Encrypted Client Hello (ECH) hide that plain TLS 1.3 still sends in the clear?", "The real server name (SNI) and inner ClientHello fields",
    ["The server's IP address, which routers need to forward packets", "The certificate, which TLS 1.3 already encrypts after the ServerHello", "The TCP port number and the length of every packet"],
    `The client sends an outer ClientHello naming a shared public name and wraps the real one, with the true SNI, in an encrypted extension. The destination IP and port remain visible. ECH is RFC 9849 (March 2026); checked ${S}.`),
  iv("fresh-ech-dns", 3, 2, "How does a client normally learn the public key needed to encrypt its ClientHello for ECH?", "From an HTTPS (SVCB) DNS record with the ECH config",
    ["From the server's certificate chain during the handshake itself", "By asking the certificate authority over OCSP before connecting", "From an HTTP response header after the first connection is up"],
    "The key must be known before the first packet, so it is published in DNS (RFC 9848, HTTPS and SVCB records). That is why ECH works best with an encrypted, trustworthy DNS channel; plain DNS leaks the lookup name."),
  iv("fresh-ech-filter", 3, 0, "What operational change does ECH force on a firewall that blocks sites by SNI?", "It can't read the real hostname, so it uses IP, DNS or endpoint policy",
    ["Nothing changes, since the SNI is still sent in the clear to anyone watching", "It must terminate and rewrite the TCP checksums of every packet it forwards", "It can rely on the certificate's CN, which is still visible in plaintext"],
    `With ECH the visible SNI is only the shared outer name of the client-facing server. Filtering moves to DNS policy, IP reputation or managed endpoints, or a proxy that controls the browser's settings. ${S}.`),
  iv("fresh-pq-hybrid", 2, 3, "Why do browsers combine X25519 with ML-KEM-768 instead of using ML-KEM alone?", "It stays secure if either algorithm holds, hedging against flaws in the newer one",
    ["ML-KEM cannot run at all without an accompanying elliptic-curve public key", "X25519 is needed to sign the server's whole certificate chain in TLS 1.3", "It halves the size of the ClientHello compared with using ML-KEM alone"],
    `The hybrid group X25519MLKEM768 derives the secret from both exchanges. ML-KEM (FIPS 203) is young, X25519 is well studied, and an attacker would have to break both. Deployed in Chrome, Firefox and large CDNs ${S}.`),
  iv("fresh-pq-scope", 3, 1, "What does hybrid post-quantum key exchange in TLS 1.3 protect against?", "Harvest-now-decrypt-later: stored traffic opened by a future quantum computer",
    ["Forged server certificates, because it replaces all certificate signatures with new ones", "Denial of service against the handshake", "Traffic analysis by observers of packet sizes"],
    `It protects the confidentiality of the key exchange. Certificates and signatures are a separate migration and are not post-quantum in everyday use ${S}.`),
  iv("fresh-pq-size", 3, 2, "What side effect does a hybrid ML-KEM key share have on the TLS ClientHello?", "It grows by over a kilobyte, so it may spill past one packet",
    ["It shrinks, because ML-KEM keys are tiny next to X25519 and RSA keys", "It moves into the TCP options field of the first SYN segment", "It forces the whole handshake to use UDP instead of TCP in every case"],
    "An ML-KEM-768 encapsulation key is 1,184 bytes, plus the 32-byte X25519 share. Some middleboxes that assumed a one-packet ClientHello misbehaved at first; QUIC must also spread its Initial over the padding."),
  iv("fresh-dot-doh-doq", 2, 0, "Which encrypted DNS transport uses UDP port 853?", "DNS over QUIC (DoQ)",
    ["DNS over TLS (DoT)", "DNS over HTTPS (DoH)", "Plain DNS over UDP 53"],
    "DoT runs over TCP 853 (RFC 7858), DoH rides HTTPS on TCP 443 (RFC 8484) and DoQ uses QUIC on UDP 853 (RFC 9250). All three protect the hop to the resolver only; DNSSEC is what authenticates answers."),
  iv("fresh-rpki-state", 2, 1, "A ROA authorises AS 64500 to announce 198.51.100.0/24 with maxLength 24. What is the RPKI state of a route for 198.51.100.0/24 with origin AS 64501?", "Invalid: a ROA covers the prefix but names another origin",
    ["Valid, because the prefix length matches what the ROA lists exactly", "Not found, because the origin AS is not listed in any ROA at all", "Valid, because AS 64501 is adjacent to AS 64500 in the AS path"],
    "RFC 6811: if any ROA covers the route and none matches both origin and length, the state is invalid. Not-found means no ROA covers the prefix at all."),
  iv("fresh-rpki-maxlen", 3, 3, "A ROA lists 203.0.113.0/24 for AS 64500 with maxLength 24. A route for 203.0.113.0/25 appears from AS 64500. What happens under route origin validation?", "Invalid, because the /25 is longer than maxLength",
    ["It is valid, since the origin AS matches the ROA exactly", "It is not found, since the prefix is more specific than the ROA", "It is valid because longest prefix match prefers it"],
    "The route is covered, but its length 25 exceeds maxLength 24, so no ROA matches it. This is what stops a hijacker from announcing a more specific prefix of your block."),
  iv("fresh-rpki-gap", 2, 2, "Which statement about RPKI deployment is accurate for late 2026?", "About two thirds of IPv4 prefixes have a ROA, but far fewer networks enforce it",
    ["Nearly every IPv4 prefix has a ROA and every network rejects invalid routes", "Almost no prefixes have a ROA, so nobody can run origin validation at all", "Enforcement is universal, but only IPv6 prefixes have ROAs at present"],
    `NIST, APNIC and IPinfo readings put ROA coverage around 65-70% of IPv4 prefixes. Publishing a ROA is the owner's job, rejecting invalids (ROV) is each network's, and enforcement lags. Ballpark ${S}.`),
];
