/**
 * Gym 18 "Modern application networking" lesson cards (ROADMAP 9.2a). Worked
 * numbers come from the `lib/net/modern` solvers; 9.2c adds them to `LESSONS`.
 */
import { DB_POLICY, GRPC_DEMO, grpcDemo, netpolDemo } from "@/game/art/modernFigures";
import { AMPLIFICATION_FACTOR, QUIC_MIN_INITIAL, ambientMemory, amplificationBlocked, sidecarMemory } from "@/lib/net/modern";
import type { Lesson } from "./lessons";

const grpc = grpcDemo();
const netpol = netpolDemo();
const word = (ok: boolean) => (ok ? "allowed" : "dropped");
const MESH = { pods: 200, nodes: 10, sidecarMib: 60, nodeProxyMib: 40, waypoints: 2, waypointMib: 100 };
const FLIGHT = 5000;

export const MODERN_LESSONS: readonly Lesson[] = [
  {
    id: "service-mesh",
    title: "Service mesh: sidecars and ambient",
    figure: "mesh",
    caption: "A mesh moves encryption, retries and metrics out of your code and into proxies.",
    paras: [
      "A service mesh has a data plane of proxies that carry the traffic and a control plane that hands them configuration and certificates. The control plane is not in the request path.",
      "With sidecars, each pod gets its own proxy and the pod's TCP traffic is redirected through it. Kubernetes native sidecars are init containers with restartPolicy Always, so they start before the app and stop after it.",
      "Sidecarless designs such as Istio's ambient mode (generally available since Istio 1.24, November 2024) use a per-node proxy for mTLS and layer-4 rules, and add a waypoint proxy only where HTTP-level routing or policy is needed.",
    ],
    example: {
      title: "Proxy memory, with assumed sizes",
      lines: [
        `${MESH.pods} pods × ${MESH.sidecarMib} MiB sidecars = ${sidecarMemory(MESH.pods, MESH.sidecarMib)} MiB.`,
        `${MESH.nodes} node proxies × ${MESH.nodeProxyMib} MiB + ${MESH.waypoints} waypoints × ${MESH.waypointMib} MiB = ${ambientMemory(MESH.nodes, MESH.nodeProxyMib, MESH.waypoints, MESH.waypointMib)} MiB.`,
        "These sizes are for the sum only; measure your own.",
      ],
    },
  },
  {
    id: "grpc-balancing",
    title: "Balancing gRPC",
    figure: "grpc",
    caption: "Balance the requests, not just the connections.",
    paras: [
      "gRPC runs many calls over one long-lived HTTP/2 connection. A layer-4 balancer picks a backend once, when the connection opens, so a busy client stays pinned to one pod and new pods sit idle.",
      "Fixes: an L7 proxy that balances each request, or client-side balancing. gRPC's default policy is pick_first, so choose round_robin and resolve a headless Service (which returns the pod addresses), or use xDS.",
      "A server can also set a maximum connection age, so clients are told to reconnect and find new backends. Set a deadline on every call and pass it down the chain.",
    ],
    example: {
      title: `${GRPC_DEMO.clientRps.length} clients, ${GRPC_DEMO.backends} pods`,
      lines: [
        `Clients send ${GRPC_DEMO.clientRps.join(", ")} requests per second, one connection each.`,
        `Per connection: pods get ${grpc.l4.join(" and ")}.`,
        `Per request: pods get ${grpc.l7.join(" and ")}.`,
      ],
    },
  },
  {
    id: "h3-rollout",
    title: "Rolling out HTTP/3",
    figure: "h3",
    caption: "HTTP/3 is an upgrade a client has to be told about, and must be able to abandon.",
    paras: [
      "A browser cannot guess that a server speaks QUIC. It learns from an Alt-Svc header on an earlier HTTP/1.1 or HTTP/2 response, or from an HTTPS DNS record that lists h3.",
      "Some networks drop UDP 443, so keep HTTP/2 over TCP working and watch how often clients fall back. QUIC connections are named by connection IDs and can survive a client changing address, so load balancers must route on the ID, not only the 4-tuple.",
      `Before the client's address is validated, a server may send at most ${AMPLIFICATION_FACTOR} times the bytes it has received, and a client's first datagram is at least ${QUIC_MIN_INITIAL} bytes. A large certificate chain can cost an extra round trip.`,
    ],
    example: {
      title: "A big first flight",
      lines: [
        `One ${QUIC_MIN_INITIAL}-byte datagram allows ${AMPLIFICATION_FACTOR * QUIC_MIN_INITIAL} bytes back.`,
        `A ${FLIGHT}-byte server flight leaves ${amplificationBlocked(QUIC_MIN_INITIAL, FLIGHT)} bytes waiting for the client.`,
      ],
    },
  },
  {
    id: "zero-trust",
    title: "Zero trust and mTLS",
    figure: "zerotrust",
    caption: "Being inside the network is not a credential.",
    paras: [
      "Zero trust drops the idea of a trusted inside. Each request is authenticated and authorised: a policy decision point decides and a policy enforcement point in the path applies the decision (NIST SP 800-207).",
      "Mutual TLS gives both ends a certificate. The server sends a CertificateRequest and the client proves it holds its private key. Workload certificates are short-lived and rotated automatically; SPIFFE names a workload with a spiffe:// URI in the certificate.",
      "mTLS tells you who is calling, not what they may do. Add authorisation rules on that identity, and keep checking end users' tokens where it matters.",
    ],
  },
  {
    id: "kube-networking",
    title: "Kubernetes: CNI, Services, ingress",
    figure: "kube",
    caption: "Every pod gets an IP; Services and policies are rules layered on top.",
    paras: [
      "A CNI plugin gives each pod an address and wires it to the node so pods can reach pods without NAT. A Service is a virtual IP: kube-proxy (or an eBPF replacement) rewrites it to a ready pod, chosen per connection and remembered by connection tracking.",
      "Ingress and the newer Gateway API bring outside HTTP traffic in. As of January 2027 the Ingress API is frozen in favour of Gateway API, which splits the roles into GatewayClass, Gateway and routes such as HTTPRoute.",
      "Traffic between pods is allowed until a NetworkPolicy selects a pod. Then, in that direction, only what some policy allows gets through. The CNI plugin must support policies for them to do anything.",
    ],
    example: {
      title: `Policy ${DB_POLICY[0].name}`,
      lines: [`api to db on 5432: ${word(netpol.api)}.`, `web to db on 5432: ${word(netpol.web)}.`],
    },
  },
  {
    id: "ebpf",
    title: "eBPF in one card",
    figure: "ebpf",
    caption: "Small checked programs, run by the kernel when something happens.",
    paras: [
      "eBPF loads small programs into the running kernel without changing it. A verifier checks each one before it may run, including that it cannot loop for ever or touch memory it should not.",
      "Programs attach to hooks: XDP runs at the network driver before the kernel builds its packet structure, tc runs later in the stack, and others attach to sockets or kernel functions. Maps hold state shared with user space.",
      "Networking tools use it for load balancing, Service routing without iptables, policy enforcement and observability. It sees packets, not decrypted TLS, unless it hooks where the data is still plain.",
    ],
  },
];
