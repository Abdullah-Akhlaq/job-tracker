"use client";

import { useState, type FormEvent } from "react";
import { api, messageOf } from "@/lib/client";
import { needsFollowUp, STATUSES, type Application, type Status } from "@/lib/types";
import { Details } from "./Details";
import { Modal } from "./Modal";

const LABELS: Record<Status, string> = {
  saved: "Saved",
  applied: "Applied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
};

type View = { name: "new" } | { name: "cv" } | { name: "details"; id: number } | null;

export function Board({ initialApps, initialCv, demo }: { initialApps: Application[]; initialCv: string; demo: boolean }) {
  const [apps, setApps] = useState(initialApps);
  const [cv, setCv] = useState(initialCv);
  const [view, setView] = useState<View>(null);
  const [error, setError] = useState("");

  const replace = (next: Application) => setApps((all) => all.map((app) => (app.id === next.id ? next : app)));
  const selected = view?.name === "details" ? apps.find((app) => app.id === view.id) : undefined;
  const dueCount = apps.filter((app) => needsFollowUp(app)).length;

  async function move(id: number, status: Status) {
    setError("");
    try {
      replace(await (await api(`/api/applications/${id}`, "PATCH", { status })).json());
    } catch (cause) {
      setError(messageOf(cause));
    }
  }

  return (
    <main className="mx-auto max-w-[96rem] px-4 py-6 sm:px-8 sm:py-9">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Job Tracker</h1>
          <p className="mt-1 text-muted">
            {apps.length === 1 ? "1 application" : `${apps.length} applications`}
            {dueCount > 0 && `, ${dueCount} to follow up`}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn" onClick={() => setView({ name: "cv" })}>
            {cv ? "Edit CV" : "Add CV"}
          </button>
          <button type="button" className="btn-main" onClick={() => setView({ name: "new" })}>
            Add job
          </button>
        </div>
      </header>

      {demo && (
        <p className="mb-5 rounded-md border border-line bg-surface px-4 py-3 text-sm">
          Demo mode is on. AI results are samples, not real analysis.
        </p>
      )}
      {error && (
        <p role="alert" className="mb-5 rounded-md bg-alert-soft px-4 py-3 text-sm text-alert">
          {error}
        </p>
      )}

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-5 lg:gap-4">
        {STATUSES.map((status) => {
          const column = apps.filter((app) => app.status === status);
          return (
            <section key={status} aria-labelledby={`column-${status}`} className="min-w-0">
              <h2 id={`column-${status}`} className="flex justify-between border-b-2 border-ink pb-2 font-semibold">
                {LABELS[status]}
                <span className="font-normal text-muted tabular-nums">{column.length}</span>
              </h2>
              {column.length === 0 && (
                <p className="py-4 text-sm text-muted">
                  {status === "saved" ? "Add a job you want to apply for." : "Nothing here yet."}
                </p>
              )}
              <ul className="mt-3 space-y-3">
                {column.map((app) => (
                  <li key={app.id} className="rounded-lg bg-surface p-3">
                    <button
                      type="button"
                      className="block w-full text-left break-words"
                      onClick={() => setView({ name: "details", id: app.id })}
                    >
                      <span className="block font-semibold">{app.role}</span>
                      <span className="block text-sm text-muted">{app.company}</span>
                    </button>
                    {needsFollowUp(app) && (
                      <p className="mt-2 inline-block rounded bg-alert-soft px-2 py-0.5 text-sm text-alert">
                        Follow up
                      </p>
                    )}
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <select
                        aria-label={`Status of ${app.role} at ${app.company}`}
                        value={app.status}
                        onChange={(event) => move(app.id, event.target.value as Status)}
                        className="rounded-md border border-line bg-surface px-2 py-1.5 text-sm"
                      >
                        {STATUSES.map((value) => (
                          <option key={value} value={value}>
                            {LABELS[value]}
                          </option>
                        ))}
                      </select>
                      {app.match && <span className="text-sm tabular-nums">{app.match.score}% match</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {view?.name === "new" && (
        <NewJob
          onClose={() => setView(null)}
          onCreated={(app) => {
            setApps((all) => [app, ...all]);
            setView({ name: "details", id: app.id });
          }}
        />
      )}
      {view?.name === "cv" && (
        <CvEditor
          cv={cv}
          onClose={() => setView(null)}
          onSaved={(text) => {
            setCv(text);
            setView(null);
          }}
        />
      )}
      {selected && (
        <Details
          key={selected.id}
          app={selected}
          hasCv={cv.trim() !== ""}
          onChange={replace}
          onClose={() => setView(null)}
          onDeleted={() => {
            setApps((all) => all.filter((app) => app.id !== selected.id));
            setView(null);
          }}
        />
      )}
    </main>
  );
}

function NewJob({ onClose, onCreated }: { onClose: () => void; onCreated: (app: Application) => void }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const values = Object.fromEntries(new FormData(event.currentTarget));
      onCreated(await (await api("/api/applications", "POST", values)).json());
    } catch (cause) {
      setError(messageOf(cause));
      setSaving(false);
    }
  }

  return (
    <Modal title="Add job" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-sm font-medium">
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Role
            <input name="role" required maxLength={200} className="field" />
          </label>
          <label>
            Company
            <input name="company" required maxLength={200} className="field" />
          </label>
        </div>
        <label className="block">
          Link to the job (optional)
          <input name="url" type="url" placeholder="https://" className="field" />
        </label>
        <label className="block">
          Job description
          <textarea name="description" rows={9} maxLength={50000} className="field" />
        </label>
        {error && <p role="alert" className="text-alert">{error}</p>}
        <button className="btn-main" disabled={saving}>
          {saving ? "Saving…" : "Save job"}
        </button>
      </form>
    </Modal>
  );
}

function CvEditor({ cv, onClose, onSaved }: { cv: string; onClose: () => void; onSaved: (text: string) => void }) {
  const [text, setText] = useState(cv);
  const [error, setError] = useState("");

  async function save() {
    setError("");
    try {
      await api("/api/cv", "PUT", { text });
      onSaved(text);
    } catch (cause) {
      setError(messageOf(cause));
    }
  }

  return (
    <Modal title="Your CV" onClose={onClose}>
      <label className="block text-sm font-medium">
        Paste your CV as text. It is stored on this computer and sent to Claude when you use the AI features.
        <textarea value={text} onChange={(event) => setText(event.target.value)} rows={16} maxLength={50000} className="field" />
      </label>
      {error && <p role="alert" className="mt-3 text-sm text-alert">{error}</p>}
      <button type="button" className="btn-main mt-4" onClick={save}>
        Save CV
      </button>
    </Modal>
  );
}
