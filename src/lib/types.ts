import { z } from "zod";

export const STATUSES = ["saved", "applied", "interview", "offer", "rejected"] as const;
export type Status = (typeof STATUSES)[number];

export const FOLLOW_UP_AFTER_DAYS = 14;

export const matchSchema = z.object({
  score: z.number().describe("How well the CV fits the job, 0 to 100"),
  summary: z.string().describe("Two plain sentences on the overall fit"),
  germanRequired: z.string().describe("German level the job asks for, e.g. 'B2', or 'Not mentioned'"),
  strengths: z.array(
    z.object({
      requirement: z.string(),
      evidence: z.string().describe("Where the CV shows this"),
    }),
  ),
  gaps: z.array(
    z.object({
      requirement: z.string(),
      suggestion: z.string().describe("An honest way to address the gap"),
    }),
  ),
});
export type Match = z.infer<typeof matchSchema>;

const jobUrl = z.union([
  z.literal(""),
  z.url({ protocol: /^https?$/, error: "Enter a full link starting with https://" }),
]);

export const newApplicationSchema = z.object({
  company: z.string().trim().min(1, "Company is required").max(200),
  role: z.string().trim().min(1, "Role is required").max(200),
  url: jobUrl.default(""),
  description: z.string().max(50_000).default(""),
});
export type NewApplication = z.infer<typeof newApplicationSchema>;

export const updateApplicationSchema = z
  .object({
    status: z.enum(STATUSES),
    notes: z.string().max(20_000),
    description: z.string().max(50_000),
    coverLetter: z.string().max(20_000),
  })
  .partial();
export type ApplicationUpdate = z.infer<typeof updateApplicationSchema>;

export interface Application extends NewApplication {
  id: number;
  status: Status;
  notes: string;
  coverLetter: string;
  match: Match | null;
  createdAt: string;
  appliedAt: string | null;
}

/** An application needs a nudge when it was sent two weeks ago and is still unanswered. */
export function needsFollowUp(app: Pick<Application, "status" | "appliedAt">, now = new Date()): boolean {
  if (app.status !== "applied" || !app.appliedAt) return false;
  const days = (now.getTime() - new Date(app.appliedAt).getTime()) / 86_400_000;
  return days >= FOLLOW_UP_AFTER_DAYS;
}
