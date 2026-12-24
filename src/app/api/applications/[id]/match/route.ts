import { matchCv, toAiError } from "@/lib/ai";
import { saveMatch } from "@/lib/db";
import { fail, loadAiInput, type IdContext } from "@/lib/http";

export async function POST(_request: Request, context: IdContext) {
  const input = await loadAiInput(context);
  if ("error" in input) return input.error;
  try {
    return Response.json(saveMatch(input.app.id, await matchCv(input.app, input.cv)));
  } catch (error) {
    return fail(toAiError(error).message, 502);
  }
}
