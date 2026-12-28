import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { CODE_QUESTIONS } from "@/content/lab/codeReading";
import { correctResponse, fillParts, grade } from "@/game/engine/questions";

/**
 * Each harness mocks the system calls a snippet uses, then exits 0 only if the
 * snippet behaves. `fix` is the corrected lines of a bug-spotting snippet.
 */
const HEAD = `#include <errno.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/socket.h>
#include <netinet/in.h>
#include <netinet/tcp.h>
#define CHECK(x) do { if (!(x)) exit(1); } while (0)
static int calls;
#define SPIN() CHECK(++calls < 200)
`;

/** A stream that hands out at most 5 bytes a call and accepts at most 3; a negative fd fails. */
const STREAM = `static const char *in = "hello, world"; static size_t in_at;
static char out[4096]; static size_t out_len;
static ssize_t m_read(int fd, void *b, size_t cap) { SPIN(); if (fd < 0) { errno = EBADF; return -1; } size_t n = strlen(in) - in_at; if (n > cap) n = cap; if (n > 5) n = 5; memcpy(b, in + in_at, n); in_at += n; return (ssize_t)n; }
static ssize_t m_write(int fd, const void *b, size_t len) { (void)fd; SPIN(); size_t n = len > 3 ? 3 : len; CHECK(out_len + n < sizeof out); memcpy(out + out_len, b, n); out_len += n; return (ssize_t)n; }
#define read m_read
#define write m_write
`;

interface Harness {
  pre: string;
  main: string;
  fix?: Record<number, string>;
}

const HARNESS: Record<string, Harness> = {
  "code-echo-write": {
    pre: STREAM,
    main: `echo(1); CHECK(out_len == 12 && !memcmp(out, in, 12));`,
    fix: { 6: "for (ssize_t s = 0, w; s < n; s += w) if ((w = write(fd, buf + s, n - s)) < 0) return;" },
  },
  "code-send-all": { pre: STREAM, main: `char msg[] = "abcdefgh"; CHECK(send_all(1, msg, 8) == 0); CHECK(out_len == 8 && !memcmp(out, msg, 8));` },
  "code-reuseaddr": {
    pre: `static int reuse;
static int m_socket(int a, int b, int c) { (void)a; (void)b; (void)c; return 3; }
static int m_setsockopt(int s, int level, int name, const void *v, socklen_t n) { (void)s; (void)n; if (level == SOL_SOCKET && name == SO_REUSEADDR && *(const int *)v) reuse = 1; return 0; }
static int m_bind(int s, const void *a, socklen_t n) { (void)s; (void)a; (void)n; if (reuse) return 0; errno = EADDRINUSE; return -1; }
static int m_listen(int s, int b) { (void)s; (void)b; return 0; }
#define socket(a, b, c) m_socket(a, b, c)
#define setsockopt m_setsockopt
#define bind m_bind
#define listen m_listen
`,
    main: `struct sockaddr_in a = {0}; CHECK(listener(&a) == 3);`,
  },
  "code-eintr": {
    pre: `static ssize_t m_read(int fd, void *b, size_t cap) { (void)fd; (void)cap; SPIN(); if (calls < 3) { errno = EINTR; return -1; } memcpy(b, "hi", 2); return 2; }
#define read m_read
`,
    main: `char b[8]; CHECK(read_some(1, b, sizeof b) == 2);`,
  },
  "code-accept-exit": {
    pre: `static int handled;
static int m_accept(int l, void *a, void *n) { (void)l; (void)a; (void)n; SPIN(); if (calls == 2) { errno = ECONNABORTED; return -1; } if (calls == 4) { errno = EBADF; return -1; } return 10 + calls; }
static void handle(int c) { (void)c; handled++; }
static int m_close(int c) { (void)c; return 0; }
#define accept m_accept
#define close m_close
`,
    main: `serve(3); CHECK(handled == 2);`,
    fix: { 4: "{ if (errno == EINTR || errno == ECONNABORTED) continue; break; }" },
  },
  "code-content-length": {
    pre: STREAM,
    // then more than the stream holds (must fail, not spin) and a failing read
    main: `char b[64] = {0}; CHECK(read_body(1, b, 8) == 0); CHECK(!memcmp(b, "hello, w", 8) && in_at == 8 && b[8] == 0); CHECK(read_body(1, b, 20) == -1); CHECK(read_body(-1, b, 4) == -1);`,
  },
  "code-chunk-size": {
    pre: "",
    main: `CHECK(chunk_size("1a") == 26); CHECK(chunk_size("0") == 0); CHECK(chunk_size("zz") == -1);`,
    fix: { 3: "long n = strtol(line, &end, 16);" },
  },
  "code-backoff": {
    pre: `static int bounds[8], draws, slept[8], sleeps;
static int rand_below(int n) { bounds[draws++] = n; return n / 3; }
static int try_request(void) { return -1; }
static void sleep_ms(int ms) { slept[sleeps++] = ms; }
`,
    main: `CHECK(call_with_retry(100) == -1); CHECK(sleeps == 5 && draws == 5); for (int k = 0; k < 5; k++) CHECK(bounds[k] == (100 << k) + 1 && slept[k] == bounds[k] / 3);`,
  },
  "code-limiter-race": {
    // A simulated scheduler: a second request arrives between the first one's
    // two uses of tokens, and runs then unless the mutex is held.
    pre: `int allow(void);
static int token_count = 1, held, touches, waiting, other;
static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static int *touch(void) { if (++touches == 2) { if (held) waiting = 1; else other = allow(); } return &token_count; }
static int m_lock(pthread_mutex_t *m) { (void)m; CHECK(!held); held = 1; return 0; }
static int m_unlock(pthread_mutex_t *m) { (void)m; held = 0; return 0; }
#define pthread_mutex_lock m_lock
#define pthread_mutex_unlock m_unlock
#define tokens (*touch())
`,
    main: `int first = allow(); if (waiting) other = allow(); CHECK(first + other == 1 && token_count == 0);`,
    fix: {
      1: "pthread_mutex_lock(&lock); if (tokens <= 0) { pthread_mutex_unlock(&lock); return 0; } if (0)",
      3: "tokens--; pthread_mutex_unlock(&lock);",
    },
  },
  "code-half-close": {
    pre: `static int sent_fin, can_read = 1, open_fd = 1, replied;
static ssize_t m_write(int fd, const void *b, size_t n) { (void)fd; (void)b; return (ssize_t)n; }
static int m_shutdown(int fd, int how) { (void)fd; if (how != SHUT_RD) sent_fin = 1; if (how != SHUT_WR) can_read = 0; return 0; }
static int m_close(int fd) { (void)fd; open_fd = 0; return 0; }
static ssize_t m_read(int fd, void *b, size_t cap) { (void)fd; (void)cap; SPIN(); if (!open_fd) { errno = EBADF; return -1; } if (!can_read) return 0; CHECK(sent_fin); if (replied == 2) return 0; memcpy(b, replied++ ? "K" : "O", 1); return 1; }
#define write m_write
#define shutdown m_shutdown
#define close m_close
#define read m_read
`,
    main: `char o[16] = {0}; CHECK(ask(1, o, sizeof o) == 2 && !strcmp(o, "OK"));`,
  },
};

const dir = mkdtempSync(join(tmpdir(), "pc-code-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
let n = 0;

/** Compiles and runs one program; true if it compiles cleanly enough and exits 0. */
function passes(h: Harness, lines: readonly string[]): boolean {
  const file = join(dir, `p${n++}`);
  writeFileSync(`${file}.c`, `${HEAD}${h.pre}${lines.join("\n")}\nint main(void) { ${h.main} return 0; }\n`);
  execFileSync("gcc", ["-std=gnu11", "-w", "-o", file, `${file}.c`], { stdio: "pipe" });
  try {
    execFileSync(file, { timeout: 5000, stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

const fillIn = (lines: readonly string[], texts: readonly string[]) => lines.map((l) => fillParts(l).map((p) => (typeof p === "string" ? p : texts[p.blank])).join(""));

describe("socket code reading", () => {
  it("has ten snippets, each with a harness, gradeable and short enough for a phone", () => {
    expect(CODE_QUESTIONS).toHaveLength(10);
    expect(new Set(CODE_QUESTIONS.map((q) => q.id)).size).toBe(10);
    expect(Object.keys(HARNESS).sort()).toEqual(CODE_QUESTIONS.map((q) => q.id).sort());
    for (const q of CODE_QUESTIONS) {
      expect(grade(q, correctResponse(q))).toBe(true);
      for (const line of q.lines) expect(line.length, line).toBeLessThanOrEqual(50);
    }
  });

  it("rejects wrong responses", () => {
    for (const q of CODE_QUESTIONS) {
      if (q.kind === "bugspot") {
        expect(grade(q, { kind: "bugspot", lines: [] })).toBe(false);
        expect(grade(q, { kind: "bugspot", lines: [...q.answers, 0] })).toBe(false);
      } else {
        expect(grade(q, { kind: "fill", choices: q.blanks.map(() => null) })).toBe(false);
        expect(fillParts(q.lines.join("\n")).filter((p) => typeof p !== "string")).toHaveLength(q.blanks.length);
      }
    }
  });

  for (const q of CODE_QUESTIONS) {
    const h = HARNESS[q.id];
    if (q.kind === "bugspot") {
      it(`${q.id}: the shown code fails and fixing the keyed lines passes`, () => {
        expect(Object.keys(h.fix!).map(Number)).toEqual(q.answers);
        expect(passes(h, q.lines)).toBe(false);
        expect(passes(h, q.lines.map((l, i) => h.fix![i] ?? l))).toBe(true);
      }, 60_000);
    } else {
      it(`${q.id}: only the keyed options work`, () => {
        const right = q.blanks.map((b) => b.options[b.answer]);
        expect(passes(h, fillIn(q.lines, right))).toBe(true);
        q.blanks.forEach((b, i) =>
          b.options.forEach((option, j) => {
            if (j !== b.answer) expect(passes(h, fillIn(q.lines, right.map((t, k) => (k === i ? option : t)))), `blank ${i + 1}: ${option}`).toBe(false);
          }),
        );
      }, 60_000);
    }
  }
});
