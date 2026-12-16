import type * as RDF from "@rdfjs/types";
import type { TemplateRenderer } from "@idsm-src/template-renderer";
import { useMemo } from "react";
import { Pagination } from "@/components/results/pagination";
import type { QueryResult } from "@/logic/types";
import { generateCompoundDatasetLink, generateCompoundImageUrl } from "@/logic/search";
import { InlineSvg } from "@/components/results/inline-svg";

function ResultCards(props: {
  page: number;
  pageSize: number;
  result: QueryResult & { type: "bindings" };
  renderer: TemplateRenderer;
  setPage: (page: number) => void;
  onError: (error: Error) => void;
}) {
  const cards = useMemo(
    () =>
      props.result.bindings.map((bindings, index) => {
        const compound = (bindings.get("compound") as RDF.NamedNode).value;
        const label = (bindings.get("label") as RDF.Literal)?.value;
        const image = generateCompoundImageUrl(compound);
        const link = generateCompoundDatasetLink(compound);
        return (
          <a
            className="flex flex-col grow gap-2 p-2 rounded-md border hover:bg-muted aspect-square"
            key={index}
            href={link ?? compound}
            rel="external"
            target="_blank"
          >
            {image ? (
              <InlineSvg url={image} onError={props.onError} />
            ) : (
              <span className="text-muted-foreground text-xs m-auto">No image</span>
            )}
            <span className="text-sm mx-auto max-w-10/12 text-center text-ellipsis overflow-hidden">
              {label ?? compound}
            </span>
          </a>
        );
      }),
    [props.result, props.onError],
  );

  return cards.length > 0 ? (
    <div className="flex flex-col gap-2 py-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 grid-flow-row-dense gap-2">
        {cards}
      </div>
      {/* The cards branch only renders when bindings exist, so no "no more results" note. */}
      <Pagination
        page={props.page}
        pageSize={props.pageSize}
        resultCount={props.result.bindings.length}
        setPage={props.setPage}
      />
    </div>
  ) : (
    <p className="w-full py-12 text-muted-foreground text-sm text-center border rounded-md">
      No results
    </p>
  );
}

export { ResultCards };
