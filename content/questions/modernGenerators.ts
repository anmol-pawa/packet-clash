/**
 * 9.2 modern application networking problems: NetworkPolicy, Gateway API route
 * precedence, QUIC's amplification limit, Service traffic policy, gRPC
 * balancing and mesh proxy memory. Every answer is computed by `lib/net/modern`.
 */
import { mcqChoices, type Generator, type Question } from "@/game/engine/questions";
import { AMPLIFICATION_FACTOR, ambientMemory, amplificationBlocked, chooseRoute, connectionAllowed, l4Load, l7Load, podShares, sidecarMemory, type NetworkPolicy, type Pod, type RouteMatch } from "@/lib/net/modern";
import { randInt, rng, shuffled } from "@/lib/rng";

const pick = <T>(r: () => number, xs: readonly T[]): T => xs[randInt(r, 0, xs.length - 1)];

const base = { topic: "interview", type: "NETWORK" } as const;

const pod = (name: string): Pod => ({ name, labels: { app: name } });

export const netpolGen: Generator = {
  id: "gen-man-netpol",
  ...base,
  difficulty: 3,
  generate(seed) {
    const r = rng(seed);
    const [a, b, c, d] = shuffled(r, ["web", "api", "db", "cache", "worker", "billing"]);
    const port = pick(r, [5432, 6379, 8080, 9000]);
    const other = port + 1;
    const policies: NetworkPolicy[] = [{ name: `${c}-ingress`, selects: { app: c }, ingress: [{ peer: { app: a }, port }] }];
    const egressLocked = r() < 0.5;
    if (egressLocked) policies.push({ name: `${b}-egress`, selects: { app: b }, egress: [{ peer: { app: d } }] });
    const all = [
      { from: a, to: c, port },
      { from: a, to: c, port: other },
      { from: b, to: c, port },
      { from: d, to: c, port },
      { from: a, to: d, port },
      { from: d, to: a, port },
      { from: b, to: a, port },
      { from: b, to: d, port },
    ];
    const allowed = (x: (typeof all)[number]) => connectionAllowed(policies, pod(x.from), pod(x.to), x.port);
    const text = (x: (typeof all)[number]) => `${x.from} to ${x.to} on TCP ${x.port}`;
    const good = pick(r, all.filter(allowed));
    const bad = shuffled(r, all.filter((x) => !allowed(x)));
    return {
      id: `gen-man-netpol:${seed}`,
      kind: "mcq",
      ...base,
      difficulty: 3,
      prompt: `One namespace, pods labelled app=<name>, and an enforcing CNI. Policy 1 selects ${c} and allows ingress only from ${a} on TCP ${port}.${egressLocked ? ` Policy 2 selects ${b} and allows egress only to ${d}, on any port.` : ""} There are no other policies. Which new connection is allowed?`,
      ...mcqChoices(r, text(good), bad.map(text)),
      explain: `A pod is restricted only in a direction a policy selects it for. ${c} accepts only ${a} on ${port}${egressLocked ? `, and ${b} may open connections only to ${d}` : ""}; both ends must permit a connection.`,
    } satisfies Question;
  },
};

export const routeGen: Generator = {
  id: "gen-man-route",
  ...base,
  difficulty: 3,
  generate(seed) {
    const r = rng(seed);
    const api = pick(r, ["shop", "api", "pay"]);
    const res = pick(r, ["orders", "users", "carts"]);
    const routes: RouteMatch[] = [
      { name: "svc-root", path: { type: "PathPrefix", value: "/" } },
      { name: "svc-prefix", path: { type: "PathPrefix", value: `/${api}` } },
      { name: "svc-deep", path: { type: "PathPrefix", value: `/${api}/${res}` } },
      { name: "svc-exact", path: { type: "Exact", value: `/${api}/${res}` } },
    ];
    const path = pick(r, [`/${api}/${res}`, `/${api}/${res}/42`, `/${api}/${res}-old`, `/${api}x/${res}`, `/${api}/health`]);
    const best = chooseRoute(routes, { path, method: "GET" })!;
    const label = (m: RouteMatch) => `${m.name} (${m.path.type} ${m.path.value})`;
    return {
      id: `gen-man-route:${seed}`,
      kind: "mcq",
      ...base,
      difficulty: 3,
      prompt: `A Gateway API HTTPRoute has these path matches, each to its own backend: ${routes.map(label).join("; ")}. Which one serves GET ${path}?`,
      ...mcqChoices(r, best.name, routes.map((m) => m.name)),
      explain: `An Exact match beats any prefix; otherwise the longest matching prefix wins, and prefixes match whole path segments only. Here that is ${label(best)}.`,
    } satisfies Question;
  },
};

export const quicAmpGen: Generator = {
  id: "gen-man-quicamp",
  ...base,
  difficulty: 2,
  generate(seed) {
    const r = rng(seed);
    const datagrams = randInt(r, 1, 2);
    const received = datagrams * 1200;
    const flight = received * AMPLIFICATION_FACTOR + randInt(r, 2, 30) * 100;
    const blocked = amplificationBlocked(received, flight);
    return {
      id: `gen-man-quicamp:${seed}`,
      kind: "numeric",
      ...base,
      difficulty: 2,
      prompt: `A QUIC server has received ${datagrams} datagram${datagrams > 1 ? "s" : ""} of 1200 bytes from an address it has not yet validated. Its handshake flight is ${flight} bytes (count datagram payload only). How many bytes must wait?`,
      answer: blocked,
      unit: "bytes",
      explain: `The anti-amplification limit is ${AMPLIFICATION_FACTOR} × ${received} = ${received * AMPLIFICATION_FACTOR} bytes. ${flight} − ${received * AMPLIFICATION_FACTOR} = ${blocked} bytes wait until more arrives or the address is validated.`,
    } satisfies Question;
  },
};

export const etpGen: Generator = {
  id: "gen-man-etp",
  ...base,
  difficulty: 3,
  generate(seed) {
    const r = rng(seed);
    const [few, many] = shuffled(r, [1, 2, 4, 5]);
    const counts = [few, many, 0];
    const node = randInt(r, 0, 1);
    const share = podShares(counts, "Local")[node];
    return {
      id: `gen-man-etp:${seed}`,
      kind: "numeric",
      ...base,
      difficulty: 3,
      prompt: `A Service has externalTrafficPolicy: Local. Node A runs ${few} of its pods, node B runs ${many}, node C runs none. The outer load balancer health-checks nodes and splits new connections equally between the healthy ones, and each node splits its share equally among its pods. What percentage of new connections does one pod on node ${"AB"[node]} get?`,
      answer: share,
      unit: "%",
      tolerance: 0.01,
      explain: `Node C fails the health check, so A and B get 50% each. Node ${"AB"[node]} has ${counts[node]} pod${counts[node] > 1 ? "s" : ""}: 50 / ${counts[node]} = ${share}%. Local keeps the client's source IP and avoids a second hop, at the price of this imbalance.`,
    } satisfies Question;
  },
};

export const grpcLbGen: Generator = {
  id: "gen-man-grpclb",
  ...base,
  difficulty: 2,
  generate(seed) {
    const r = rng(seed);
    const backends = randInt(r, 2, 3);
    const clients = Array.from({ length: backends + randInt(r, 1, 2) }, () => randInt(r, 1, 9) * 100);
    const load = l4Load(clients, backends);
    const busiest = Math.max(...load);
    return {
      id: `gen-man-grpclb:${seed}`,
      kind: "numeric",
      ...base,
      difficulty: 2,
      prompt: `gRPC clients connect one after another through an L4 load balancer that deals connections round robin to ${backends} pods. Each client keeps one connection. Their request rates per second, in connection order, are ${clients.join(", ")}. How many requests per second does the busiest pod serve?`,
      answer: busiest,
      unit: "req/s",
      explain: `Whole connections are placed, so the pods get ${load.join(", ")}. Balancing per request would give each about ${Math.round(l7Load(clients, backends)[0])}.`,
    } satisfies Question;
  },
};

export const meshMemoryGen: Generator = {
  id: "gen-man-mesh",
  ...base,
  difficulty: 2,
  generate(seed) {
    const r = rng(seed);
    const nodes = randInt(r, 5, 20);
    const pods = nodes * randInt(r, 10, 40);
    const sidecar = pick(r, [40, 50, 60]);
    const nodeProxy = pick(r, [30, 40, 50]);
    const waypoints = randInt(r, 1, 4);
    const waypoint = pick(r, [100, 150, 200]);
    const withSidecars = sidecarMemory(pods, sidecar);
    const ambient = ambientMemory(nodes, nodeProxy, waypoints, waypoint);
    return {
      id: `gen-man-mesh:${seed}`,
      kind: "numeric",
      ...base,
      difficulty: 2,
      prompt: `Assume a sidecar uses ${sidecar} MiB, a node proxy ${nodeProxy} MiB and a waypoint ${waypoint} MiB. A cluster has ${nodes} nodes and ${pods} pods, and would need ${waypoints} waypoint${waypoints > 1 ? "s" : ""}. How many MiB of proxy memory does ambient mode save compared with sidecars?`,
      answer: withSidecars - ambient,
      unit: "MiB",
      explain: `Sidecars: ${pods} × ${sidecar} = ${withSidecars}. Ambient: ${nodes} × ${nodeProxy} + ${waypoints} × ${waypoint} = ${ambient}. Saved: ${withSidecars - ambient} MiB.`,
    } satisfies Question;
  },
};

export const MODERN_GENERATORS: readonly Generator[] = [netpolGen, routeGen, quicAmpGen, etpGen, grpcLbGen, meshMemoryGen];
