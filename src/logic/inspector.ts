import type * as RDF from "@rdfjs/types";
import type { Algebra } from "@traqula/algebra-transformations-1-2";
import { algebraFactory, dataFactory, serializeQuery } from "@/logic/helpers";
import { executeQueryWithWorker } from "@/logic/queries";
import type { Datum } from "@/logic/hierarchy";
import { rdfs } from "@/logic/vocabularies";

const predicateVariable = dataFactory.variable("predicate");
const objectVariable = dataFactory.variable("object");
const classVariable = dataFactory.variable("class");
const typeVariable = dataFactory.variable("type");
const classLabelVariable = dataFactory.variable("class_label");
const labelVariable = dataFactory.variable("label");

function generatePropertyQuery(uri: string, offset: number, limit: number): Algebra.Operation {
  return algebraFactory.createSlice(
    algebraFactory.createProject(
      algebraFactory.createBgp([
        algebraFactory.createPattern(dataFactory.namedNode(uri), predicateVariable, objectVariable),
      ]),
      [predicateVariable, objectVariable],
    ),
    offset,
    limit,
  );
}

function generateSuperAndSubClassQuery(uri: string): Algebra.Operation {
  const uriNode = dataFactory.namedNode(uri);

  // One branch per relation direction; only the subClassOf operand order differs.
  const relatedBranch = (relation: "superclass" | "subclass"): Algebra.Join => {
    const [subject, object] =
      relation === "superclass" ? [uriNode, classVariable] : [classVariable, uriNode];
    return algebraFactory.createJoin([
      algebraFactory.createValues(
        [typeVariable],
        [{ [typeVariable.value]: dataFactory.literal(relation) }],
      ),
      algebraFactory.createLeftJoin(
        algebraFactory.createPattern(subject, rdfs.subClassOf, object),
        algebraFactory.createPattern(classVariable, rdfs.label, classLabelVariable),
      ),
    ]);
  };

  const relationUnion = algebraFactory.createUnion([
    relatedBranch("superclass"),
    relatedBranch("subclass"),
  ]);

  // Attach the label of the URI itself to every related class.
  const uriLabelJoin = algebraFactory.createLeftJoin(
    relationUnion,
    algebraFactory.createPattern(uriNode, rdfs.label, labelVariable),
  );

  return algebraFactory.createDistinct(
    algebraFactory.createProject(uriLabelJoin, [
      typeVariable,
      classVariable,
      labelVariable,
      classLabelVariable,
    ]),
  );
}

async function collectProperties(
  endpoint: string,
  uri: string,
  offset: number,
  limit: number,
  signal: AbortSignal,
): Promise<{ predicate: RDF.Term | undefined; object: RDF.Term | undefined }[]> {
  const op = generatePropertyQuery(uri, offset, limit);
  const query = serializeQuery(op);
  const result = await executeQueryWithWorker(endpoint, query, signal);
  if (result.type === "bindings") {
    return result.bindings.map((b) => ({
      predicate: b.get(predicateVariable),
      object: b.get(objectVariable),
    }));
  }
  throw new Error(`Invalid result type ${result.type} for properties query`);
}

async function collectSuperAndSubClasses(
  endpoint: string,
  uri: string,
  signal: AbortSignal,
): Promise<{ parents: Datum[]; children: Datum[] }> {
  const op = generateSuperAndSubClassQuery(uri);
  const query = serializeQuery(op);
  const result = await executeQueryWithWorker(endpoint, query, signal);
  if (result.type === "bindings") {
    const uriNode: Datum = { id: uri, label: uri, relation: "self" };
    const parents: Datum[] = [uriNode];
    const children: Datum[] = [uriNode];
    for (const bindings of result.bindings) {
      const classType = (bindings.get(typeVariable) as RDF.Literal).value;
      const classUri = (bindings.get(classVariable) as RDF.NamedNode).value;
      const classLabel = (bindings.get(classLabelVariable) as RDF.Literal | undefined)?.value;
      const uriLabel = (bindings.get(labelVariable) as RDF.Literal | undefined)?.value;
      if (uriLabel) {
        uriNode.label = uriLabel;
      }
      if (classType === "subclass") {
        children.push({
          id: classUri,
          label: classLabel ?? classUri,
          relation: classType,
          parentId: uri,
        });
      } else {
        parents.push({
          id: classUri,
          label: classLabel ?? classUri,
          relation: classType,
          parentId: uri,
        });
      }
    }
    return { parents, children };
  }
  throw new Error(`Invalid result type ${result.type} for classes query`);
}

export {
  generatePropertyQuery,
  generateSuperAndSubClassQuery,
  collectProperties,
  collectSuperAndSubClasses,
};
