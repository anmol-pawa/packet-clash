import { describe, expect, it } from "vitest";
import { FRESH_BANK } from "@/content/questions/freshBank";
import { BANK } from "@/content/questions/bank";
import { FRESHNESS_STAMP, FRESH_FACTS } from "@/content/freshness";
import { DOMAINS } from "@/game/engine/ccnaExam";
import { answerText, correctResponse, grade, type McqQuestion } from "@/game/engine/questions";
import { validateRoute, type Roa } from "@/lib/net/rpki";

describe("route origin validation (RFC 6811)", () => {
  const roas: Roa[] = [
    { prefix: "10.0.0.0/16", maxLength: 24, asn: 64500 },
    { prefix: "192.0.2.0/24", asn: 64501 },
    { prefix: "198.51.100.0/24", asn: 0 },
  ];
  it("is valid for the right origin within maxLength", () => {
    expect(validateRoute({ prefix: "10.0.0.0/16", originAs: 64500 }, roas)).toBe("valid");
    expect(validateRoute({ prefix: "10.0.5.0/24", originAs: 64500 }, roas)).toBe("valid");
  });
  it("is invalid for a covered route with the wrong origin or too long a prefix", () => {
    expect(validateRoute({ prefix: "10.0.5.0/24", originAs: 64999 }, roas)).toBe("invalid");
    expect(validateRoute({ prefix: "10.0.5.0/25", originAs: 64500 }, roas)).toBe("invalid");
    expect(validateRoute({ prefix: "192.0.2.0/25", originAs: 64501 }, roas)).toBe("invalid");
  });
  it("is not-found when no ROA covers the route, including a less specific supernet", () => {
    expect(validateRoute({ prefix: "172.16.0.0/12", originAs: 64500 }, roas)).toBe("not-found");
    expect(validateRoute({ prefix: "10.0.0.0/8", originAs: 64500 }, roas)).toBe("not-found");
  });
  it("lets any matching ROA make a route valid, and never matches AS 0", () => {
    const two: Roa[] = [{ prefix: "203.0.113.0/24", asn: 64500 }, { prefix: "203.0.113.0/24", asn: 64501 }];
    expect(validateRoute({ prefix: "203.0.113.0/24", originAs: 64501 }, two)).toBe("valid");
    expect(validateRoute({ prefix: "198.51.100.0/24", originAs: 0 }, roas)).toBe("invalid");
  });
  it("rejects a bad maxLength", () => {
    expect(() => validateRoute({ prefix: "10.0.0.0/16", originAs: 1 }, [{ prefix: "10.0.0.0/16", maxLength: 8, asn: 1 }])).toThrow();
  });
});

describe("freshness pass", () => {
  it("stamps every fact and the stamp is a month and year", () => {
    expect(FRESHNESS_STAMP).toMatch(/^as of [A-Z][a-z]+ 20\d\d$/);
    for (const f of FRESH_FACTS) {
      expect(f.statement.length, f.id).toBeGreaterThan(40);
      expect(f.source.length, f.id).toBeGreaterThan(3);
    }
    expect(new Set(FRESH_FACTS.map((f) => f.id)).size).toBe(FRESH_FACTS.length);
  });
  it("matches the blueprint weights the mock exam uses", () => {
    expect(DOMAINS.map((d) => d.weight)).toEqual([20, 20, 25, 10, 15, 10]);
    expect(DOMAINS.reduce((a, d) => a + d.weight, 0)).toBe(100);
  });
  it("pins every answer", () => {
    const expected: Record<string, string> = {
      "fresh-ccna-weights": "IP Connectivity, at 25%",
      "fresh-ccna-stp": "Root guard, loop guard, BPDU filter and BPDU guard",
      "fresh-http3-share": "About four in ten",
      "fresh-http3-fallback": "UDP may be filtered or throttled, so it must fall back to TCP",
      "fresh-ipv6-share": "About half, but it varies a lot by country",
      "fresh-ech-hides": "The real server name (SNI) and inner ClientHello fields",
      "fresh-ech-dns": "From an HTTPS (SVCB) DNS record with the ECH config",
      "fresh-ech-filter": "It can't read the real hostname, so it uses IP, DNS or endpoint policy",
      "fresh-pq-hybrid": "It stays secure if either algorithm holds, hedging against flaws in the newer one",
      "fresh-pq-scope": "Harvest-now-decrypt-later: stored traffic opened by a future quantum computer",
      "fresh-pq-size": "It grows by over a kilobyte, so it may spill past one packet",
      "fresh-dot-doh-doq": "DNS over QUIC (DoQ)",
      "fresh-rpki-state": "Invalid: a ROA covers the prefix but names another origin",
      "fresh-rpki-maxlen": "Invalid, because the /25 is longer than maxLength",
      "fresh-rpki-gap": "About two thirds of IPv4 prefixes have a ROA, but far fewer networks enforce it",
    };
    expect(FRESH_BANK.map((q) => q.id).sort()).toEqual(Object.keys(expected).sort());
    for (const q of FRESH_BANK) {
      expect(answerText(q), q.id).toBe(expected[q.id]);
      expect(grade(q, correctResponse(q)), q.id).toBe(true);
      expect(new Set((q as McqQuestion).choices).size, q.id).toBe(4);
      expect(BANK.some((b) => b.id === q.id), q.id).toBe(true);
    }
  });
  it("derives the RPKI card answers from the solver", () => {
    const roa: Roa[] = [{ prefix: "198.51.100.0/24", maxLength: 24, asn: 64500 }];
    expect(validateRoute({ prefix: "198.51.100.0/24", originAs: 64501 }, roa)).toBe("invalid");
    const roa2: Roa[] = [{ prefix: "203.0.113.0/24", maxLength: 24, asn: 64500 }];
    expect(validateRoute({ prefix: "203.0.113.0/25", originAs: 64500 }, roa2)).toBe("invalid");
  });
  it("is not given away by the longest choice", () => {
    let longest = 0;
    for (const q of FRESH_BANK) {
      const lens = (q as McqQuestion).choices.map((c) => c.length);
      if (lens.indexOf(Math.max(...lens)) === (q as McqQuestion).answer) longest++;
    }
    expect(longest / FRESH_BANK.length).toBeLessThan(0.45);
  });
  it("dates the time-sensitive cards", () => {
    for (const id of ["fresh-ccna-weights", "fresh-http3-share", "fresh-ipv6-share", "fresh-rpki-gap"]) {
      expect(FRESH_BANK.find((q) => q.id === id)!.explain, id).toContain(FRESHNESS_STAMP);
    }
  });
});
