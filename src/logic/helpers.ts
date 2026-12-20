import type * as RDF from "@rdfjs/types";
import type { IBindings, ISparqlEndpointFetcherArgs } from "fetch-sparql-endpoint";
import { BindingsFactory } from "@comunica/utils-bindings-factory";
import { DataFactory } from "rdf-data-factory";
import { toAlgebra, toAst } from "@traqula/algebra-sparql-1-2";
import { Algebra, AlgebraFactory, algebraUtils } from "@traqula/algebra-transformations-1-2";
import { Parser } from "@traqula/parser-sparql-1-2";
import { Generator } from "@traqula/generator-sparql-1-2";

const sparqlParser = new Parser();
const sparqlGenerator = new Generator();
const dataFactory = new DataFactory();
const algebraFactory = new AlgebraFactory(dataFactory);
const bindingsFactory = new BindingsFactory(dataFactory);

const endpointFetcherOptions: ISparqlEndpointFetcherArgs = {
  dataFactory,
  directPost: true,
  sparqlQueryParser: sparqlParser,
};

/**
 * Get the projected variables for the specified query.
 */
function getProjectedVariables(query: string): RDF.Variable[] {
  const op = parseQuery(query);
  return algebraUtils.inScopeVariables(op);
}

function parseQuery(query: string): Algebra.Operation {
  const ast = sparqlParser.parse(query);
  return toAlgebra(ast);
}

function serializeQuery(query: Algebra.Operation): string {
  const ast = toAst(query);
  return sparqlGenerator.generate(ast);
}

/**
 * Coerce an unknown value into an `Error` instance.
 */
function toError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }

  if (typeof value === "string") {
    return new Error(value);
  }

  if (value === null || value === undefined) {
    return new Error("Unknown error");
  }

  try {
    return new Error(JSON.stringify(value));
  } catch {
    return new Error(String(value));
  }
}

/**
 * Report a caught unknown value as an error through the given callback,
 * unless the operation's signal was already aborted.
 */
function reportAbortableError(
  ex: unknown,
  signal: AbortSignal,
  onError: (error: Error) => void,
): void {
  if (!signal.aborted) {
    onError(toError(ex));
  }
}

/**
 * Get the response body as text if the response was successful; otherwise throw an error.
 */
async function fetchOkText(response: Response, label: string): Promise<string> {
  if (!response.ok) {
    throw new Error(`${label} failed: ${response.statusText}`);
  }
  return response.text();
}

/**
 * Convert a sparql-endpoint-fetcher record into an RDF.Bindings instance
 */
function recordToBindings(record: IBindings): RDF.Bindings {
  return bindingsFactory.fromRecord(record);
}

const durationFormatter = new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Format a duration in milliseconds as a number of seconds with two decimals.
 */
function formatDuration(milliseconds: number): string {
  return durationFormatter.format(milliseconds / 1000);
}

export {
  fetchOkText,
  formatDuration,
  endpointFetcherOptions,
  reportAbortableError,
  sparqlParser,
  dataFactory,
  bindingsFactory,
  algebraFactory,
  sparqlGenerator,
  recordToBindings,
  toError,
  getProjectedVariables,
  parseQuery,
  serializeQuery,
};
