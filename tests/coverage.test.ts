import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { COVERAGE, renderCoverage, rowStats, unresolved } from "@/content/coverage";

const DOC = path.join(process.cwd(), "docs", "COVERAGE.md");

describe("coverage matrix", () => {
  it("only names lessons, question prefixes and generators that exist", () => {
    for (const s of COVERAGE) for (const r of s.rows) expect(unresolved(r), r.topic).toEqual([]);
  });

  it("has no repeated topic and gives every row some content", () => {
    const topics = COVERAGE.flatMap((s) => s.rows.map((r) => r.topic));
    expect(new Set(topics).size).toBe(topics.length);
    for (const s of COVERAGE) for (const r of s.rows) expect(rowStats(r).questions + rowStats(r).gens + rowStats(r).lessons, r.topic).toBeGreaterThan(0);
  });

  it("explains every row with fewer than two hand-written questions with a gap that names the box that closes it", () => {
    for (const s of COVERAGE) for (const r of s.rows) {
      if (rowStats(r).questions < 2) expect(r.gap, `needs a gap: ${r.topic}`).toMatch(/box 7\.\d/);
    }
  });

  it("keeps docs/COVERAGE.md up to date", () => {
    const text = renderCoverage();
    if (process.env.UPDATE_COVERAGE) fs.writeFileSync(DOC, text);
    expect(fs.readFileSync(DOC, "utf8").replace(/\r\n/g, "\n")).toBe(text);
  });
});
