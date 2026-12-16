import DOMPurify from "dompurify";
import type * as RDF from "@rdfjs/types";
import { useState } from "react";
import { useOnInView } from "react-intersection-observer";
import type { TemplateRenderer } from "@idsm-src/template-renderer";
import { Skeleton } from "@/components/ui/skeleton";
import { CopyButton } from "../inputs/copy-button";

function ResultTerm(props: { term: RDF.Term | undefined; renderer: TemplateRenderer }) {
  const [representationHtml, setRepresentationHtml] = useState<string>("");

  const inViewRef = useOnInView(
    (inView, _entry) => {
      if (inView && props.term) {
        props.renderer
          .render(props.term)
          .then((html) => setRepresentationHtml(DOMPurify.sanitize(html, { IN_PLACE: true })))
          .catch((ex: unknown) =>
            setRepresentationHtml(`<pre class="error">${DOMPurify.sanitize(String(ex))}</pre>`),
          );
      }
    },
    {
      threshold: 0,
      triggerOnce: true,
    },
  );

  return (
    <div ref={inViewRef} className="flex flex-row grow items-center justify-between">
      {props.term !== undefined ? (
        representationHtml.length > 0 ? (
          <div
            className="term"
            ref={inViewRef}
            dangerouslySetInnerHTML={{ __html: representationHtml }}
          />
        ) : (
          <Skeleton className="h-8 w-32 rounded-full" />
        )
      ) : (
        <></>
      )}
      {props.term ? <CopyButton value={props.term.value} /> : <></>}
    </div>
  );
}

export { ResultTerm };
