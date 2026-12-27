import { Routes, Route } from "react-router";
import { SPARQLInterface } from "@/views/sparql-interface";
import { ProjectOverview } from "@/views/project-overview";
import { SchemaOverview } from "@/views/schema-overview";
import type { ValueWithLabel } from "@/logic/types";
import { SachemInterface } from "@/views/sachem-interface";
import { TermInspector } from "@/views/term-inspector";

const query = `SELECT ?s ?p ?o WHERE {
  ?s ?p ?o .
} LIMIT 10`;

const sachem = "https://idsm.elixir-czech.cz/sparql/endpoint/idsm";

const endpoints: ValueWithLabel[] = [
  { label: "IDSM", value: "https://idsm.elixir-czech.cz/sparql/endpoint/idsm" },
  { label: "UniProt", value: "https://sparql.uniprot.org/sparql" },
  { label: "Rhea", value: "https://sparql.rhea-db.org/sparql" },
  { label: "SwissLipids", value: "https://beta.sparql.swisslipids.org" },
  { label: "Bgee", value: "https://www.bgee.org/sparql" },
  { label: "Cellosaurus", value: "https://sparql.cellosaurus.org/sparql" },
  { label: "HAMAP", value: "https://hamap.expasy.org/sparql" },
  { label: "MetaNetX", value: "https://rdf.metanetx.org/sparql" },
  { label: "Identifiers.org", value: "https://sparql.api.identifiers.org/sparql" },
];

const templates = [import.meta.env.VITE_INLINE_TEMPLATES_URL];

function Main() {
  return (
    // id matches the skip link in Header so keyboard users can bypass the navigation.
    <main id="main" className="flex flex-col grow">
      <Routes>
        <Route path="/" element={<ProjectOverview />} />
        <Route path="/overview" element={<SchemaOverview endpoints={endpoints} />} />
        <Route
          path="/inspect"
          element={<TermInspector endpoints={endpoints} templates={templates} pageSize={100} />}
        />
        <Route
          path="/sparql"
          element={
            <SPARQLInterface
              query={query}
              sparqlDebugger={import.meta.env.VITE_DEBUGGER_URL}
              endpoints={endpoints}
              templates={templates}
            />
          }
        />
        <Route path="/sachem" element={<SachemInterface endpoint={sachem} pageSize={8 * 10} />} />
      </Routes>
    </main>
  );
}

export { Main };
