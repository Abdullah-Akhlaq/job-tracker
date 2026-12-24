import { deleteApplication, updateApplication } from "@/lib/db";
import { fail, readBody, readId, type IdContext } from "@/lib/http";
import { updateApplicationSchema } from "@/lib/types";

export async function PATCH(request: Request, context: IdContext) {
  const id = await readId(context);
  const body = await readBody(request, updateApplicationSchema);
  if ("error" in body) return body.error;
  const updated = Number.isInteger(id) ? updateApplication(id, body.data) : null;
  return updated ? Response.json(updated) : fail("Application not found", 404);
}

export async function DELETE(_request: Request, context: IdContext) {
  const id = await readId(context);
  const deleted = Number.isInteger(id) && deleteApplication(id);
  return deleted ? new Response(null, { status: 204 }) : fail("Application not found", 404);
}
