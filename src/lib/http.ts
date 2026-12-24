import type { z } from "zod";
import { getApplication, getCv } from "./db";
import type { Application } from "./types";

export type IdContext = { params: Promise<{ id: string }> };

export const fail = (message: string, status: number) => Response.json({ error: message }, { status });

export async function readBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<{ data: T } | { error: Response }> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (parsed.success) return { data: parsed.data };
  return { error: fail(parsed.error.issues[0].message, 400) };
}

export async function readId({ params }: IdContext): Promise<number> {
  return Number((await params).id);
}

/** Loads everything an AI route needs, or explains what is missing. */
export async function loadAiInput(
  context: IdContext,
): Promise<{ app: Application; cv: string } | { error: Response }> {
  const id = await readId(context);
  const app = Number.isInteger(id) ? getApplication(id) : null;
  if (!app) return { error: fail("Application not found", 404) };
  if (!app.description.trim()) return { error: fail("Add the job description first.", 400) };
  const cv = getCv();
  if (!cv.trim()) return { error: fail("Add your CV first.", 400) };
  return { app, cv };
}
