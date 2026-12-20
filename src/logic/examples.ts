import type * as RDF from "@rdfjs/types";
import type { ValueWithLabel } from "@/logic/types";
import { executeQueryWithWorker } from "@/logic/queries";
import type { Algebra } from "@traqula/algebra-transformations-1-2";
import { algebraFactory, dataFactory, serializeQuery } from "@/logic/helpers";
import { rdf, rdfs, schema, sh } from "@/logic/vocabularies";

const exampleVariable = dataFactory.variable("example");
const commentVariable = dataFactory.variable("comment");
const contentvariable = dataFactory.variable("content");
const contentVariableTemp = dataFactory.variable("content_temp");
const targetVariable = dataFactory.variable("target");

function generateExamplesQuery(endpoint: string): Algebra.Operation {
  const bgp = algebraFactory.createBgp([
    algebraFactory.createPattern(exampleVariable, rdf.type, sh.SPARQLExecutable),
    algebraFactory.createPattern(exampleVariable, rdfs.comment, commentVariable),
    algebraFactory.createPattern(exampleVariable, sh.select, contentVariableTemp),
  ]);
  return algebraFactory.createProject(
    algebraFactory.createGroup(
      algebraFactory.createUnion([
        algebraFactory.createFilter(
          bgp,
          algebraFactory.createExistenceExpression(
            true,
            algebraFactory.createPattern(
              exampleVariable,
              schema.target,
              dataFactory.namedNode(endpoint),
            ),
          ),
        ),
        algebraFactory.createFilter(
          bgp,
          algebraFactory.createExistenceExpression(
            false,
            algebraFactory.createPattern(exampleVariable, schema.target, targetVariable),
          ),
        ),
      ]),
      [commentVariable],
      [
        algebraFactory.createBoundAggregate(
          contentvariable,
          "sample",
          algebraFactory.createTermExpression(contentVariableTemp),
          true,
        ),
      ],
    ),
    [commentVariable, contentvariable],
  );
}

async function collectQueryExamples(
  endpoint: string,
  signal: AbortSignal,
): Promise<ValueWithLabel[]> {
  const op = generateExamplesQuery(endpoint);
  const query = serializeQuery(op);
  const result = await executeQueryWithWorker(endpoint, query, signal);
  if (result.type === "bindings") {
    return result.bindings.map((bindings) => ({
      label: (bindings.get(commentVariable) as RDF.Literal).value,
      value: (bindings.get(contentvariable) as RDF.Literal).value,
    }));
  }
  throw new Error(`Invalid result type ${result.type} for examples query`);
}

export { collectQueryExamples };
