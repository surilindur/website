import { type IBindings, SparqlEndpointFetcher } from "fetch-sparql-endpoint";
import type { WorkerMessage } from "./types";
import { endpointFetcherOptions } from "./helpers";

const sparqlEndpointFetcher = new SparqlEndpointFetcher(endpointFetcherOptions);

function toErrorMessage(error: unknown): WorkerMessage {
  if (error instanceof Error) {
    return { type: "error", name: error.name, message: error.message };
  }
  return { type: "error", message: String(error) };
}

async function executeQuery(endpoint: string, query: string): Promise<void> {
  const queryType = sparqlEndpointFetcher.getQueryType(query);
  switch (queryType) {
    case "ASK":
      const askMessage: WorkerMessage = { type: "type", value: "boolean" };
      globalThis.postMessage(askMessage);
      const value = await sparqlEndpointFetcher.fetchAsk(endpoint, query);
      const valueMessage: WorkerMessage = { type: "boolean", value };
      globalThis.postMessage(valueMessage);
      break;
    case "CONSTRUCT":
      const constructMessage: WorkerMessage = { type: "type", value: "quads" };
      globalThis.postMessage(constructMessage);
      const quadStream = await sparqlEndpointFetcher.fetchTriples(endpoint, query);
      for await (const quad of quadStream) {
        const quadMessage: WorkerMessage = { type: "quad", quad };
        globalThis.postMessage(quadMessage);
      }
      break;
    case "SELECT":
      const selectMessage: WorkerMessage = { type: "type", value: "bindings" };
      globalThis.postMessage(selectMessage);
      const bindingsStream = (await sparqlEndpointFetcher.fetchBindings(
        endpoint,
        query,
      )) as unknown as AsyncIterable<IBindings>;
      for await (const bindings of bindingsStream) {
        const bindingsMessage: WorkerMessage = {
          type: "bindings",
          bindings,
        };
        globalThis.postMessage(bindingsMessage);
      }
      break;
    case "UNKNOWN":
      const voidMessage: WorkerMessage = { type: "type", value: "void" };
      globalThis.postMessage(voidMessage);
      await sparqlEndpointFetcher.fetchUpdate(endpoint, query);
      break;
  }
}

globalThis.addEventListener("message", (ev: MessageEvent<WorkerMessage>) => {
  if (ev.data.type === "query") {
    executeQuery(ev.data.endpoint, ev.data.query)
      .then(() => {
        const endMessage: WorkerMessage = { type: "end" };
        globalThis.postMessage(endMessage);
      })
      .catch((ex: unknown) => {
        if (ex instanceof Error && ex.name === "AbortError") return;

        globalThis.postMessage(toErrorMessage(ex));
      });
  } else {
    const typeMessage: WorkerMessage = {
      type: "error",
      message: `Invalid message type ${ev.data.type}`,
    };
    globalThis.postMessage(typeMessage);
  }
});
