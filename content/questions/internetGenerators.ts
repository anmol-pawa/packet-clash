/**
 * 9.1 Internet-scale problems: BGP best path, route leaks, hijacks and ROV,
 * DNSSEC chains, latency budgets and 95th-percentile billing. Every answer is
 * computed by `lib/net/internet`.
 */
import { mcqChoices, type Generator, type Question } from "@/game/engine/questions";
import { bestPath, dnssecStatus, firstByteMs, firstByteRtts, mayExport, percentile95, rttMs, selectRoute, type BgpPath, type Relation, type Setup, type Zone } from "@/lib/net/internet";
import { randInt, rng, shuffled } from "@/lib/rng";

const pick = <T>(r: () => number, xs: readonly T[]): T => xs[randInt(r, 0, xs.length - 1)];

const base = { topic: "interview", type: "NETWORK" } as const;

export const bestPathGen: Generator = {
  id: "gen-isc-bestpath",
  ...base,
  difficulty: 3,
  generate(seed) {
    const r = rng(seed);
    const asns = shuffled(r, [64500, 64501, 64502, 64503, 64504, 64505]);
    const decider = randInt(r, 0, 2);
    const paths: BgpPath[] = [0, 1, 2, 3].map((i) => ({
      id: `Path ${"ABCD"[i]}`,
      localPref: decider === 0 ? pick(r, [100, 200, 300]) : 100,
      asPath: asns.slice(i, i + (decider === 2 ? 2 : randInt(r, 1, 4))),
      origin: "IGP",
      ebgp: true,
      igpCost: randInt(r, 1, 9) * 10,
      routerId: `10.0.0.${i + 1}`,
    }));
    const { best, decidedBy } = bestPath(paths);
    const line = (p: BgpPath) => `${p.id}: local pref ${p.localPref}, AS_PATH ${p.asPath.join(" ")}, IGP cost ${p.igpCost}, router ID ${p.routerId}`;
    const names = paths.map((x) => x.id);
    return {
      id: `gen-isc-bestpath:${seed}`,
      kind: "mcq",
      ...base,
      difficulty: 3,
      prompt: `A router with default BGP settings (no multipath) has four eBGP paths to one prefix, all origin IGP with no MED. ${paths.map(line).join(". ")}. Which is installed?`,
      choices: names,
      answer: names.indexOf(best.id),
      explain: `${best.id} wins on ${decidedBy}. The order is highest local preference, shortest AS_PATH, origin, MED, eBGP over iBGP, lowest IGP cost to the next hop, then lowest router ID; BGP installs one best path unless multipath is turned on.`,
    } satisfies Question;
  },
};

const RELATIONS: readonly Relation[] = ["customer", "peer", "provider"];
const FROM_TEXT: Record<Relation, string> = { customer: "a customer", peer: "a settlement-free peer", provider: "a transit provider" };
const TO_TEXT: Record<Relation, string> = { customer: "another customer", peer: "another peer", provider: "another provider" };

export const leakGen: Generator = {
  id: "gen-isc-leak",
  ...base,
  difficulty: 2,
  generate(seed) {
    const r = rng(seed);
    const all = RELATIONS.flatMap((from) => RELATIONS.map((to) => ({ from, to })));
    const bad = shuffled(r, all.filter((c) => !mayExport(c.from, c.to)));
    const good = shuffled(r, all.filter((c) => mayExport(c.from, c.to)));
    const asn = randInt(r, 64500, 64510);
    const text = (c: { from: Relation; to: Relation }) => `Sends a route learned from ${FROM_TEXT[c.from]} to ${TO_TEXT[c.to]}`;
    const made = mcqChoices(r, text(bad[0]), good.slice(0, 3).map(text));
    return {
      id: `gen-isc-leak:${seed}`,
      kind: "mcq",
      ...base,
      difficulty: 2,
      prompt: `AS${asn} follows the usual commercial (valley-free) export policy. Which of these announcements would be a route leak?`,
      ...made,
      explain: "Customer routes and your own go to everyone; routes from a peer or a provider go only to customers. Passing them to another peer or provider offers free transit between two networks that did not buy it from you.",
    } satisfies Question;
  },
};

export const hijackGen: Generator = {
  id: "gen-isc-hijack",
  ...base,
  difficulty: 3,
  generate(seed) {
    const r = rng(seed);
    const net = `203.0.${randInt(r, 0, 255)}`;
    const owner = 64500 + randInt(r, 0, 9);
    const thief = 64600 + randInt(r, 0, 9);
    const rov = r() < 0.5;
    const hasRoa = r() < 0.7;
    const upper = r() < 0.5;
    const dest = `${net}.${upper ? randInt(r, 129, 254) : randInt(r, 1, 126)}`;
    const subLow = r() < 0.5 ? upper : !upper;
    const sub = `${net}.${subLow ? 128 : 0}/25`;
    const routes = [
      { prefix: `${net}.0/24`, originAs: owner },
      { prefix: sub, originAs: thief },
    ];
    const roas = hasRoa ? [{ prefix: `${net}.0/24`, asn: owner }] : [];
    const chosen = selectRoute(dest, routes, roas, rov);
    const options = [`AS${owner}, the holder of the /24`, `AS${thief}, the /25 announcer`, "It is load-shared between the two", "It is dropped: there is no route"];
    const made = mcqChoices(r, options[chosen?.originAs === owner ? 0 : 1], options.filter((_, i) => i !== (chosen?.originAs === owner ? 0 : 1)));
    return {
      id: `gen-isc-hijack:${seed}`,
      kind: "mcq",
      ...base,
      difficulty: 3,
      prompt: `AS${owner} announces ${net}.0/24. AS${thief} also starts announcing ${sub}. ${hasRoa ? `A ROA authorises only AS${owner} for the /24 with maxLength 24` : "No ROA covers this space"}. Your router ${rov ? "drops RPKI-invalid routes" : "does not do origin validation"} and receives both. Where does a packet for ${dest} go?`,
      ...made,
      explain:
        chosen?.originAs === thief
          ? `${dest} is inside ${sub}, and the longest matching prefix wins before BGP attributes matter. ${rov ? "With no ROA the route is not-found, which validation lets through." : "Without origin validation nothing rejects it."}`
          : `${parseInt(dest.split(".")[3], 10) >= 128 === subLow ? `The ${sub} route is RPKI-invalid (wrong origin, too long) and is dropped, leaving the /24.` : `${dest} is outside ${sub}, so only the /24 matches it.`}`,
    } satisfies Question;
  },
};

export const dnssecGen: Generator = {
  id: "gen-isc-dnssec",
  ...base,
  difficulty: 3,
  generate(seed) {
    const r = rng(seed);
    const name = pick(r, ["shop", "bank", "mail", "docs", "cdn", "play"]);
    const tld = pick(r, ["example", "test"]);
    const zone = (n: string): Zone => ({ name: n, signed: true, ds: true, dsMatches: true, sigValid: true });
    const zones = [zone(tld), zone(`${name}.${tld}`)];
    const fault = pick(r, [["none"], ["noDs"], ["mismatch", "expired", "stripped"]].map((group) => pick(r, group)));
    const z = zones[1];
    if (fault === "noDs") z.ds = false;
    if (fault === "mismatch") z.dsMatches = false;
    if (fault === "expired") z.sigValid = false;
    if (fault === "stripped") z.signed = false;
    const story = {
      none: "the parent's DS matches its key and all signatures are current",
      noDs: "it is signed, but the parent publishes no DS for it (and signs that absence)",
      mismatch: "the parent's DS still points at a key the zone has removed",
      expired: "the parent's DS matches its key, but its RRSIGs have expired",
      stripped: "the parent publishes a DS, but the answers arrive with no DNSKEY or RRSIG",
    }[fault]!;
    const status = dnssecStatus(zones);
    const options = ["Secure: the answer is returned as validated", "Insecure: the answer is returned, unvalidated", "Bogus: the resolver answers SERVFAIL", "Refused: the resolver asks the client to decide"];
    const right = options[status === "secure" ? 0 : status === "insecure" ? 1 : 2];
    const made = mcqChoices(r, right, options.filter((o) => o !== right));
    return {
      id: `gen-isc-dnssec:${seed}`,
      kind: "mcq",
      ...base,
      difficulty: 3,
      prompt: `A validating resolver trusts the root; .${tld} is correctly signed. For ${z.name}, ${story}. A client (checking not disabled) looks up www.${z.name}. What happens?`,
      ...made,
      explain: { secure: "Every link from the trust anchor validates, so the data is authenticated (not encrypted).", insecure: "No DS means the parent does not vouch for any key, so the chain ends there: resolution works as plain DNS.", bogus: "A DS promises signed data. If it cannot be validated the data is treated as forged or broken, and the client gets SERVFAIL." }[status],
    } satisfies Question;
  },
};

export const firstByteGen: Generator = {
  id: "gen-isc-rtt",
  ...base,
  difficulty: 2,
  generate(seed) {
    const r = rng(seed);
    const km = randInt(r, 20, 80) * 100;
    const edge = pick(r, [100, 200, 300, 500]);
    const setup: Setup = pick(r, ["tcp+tls1.3", "quic"]);
    const saved = firstByteMs(km, setup) - firstByteMs(edge, setup);
    const label = setup === "quic" ? "HTTP/3 over QUIC" : "TCP with TLS 1.3";
    return {
      id: `gen-isc-rtt:${km}:${edge}:${setup}`,
      kind: "numeric",
      ...base,
      difficulty: 2,
      prompt: `Light in fibre covers 200 km per ms. A new ${label} connection (no 0-RTT) fetches a cached page from an origin ${km} km away, or from a CDN edge ${edge} km away. Counting only propagation, how many ms sooner does the first byte arrive from the edge?`,
      answer: saved,
      unit: "ms",
      explain: `First byte takes ${firstByteRtts(setup)} round trips (${setup === "quic" ? "QUIC+TLS handshake, then the request" : "TCP, TLS, then the request"}). RTT is ${rttMs(km)} ms to the origin and ${rttMs(edge)} ms to the edge: ${firstByteRtts(setup)} × (${rttMs(km)} − ${rttMs(edge)}) = ${saved} ms.`,
    } satisfies Question;
  },
};

export const p95Gen: Generator = {
  id: "gen-isc-p95",
  ...base,
  difficulty: 2,
  generate(seed) {
    const r = rng(seed);
    const quiet = shuffled(r, Array.from({ length: 30 }, (_, i) => 100 + i * 10)).slice(0, 18);
    const peak = randInt(r, 8, 9) * 100;
    const spike = randInt(r, 10, 20) * 100;
    const samples = shuffled(r, [...quiet, peak, spike]);
    const billed = percentile95(samples);
    return {
      id: `gen-isc-p95:${seed}`,
      kind: "numeric",
      ...base,
      difficulty: 2,
      prompt: `Transit is billed at the 95th percentile. A (shortened) month has these 20 samples in Mbit/s: ${samples.join(", ")}. What rate is billed?`,
      answer: billed,
      unit: "Mbit/s",
      explain: `Sort the samples and discard the top 5% (one of 20: the ${spike} spike). The highest left, ${billed} Mbit/s, is billed.`,
    } satisfies Question;
  },
};

export const INTERNET_GENERATORS: readonly Generator[] = [bestPathGen, leakGen, hijackGen, dnssecGen, firstByteGen, p95Gen];
