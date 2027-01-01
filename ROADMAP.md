# Packet Clash roadmap

The routine (daily since 2026-10-28) works top to bottom: take the first unchecked box. Split big items into sub-boxes when you start them.

## 0. Bootstrap (reuse Query Clash's engine)

- [x] 0.1 Scaffold Next.js 16 + TypeScript + Tailwind 4 + Vitest + ESLint, copying configs from Query Clash. Static export with `BASE_PATH=/packet-clash`, the PWA manifest and icons (an original "PC" pixel icon), the offline service worker (with the worker-fragment fix), and `ci.yml` + `pages.yml`. Ship a placeholder title screen that deploys and installs.
- [x] 0.2 Port the Pixi battle engine (stage, tweens, particles, camera, audio synth, battle reducer, UI kit, save) and get a demo battle running.
- [x] 0.3 Sprite system and first art (see the Art quality bar in CLAUDE.md): a starter creature and one boss with full idle/attack/hurt/faint animations, plus one illustrated battle background.
  - [x] 0.3a Shaded-primitive pixel painter (`lib/paint.ts`), the starter **Pingkit** (64×64 front + back, idle/attack/hurt/faint frames), named animations on the stage actor, and the `/dev/sprites` viewer.
  - [x] 0.3b A 96×96 boss creature (front + back, full animations) replacing the Glitchling stand-in as the demo foe.
  - [x] 0.3c An illustrated battle background (sky, terrain, props) drawn as pixel art, replacing the vector-ish demo field.
  - [x] 0.3d Evolve animation on the stage (white silhouette morph between two forms) and a second Pingkit form to evolve into.
- [x] 0.4 GBA-style battle screen: foe front sprite on a platform top-right, player creature back sprite bottom-left, HP/XP boxes, typed-out message box, and a move menu of 4 answer options (tap-friendly).

## 1. Game structure

- [x] 1.1 Overworld map shaped like a network (towns = subnets, routes = links) with 9 gyms, one per chapter below, and an original boss creature per gym (e.g. a cable-serpent for the physical layer, a collision beetle for MAC, a router owl, a handshake twin-creature for TCP, a DNS oracle…). Badges are earned per gym.
  - [x] 1.1a World data (9 towns as /24 subnets joined by /30 point-to-point routes, one gym per chapter, badges, unlock order) with an IPv4/CIDR helper under test, and a painted pixel overworld map page (`/map`) with tappable towns, a badge case and a town info window.
  - [x] 1.1b Walk the map: an animated player sprite that travels along routes between unlocked towns, water shimmer and blinking router lights on the map.
  - [x] 1.1c Gym flow: enter a gym from its town, fight its boss, earn and save the badge, unlock the next town (with a badge-get screen).
  - [x] 1.1d Stackadon, the gym 1 boss (96×96, front/back, full animations), wired to Layer Landing so a fresh save can earn the first badge.
  - [x] 1.1e Cidrab, the gym 3 boss (Octet Harbor): a subnet crab whose shell lamps show the mask's last octet.
  - [x] 1.1f Hootpath, the gym 4 boss (Hopwood): a router owl whose chest network lights node by node in Dijkstra's settle order.
  - [x] 1.1g Synackle, the gym 5 boss (Synport): twin otters sharing one tail whose idle loop runs TCP's three-way handshake, with RFC 793 state lamps.
  - [x] 1.1h Oraclynx, the gym 6 boss (Resolvia): a seer lynx whose floating rune stones light root → TLD → authoritative in an iterative DNS lookup, with the answer landing in its orb.
  - [x] 1.1i Keyvern, the gym 7 boss (Cipher Keep): a padlocked wyvern whose wing-wrist gems trade key shares through a TLS 1.3 handshake until its shackle snaps shut.
  - [x] 1.1j Fetchimera, the gym 8 boss (Waypoint): a hound/ram/serpent chimera whose harness lamps light DNS → TCP → TLS → HTTP before its hound head fetches the page.
  - [x] 1.1k Gigaroc, the gym 9 boss (Backbone Summit): a crimson storm roc on the summit crag whose wing fibre carries a light pulse from shoulder to wingtip (propagation delay), and fills the whole link on the attack (bandwidth-delay product).
- [x] 1.2 Move types (Physical, Link, Network, Transport, Application, Security…) with a type chart and super-effective messages. Tests for the chart.
  - [x] 1.2a Type engine: six types, a chart built on "each layer serves the one above it" plus a security triangle (with a reason per matchup), creature types, typed moves in the battle reducer (question type → player move, foe's first type → its hit), "It's super effective!" messages with the reason, and type chips in the HP boxes and move menu.
  - [x] 1.2b Pixel type icons (one small drawn emblem per type, used in the chips) and a type chart screen reachable from the map and the battle, showing the grid and each matchup's reason.
- [x] 1.3 Starter creature choice, XP and levels, evolution at gym milestones, and a capture box ("Packetdex").
  - [x] 1.3a Saved partner creature: species, level and total XP in the save, gym battles fought with it, boss EXP and level-ups kept after a win, evolution when a milestone gym's badge is won (Pingkit → Tracevix at badge 3), and a partner card on the world map.
  - [x] 1.3b A second starter line, base form: an original 64×64 creature (front/back, idle/attack/hurt/faint) of another layer's type. (Framadillo, Link: an armadillo whose shell bands are an Ethernet II frame.)
  - [x] 1.3c A third starter line, base form, of a third type (so the three starters form a type triangle).
  - [x] 1.3d Starter choice screen for a new save (three starters on pedestals, type chips and blurbs), stored as the partner.
  - [x] 1.3e Evolved forms for the two new starters, with their gym milestones.
    - [x] 1.3e1 Trunkadillo, Framadillo's evolved form at badge 3 (Link): its shell gains the 802.1Q VLAN tag band.
    - [x] 1.3e2 Oakwind, Ackorn's evolved form at badge 3 (Transport): its tail shows TCP slow start and multiplicative decrease.
  - [x] 1.3f The Packetdex: seen/caught records from battles and a dex page with each creature's sprite, types and blurb (unseen ones as silhouettes).
- [x] 1.4 A question engine with MCQ / multi-select / numeric / order-the-steps / generated problems, explanations after every answer, and a Leitner spaced-repetition box.
  - [x] 1.4a Question model and pure grader (MCQ, multi-select, numeric with unit and tolerance, order-the-steps), seeded generators answered by `lib/net` solvers (delays, bandwidth-delay product, subnet sizes, network/broadcast addresses), decks, and a starter bank of each kind.
  - [x] 1.4b Leitner box: a pure 5-box engine (promote on right, back to box 1 on wrong, due by session), saved per question id, and a deck picker that prefers due questions.
  - [x] 1.4c Battle UI for every kind (multi-select toggles, a numeric keypad, tap-to-move order steps) and an explanation box after every answer, with gym battles drawing their questions from the bank and generators.
- [x] 1.5 **Packet animations**: attacks are packets travelling between creatures, with headers that visibly encapsulate and decapsulate layer by layer.

## 2. Curriculum (each gym: concept lessons → generated battles → boss)

- [x] 2.1 Models and basics: OSI vs TCP/IP layers (drag a protocol to its layer), encapsulation, PDU names, circuit vs packet switching, **delay calculations** (transmission, propagation, queuing; bandwidth-delay product).
  - [x] 2.1a Gym 1's question set: hand-written cards for OSI vs TCP/IP, encapsulation and decapsulation, PDU names, devices per layer, circuit vs packet switching, delay types and traffic intensity, plus seeded generators answered by `lib/net` solvers (one-hop delay, La/R, store-and-forward over N links, TDM circuit file time, circuit capacity, bottleneck throughput, protocol → layer), checked against Kurose & Ross §1.3–1.4.
  - [x] 2.1a2 Numeral readability: in Pixelify Sans (the body font), 5 reads as 8 ("1.536 Mbps" looks like "1.836", "250 ms" like "280"). Now that gym 1 asks numeric problems, fix it: clear, unambiguous digits in prompts, explanations and the keypad display (e.g. numbers set in a clearer pixel face), checked in screenshots on iPhone 14.
  - [x] 2.1b "Sort into layers": a new question kind where the player taps each protocol, then the layer it belongs to (tap-to-place, no drag needed on iPhone), graded per item, with generated sets from `PROTOCOL_LAYERS`.
  - [x] 2.1c Gym 1 concept lessons: short illustrated lesson cards (the layer stack, encapsulation, packet vs circuit switching, the four delays) shown before the gym battle and reachable from the town.
- [x] 2.2 Physical and data link: encoding, framing, **error detection** (parity, checksum, CRC with generated division problems, Hamming code), MAC/CSMA-CD/CSMA-CA, Ethernet, switches and MAC learning, VLANs, ARP.
  - [x] 2.2a Error detection: `lib/net/errors` solvers (parity, Hamming distance, the Internet checksum, CRC by mod-2 long division with its XOR steps, Hamming SEC encode/syndrome) checked against Kurose & Ross, Forouzan, Tanenbaum and RFC 1071, with seeded generators and hand-written cards for gym 2.
  - [x] 2.2b Link layer: line encoding (NRZ, Manchester), framing (byte/bit stuffing generators), MAC protocols (CSMA/CD with binary exponential backoff and the minimum frame size calculation, CSMA/CA and RTS/CTS, slotted vs pure ALOHA efficiency), the Ethernet frame, and ARP.
  - [x] 2.2c Switches: a MAC-learning simulator question (given a frame sequence, fill the switch table and say which ports flood vs forward), VLANs and trunking, and loops/STP at interview depth.
  - [x] 2.2d Gym 2 concept lessons: illustrated cards (CRC long division, Hamming check positions, CSMA/CD, MAC learning) shown before the gym battle.
- [x] 2.3 Network layer and addressing: IPv4 header, **subnetting and CIDR drills** (network/broadcast/host range/subnet count, VLSM), private ranges, NAT/PAT, fragmentation (offset calculations), ICMP, IPv6 basics.
  - [x] 2.3a Addressing solvers and generators: `lib/net/addressing` (split, VLSM, aggregation, longest-prefix match, fragmentation) with seeded gym 3 generators, checked against Kurose & Ross / Forouzan examples.
  - [x] 2.3b Gym 3 hand-written cards: IPv4 header fields, private ranges and special addresses, NAT/PAT, ICMP (ping/traceroute/TTL), DHCP-less basics, IPv6 basics (128-bit, :: shorthand, no fragmentation by routers), plus an IPv6 address-compression generator.
  - [x] 2.3c Gym 3 concept lessons: illustrated cards (subnetting by borrowing bits, VLSM, longest-prefix match, fragmentation).
- [x] 2.4 Routing: **Dijkstra / link-state** and **Bellman-Ford / distance-vector** with generated graphs where the player fills routing tables (solver-checked), count-to-infinity, RIP/OSPF/BGP at interview depth.
  - [x] 2.4a Routing solvers and generators: `lib/net/routing` (Dijkstra with settle order and next hops, Bellman-Ford rounds, synchronous distance vector with link changes, count-to-infinity and poisoned reverse) with six seeded gym 4 generators, checked against Kurose & Ross §5.2.
  - [x] 2.4b Gym 4 hand-written cards: link state vs distance vector, RIP (hop count, 16 = infinity, 30 s updates), OSPF (areas, DR, Dijkstra, cost from bandwidth), BGP (AS, eBGP vs iBGP, path vector, policy), autonomous systems, static vs dynamic routing, default routes.
  - [x] 2.4c Gym 4 concept lessons: illustrated cards (Dijkstra table steps, Bellman-Ford rounds, count-to-infinity, AS-level BGP paths).
- [x] 2.5 Transport: UDP vs TCP, ports and sockets, the **3-way handshake and teardown** (animated state machine), sequence/ack number problems, flow control (sliding window, Go-Back-N, Selective Repeat simulations), **congestion control** (slow start, AIMD, fast retransmit/recovery: plot cwnd over RTTs).
  - [x] 2.5a Transport solvers and generators: `lib/net/transport` (sequence/ack numbers, handshake, TCP state machine, Go-Back-N vs Selective Repeat, window utilisation, flow control, per-RTT slow start/AIMD/Reno/Tahoe) with seven seeded gym 5 generators, checked against Kurose & Ross §3.4–3.7.
  - [x] 2.5b Gym 5 hand-written cards: UDP vs TCP, ports and sockets, handshake and teardown (TIME_WAIT, SYN flood), flow vs congestion control, fast retransmit, Nagle/delayed ACK, head-of-line blocking.
  - [x] 2.5c Gym 5 concept lessons: illustrated cards (handshake and teardown with TCP states, sliding window GBN/SR, cwnd sawtooth).
  - [x] 2.5d The animated TCP state machine: step through handshake and teardown, both sides' states highlighted, on its own page linked from the gym 5 lessons.
- [x] 2.6 Application layer: DNS resolution (iterative vs recursive, order the steps, record types), HTTP/1.1 vs 2 vs 3, status codes, cookies, caching headers, REST, email (SMTP/IMAP), DHCP (DORA), FTP/SSH basics.
  - [x] 2.6a Application solvers and generators: `lib/net/application` (DNS cost iterative vs recursive with caches, HTTP page-load RTTs, web-cache delay and access-link utilisation, DHCP T1/T2) with five seeded gym 6 generators.
  - [x] 2.6b Gym 6 hand-written cards: DNS records and resolution order, HTTP versions, status codes, cookies, caching headers, REST, SMTP/IMAP/POP3, DHCP DORA, FTP/SSH.
  - [x] 2.6c Gym 6 concept lessons: illustrated cards (DNS resolution, HTTP/1.1 vs 2 vs 3 timelines, DORA).
- [x] 2.7 Security: TLS 1.3 handshake ordering, symmetric vs asymmetric crypto, certificates and PKI, hashing and MACs, firewalls, VPNs, common attacks (MITM, DDoS, spoofing, XSS/CSRF at interview level).
  - [x] 2.7a Security solvers and generators: `lib/net/security` (modPow, Diffie-Hellman, toy RSA, key counts, brute-force time, password entropy, TLS 1.3 order) with five seeded gym 7 generators and a new `security` topic.
  - [x] 2.7b Gym 7 hand-written cards: TLS 1.3 handshake order, symmetric vs asymmetric, certificates/PKI, hashing and MACs, firewalls, VPNs, attacks (MITM, DDoS, spoofing, XSS/CSRF).
  - [x] 2.7c Gym 7 concept lessons: illustrated cards (TLS 1.3 handshake, certificate chain, Diffie-Hellman).
- [x] 2.8 "What happens when you type a URL": a full end-to-end animated journey (DNS, ARP, TCP, TLS, HTTP, rendering) as an order-the-steps boss battle.
  - [x] 2.8a URL journey solver and generators: `lib/net/journey` (ordered steps, RTT cost of DNS + connection setup + request) with gym 8 generators and a `journey` topic.
  - [x] 2.8b Gym 8 hand-written cards: URL parts, full journey order, DNS before TCP, on-link/off-link and gateway MAC, DNS transport, NAT, CDN, HTTP cache, HSTS, repeat visits, render blocking.
  - [x] 2.8c Gym 8 concept lessons: illustrated cards (the whole journey as a timeline, RTT budget bars for cold vs warm, TLS 1.2 vs 1.3 vs QUIC).
  - [x] 2.8d Animated journey page (`/url`): step through the nine stages with packets travelling laptop → router → resolver → server, linked from the gym 8 lessons.
- [x] 2.9 Interview gauntlet: the top networking interview questions (TCP vs UDP, how DNS works, HTTP vs HTTPS, subnetting on the spot, load balancers L4 vs L7, CDN, WebSockets, NAT traversal) as a timed mock interview with a scorecard.
  - [x] 2.9a Gym 9 interview bank: 14 hand-written gauntlet cards (TCP vs UDP, L4 vs L7 load balancers, sticky sessions, CDN, WebSockets, STUN/TURN/ICE, subnetting on the spot, troubleshooting order, anycast, proxies, 502 vs 504) under a new `interview` topic that gym 9 asks.
  - [x] 2.9b Timed mock interview page (`/interview`): 8 seeded questions against a per-question clock, explanations, a difficulty-weighted scorecard with a verdict and the questions to revisit; linked from the map.

## 3. Polish

- [x] 3.1 Daily challenge (date-seeded) and streaks: `/daily`, five questions per local day, streak and best saved, linked from the map.
- [x] 3.2 Accessibility and performance pass on iPhone: focus ring, 44px touch targets, global reduced-motion, one h1 per page.

## 4. CCNA (200-301) coverage gaps

Audit (2026-10-25): sections 1-3 cover OSI/TCP-IP, link layer, IPv4/VLSM/IPv6 basics, routing theory, transport, DNS/HTTP/DHCP, security and a URL journey, which is strong on theory. Missing for CCNA: Cisco-style config and show-command reading, wildcard masks/ACLs, OSPF specifics, EtherChannel, FHRP, wireless, device management, QoS, automation. Each item is a new gym-style chapter of cards plus seeded generators solved by code under test (checked against Odom's CCNA Official Cert Guide and Cisco docs); add a `ccna` boss/town on the map if the 9-gym layout needs extending.

- [x] 4.1 Network fundamentals II: device roles (router/L2 vs L3 switch/AP/WLC/firewall/IPS), cabling (UTP categories, straight vs crossover, fibre SM/MM, PoE standards), interface errors (duplex mismatch, CRC, runts, giants), TCP/UDP troubleshooting with ping/traceroute output.
- [x] 4.2 Wildcard masks and ACLs: `lib/net/acl` (wildcard from mask, matching, standard vs extended, first-match with implicit deny, placement rules), generators that decide permit/deny for a packet against an ACL.
- [x] 4.3a IP routing on Cisco I: administrative distance table, route selection (longest prefix, then AD, then metric), `show ip route` codes and `[AD/metric]`, static/floating/default routes.
- [x] 4.3b IP routing on Cisco II: OSPF (neighbour states, DR/BDR election by priority/router-ID, cost from reference bandwidth, areas, passive interface), EIGRP metric basics.
- [x] 4.4 Switching II: STP (root bridge election by bridge ID, port roles and states, root path cost, PortFast/BPDU guard, RSTP), EtherChannel (LACP/PAgP modes, what forms a bundle), port security (violation modes, sticky MACs), DHCP snooping and DAI, inter-VLAN routing (router-on-a-stick, SVI), native VLAN/DTP, CDP/LLDP. Generators: STP root and port-role elections on a small topology.
- [x] 4.5 IPv6 in depth: address types (GUA/ULA/link-local/multicast), EUI-64 generation, SLAAC vs stateful/stateless DHCPv6, NDP (NS/NA/RS/RA, DAD), IPv6 static and OSPFv3 basics, dual stack and tunnelling. Generators: EUI-64 and subnet-ID problems.
- [x] 4.6 IP services: NAT types (static/dynamic/PAT) with inside local/global terminology and table-building generators, NTP, DHCP relay (`ip helper-address`), DNS client config, SNMP (v2c vs v3, traps, MIB/OID), syslog severity levels 0-7, QoS (classification, marking DSCP/CoS, queuing, policing vs shaping, PHB EF/AF), FHRP (HSRP/VRRP/GLBP roles, virtual IP/MAC, preemption).
- [x] 4.7 Wireless and security fundamentals: 802.11 a/b/g/n/ac/ax, channels (2.4 GHz 1/6/11), SSID/BSSID, autonomous vs lightweight AP with WLC (CAPWAP), WPA2/WPA3 and 802.1X/EAP, AAA (RADIUS vs TACACS+), threat types, VPN site-to-site vs remote access (IPsec modes, IKE phases), device hardening (SSH vs Telnet, enable secret, `service password-encryption`).
- [x] 4.8 Automation and programmability: SDN (control/data/management planes, northbound/southbound APIs, controller-based vs traditional), REST verbs and JSON/XML/YAML reading, Ansible/Puppet/Chef/Terraform at concept level, NETCONF/RESTCONF, Cisco DNA Center. Cards that read a JSON snippet or config diff.
- [x] 4.9 CCNA lab-style questions: a reading-a-config page (`/lab`) showing a small IOS config and `show` output with tap-to-answer questions (what is the root bridge, why is ping failing, what does this ACL block, next hop for X), 12+ seeded scenarios, each answer solved or checked by code.
- [x] 4.10 CCNA mock exam: `/ccna` 40-question timed exam drawn across the exam blueprint domains (fundamentals 20%, access 20%, IP connectivity 25%, IP services 10%, security 15%, automation 10%) with a domain-weighted scorecard.

## 5. FAANG SDE interview coverage gaps

Audit: gym 9 and `/interview` cover the classic questions (TCP vs UDP, L4 vs L7, CDN, WebSockets, STUN/TURN, proxies, 502 vs 504). Missing the system-design-flavoured networking that SDE loops ask: algorithms behind load balancers, rate limiting, consistent hashing, modern transport (QUIC, BBR), datacenter design, real-time protocols, and debugging with captures.

- [x] 5.1 Load balancing and traffic management: algorithms (round robin, weighted, least connections, IP hash, power of two choices), consistent hashing with virtual nodes (simulator: keys moved when a node is added or removed), health checks, connection draining, L4 DSR vs proxy, global load balancing (DNS GSLB, anycast, GeoDNS), sticky sessions. Generators solved by code.
- [x] 5.2 Rate limiting and resilience: token bucket, leaky bucket, fixed vs sliding window (simulators that decide allow/deny for a request trace), retries with exponential backoff and jitter, timeouts, circuit breakers, idempotency, thundering herd, backpressure.
- [x] 5.3 Modern transport and performance: TCP in depth (CUBIC vs BBR, SACK, window scaling, initial cwnd, TIME_WAIT exhaustion, Nagle/delayed-ACK interaction, keepalive, SO_REUSEADDR/REUSEPORT), bufferbloat, QUIC (streams, connection migration, 0-RTT, HoL blocking), HTTP/2 multiplexing and server push removal, HTTP/3, TLS session resumption and OCSP stapling, BDP and throughput generators (Mathis equation).
- [x] 5.4 Real-time and API protocols: polling vs long polling vs SSE vs WebSockets vs WebRTC (when to pick which), gRPC (HTTP/2, protobuf, streaming kinds), REST vs GraphQL, pub/sub and message queues over TCP, UDP use in games/video, jitter buffers, RTP/RTCP basics, chat/video-call design networking sketch.
- [x] 5.5 Datacenter and cloud networking: leaf-spine/Clos topology, ECMP and flow hashing, oversubscription ratio generators, overlay networks (VXLAN), VPC concepts (subnets, route tables, NAT gateway, security groups vs NACLs, peering, transit gateway), Kubernetes networking (pod IPs, Services, kube-proxy, Ingress, CNI), service mesh and mTLS, service discovery.
- [x] 5.6 Sockets and OS networking: the socket API call order (server and client), blocking vs non-blocking, select/poll/epoll and the C10K problem, accept queue and SYN backlog, zero-copy, file descriptors limits, epoll edge vs level triggered, thread-per-connection vs event loop; cards plus an order-the-calls sorter.
- [x] 5.7 Web security for SDE: cookies (SameSite, HttpOnly, Secure), CORS and preflight, CSRF vs XSS defences, CSP, OAuth 2.0/OIDC flows, JWT pitfalls, TLS certificate validation, mTLS, DDoS mitigation (SYN cookies, rate limits, scrubbing), DNS attacks (cache poisoning, DNSSEC), HSTS preload.
- [x] 5.8a Debugging cards, solvers and generators (curl timing phases, dig, ss queues, traceroute/mtr, MTU/PMTUD black holes, latency budgets).
- [x] 5.8b Capture-reading page: a pretty-printed tcpdump/Wireshark trace page (`/captures`) where the player spots retransmissions, RST, zero window and handshake failures, with seeded traces graded by code. (Original 5.8: Debugging with captures and tools: reading a packet capture (a pretty-printed tcpdump/Wireshark trace page where the player spots retransmissions, RST, zero window, handshake failures), `dig`, `curl -v`, `ss`/`netstat`, `traceroute`/`mtr` output, MTU/PMTUD black holes, "why is this request slow" latency-budget scenarios.)
- [x] 5.9 System-design networking drills: back-of-envelope generators (bandwidth, QPS, connections per server, latency numbers every programmer should know, CDN hit-rate savings, egress cost), plus 10 scenario cards ("design a URL shortener's edge", "video streaming delivery", "global chat", "API gateway") with correct-component sorting.
- [x] 5.10 FAANG mock loop: `/loop` three-round mock (rapid-fire concepts, a debugging scenario, a design-flavoured round) with a hire/no-hire scorecard, drawing from gyms 1-9 and the new chapters; update `/interview` to include the new banks.

## 6. Game integration for the new chapters

- [x] 6.1 Extend the world (split below; one boss per run).
  - [x] 6.1a Data model: `content/regions.ts` with the 7 new towns (gyms 10-13 Cisco Cove, 14-16 Scale Citadel), routes r12-r18, badges and emblems 10-16, boss briefs; consistency tests.
  - [x] 6.1b Region maps: paint the Cisco Cove and Scale Citadel overworlds, a region switcher on the map, merge `NEW_TOWNS`/`NEW_ROUTES` into `TOWNS`/`ROUTES` (fix the tests that assume 9), badge counters "of 16", `GYM_TOPICS` for gyms 10-16.
  - [x] 6.1c Boss gym 10 Spantoise (96x96 front/back, idle/attack/hurt/faint/evolve, on `/dev/sprites`).
  - [x] 6.1d Boss gym 11 Areadon.
  - [x] 6.1e Boss gym 12 Nattopus.
  - [x] 6.1f Boss gym 13 Aclaw.
  - [x] 6.1g Boss gym 14 Hashorn.
  - [x] 6.1h Boss gym 15 Spineback.
  - [x] 6.1i Boss gym 16 Loopwarden.
- [x] 6.2 Lesson cards and figures for the new chapters, one per run, each on `/dev/sprites` and reviewed in screenshots (new lessons go in `LESSONS[gym]`).
  - [x] 6.2a ACL matching (gym 13).
  - [x] 6.2b STP root election (gym 10).
  - [x] 6.2c EtherChannel (gym 10).
  - [x] 6.2d Consistent-hash ring (gym 14).
  - [x] 6.2e Token bucket (gym 15 or 16, wherever rate limiting is taught).
  - [x] 6.2f Clos / leaf-spine fabric (gym 15).
- [x] 6.3 Update the Leitner box, daily challenge and interview deck to draw from the new topics; migrate saves safely (older saves load with empty progress for new gyms).

## 7. Correctness and coverage gate (added 2026-10-28; runs are daily now, so each box is one meaningful slice)

Do 6.2 and 6.3 first (they are above), then this section in order.

- [x] 7.1 Whole-bank audit test (`tests/bankAudit.test.ts`): unique ids across every gym, CCNA, FAANG and interview bank, every keyed answer valid, every explanation present, and **answer-position balance** (no bank where the correct MCQ slot is predictable); every generator deterministic and well-formed over 40 seeds. Fix whatever it flags.
- [x] 7.1b Longest-answer bias: distractors padded chapter by chapter; whole-bank share 52% -> 44.9% and the ratchet in `tests/bankAudit.test.ts` is now 0.45. (Fixed-format answers such as HSRP MACs and multicast addresses stay as they are.)
- [x] 7.2 `docs/COVERAGE.md`: a matrix mapping the CCNA 200-301 blueprint and typical SDE networking interview topics (TCP/UDP, DNS, HTTP/2/3, TLS, load balancing, CDN, sockets, debugging, cloud networking, security) to the lessons, generators and questions that cover them. Done: `content/coverage.ts` holds the matrix, `tests/coverage.test.ts` checks every reference resolves and that the doc is current. Holes found are the boxes below.
  - [x] 7.2b Question holes: WAN technologies (MPLS, SD-WAN, metro Ethernet, 8+ MCQs), TFTP/FTP, LLDP, NTP stratum (plus a generator), AAA with RADIUS and TACACS+, CDN/anycast/cache-control, cloud peering and transit (each with tests pinning the answers). Re-run `UPDATE_COVERAGE=1 npx vitest run tests/coverage.test.ts` so the rows lose their gap text.
  - [x] 7.2c Lesson cards for the topics that have questions but no card: IPv6, wireless (APs and WLC), OSPF, NAT, L4 vs L7 load balancing, sockets. Worked numbers come from the existing solvers.
- [x] 7.3 Freshness pass (web-check, stamp "as of October 2026"): the current CCNA exam blueprint version, HTTP/3 and QUIC adoption, TLS 1.3 features (ECH, post-quantum hybrid key exchange in browsers), DoH/DoT, RPKI deployment, IPv6 adoption. Update lessons and questions with the stamp; never present a guessed number as fact.

## 8. Hands-on labs (turn the quiz into a game with a simulator)

- [x] 8.1 Network simulator engine (`lib/net/sim/`, pure and deterministic, no DOM):
  - [x] 8.1a Model and L2: hosts, switches, interfaces, cables, MAC learning, VLAN tags, ARP request/reply, an event trace. Tests on known topologies.
  - [x] 8.1b L3 and ICMP: routers, longest-prefix forwarding, static routes, default gateway, TTL, ICMP echo/unreachable/time-exceeded, `traceroute`. Tests against the `lib/net` solvers.
  - [x] 8.1c Services:
    - [x] 8.1c-a NAT/PAT (ICMP id as the port) and ACL hooks on interfaces, reusing `lib/net/acl`.
    - [x] 8.1c-b DHCP (DORA) and DNS resolution as simulated services.
- [x] 8.2 Topology canvas (`/lab/sim`): place devices, drag cables, set IPs and gateways, press Ping to watch the packet travel (ARP first, then ICMP) with the trace listed beside it. Touch-friendly, screenshot-verified on iPhone 14.
  - Done in one run: `lib/net/sim/topology.ts` (spec, cabling, build, trace path) plus `components/lab/TopologyCanvas.tsx` at `/lab/sim`.
- [x] 8.3 Fix-the-network challenges, 12 in total at `/lab/fix`: wrong mask, wrong gateway, missing return route, ACL wrong flow, VLAN mismatch, missing NAT, wrong DNS server, duplicate IP, MTU black hole, native VLAN mismatch, DHCP relay missing, asymmetric routing through stateful firewalls. Graded by running the simulator: every required ping/lookup succeeds and every forbidden one fails.
- [x] 8.4 IOS-style CLI emulator:
  - [x] 8.4a Parser and modes (user/privileged/config/interface), abbreviations, `?` help, and the core `show` commands (`show ip route`, `show ip interface brief`, `show vlan brief`, `show running-config`), unit-tested per command against the simulator state.
  - [x] 8.4b Configuration commands:
    - [x] 8.4b-1 Interface and IP (`ip address`, `shutdown`, `ip helper-address`), static and floating static routes, VLANs and trunks, with `no` forms.
    - [x] 8.4b-2 ACLs (numbered and named), NAT (static and PAT with a source list), `show access-lists`, `show ip nat translations`.
    - [x] 8.4b-3 Single-area OSPF: neighbour and route computation in the simulator, `router ospf` / `network` / `passive-interface`, `show ip ospf neighbor`, `O` routes.
  - [x] 8.4c Terminal UI on `/lab/cli` (mobile keyboard friendly, history, tab completion).
- [x] 8.5 CLI lab scenarios (10, batches of 3-4): build the network from a brief, graded by end-state checks and `show` output, with a 3-rung hint ladder each.
  - [x] 8.5a Grading engine, `/lab/scenarios` page and 4 scenarios: VLANs and trunk, floating static backup, OSPF over three routers, PAT with a blocked host.
  - [x] 8.5b 3 scenarios: standard vs extended ACL placement, static NAT for a server, DHCP relay.
  - [x] 8.5c 3 scenarios: OSPF costs and path choice, default route to an ISP, a mixed switch-and-router build.
- [x] 8.6 Packet builder and decoder: assemble an IPv4 header byte by byte, compute the header checksum, build a TCP segment with the pseudo-header checksum, decode a hex dump. Tasks are generated and checked by `lib/net`; links from the captures page.
- [x] 8.7 Socket-programming code reading: port the `bugspot` and `fill` question kinds from Kernel Clash (copy and adapt, never import) and add 10 networking snippets: echo server with partial reads/writes, missing `SO_REUSEADDR`, ignoring `EINTR`, accept loop bugs, HTTP framing (Content-Length vs chunked), retry without backoff, rate-limiter race, half-close handling.
- [x] 8.8 Trouble tickets: 15 multi-step incidents ("site slow for one office", "intermittent timeouts", "only large uploads fail") with a diagnostic command menu whose outputs come from the simulator or authored traces, scored on root cause, steps taken and avoiding red herrings.

## 9. New gyms (Internet-scale and modern application networking)

Each gym is three boxes: (a) lessons, ~25 cards and generators checked by `lib/net` solvers; (b) the boss (original 96×96, front/back, idle/attack/hurt/faint/evolve, `/dev/sprites`); (c) world and wiring (town, route, badge, `GYM_TOPICS`, counters "of N", tests). Fix every hard-coded "16".

- [x] 9.1 Gym 17 "Internet-scale": BGP policy and route leaks, prefix hijacks and RPKI, anycast, peering and IXPs, CDN request routing, DNSSEC, undersea-cable latency budgets.
  - [x] 9.1a Lessons, cards and generators. Solvers in `lib/net/internet.ts`; lessons wait in `content/lessonsInternet.ts`, which 9.1c adds to `LESSONS` as gym 17.
  - [x] 9.1b Boss art. Anycetus (`game/art/creatures/anycetus.ts`), in `/dev/sprites`; 9.1c adds it to `BOSS_ART` and the Packetdex.
  - [x] 9.1c World and wiring. Peering Point on a fourth map, Transit Isles (gyms 17+), ferry on Route 19.
- [ ] 9.2 Gym 18 "Modern application networking": service mesh and sidecars, gRPC load balancing, HTTP/3 rollout, zero-trust and mTLS, Kubernetes networking (CNI, kube-proxy, ingress), eBPF at concept level.
  - [x] 9.2a Lessons, cards and generators. Solvers in `lib/net/modern.ts`; lessons wait in `content/lessonsModern.ts`, which 9.2c adds to `LESSONS` as gym 18 (and to the lesson column in `content/coverage.ts`).
  - [ ] 9.2b Boss art.
  - [ ] 9.2c World and wiring.
- [ ] 9.3 Gym 19 "Observability and reliability": SLO and error-budget maths, tail latency and fan-out amplification (p99 of N calls), packet-loss and jitter analysis, retry storms, postmortem reading.
  - [ ] 9.3a Lessons, cards and generators.
  - [ ] 9.3b Boss art.
  - [ ] 9.3c World and wiring.

## 10. Interview readiness and post-game

- [ ] 10.1 Readiness report: CCNA readiness by exam domain and SDE-networking readiness by topic, from Leitner boxes, mock scores and lab completions, with a ranked weak-area plan linking to lessons and labs.
- [ ] 10.2 Interview follow-up chains: questions that escalate like a real interviewer ("what is TCP?" → "what happens on packet loss?" → "how would you tune it for a 200 ms link?"), wrong answers get a hint and a gentler next step; 8 chains in batches of 4.
- [ ] 10.3 The League, unlocked after gym 19: four elite bosses (Cisco ops, Cloud, Security, Performance) and a champion, each a multi-phase mixed battle (cards → a sim challenge → a capture reading).
  - [ ] 10.3a Data, gating, flow and ending scene (pure logic tested).
  - [ ] 10.3b-e One elite boss per box (original 96×96 art, full animation set).
  - [ ] 10.3f Champion, credits and a Hall of Fame screen.
- [ ] 10.4 Interview difficulty toggle for gym rematches: hidden variants only, no hints, a timer; best times saved.
- [ ] 10.5 Trainer card and achievements, saved and shown in the Packetdex.
- [ ] 10.6 Audio: synthesised looping music per region and an SFX audit (mute persists, silent-mode expectations on iPhone).

## 11. Quality and maintenance

- [ ] 11.1 Commit a Playwright smoke script (`scripts/smoke.mjs`) that visits every route at desktop and iPhone 14 and fails on console errors or horizontal overflow; document it in the README.
- [ ] 11.2 Save export/import plus migration tests with fixtures of every older save shape.
- [ ] 11.3 Offline check: after one online load every route reloads with the network off; add an update prompt for new service-worker versions.
- [ ] 11.4 Performance budget: measure first-load JS per route and battle frame cost on a throttled iPhone profile; record numbers in PROGRESS.
- [ ] 11.5 README refresh with new screenshots and a short guide on adding a generator, a gym and a boss.

## When every box above is checked

Run a gap analysis from `docs/COVERAGE.md`, the weakest Leitner topics and the labs' completion stats, then append a new numbered section of 5-8 run-sized boxes, tick nothing in it, and do the first one.
