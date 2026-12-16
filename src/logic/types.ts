import type * as RDF from "@rdfjs/types";
import type { IBindings } from "fetch-sparql-endpoint";

type ValueWithLabel = { label: string; value: string };

type QueryDebugMessage = {
  queryId: number;
  nodeId: number;
  parentNodeId: number;
  seqId: number;
  startTime: number;
  endTime: number | null;
  endpoint: string;
  serviceCallId: number;
  contentEncoding: string[];
  contentType: string[];
  resultType: string | null;
  httpStatus: number | null;
  state: "IN_PROGRESS" | "SUCCESS" | "ERROR" | "CANCELLED";
  resultsCount: number | null;
};

type QueryDebugNode = {
  id: number;
  endpoint: string;
  duration: number;
  startTime: number;
  resultsCount: number | undefined;
  state: QueryDebugMessage["state"];
  children?: QueryDebugNode[];
  responseDownloadUrl: string;
  requestDownloadUrl: string;
};

type QueryResult = { duration: number } & (
  | { type: "bindings"; bindings: RDF.Bindings[]; variables: RDF.Variable[] }
  | { type: "boolean"; value: boolean }
  | { type: "quads"; quads: RDF.Quad[] }
  | { type: "void" }
  | { type: "debug"; tree: QueryDebugNode }
);

type WorkerMessage =
  | { type: "query"; query: string; endpoint: string }
  | { type: "type"; value: QueryResult["type"] }
  | { type: "error"; name?: string; message: string }
  | { type: "bindings"; bindings: IBindings }
  | { type: "boolean"; value: boolean }
  | { type: "quad"; quad: RDF.Quad }
  | { type: "end" };

export type { WorkerMessage, QueryResult, QueryDebugMessage, QueryDebugNode, ValueWithLabel };
