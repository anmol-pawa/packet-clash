/**
 * CCNA 4.2 NTP problems: the stratum a client reports, and the offset or delay
 * measured from the four timestamps of one exchange. Answers come from `lib/net/ntp`.
 */
import { mcqChoices, type Generator, type Question } from "@/game/engine/questions";
import { buildExchange, clientStratum, ntpDelay, ntpOffset } from "@/lib/net/ntp";
import { randInt, rng } from "@/lib/rng";

const base = { topic: "ccna", type: "APPLICATION" } as const;

export const ntpStratumGen: Generator = {
  id: "gen-ccna-ntpstratum",
  ...base,
  difficulty: 1,
  generate(seed) {
    const r = rng(seed);
    const server = randInt(r, 1, 15);
    const answer = clientStratum(server);
    const wrong = [server, server - 1, server + 2, 0, 1, 15].filter((v, i, a) => v !== answer && v >= 0 && a.indexOf(v) === i);
    const { choices, answer: idx } = mcqChoices(r, String(answer), wrong.slice(0, 3).map(String));
    return {
      id: `gen-ccna-ntpstratum:${seed}:${choices.join("|")}`,
      kind: "mcq",
      ...base,
      difficulty: 1,
      prompt: `A router synchronises its clock to an NTP server that reports stratum ${server}. What stratum does the router itself report once it is synchronised?`,
      choices,
      answer: idx,
      explain:
        answer === 16
          ? `The server is at stratum 15, the last usable level. The client would be stratum 16, which NTP defines as unsynchronised, so a chain cannot go deeper.`
          : `Each hop away from the reference clock adds one: the client is stratum ${server} + 1 = ${answer}. Lower is closer to the clock; 16 means unsynchronised.`,
    } satisfies Question;
  },
};

function makeExchange(seed: number) {
  const r = rng(seed);
  const offset = randInt(r, -40, 40);
  const oneWay = randInt(r, 5, 60);
  const processing = randInt(r, 1, 12);
  const t1 = randInt(r, 1000, 9000);
  return { offset, oneWay, processing, x: buildExchange(t1, offset, oneWay, processing) };
}

export const ntpOffsetGen: Generator = {
  id: "gen-ccna-ntpoffset",
  ...base,
  difficulty: 3,
  generate(seed) {
    const { x } = makeExchange(seed);
    const off = ntpOffset(x);
    return {
      id: `gen-ccna-ntpoffset:${seed}`,
      kind: "numeric",
      ...base,
      difficulty: 3,
      prompt: `An NTP client and server exchange one request. Timestamps in ms: T1 (client sends) = ${x.t1}, T2 (server receives) = ${x.t2}, T3 (server replies) = ${x.t3}, T4 (client receives) = ${x.t4}. What is the clock offset ((T2-T1)+(T3-T4))/2 in ms? A positive value means the client is behind the server.`,
      answer: off,
      unit: "ms",
      explain: `((${x.t2} - ${x.t1}) + (${x.t3} - ${x.t4})) / 2 = (${x.t2 - x.t1} + ${x.t3 - x.t4}) / 2 = ${off} ms.`,
    } satisfies Question;
  },
};

export const ntpDelayGen: Generator = {
  id: "gen-ccna-ntpdelay",
  ...base,
  difficulty: 2,
  generate(seed) {
    const { x } = makeExchange(seed);
    const d = ntpDelay(x);
    return {
      id: `gen-ccna-ntpdelay:${seed}`,
      kind: "numeric",
      ...base,
      difficulty: 2,
      prompt: `An NTP exchange records, in ms: T1 (client sends) = ${x.t1}, T2 (server receives) = ${x.t2}, T3 (server replies) = ${x.t3}, T4 (client receives) = ${x.t4}. What is the round-trip network delay (T4-T1)-(T3-T2) in ms?`,
      answer: d,
      unit: "ms",
      explain: `Total time at the client is T4 - T1 = ${x.t4 - x.t1} ms, of which the server held the packet T3 - T2 = ${x.t3 - x.t2} ms. Delay = ${x.t4 - x.t1} - ${x.t3 - x.t2} = ${d} ms.`,
    } satisfies Question;
  },
};

export const NTP_GENERATORS: readonly Generator[] = [ntpStratumGen, ntpOffsetGen, ntpDelayGen];
