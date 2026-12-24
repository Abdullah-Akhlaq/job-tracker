import { streamCoverLetter, toAiError } from "@/lib/ai";
import { updateApplication } from "@/lib/db";
import { fail, loadAiInput, type IdContext } from "@/lib/http";

export async function POST(request: Request, context: IdContext) {
  const input = await loadAiInput(context);
  if ("error" in input) return input.error;

  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort());
  const chunks = streamCoverLetter(input.app, input.cv, abort.signal);

  // Wait for the first words, so that setup errors still get a proper status code.
  let first: IteratorResult<string>;
  try {
    first = await chunks.next();
  } catch (error) {
    return fail(toAiError(error).message, 502);
  }

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let letter = "";
      try {
        for (let chunk = first; !chunk.done; chunk = await chunks.next()) {
          letter += chunk.value;
          controller.enqueue(encoder.encode(chunk.value));
        }
        // Only a finished letter replaces the saved one.
        if (!abort.signal.aborted) updateApplication(input.app.id, { coverLetter: letter.trim() });
        controller.close();
      } catch (error) {
        if (!abort.signal.aborted) controller.error(toAiError(error));
      }
    },
    cancel() {
      abort.abort();
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
