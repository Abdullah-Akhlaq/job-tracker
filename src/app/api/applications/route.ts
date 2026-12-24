import { createApplication } from "@/lib/db";
import { readBody } from "@/lib/http";
import { newApplicationSchema } from "@/lib/types";

export async function POST(request: Request) {
  const body = await readBody(request, newApplicationSchema);
  if ("error" in body) return body.error;
  return Response.json(createApplication(body.data), { status: 201 });
}
