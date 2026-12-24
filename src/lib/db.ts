import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Application, ApplicationUpdate, Match, NewApplication, Status } from "./types.ts";

interface Row {
  id: number;
  company: string;
  role: string;
  url: string;
  description: string;
  status: Status;
  notes: string;
  cover_letter: string;
  match_json: string | null;
  created_at: string;
  applied_at: string | null;
}

// Survives hot reloads in development, so only one connection is ever open.
const store = globalThis as unknown as { jobTrackerDb?: DatabaseSync };

function db(): DatabaseSync {
  if (store.jobTrackerDb) return store.jobTrackerDb;
  const file = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "tracker.db");
  if (file !== ":memory:") mkdirSync(path.dirname(file), { recursive: true });
  const database = new DatabaseSync(file);
  database.exec(`
    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company TEXT NOT NULL,
      role TEXT NOT NULL,
      url TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'saved',
      notes TEXT NOT NULL DEFAULT '',
      cover_letter TEXT NOT NULL DEFAULT '',
      match_json TEXT,
      created_at TEXT NOT NULL,
      applied_at TEXT
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);
  store.jobTrackerDb = database;
  return database;
}

function toApplication(row: Row): Application {
  return {
    id: row.id,
    company: row.company,
    role: row.role,
    url: row.url,
    description: row.description,
    status: row.status,
    notes: row.notes,
    coverLetter: row.cover_letter,
    match: row.match_json ? (JSON.parse(row.match_json) as Match) : null,
    createdAt: row.created_at,
    appliedAt: row.applied_at,
  };
}

export function listApplications(): Application[] {
  const rows = db().prepare("SELECT * FROM applications ORDER BY id DESC").all();
  return (rows as unknown as Row[]).map(toApplication);
}

export function getApplication(id: number): Application | null {
  const row = db().prepare("SELECT * FROM applications WHERE id = ?").get(id);
  return row ? toApplication(row as unknown as Row) : null;
}

export function createApplication(input: NewApplication): Application {
  const result = db()
    .prepare("INSERT INTO applications (company, role, url, description, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(input.company, input.role, input.url, input.description, new Date().toISOString());
  return getApplication(Number(result.lastInsertRowid))!;
}

export function updateApplication(id: number, change: ApplicationUpdate): Application | null {
  const current = getApplication(id);
  if (!current) return null;
  const next = { ...current, ...change };
  // The first move out of "saved" into an active stage is the day it was sent.
  if (!next.appliedAt && change.status && change.status !== "saved") {
    next.appliedAt = new Date().toISOString();
  }
  // A new job description makes the old match result meaningless.
  if (change.description !== undefined && change.description !== current.description) {
    next.match = null;
  }
  db()
    .prepare(
      `UPDATE applications
       SET status = ?, notes = ?, description = ?, cover_letter = ?, match_json = ?, applied_at = ?
       WHERE id = ?`,
    )
    .run(
      next.status,
      next.notes,
      next.description,
      next.coverLetter,
      next.match ? JSON.stringify(next.match) : null,
      next.appliedAt,
      id,
    );
  return getApplication(id);
}

export function saveMatch(id: number, match: Match): Application | null {
  db().prepare("UPDATE applications SET match_json = ? WHERE id = ?").run(JSON.stringify(match), id);
  return getApplication(id);
}

export function deleteApplication(id: number): boolean {
  return db().prepare("DELETE FROM applications WHERE id = ?").run(id).changes > 0;
}

export function getCv(): string {
  const row = db().prepare("SELECT value FROM settings WHERE key = 'cv'").get() as { value: string } | undefined;
  return row?.value ?? "";
}

export function saveCv(text: string): void {
  db()
    .prepare("INSERT INTO settings (key, value) VALUES ('cv', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(text);
}
