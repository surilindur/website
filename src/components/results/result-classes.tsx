import { useAbortableEffect } from "@/hooks/use-abortable-effect";
import { reportAbortableError } from "@/logic/helpers";
import { renderHierarchy } from "@/logic/hierarchy";
import { collectSuperAndSubClasses } from "@/logic/inspector";
import { useRef } from "react";

function ResultClasses(props: { endpoint: string; term: string; onError: (error: Error) => void }) {
  const overviewContainer = useRef<HTMLDivElement>(null);
  const existingVisualisation = useRef<SVGSVGElement>(null);

  const getElementWidth = (element: Element): number => {
    const style = getComputedStyle(element);
    const width =
      element.clientWidth -
      Number.parseFloat(style.paddingLeft) -
      Number.parseFloat(style.paddingRight);
    return width;
  };

  useAbortableEffect(
    (signal) => {
      existingVisualisation.current?.remove();
      collectSuperAndSubClasses(props.endpoint, props.term, signal)
        .then(({ parents, children }) => {
          if (!signal.aborted && overviewContainer.current) {
            const svg = renderHierarchy(
              {
                parents,
                children,
              },
              getElementWidth(overviewContainer.current),
            );
            existingVisualisation.current = svg;
            overviewContainer.current.appendChild(svg);
          }
        })
        .catch((ex: unknown) => reportAbortableError(ex, signal, props.onError));
    },
    [props.endpoint, props.term],
  );

  return <div className="flex flex-col py-8" ref={overviewContainer}></div>;
}

export { ResultClasses };
