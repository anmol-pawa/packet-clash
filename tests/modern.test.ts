import { describe, expect, it } from "vitest";
import { BANK } from "@/content/questions/bank";
import { GENERATORS } from "@/content/questions/generators";
import { focusGym } from "@/content/questions/decks";
import { MODERN_BANK } from "@/content/questions/modernBank";
import { MODERN_GENERATORS, etpGen, grpcLbGen, meshMemoryGen, netpolGen, quicAmpGen, routeGen } from "@/content/questions/modernGenerators";
import { MODERN_LESSONS } from "@/content/lessonsModern";
import { LESSONS } from "@/content/lessons";
import { answerText, type McqQuestion, type NumericQuestion } from "@/game/engine/questions";
import { ebpfFigure, grpcDemo, grpcFigure, h3Figure, kubeFigure, meshFigure, netpolDemo, zeroTrustFigure } from "@/game/art/modernFigures";
import { parseSprite } from "@/lib/pixel";
import { amplificationBlocked, chooseRoute, connectionAllowed, httpVersionUsed, l4Load, l7Load, pathMatches, podShares, type NetworkPolicy, type Pod, type RouteMatch } from "@/lib/net/modern";

const seeds = Array.from({ length: 200 }, (_, i) => i + 1);
const pod = (app: string, extra: Record<string, string> = {}): Pod => ({ name: app, labels: { app, ...extra } });

describe("NetworkPolicy", () => {
  // The cases follow the Kubernetes "Network Policies" concept page's rules.
  const web = pod("web");
  const api = pod("api");
  const db = pod("db");
  it("allows everything when no policy selects either pod", () => {
    expect(connectionAllowed([], web, db, 5432)).toBe(true);
  });
  it("treats an empty ingress list as default deny, for that direction only", () => {
    const deny: NetworkPolicy[] = [{ name: "deny-in", selects: {}, ingress: [] }];
    expect(connectionAllowed(deny, web, db, 80)).toBe(false);
    const denyOut: NetworkPolicy[] = [{ name: "deny-out", selects: { app: "web" }, egress: [] }];
    expect(connectionAllowed(denyOut, web, db, 80)).toBe(false);
    expect(connectionAllowed(denyOut, db, web, 80)).toBe(true);
  });
  it("adds policies together and needs both ends", () => {
    const policies: NetworkPolicy[] = [
      { name: "a", selects: { app: "db" }, ingress: [{ peer: { app: "api" }, port: 5432 }] },
      { name: "b", selects: { app: "db" }, ingress: [{ peer: { app: "web" } }] },
    ];
    expect(connectionAllowed(policies, api, db, 5432)).toBe(true);
    expect(connectionAllowed(policies, api, db, 22)).toBe(false);
    expect(connectionAllowed(policies, web, db, 22)).toBe(true);
    expect(connectionAllowed([...policies, { name: "c", selects: { app: "api" }, egress: [] }], api, db, 5432)).toBe(false);
  });
});

describe("HTTPRoute precedence", () => {
  it("matches prefixes by whole segments", () => {
    const p = { type: "PathPrefix", value: "/abc" } as const;
    expect(["/abc", "/abc/", "/abc/def"].every((x) => pathMatches(p, x))).toBe(true);
    expect(pathMatches(p, "/abcdef")).toBe(false);
    expect(pathMatches({ type: "Exact", value: "/abc" }, "/abc/")).toBe(false);
  });
  it("ranks exact, longest prefix, method, then headers", () => {
    const r: RouteMatch[] = [
      { name: "short", path: { type: "PathPrefix", value: "/a" } },
      { name: "long", path: { type: "PathPrefix", value: "/a/b" } },
      { name: "long-get", path: { type: "PathPrefix", value: "/a/b" }, method: "GET" },
      { name: "long-hdr", path: { type: "PathPrefix", value: "/a/b" }, headers: { canary: "1" } },
      { name: "exact", path: { type: "Exact", value: "/a/b/c" } },
    ];
    expect(chooseRoute(r, { path: "/a/b/c", method: "GET", headers: { canary: "1" } })!.name).toBe("exact");
    expect(chooseRoute(r, { path: "/a/b/d", method: "GET", headers: { canary: "1" } })!.name).toBe("long-get");
    expect(chooseRoute(r, { path: "/a/b/d", method: "POST", headers: { canary: "1" } })!.name).toBe("long-hdr");
    expect(chooseRoute(r, { path: "/a/x", method: "GET" })!.name).toBe("short");
    expect(chooseRoute(r, { path: "/z", method: "GET" })).toBeNull();
  });
});

describe("QUIC, Services and gRPC", () => {
  it("applies the threefold limit of RFC 9000 8.1", () => {
    expect(amplificationBlocked(1200, 3600)).toBe(0);
    expect(amplificationBlocked(1200, 5000)).toBe(1400);
  });
  it("shares connections by traffic policy", () => {
    expect(podShares([1, 3, 0], "Cluster")).toEqual([25, 25, 0]);
    expect(podShares([1, 2, 0], "Local")).toEqual([50, 25, 0]);
  });
  it("places connections or requests", () => {
    expect(l4Load([900, 100, 500], 2)).toEqual([1400, 100]);
    expect(l7Load([900, 100, 500], 2)).toEqual([750, 750]);
  });
  it("uses h3 only when told of it and UDP passes", () => {
    const c = { httpsRecordH3: false, altSvcCached: false, udp443Blocked: false };
    expect(httpVersionUsed(c)).toBe("h2");
    expect(httpVersionUsed({ ...c, altSvcCached: true })).toBe("h3");
    expect(httpVersionUsed({ ...c, httpsRecordH3: true })).toBe("h3");
    expect(httpVersionUsed({ ...c, httpsRecordH3: true, udp443Blocked: true })).toBe("h2");
  });
});

describe("modern networking content", () => {
  it("pins the keyed answers", () => {
    const pinned: Record<string, RegExp> = {
      "man-redirect": /redirection rules/, "man-control-plane": /last configuration/, "man-ambient": /per-node proxy/, "man-waypoint": /HTTP header/, "man-native-sidecar": /starts before the app/, "man-trace-headers": /trace context/, "man-grpc-default": /pick_first/, "man-grpc-maxage": /maximum connection age/, "man-deadline": /given up/, "man-altsvc": /HTTPS DNS record/, "man-udp-blocked": /UDP 443/, "man-connid": /connection ID/, "man-quic-lb": /connection ID/, "man-amp": /amplifier/, "man-zt": /each request/, "man-pep": /in the path/, "man-spiffe": /spiffe:\/\//, "man-authz": /^Yes, unless/, "man-cni": /interface and address/, "man-conntrack": /^They are not/, "man-netpol-default": /^All of them$/, "man-gateway-roles": /Separate resources/, "man-ebpf-verifier": /^A verifier/, "man-xdp": /at the driver/, "man-ebpf-maps": /maps/,
      "man-mtls-order": /ClientHello.*CertificateRequest.*server's Finished.*client's Certificate/, "man-clusterip-order": /ClusterIP.*rewrite.*recorded.*other node.*receives/, "man-mesh-sort": /L4\) is enough: Mutual TLS.*waypoint \(L7\): Retry/, "man-mesh-multi": /^Encryption between services, Per-request HTTP metrics, Timeouts/,
    };
    expect(MODERN_BANK.map((q) => q.id).sort()).toEqual(Object.keys(pinned).sort());
    for (const q of BANK.filter((q) => q.id.startsWith("man-"))) expect(answerText(q), q.id).toMatch(pinned[q.id]);
  });
  it("is in the bank and reserved for gym 18", () => {
    const ids = new Set(GENERATORS.map((g) => g.id));
    for (const g of MODERN_GENERATORS) expect(ids.has(g.id)).toBe(true);
    for (const q of [...MODERN_BANK, ...MODERN_GENERATORS]) expect(focusGym(q.topic, q.id), q.id).toBe(18);
  });
  it("does not give answers away by length", () => {
    const mcq = MODERN_BANK.filter((q): q is McqQuestion => q.kind === "mcq");
    const longest = mcq.filter((q) => q.choices[q.answer].length === Math.max(...q.choices.map((c) => c.length))).length;
    expect(longest / mcq.length).toBeLessThan(0.4);
  });
  it("re-solves generated problems from the printed prompt", () => {
    for (const s of seeds) {
      const n = netpolGen.generate(s) as McqQuestion;
      const [, c, a, port] = n.prompt.match(/Policy 1 selects (\w+) and allows ingress only from (\w+) on TCP (\d+)/)!;
      const eg = n.prompt.match(/Policy 2 selects (\w+) and allows egress only to (\w+)/);
      const ok = (text: string) => {
        const [, from, to, p] = text.match(/(\w+) to (\w+) on TCP (\d+)/)!;
        return (to !== c || (from === a && p === port)) && (!eg || from !== eg[1] || to === eg[2]);
      };
      expect(n.choices.map(ok).filter(Boolean)).toHaveLength(1);
      expect(ok(n.choices[n.answer])).toBe(true);
      expect(n.choices).toHaveLength(4);

      const r = routeGen.generate(s) as McqQuestion;
      const path = r.prompt.match(/serves GET (\S+)\?/)![1];
      const api = r.prompt.match(/svc-prefix \(PathPrefix (\/\w+)\)/)![1];
      const deep = r.prompt.match(/svc-exact \(Exact (\S+?)\)/)![1];
      const want = path === deep ? "svc-exact" : path.startsWith(`${deep}/`) ? "svc-deep" : path.startsWith(`${api}/`) ? "svc-prefix" : "svc-root";
      expect(r.choices[r.answer]).toBe(want);

      const q = quicAmpGen.generate(s) as NumericQuestion;
      const [, dgrams] = q.prompt.match(/received (\d) datagram/)!;
      expect(q.answer).toBe(+q.prompt.match(/flight is (\d+) bytes/)![1] - 3 * 1200 * +dgrams);

      const e = etpGen.generate(s) as NumericQuestion;
      const [, na, nb] = e.prompt.match(/Node A runs (\d) of its pods, node B runs (\d)/)!;
      expect(e.answer).toBe(50 / +(e.prompt.includes("on node A get") ? na : nb));

      const g = grpcLbGen.generate(s) as NumericQuestion;
      const pods = +g.prompt.match(/to (\d) pods/)![1];
      const rates = g.prompt.match(/connection order, are ([\d, ]+)\./)![1].split(", ").map(Number);
      expect(g.answer).toBe(Math.max(...Array.from({ length: pods }, (_, i) => rates.filter((_, j) => j % pods === i).reduce((x, y) => x + y, 0))));

      const m = meshMemoryGen.generate(s) as NumericQuestion;
      const v = [...m.prompt.matchAll(/\d+/g)].map((x) => +x[0]);
      const [side, np, wp, nodes, count, ways] = v;
      expect(m.answer).toBe(count * side - nodes * np - ways * wp);
      expect(m.answer).toBeGreaterThan(0);
    }
  });
});

describe("gym 18 lessons and figures", () => {
  it("has six lessons with ids no other lesson uses", () => {
    expect(MODERN_LESSONS.length).toBe(6);
    const others = Object.values(LESSONS).flat().map((l) => l.id);
    for (const l of MODERN_LESSONS) expect(others).not.toContain(l.id);
  });
  it("works the examples through the solvers", () => {
    expect(grpcDemo()).toEqual({ l4: [1400, 100], l7: [750, 750] });
    expect(netpolDemo()).toEqual({ api: true, web: false });
    const lines = (id: string) => MODERN_LESSONS.find((l) => l.id === id)!.example!.lines;
    expect(lines("service-mesh").slice(0, 2)).toEqual(["200 pods × 60 MiB sidecars = 12000 MiB.", "10 node proxies × 40 MiB + 2 waypoints × 100 MiB = 600 MiB."]);
    expect(lines("h3-rollout")).toEqual(["One 1200-byte datagram allows 3600 bytes back.", "A 5000-byte server flight leaves 1400 bytes waiting for the client."]);
  });
  it("draws figures that fit an iPhone at 2x and keep the outline colour", () => {
    for (const def of [meshFigure(), grpcFigure(), h3Figure(), zeroTrustFigure(), kubeFigure(), ebpfFigure()]) {
      const g = parseSprite(def);
      expect(g.width).toBeLessThanOrEqual(160);
      expect(Object.values(def.palette)).toContain("#140f26");
      expect(new Set(g.pixels.filter(Boolean)).size).toBeGreaterThanOrEqual(5);
    }
  });
});
