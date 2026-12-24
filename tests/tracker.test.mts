import assert from "node:assert/strict";
import { test } from "node:test";

process.env.DATABASE_PATH = ":memory:";
const db = await import("../src/lib/db.ts");
const { needsFollowUp, newApplicationSchema } = await import("../src/lib/types.ts");

const job = { company: "Example GmbH", role: "Working Student", url: "", description: "React" };
const match = { score: 80, summary: "", germanRequired: "B1", strengths: [], gaps: [] };

test("the applied date is set once, on the first move out of saved", () => {
  const app = db.createApplication(job);
  assert.equal(app.appliedAt, null);
  const applied = db.updateApplication(app.id, { status: "applied" })!;
  assert.ok(applied.appliedAt);
  assert.equal(db.updateApplication(app.id, { status: "interview" })!.appliedAt, applied.appliedAt);
});

test("changing the description clears the match, changing notes does not", () => {
  const app = db.createApplication(job);
  db.saveMatch(app.id, match);
  assert.equal(db.updateApplication(app.id, { notes: "Call Monday" })!.match?.score, 80);
  assert.equal(db.updateApplication(app.id, { description: "Python" })!.match, null);
});

test("missing applications are reported, not created", () => {
  assert.equal(db.updateApplication(9999, { notes: "x" }), null);
  assert.equal(db.deleteApplication(9999), false);
});

test("follow-up is due after 14 days, only while still applied", () => {
  const now = new Date("2027-01-20T12:00:00Z");
  const appliedAt = "2027-01-06T12:00:00Z";
  assert.equal(needsFollowUp({ status: "applied", appliedAt }, now), true);
  assert.equal(needsFollowUp({ status: "applied", appliedAt: "2027-01-07T12:00:00Z" }, now), false);
  assert.equal(needsFollowUp({ status: "interview", appliedAt }, now), false);
});

test("job links must be http or https", () => {
  assert.equal(newApplicationSchema.safeParse({ ...job, url: "javascript:alert(1)" }).success, false);
  assert.equal(newApplicationSchema.safeParse({ ...job, url: "https://example.com/job" }).success, true);
});

test("saving the CV twice keeps the newest text", () => {
  db.saveCv("one");
  db.saveCv("two");
  assert.equal(db.getCv(), "two");
});
