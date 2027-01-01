/**
 * Modern application networking (ROADMAP 9.2): Kubernetes NetworkPolicy,
 * Gateway API route precedence, QUIC's anti-amplification limit, Service
 * traffic policy, gRPC connection balancing, HTTP/3 discovery and the proxy
 * count of sidecar versus ambient meshes.
 */

export type Labels = Readonly<Record<string, string>>;

export interface Pod {
  name: string;
  labels: Labels;
}

/** One allow rule: which pods may be the other end, and on which port. A missing field allows any. */
export interface PolicyRule {
  peer?: Labels;
  port?: number;
}

/**
 * A NetworkPolicy in one namespace. Defining `ingress` or `egress` (even as an
 * empty list) isolates the selected pods in that direction.
 */
export interface NetworkPolicy {
  name: string;
  selects: Labels;
  ingress?: readonly PolicyRule[];
  egress?: readonly PolicyRule[];
}

/** An empty selector matches every pod. */
export const matchesLabels = (pod: Pod, selector: Labels): boolean => Object.entries(selector).every(([k, v]) => pod.labels[k] === v);

function directionAllows(policies: readonly NetworkPolicy[], dir: "ingress" | "egress", pod: Pod, other: Pod, port: number): boolean {
  const applying = policies.filter((p) => p[dir] !== undefined && matchesLabels(pod, p.selects));
  if (applying.length === 0) return true;
  return applying.some((p) => p[dir]!.some((r) => (r.peer === undefined || matchesLabels(other, r.peer)) && (r.port === undefined || r.port === port)));
}

/** A new connection needs the source's egress and the destination's ingress to allow it; policies only add. */
export function connectionAllowed(policies: readonly NetworkPolicy[], from: Pod, to: Pod, port: number): boolean {
  return directionAllows(policies, "egress", from, to, port) && directionAllows(policies, "ingress", to, from, port);
}

export interface RouteMatch {
  name: string;
  path: { type: "Exact" | "PathPrefix"; value: string };
  method?: string;
  headers?: Labels;
}

export interface HttpRequest {
  path: string;
  method: string;
  headers?: Labels;
}

const segments = (path: string): string[] => path.split("/").filter(Boolean);

/** Gateway API prefixes match whole path segments: /api matches /api/v1 but not /apis. */
export function pathMatches(match: RouteMatch["path"], path: string): boolean {
  if (match.type === "Exact") return match.value === path;
  const got = segments(path);
  return segments(match.value).every((s, i) => got[i] === s);
}

/**
 * Which HTTPRoute match wins: Exact path, then the longest prefix, then a
 * method match, then the most header matches. Earlier entries win full ties.
 */
export function chooseRoute(routes: readonly RouteMatch[], req: HttpRequest): RouteMatch | null {
  const fits = routes.filter(
    (r) => pathMatches(r.path, req.path) && (r.method === undefined || r.method === req.method) && Object.entries(r.headers ?? {}).every(([k, v]) => req.headers?.[k] === v),
  );
  const rank = (r: RouteMatch) => [r.path.type === "Exact" ? 1 : 0, r.path.value.length, r.method ? 1 : 0, Object.keys(r.headers ?? {}).length];
  let best: RouteMatch | null = null;
  for (const r of fits) {
    if (!best) { best = r; continue; }
    const a = rank(r);
    const b = rank(best);
    const i = a.findIndex((v, k) => v !== b[k]);
    if (i >= 0 && a[i] > b[i]) best = r;
  }
  return best;
}

/** RFC 9000 8.1: before validating the client's address a server sends at most three times what it has received. */
export const AMPLIFICATION_FACTOR = 3;
/** Smallest UDP payload of a datagram carrying a client's Initial (RFC 9000 14.1). */
export const QUIC_MIN_INITIAL = 1200;

export function amplificationBlocked(receivedBytes: number, flightBytes: number): number {
  return Math.max(0, flightBytes - AMPLIFICATION_FACTOR * receivedBytes);
}

export type TrafficPolicy = "Cluster" | "Local";

/**
 * Expected share (percent) of new external connections per pod, for each node's
 * pods. Cluster spreads over all pods; Local assumes the outer load balancer
 * splits equally between the nodes that have a pod, then within each node.
 */
export function podShares(podsPerNode: readonly number[], policy: TrafficPolicy): number[] {
  const pods = podsPerNode.reduce((a, b) => a + b, 0);
  const nodes = podsPerNode.filter((n) => n > 0).length;
  return podsPerNode.map((n) => (n === 0 ? 0 : policy === "Cluster" ? 100 / pods : 100 / (nodes * n)));
}

/** Requests per second on each backend when whole connections are dealt out round robin (L4). */
export function l4Load(clientRps: readonly number[], backends: number): number[] {
  const load = Array.from({ length: backends }, () => 0);
  clientRps.forEach((rps, i) => (load[i % backends] += rps));
  return load;
}

/** The same traffic when every request is balanced on its own (an L7 proxy or client-side round robin). */
export function l7Load(clientRps: readonly number[], backends: number): number[] {
  const total = clientRps.reduce((a, b) => a + b, 0);
  return Array.from({ length: backends }, () => total / backends);
}

export interface H3Client {
  /** An HTTPS DNS record for the name listed h3. */
  httpsRecordH3: boolean;
  /** An earlier response's Alt-Svc header is still cached. */
  altSvcCached: boolean;
  udp443Blocked: boolean;
}

/** A client that uses h3 whenever it has been told of it and UDP gets through. Real clients may also race TCP. */
export function httpVersionUsed(c: H3Client): "h3" | "h2" {
  return !c.udp443Blocked && (c.httpsRecordH3 || c.altSvcCached) ? "h3" : "h2";
}

/** Total proxy memory in MiB: one sidecar per pod, against one node proxy per node plus any L7 waypoints. */
export const sidecarMemory = (pods: number, sidecarMib: number): number => pods * sidecarMib;
export const ambientMemory = (nodes: number, nodeProxyMib: number, waypoints: number, waypointMib: number): number => nodes * nodeProxyMib + waypoints * waypointMib;
