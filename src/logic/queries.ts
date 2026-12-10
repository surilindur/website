import type * as RDF from "@rdfjs/types";
import type { QueryResult, WorkerMessage } from "@/logic/types";
import { getProjectedVariables, recordToBindings } from "@/logic/helpers";
import QueryWorker from "@/logic/worker?worker";

async function executeQueryWithWorker(
  endpoint: string,
  query: string,
  signal: AbortSignal,
): Promise<QueryResult> {
  return new Promise<QueryResult>((resolve, reject) => {
    // The start time needs to be recorded before anything else,
    // because worker instantiation may also take some time.
    const startTime = performance.now();

    const worker = new QueryWorker();

    let resultType: QueryResult["type"] = "void";
    let resultQuads: RDF.Quad[] | undefined;
    let resultBindings: RDF.Bindings[] | undefined;
    let resultBoolean: boolean | undefined;

    // A worker only ever terminates after the promise settles, so every exit path
    // must remove its listeners and terminate the worker to avoid leaking them.
    const settle = (fn: () => void): void => {
      signal.removeEventListener("abort", onAbort);
      worker.removeEventListener("error", onError);
      worker.removeEventListener("messageerror", onMessageError);
      worker.removeEventListener("message", onMessage);
      worker.terminate();
      fn();
    };

    // The result type is discriminated by its payload fields, so the union is built
    // per branch instead of spread, keeping each result properly narrowed.
    const done = (
      result:
        | { type: "void" }
        | { type: "bindings"; bindings: RDF.Bindings[]; variables: RDF.Variable[] }
        | { type: "boolean"; value: boolean }
        | { type: "quads"; quads: RDF.Quad[] },
    ): void => {
      settle(() =>
        resolve(
          result.type === "void"
            ? { duration: performance.now() - startTime, type: "void" }
            : ({ duration: performance.now() - startTime, ...result } as QueryResult),
        ),
      );
    };

    function onAbort(): void {
      settle(() => reject(new Error("Query terminated")));
    }

    function onError(ev: ErrorEvent): void {
      settle(() => reject(ev.error ?? new Error("Worker error")));
    }

    function onMessageError(ev: MessageEvent<unknown>): void {
      settle(() => reject(new Error(`worker message failed: ${String(ev.data)}`)));
    }

    signal.addEventListener("abort", onAbort);
    worker.addEventListener("error", onError);
    worker.addEventListener("messageerror", onMessageError);

    function onMessage(ev: MessageEvent): void {
      const data: WorkerMessage = ev.data;
      switch (data.type) {
        case "type":
          resultType = data.value;
          break;
        case "bindings": {
          const bindings = recordToBindings(data.bindings);
          if (resultBindings !== undefined) {
            resultBindings.push(bindings);
          } else {
            resultBindings = [bindings];
          }
          break;
        }
        case "boolean":
          resultBoolean = data.value;
          break;
        case "quad":
          if (resultQuads !== undefined) {
            resultQuads.push(data.quad);
          } else {
            resultQuads = [data.quad];
          }
          break;
        case "end":
          switch (resultType) {
            case "void":
              done({ type: "void" });
              break;
            case "bindings":
              done({
                type: "bindings",
                bindings: resultBindings ?? [],
                variables: getProjectedVariables(query),
              });
              break;
            case "boolean":
              done({ type: "boolean", value: resultBoolean as boolean });
              break;
            case "quads":
              done({ type: "quads", quads: resultQuads ?? [] });
              break;
          }
          break;
        case "error":
          settle(() => reject(new Error(data.message ?? "query failed")));
          break;
        default:
          settle(() => reject(new Error(`Invalid event type ${String(data.type)}`)));
      }
    }

    worker.addEventListener("message", onMessage);

    if (signal.aborted) {
      // The request never reaches the worker, so no listener is left behind.
      signal.removeEventListener("abort", onAbort);
      worker.terminate();
      reject(new Error("Terminated before execution started"));
    } else {
      const message: WorkerMessage = { type: "query", query, endpoint };
      worker.postMessage(message);
    }
  });
}

export { executeQueryWithWorker };
