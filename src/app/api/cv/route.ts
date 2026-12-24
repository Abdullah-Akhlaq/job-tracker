import { z } from "zod";
import { saveCv } from "@/lib/db";
import { readBody } from "@/lib/http";

export async function PUT(request: Request) {
  const body = await readBody(request, z.object({ text: z.string().max(50_000) }));
  if ("error" in body) return body.error;
  saveCv(body.data.text);
  return new Response(null, { status: 204 });
}
