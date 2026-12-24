"use client";

import { useEffect, useRef, useState } from "react";
import { api, messageOf } from "@/lib/client";
import type { Application } from "@/lib/types";
import { Modal } from "./Modal";

interface Props {
  app: Application;
  hasCv: boolean;
  onChange: (app: Application) => void;
  onClose: () => void;
  onDeleted: () => void;
}

export function Details({ app, hasCv, onChange, onClose, onDeleted }: Props) {
  const [description, setDescription] = useState(app.description);
  const [notes, setNotes] = useState(app.notes);
  const [letter, setLetter] = useState(app.coverLetter);
  const [busy, setBusy] = useState<"match" | "letter" | "save" | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const writing = useRef<AbortController | null>(null);

  // Closing the window stops a letter that is still being written.
  useEffect(() => () => writing.current?.abort(), []);

  const path = `/api/applications/${app.id}`;
  const dirty = description !== app.description || notes !== app.notes || letter !== app.coverLetter;
  const missing = !hasCv ? "Add your CV to use the AI features." : !description.trim() ? "Add the job description to use the AI features." : "";

  async function persist() {
    const saved: Application = await (
      await api(path, "PATCH", { description, notes, coverLetter: letter })
    ).json();
    onChange(saved);
    return saved;
  }

  async function run(kind: "match" | "letter" | "save", task: () => Promise<string>) {
    setBusy(kind);
    setMessage(null);
    try {
      const text = await task();
      if (text) setMessage({ text, error: false });
    } catch (cause) {
      setMessage({ text: messageOf(cause), error: true });
    } finally {
      setBusy(null);
    }
  }

  const save = () =>
    run("save", async () => {
      await persist();
      return "Saved.";
    });

  const match = () =>
    run("match", async () => {
      if (dirty) await persist();
      onChange(await (await api(`${path}/match`, "POST")).json());
      return "";
    });

  const writeLetter = () =>
    run("letter", async () => {
      const saved = dirty ? await persist() : app;
      const previous = saved.coverLetter;
      const abort = new AbortController();
      writing.current = abort;
      try {
        const response = await fetch(`${path}/cover-letter`, { method: "POST", signal: abort.signal });
        if (!response.ok || !response.body) {
          throw new Error((await response.json().catch(() => null))?.error ?? "Could not write the letter. Try again.");
        }
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        let text = "";
        for (let part = await reader.read(); !part.done; part = await reader.read()) {
          text += part.value;
          setLetter(text);
        }
        setLetter(text.trim());
        onChange({ ...saved, coverLetter: text.trim() });
        return "Letter drafted. Check every fact before you send it.";
      } catch (cause) {
        if (abort.signal.aborted) return "";
        setLetter(previous);
        throw cause instanceof TypeError ? new Error("The letter was interrupted. Try again.") : cause;
      }
    });

  const copyLetter = () =>
    run("save", async () => {
      await navigator.clipboard.writeText(letter);
      return "Letter copied.";
    });

  const remove = () =>
    run("save", async () => {
      await api(path, "DELETE");
      onDeleted();
      return "";
    });

  function close() {
    if (busy !== "letter" && dirty && !window.confirm("Close without saving your changes?")) return;
    onClose();
  }

  return (
    <Modal title={`${app.role}, ${app.company}`} onClose={close}>
      <div className="space-y-6">
        {app.url && (
          <a href={app.url} target="_blank" rel="noreferrer" className="text-sm text-action underline">
            Open job posting
          </a>
        )}

        <label className="block text-sm font-medium">
          Job description
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={6} maxLength={50000} className="field" />
        </label>

        <section>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">CV match</h3>
            <button type="button" className="btn" disabled={busy !== null || missing !== ""} onClick={match}>
              {busy === "match" ? "Comparing…" : app.match ? "Compare again" : "Compare with CV"}
            </button>
          </div>
          {missing && <p className="mt-2 text-sm text-muted">{missing}</p>}
          {app.match && (
            <div className="mt-3 text-sm leading-relaxed">
              <p>
                <strong className="mr-2 text-2xl font-semibold tabular-nums">{app.match.score}%</strong>
                {app.match.summary}
              </p>
              <p className="mt-2">German required: {app.match.germanRequired}</p>
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                <Points title="Strengths" items={app.match.strengths.map((s) => [s.requirement, s.evidence])} />
                <Points title="Gaps" items={app.match.gaps.map((g) => [g.requirement, g.suggestion])} />
              </div>
            </div>
          )}
        </section>

        <section>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 id="letter-title" className="text-lg font-semibold">Cover letter</h3>
            <div className="flex gap-2">
              {letter && (
                <button type="button" className="btn" disabled={busy !== null} onClick={copyLetter}>
                  Copy
                </button>
              )}
              <button type="button" className="btn" disabled={busy !== null || missing !== ""} onClick={writeLetter}>
                {busy === "letter" ? "Writing…" : letter ? "Write a new draft" : "Draft letter"}
              </button>
            </div>
          </div>
          <textarea
            aria-labelledby="letter-title"
            value={letter}
            readOnly={busy === "letter"}
            onChange={(event) => setLetter(event.target.value)}
            rows={letter ? 14 : 3}
            maxLength={20000}
            className="field leading-relaxed"
          />
        </section>

        <label className="block text-sm font-medium">
          Notes
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} maxLength={20000} className="field" />
        </label>

        <p role={message?.error ? "alert" : "status"} className={`text-sm ${message?.error ? "text-alert" : ""}`}>
          {message?.text}
        </p>

        <div className="flex flex-wrap justify-between gap-3">
          <button type="button" className="btn-main" disabled={busy !== null || !dirty} onClick={save}>
            Save changes
          </button>
          {confirmDelete ? (
            <span className="flex gap-2">
              <button type="button" className="btn" onClick={() => setConfirmDelete(false)}>
                Keep it
              </button>
              <button type="button" className="btn text-alert" disabled={busy !== null} onClick={remove}>
                Delete for good
              </button>
            </span>
          ) : (
            <button type="button" className="btn text-alert" onClick={() => setConfirmDelete(true)}>
              Delete job
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

function Points({ title, items }: { title: string; items: [string, string][] }) {
  return (
    <div>
      <h4 className="font-semibold">{title}</h4>
      {items.length === 0 && <p className="mt-2 text-muted">None found.</p>}
      <ul className="mt-2 space-y-2">
        {items.map(([requirement, detail]) => (
          <li key={requirement}>
            <span className="block font-medium">{requirement}</span>
            <span className="text-muted">{detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
