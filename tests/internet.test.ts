import { describe, expect, it } from "vitest";
import { INTERNET_BANK } from "@/content/questions/internetBank";
import { INTERNET_GENERATORS, bestPathGen, firstByteGen, hijackGen, p95Gen } from "@/content/questions/internetGenerators";
import { BANK } from "@/content/questions/bank";
import { GENERATORS } from "@/content/questions/generators";
import { focusGym } from "@/content/questions/decks";
import { answerText, type McqQuestion, type NumericQuestion } from "@/game/engine/questions";
import { bestPath, dnssecStatus, firstByteMs, firstLeak, mayExport, percentile95, rttMs, selectRoute, type BgpPath, type Zone } from "@/lib/net/internet";

import { LESSONS } from "@/content/lessons";
import { INTERNET_LESSONS } from "@/content/lessonsInternet";
import { anycastFigure, dnssecDemo, dnssecFigure, hijackDemo, hijackFigure, longhaulDemo, longhaulFigure, policyDemo, policyFigure } from "@/game/art/internetFigures";
import { parseSprite } from "@/lib/pixel";

const seeds = Array.from({ length: 200 }, (_, i) => i * 7919 + 13);
const path = (id: string, p: Partial<BgpPath> = {}): BgpPath => ({ id, localPref: 100, asPath: [64500, 64501], origin: "IGP", ebgp: true, igpCost: 10, routerId: "10.0.0.9", ...p });

describe("BGP best path", () => {
  const decide = (a: Partial<BgpPath>, b: Partial<BgpPath>) => {
    const r = bestPath([path("a", a), path("b", b)]);
    return [r.best.id, r.decidedBy];
  };
  it("applies the tie-breakers in order", () => {
    expect(decide({ localPref: 200, asPath: [1, 2, 3, 4] }, { asPath: [1] })).toEqual(["a", "local preference"]);
    expect(decide({ asPath: [1, 2] }, { asPath: [3], origin: "INCOMPLETE" })).toEqual(["b", "AS_PATH length"]);
    expect(decide({ origin: "EGP" }, { med: 500 })).toEqual(["b", "origin"]);
    expect(decide({ med: 20 }, { med: 10, ebgp: false })).toEqual(["b", "MED"]);
    expect(decide({ ebgp: false, igpCost: 1 }, { igpCost: 50 })).toEqual(["b", "eBGP over iBGP"]);
    expect(decide({ igpCost: 5 }, { igpCost: 50 })).toEqual(["a", "IGP cost"]);
    expect(decide({ routerId: "10.0.0.20" }, { routerId: "10.0.0.3" })).toEqual(["b", "router ID"]);
  });
  it("compares MED only between paths from the same neighbour AS; missing MED is lowest", () => {
    expect(decide({ asPath: [1, 9], med: 50, igpCost: 1 }, { asPath: [2, 9], med: 5 })).toEqual(["a", "IGP cost"]);
    expect(decide({ med: 1 }, {})).toEqual(["b", "MED"]);
  });
});

describe("export policy, hijacks and DNSSEC", () => {
  it("only sends peer and provider routes to customers", () => {
    expect(mayExport("customer", "provider")).toBe(true);
    expect(mayExport("self", "peer")).toBe(true);
    expect(mayExport("provider", "customer")).toBe(true);
    expect(mayExport("peer", "peer")).toBe(false);
    expect(mayExport("provider", "provider")).toBe(false);
  });
  it("finds the leaking hop of a path with a valley", () => {
    // up, across, down, down is valley-free
    expect(firstLeak(["provider", "peer", "customer", "customer"])).toBeNull();
    // up to a provider, down to a customer, up again: that customer leaks
    expect(firstLeak(["provider", "customer", "provider"])).toBe(2);
    expect(firstLeak(["peer", "peer"])).toBe(1);
  });
  it("prefers the more specific hijack unless origin validation drops it", () => {
    const routes = [{ prefix: "203.0.113.0/24", originAs: 64500 }, { prefix: "203.0.113.0/25", originAs: 64666 }];
    const roas = [{ prefix: "203.0.113.0/24", asn: 64500 }];
    expect(selectRoute("203.0.113.10", routes, roas, false)?.originAs).toBe(64666);
    expect(selectRoute("203.0.113.10", routes, roas, true)?.originAs).toBe(64500);
    expect(selectRoute("203.0.113.10", routes, [], true)?.originAs).toBe(64666);
    expect(selectRoute("203.0.113.200", routes, roas, false)?.originAs).toBe(64500);
    expect(selectRoute("198.51.100.1", routes, roas, false)).toBeNull();
  });
  it("classifies a DNSSEC chain as secure, insecure or bogus", () => {
    const z: Zone = { name: "a", signed: true, ds: true, dsMatches: true, sigValid: true };
    expect(dnssecStatus([z, z])).toBe("secure");
    expect(dnssecStatus([z, { ...z, ds: false }])).toBe("insecure");
    expect(dnssecStatus([{ ...z, ds: false }, { ...z, sigValid: false }])).toBe("insecure");
    for (const fault of [{ signed: false }, { dsMatches: false }, { sigValid: false }]) expect(dnssecStatus([z, { ...z, ...fault }])).toBe("bogus");
  });
});

describe("latency and billing", () => {
  it("uses 200 km per ms", () => {
    expect(rttMs(1000)).toBe(10);
    expect(firstByteMs(1000, "tcp+tls1.3")).toBe(30);
    expect(firstByteMs(1000, "quic")).toBe(20);
    expect(rttMs(5570)).toBeCloseTo(55.7, 6);
  });
  it("discards the top 5% of samples", () => {
    expect(percentile95(Array.from({ length: 20 }, (_, i) => i + 1))).toBe(19);
    expect(percentile95(Array.from({ length: 100 }, (_, i) => 100 - i))).toBe(95);
    // a 30-day month of 5-minute samples: 432 may burst for free
    expect(percentile95(Array.from({ length: 8640 }, (_, i) => (i < 432 ? 1000 : 100)))).toBe(100);
    expect(percentile95(Array.from({ length: 8640 }, (_, i) => (i < 433 ? 1000 : 100)))).toBe(1000);
  });
});

describe("internet-scale lessons", () => {
  it("works the figures' examples through the solvers", () => {
    expect(policyDemo().best.id).toBe("customer");
    expect(policyDemo().decidedBy).toBe("local preference");
    expect(hijackDemo()).toEqual({ open: 64666, filtered: 64500 });
    expect(dnssecDemo()).toEqual({ ok: "secure", noDs: "insecure", stale: "bogus" });
    expect(longhaulDemo().origin).toBeCloseTo(55.7, 6);
    expect(INTERNET_LESSONS.find((l) => l.id === "latency-budget")!.example!.lines).toEqual(["Round trip: 55.7 ms to the origin, 2 ms to the edge.", "First byte, TCP and TLS 1.3: 167.1 ms against 6 ms.", "First byte, QUIC: 111.4 ms against 4 ms."]);
  });
  it("has five cards with unique ids, not clashing with the other gyms'", () => {
    const ids = Object.values(LESSONS).flat().map((l) => l.id);
    expect(INTERNET_LESSONS.length).toBe(5);
    expect(LESSONS[17]).toEqual(INTERNET_LESSONS);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("draws figures that fit an iPhone at 2x and keep the outline colour", () => {
    for (const def of [policyFigure(), hijackFigure(), anycastFigure(), dnssecFigure(), longhaulFigure()]) {
      const g = parseSprite(def);
      expect(g.width).toBeLessThanOrEqual(160);
      expect(Object.values(def.palette)).toContain("#140f26");
      expect(new Set(g.pixels.filter(Boolean)).size).toBeGreaterThanOrEqual(5);
    }
  });
});

describe("internet-scale content", () => {
  it("pins the keyed answers", () => {
    const pinned: Record<string, RegExp> = {
      "isc-localpref": /^Local preference/, "isc-prepend": /^Prepend/, "isc-med": /lower is preferred/, "isc-ibgp": /prevents loops/, "isc-valley": /^A route leak/, "isc-otc": /Only to Customer/, "isc-maxprefix": /^A maximum-prefix/, "isc-subprefix": /^Longest-prefix/, "isc-rov": /signed ROA/, "isc-forged": /^Valid;/, "isc-peering": /without paying/, "isc-ixp": /layer-2 fabric/, "isc-anycast": /same prefix/, "isc-anycast-tcp": /no state/, "isc-geodns": /resolver's address/, "isc-ttl": /move users away/, "isc-dnssec": /not altered/, "isc-ds": /^DS,/, "isc-nsec": /NSEC3/, "isc-cable": /^Impossible/, "isc-cable-fail": /longer, fuller paths/, "isc-traceroute": /long link/,
      "isc-bgp-order": /local preference.*AS_PATH.*origin.*MED.*eBGP.*IGP/, "isc-dnssec-order": /trust anchor.*DS for org.*DS for example\.org.*www record/, "isc-steer-sort": /./, "isc-hijack-defences": /ROAs.*Prefix filters.*Max-prefix/,
    };
    expect(INTERNET_BANK.map((q) => q.id).sort()).toEqual(Object.keys(pinned).sort());
    for (const q of BANK.filter((q) => q.id.startsWith("isc-"))) expect(answerText(q), q.id).toMatch(pinned[q.id]);
  });
  it("is in the bank and belongs to gym 17", () => {
    const ids = new Set(GENERATORS.map((g) => g.id));
    for (const g of INTERNET_GENERATORS) expect(ids.has(g.id)).toBe(true);
    for (const q of [...INTERNET_BANK, ...INTERNET_GENERATORS]) expect(focusGym(q.topic, q.id), q.id).toBe(17);
  });
  it("does not give answers away by length", () => {
    const mcq = INTERNET_BANK.filter((q): q is McqQuestion => q.kind === "mcq");
    const longest = mcq.filter((q) => q.choices[q.answer].length === Math.max(...q.choices.map((c) => c.length))).length;
    expect(longest / mcq.length).toBeLessThan(0.4);
  });
  it("re-solves generated problems from the printed prompt", () => {
    for (const s of seeds) {
      const b = bestPathGen.generate(s) as McqQuestion;
      const parsed = [...b.prompt.matchAll(/(Path [ABCD]): local pref (\d+), AS_PATH ([\d ]+), IGP cost (\d+), router ID (\d+\.\d+\.\d+\.\d+)/g)].map((m) => path(m[1], { localPref: +m[2], asPath: m[3].split(" ").map(Number), igpCost: +m[4], routerId: m[5] }));
      expect(b.choices[b.answer]).toBe(bestPath(parsed).best.id);

      const f = firstByteGen.generate(s) as NumericQuestion;
      const [far, near] = [...f.prompt.matchAll(/(\d+) km away/g)].map((m) => +m[1]);
      expect(f.answer).toBe(((f.prompt.includes("QUIC") ? 2 : 3) * 2 * (far - near)) / 200);

      const p = p95Gen.generate(s) as NumericQuestion;
      const samples = p.prompt.match(/Mbit\/s: ([\d, ]+)\./)![1].split(", ").map(Number);
      expect(p.answer).toBe([...samples].sort((x, y) => y - x)[1]);

      const h = hijackGen.generate(s) as McqQuestion;
      const dest = +h.prompt.match(/packet for \d+\.\d+\.\d+\.(\d+)/)![1];
      const subBase = +h.prompt.match(/also starts announcing \d+\.\d+\.\d+\.(\d+)\/25/)![1];
      const inside = dest >= subBase && dest < subBase + 128;
      const dropped = h.prompt.includes("A ROA authorises") && h.prompt.includes("drops RPKI-invalid");
      expect(h.choices[h.answer]).toMatch(inside && !dropped ? /the \/25 announcer$/ : /holder of the \/24$/);
    }
  });
});
