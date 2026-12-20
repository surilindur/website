import { useCallback, useState } from "react";
import { reportAbortableError, toError } from "@/logic/helpers";
import {
  parseDebugMessage,
  startDebugSession as openDebugSession,
  stopDebugSession as closeDebugSession,
} from "@/logic/debug";
import type { QueryDebugMessage, QueryDebugNode, QueryResult } from "@/logic/types";
import { useAbortableAction } from "@/hooks/use-abortable-action";

/** Opens a debug session on the debugger, owning its busy and result state. */
function useDebugSession(onError: (error: Error) => void): {
  startDebugSession: (endpoint: string, query: string, bugger: string) => void;
  stopDebugSession: () => void;
  resetResult: () => void;
  busy: boolean;
  result: (QueryResult & { type: "debug" }) | undefined;
} {
  const run = useAbortableAction();
  const [busy, setBusy] = useState<boolean>(false);
  const [result, setResult] = useState<(QueryResult & { type: "debug" }) | undefined>(undefined);

  const startDebugSession = useCallback(
    (endpoint: string, query: string, bugger: string): void => {
      setBusy(true);
      setResult(undefined);

      const nodes: Record<number, QueryDebugNode> = {};
      let tree: QueryDebugNode | undefined;

      run.start(async (signal) => {
        try {
          const source = await openDebugSession(bugger, endpoint, query);

          if (!signal.aborted) {
            // Close the session, cancelling or erroring any in-flight node.
            const closeSession = (error?: Error): void => {
              if (source.readyState !== EventSource.CLOSED) {
                source.close();
                for (const node of Object.values(nodes)) {
                  if (node.state === "IN_PROGRESS") {
                    node.state = error ? "ERROR" : "CANCELLED";
                  }
                }
                run.stop();
                setBusy(false);
              }
            };
            signal.addEventListener("abort", () => closeSession());

            source.addEventListener("error", (ev) => {
              const debugError = toError(ev);
              debugError.message = "Query debugging failed";
              onError(debugError);
              closeSession();
            });

            source.addEventListener("message", (ev: MessageEvent<string>) => {
              let data: QueryDebugMessage;
              try {
                data = JSON.parse(ev.data) as QueryDebugMessage;
              } catch {
                onError(new Error("Failed to parse debug message"));
                closeSession();
                return;
              }

              switch (data.state) {
                case "CANCELLED":
                  onError(new Error("Debugging cancelled"));
                  closeSession();
                  break;
                case "ERROR": {
                  const debugError = new Error(`Debugging failed with HTTP ${data.httpStatus}`);
                  onError(debugError);
                  closeSession(debugError);
                  break;
                }
                case "IN_PROGRESS":
                case "SUCCESS": {
                  const timeNow = Date.now();
                  for (const node of Object.values(nodes)) {
                    if (node.state === "IN_PROGRESS") {
                      node.duration = timeNow - node.startTime;
                    }
                  }

                  const node = parseDebugMessage(source, data);
                  if (nodes[node.id] !== undefined) {
                    nodes[node.id].duration = node.duration;
                    nodes[node.id].state = node.state;
                    nodes[node.id].resultsCount = node.resultsCount;
                  } else {
                    nodes[node.id] = node;

                    const parent = nodes[data.parentNodeId];
                    if (parent !== undefined) {
                      if (parent.children === undefined) {
                        parent.children = [node];
                      } else {
                        parent.children.push(node);
                      }
                    }
                  }

                  // Set the tree root, or close it once the root node succeeds.
                  if (tree === undefined) {
                    tree = node;
                  } else if (tree.id === node.id && data.state === "SUCCESS") {
                    closeSession();
                  }

                  setResult({ type: "debug", duration: 0, tree });
                  break;
                }
              }
            });
          } else {
            // The run was superseded while the session was pending: abandon it.
            closeDebugSession(source).catch(() => {});
          }
        } catch (ex: unknown) {
          reportAbortableError(ex, signal, onError);
          setBusy(false);
        }
      });
    },
    [onError, run],
  );

  // Clearing the result lets a sibling action hide this hook's outcome.
  const resetResult = useCallback((): void => setResult(undefined), []);

  return { startDebugSession, stopDebugSession: run.stop, resetResult, busy, result };
}

export { useDebugSession };
