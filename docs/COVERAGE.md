# Curriculum coverage

Generated from `content/coverage.ts` by `tests/coverage.test.ts`; do not edit by hand. Regenerate with `UPDATE_COVERAGE=1 npx vitest run tests/coverage.test.ts`.

Columns: lesson cards, hand-written questions (counted by id prefix), seeded generators, and a status. **strong** = lesson, 4+ questions and a generator; **ok** = two of the three; **thin** = at most one.

## CCNA 200-301: 1 Network Fundamentals (20%)

_Exam blueprint v1.1 as last known; the freshness pass (box 7.3) re-checks the version._

| Topic | Lessons | Questions | Generators | Status |
| --- | --- | --- | --- | --- |
| Network components: routers, L2/L3 switches, APs, controllers, endpoints | `layer-stack` | 9 (router, devices, hub, switch) | 2 | strong |
| Topology architectures: 2-tier, 3-tier, spine-leaf, WAN, SOHO, on-prem and cloud | `leaf-spine` | 22 (dc) | 3 | strong |
| Physical interfaces and cabling: copper, fibre, PoE, duplex, collisions | `csma-cd` | 25 (ccna, csma, ethernet) | 4 | strong |
| TCP versus UDP | `tcp-connection` | 7 (tcp, udp, syn) | 2 | strong |
| IPv4 addressing and subnetting | `subnetting`, `vlsm` | 3 (ipv4, special) | 8 | ok |
| Private addressing (RFC 1918) and APIPA | none | 2 (rfc1918, apipa) | 1 | thin |
| IPv6 addressing: types, compression, EUI-64, subnetting | none | 18 (ipv6, v6) | 4 | ok |
| Wireless principles: channels, SSIDs, RF bands, overlap | none | 10 (wlan) | 2 | ok |
| Virtualization, containers and cloud basics | none | 22 (dc) | 3 | ok |

## CCNA 200-301: 2 Network Access (20%)

_As above._

| Topic | Lessons | Questions | Generators | Status |
| --- | --- | --- | --- | --- |
| VLANs, trunks, native VLAN, DTP, inter-VLAN routing | none | 8 (vlan, native, dtp, router) | 1 | ok |
| Discovery protocols: CDP and LLDP | none | 1 (cdp) | 0 | thin |
| EtherChannel: LACP, PAgP, static | `etherchannel-modes` | 3 (etherchannel) | 1 | ok |
| Spanning tree: root election, port roles, RSTP | `stp-root-election` | 10 (stp, rstp) | 5 | strong |
| Wireless architectures: autonomous, lightweight, cloud AP modes, WLC | none | 10 (wlan) | 0 | thin |
| Layer 2 switching: MAC learning, flooding, frames | `mac-learning` | 5 (switch, frame) | 3 | strong |

## CCNA 200-301: 3 IP Connectivity (25%)

_As above._

| Topic | Lessons | Questions | Generators | Status |
| --- | --- | --- | --- | --- |
| Routing table, route selection, administrative distance, metrics | `longest-prefix` | 14 (iprt, default, static) | 4 | strong |
| OSPFv2: neighbours, DR/BDR election, cost, areas | none | 16 (ospf) | 2 | ok |
| First-hop redundancy: HSRP, VRRP, GLBP | none | 7 (fhrp, hsrp, glbp) | 2 | ok |
| EIGRP (off the current blueprint, kept for the interview and legacy angle) | none | 3 (eigrp) | 1 | thin |
| Routing protocol concepts: link state, distance vector, count to infinity | `dijkstra`, `bellman-ford`, `count-to-infinity` | 4 (ls, rip, dijkstra) | 6 | strong |
| BGP and autonomous systems | `bgp-as-path` | 3 (bgp, ebgp) | 0 | thin |

## CCNA 200-301: 4 IP Services (10%)

_As above._

| Topic | Lessons | Questions | Generators | Status |
| --- | --- | --- | --- | --- |
| NAT and PAT | none | 8 (nat) | 2 | ok |
| NTP | none | 2 (ntp) | 0 | thin |
| DHCP and DHCP relay | `dhcp-dora` | 5 (dhcp) | 1 | strong |
| DNS | `dns-resolution` | 7 (dns) | 1 | strong |
| SNMP and syslog | none | 5 (snmp, syslog) | 1 | ok |
| QoS: classification, marking, queuing, policing | none | 4 (qos) | 1 | ok |
| SSH, and ICMP tools: ping and traceroute | none | 3 (ssh, ping, traceroute) | 3 | thin |
| TFTP and FTP file transfer | none | 1 (mail) | 0 | thin |

## CCNA 200-301: 5 Security Fundamentals (15%)

_As above._

| Topic | Lessons | Questions | Generators | Status |
| --- | --- | --- | --- | --- |
| Threats, vulnerabilities, exploits and mitigation | none | 14 (attack, firewall, sec) | 0 | thin |
| Access control lists | `acl-matching` | 14 (acl) | 4 | strong |
| Layer 2 security: port security, DHCP snooping, DAI | none | 4 (port, dai) | 1 | ok |
| Device access, AAA, VPNs | none | 13 (vpn, sec) | 0 | thin |
| Wireless security: WPA2, WPA3, 802.1X | none | 12 (sec) | 0 | thin |

## CCNA 200-301: 6 Automation and Programmability (10%)

_As above._

| Topic | Lessons | Questions | Generators | Status |
| --- | --- | --- | --- | --- |
| Controllers, SDN planes, REST, JSON, config management | none | 24 (auto) | 4 | ok |

## SDE interviews: transport and application protocols

_Typical big-tech, startup and remote loops; the freshness pass (box 7.3) dates the HTTP/3, QUIC and TLS facts._

| Topic | Lessons | Questions | Generators | Status |
| --- | --- | --- | --- | --- |
| TCP internals: handshake, teardown, TIME_WAIT, flow and congestion control | `tcp-connection`, `sliding-window`, `congestion-control` | 27 (handshake, time, flow, fast, aimd, gbn, tp) | 8 | strong |
| UDP, QUIC and HTTP/3, head-of-line blocking | `http-versions`, `tls-quic` | 6 (http, udp) | 2 | strong |
| DNS in depth: caching, TTL, resolvers, amplification | `dns-resolution` | 7 (dns) | 3 | strong |
| TLS, certificates and PKI | `tls-handshake`, `cert-chain`, `diffie-hellman` | 9 (tls13, sym, hybrid, cert, hash, mac, https) | 3 | strong |
| Load balancing, consistent hashing, health checks | `consistent-hash-ring` | 21 (lb) | 5 | strong |
| CDNs, caching and anycast | none | 32 (lb, sd) | 3 | ok |
| Rate limiting and resilience: token bucket, backoff, circuit breaker | `token-bucket` | 22 (rl) | 5 | strong |
| Real-time media and push: WebRTC, RTP, WebSocket, polling | none | 22 (rt) | 6 | ok |

## SDE interviews: systems, cloud and debugging

_As above._

| Topic | Lessons | Questions | Generators | Status |
| --- | --- | --- | --- | --- |
| Sockets and server concurrency: backlog, fd limits, epoll loops | none | 23 (sock) | 4 | ok |
| Debugging with real tools: curl, ss, dig, tcpdump, traceroute Packet-capture reading (`content/captures`). | none | 24 (dbg) | 5 | ok |
| Cloud networking: VPC CIDR planning, NAT gateways, peering, egress | none | 22 (dc) | 3 | ok |
| Data-centre fabrics: leaf-spine, oversubscription, VXLAN | `leaf-spine` | 22 (dc) | 4 | strong |
| Web security: same-origin, CORS, cookies, HSTS, DDoS | none | 25 (websec, xss, cookie) | 4 | ok |
| System-design capacity maths: QPS, bandwidth, fleet size, Little's law | none | 11 (sd) | 4 | ok |
| What happens when you type a URL | `url-journey`, `rtt-budget` | 10 (journey, url, onlink) | 2 | strong |
| Mock interview loop | none | 14 (iv) | 0 | thin |

## Known holes

- **Topology architectures: 2-tier, 3-tier, spine-leaf, WAN, SOHO, on-prem and cloud**: WAN technologies (MPLS, SD-WAN, metro Ethernet) have no questions: box 7.2b.
- **IPv6 addressing: types, compression, EUI-64, subnetting**: No IPv6 lesson card: box 7.2c.
- **Wireless principles: channels, SSIDs, RF bands, overlap**: No wireless lesson card: box 7.2c.
- **Discovery protocols: CDP and LLDP**: One CDP card and no LLDP card: box 7.2b.
- **Wireless architectures: autonomous, lightweight, cloud AP modes, WLC**: AP modes and WLC connections have only a handful of cards: box 7.2c.
- **OSPFv2: neighbours, DR/BDR election, cost, areas**: No OSPF lesson card: box 7.2c.
- **NAT and PAT**: No NAT lesson card: box 7.2c.
- **NTP**: Two cards, no stratum or time-source generator: box 7.2b.
- **TFTP and FTP file transfer**: TFTP has no questions at all and FTP only a mention: box 7.2b.
- **Device access, AAA, VPNs**: AAA (RADIUS and TACACS+) shares a few cards with wireless security: box 7.2b.
- **TLS, certificates and PKI**: TLS Encrypted Client Hello and post-quantum key exchange are not covered yet: box 7.3.
- **Load balancing, consistent hashing, health checks**: No L4 versus L7 load-balancer lesson card: box 7.2c.
- **CDNs, caching and anycast**: No CDN or anycast lesson card; cache-control and edge questions are spread over other banks: box 7.2b.
- **Sockets and server concurrency: backlog, fd limits, epoll loops**: No socket lesson card: box 7.2c.
- **Cloud networking: VPC CIDR planning, NAT gateways, peering, egress**: Transit gateways, private links and Direct Connect style topics are barely touched: box 7.2b.
