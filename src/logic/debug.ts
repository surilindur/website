import { fetchOkText } from "@/logic/helpers";
import type { QueryDebugMessage, QueryDebugNode } from "@/logic/types";

const defaultAcceptHeader = "application/sparql-results+json,*/*;q=0.9";

/**
 * Opens the debug session on the server-side, and returns the query ID associated with it.
 * @param sparqlDebugger The debugger base URL.
 * @param endpoint The endpoint where the query should ultimately go.
 * @param query The query string.
 * @returns The debug session event source.
 */
async function startDebugSession(
  sparqlDebugger: string,
  endpoint: string,
  query: string,
): Promise<EventSource> {
  const init: RequestInit = {
    method: "POST",
    body: new URLSearchParams({
      endpoint,
      query,
      requestcontext: JSON.stringify({
        endpoint,
        method: "POST",
        acceptHeaderGraph: defaultAcceptHeader,
        acceptHeaderSelect: defaultAcceptHeader,
        acceptHeaderUpdate: defaultAcceptHeader,
        namedGraphs: [],
        defaultGraphs: [],
        args: [],
        headers: {},
        withCredentials: false,
        adjustQueryBeforeRequest: false,
      }),
    }),
  };
  const text = await fetchOkText(
    await fetch(sparqlDebugger, init),
    `Opening debug session at ${sparqlDebugger}`,
  );
  const eventSource = new EventSource(`${sparqlDebugger}/${text}/sse`, {
    withCredentials: false,
  });
  return eventSource;
}

/**
 * Closes the specified debug session at the server-side.
 * @param session The debug session ID to close.
 */
async function stopDebugSession(source: EventSource): Promise<void> {
  source.close();
  const url = new URL(source.url.replace(/(\/sse)$/u, "/delete"));
  await fetchOkText(await fetch(url, { method: "POST" }), `Closing the debug session at ${url}`);
}

function parseDebugMessage(source: EventSource, message: QueryDebugMessage): QueryDebugNode {
  return {
    state: message.state,
    id: message.nodeId,
    endpoint: message.endpoint,
    startTime: message.startTime,
    resultsCount: message.resultsCount ?? undefined,
    duration: (message.endTime ?? Date.now()) - message.startTime,
    requestDownloadUrl: source.url.replace(/\/sse$/u, `/call/${message.nodeId}/request`),
    responseDownloadUrl: source.url.replace(/\/sse$/u, `/call/${message.nodeId}/response`),
  };
}

export { startDebugSession, stopDebugSession, parseDebugMessage };
