/**
 * This is an adapted version of the original overview integration into a React element.
 * The code is messy, and there are a lot of hardcoded IDSM-specific things in here,
 * that should ideally be removed. This is left as a TODO for later.
 */
import { useRef, useState } from "react";
import { SparqlOverview, loadOverview } from "@sib-swiss/sparql-overview";
import { useAbortableEffect } from "@/hooks/use-abortable-effect";
import { useSearchParameter } from "@/hooks/use-search-parameter";
import { useErrors } from "@/hooks/use-errors.js";
import { ErrorList } from "@/components/alerts/error-list.js";
import { toError } from "@/logic/helpers";
import type { ValueWithLabel } from "@/logic/types";
import { Spinner } from "@/components/ui/spinner";

function optionsFor(endpoint: string) {
  // the graphs of IDSM describing rather than holding data: the ontologies, MeSH and the descriptions of the endpoint
  // (the VoID statistics and the examples)
  const idsmOntologies = [
    "http://bioinfo.iocb.cz/dataset/ontology",
    "http://id.nlm.nih.gov/mesh/heading",
    "https://idsm.elixir-czech.cz/.well-known/*",
  ];
  // IDSM offers sets of graphs in the filter of graphs, and shows the data at first, without the graphs above
  return endpoint.endsWith("/idsm")
    ? {
        graphSets: [
          { name: "Data", except: idsmOntologies },
          { name: "PubChem", graphs: ["http://rdf.ncbi.nlm.nih.gov/pubchem/*"] },
          { name: "ChEMBL and ChEBI", graphs: ["http://rdf.ebi.ac.uk/dataset/*"] },
          {
            name: "Mass spectra (MoNA, ISDB)",
            graphs: [
              "https://idsm.elixir-czech.cz/rdf/mona/",
              "https://idsm.elixir-czech.cz/rdf/isdb/",
            ],
          },
          { name: "MolMeDB", graphs: ["https://rdf.molmedb.upol.cz"] },
          {
            name: "Structures of other sources",
            graphs: [
              "http://wifo5-04.informatik.uni-mannheim.de/drugbank/resource/drugs/",
              "http://www.wikidata.org/entity/",
              "https://identifiers.org/pdb-ccd/",
            ],
          },
          { name: "Ontologies and metadata", graphs: idsmOntologies },
          { name: "All graphs" },
        ],
        graphSet: "Data",
      }
    : {};
}

function SchemaOverview(props: { endpoints: ValueWithLabel[] }) {
  const { addError, dismissError, errors } = useErrors();

  const [status, setStatus] = useState<string | undefined>("Initializing schema overview...");
  const [endpoint, setEndpoint] = useSearchParameter("endpoint", props.endpoints.at(0)?.value);

  const overview = useRef<SparqlOverview>(undefined);
  const overviewContainer = useRef<HTMLDivElement>(null);

  const endpointChoices = props.endpoints.map(({ value, label }) => ({ url: value, name: label }));

  // Show an endpoint in place of the one shown, which stays, with a message,
  // until the new one is loaded (or with the error, when it cannot be),
  // and give the page its URL, as a new entry of the history when asked
  useAbortableEffect(
    (signal) => {
      overview.current?.destroy();
      loadOverview(endpoint as string, {
        signal,
        onProgress: (status: string) => setStatus(status),
      })
        .then(({ voidBindings, prefixes, ...description }) => {
          if (!signal.aborted) {
            overview.current = new SparqlOverview(
              overviewContainer.current as HTMLElement,
              { [endpoint as string]: voidBindings },
              prefixes,
              {
                ...optionsFor(endpoint as string),
                ...description,
                endpointChoices,
                onEndpointChoice: (url: string) => setEndpoint(url),
              },
            );
          }
        })
        .catch((ex: unknown) => {
          if (!signal.aborted) {
            addError(toError(ex));
          }
        })
        .finally(() => {
          if (!signal.aborted) {
            setStatus(undefined);
          }
        });
    },
    [endpoint],
  );

  return (
    <div className="schema-overview flex flex-col grow py-4">
      {status ? (
        // role=status announces loading progress updates to screen readers.
        <div
          aria-busy="true"
          className="py-8 border rounded-md flex flex-col gap-2 justify-center grow"
          role="status"
        >
          <Spinner className="mx-auto" />
          <span className="text-muted-foreground text-sm mx-auto">{status}</span>
        </div>
      ) : (
        <></>
      )}
      <ErrorList errors={errors} onDismiss={dismissError} />
      <div className={"h-[75svh] lg:h-auto lg:aspect-video" + (status ? " hidden" : "")}>
        <div ref={overviewContainer} />
      </div>
    </div>
  );
}

export { SchemaOverview };
