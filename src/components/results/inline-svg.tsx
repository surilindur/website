import { useState } from "react";
import DOMPurify, { type Config } from "dompurify";
import { useInView } from "react-intersection-observer";
import { toError } from "@/logic/helpers";
import "./inline-svg.css";

const SVG_CONFIG: Config = { USE_PROFILES: { svg: true, svgFilters: true } };

function InlineSvg(props: { url: string; onError: (error: Error) => void }) {
  const [loaded, setLoaded] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadSvg = async (container: Element): Promise<void> => {
    const response = await fetch(props.url, { headers: { accept: "image/svg+xml" } });
    if (!response.ok) {
      container.textContent = response.status.toString();
      container.classList.add("error");
      // Announce the failure to screen readers: the placeholder text itself is
      // not a live region, so it would otherwise pass unnoticed.
      setStatusMessage(`Could not load image (${response.status}).`);
      return;
    }

    // Sanitize the untrusted svg markup with the inert parser, then parse to a live document.
    const sanitized = new DOMParser().parseFromString(
      DOMPurify.sanitize(await response.text(), SVG_CONFIG),
      "image/svg+xml",
    );

    // A payload without an svg element sanitizes away to empty markup, which
    // strict XML parsing rejects as a parser error: both failures share one path.
    if (sanitized.querySelector("parsererror")) {
      container.textContent = "NO IMAGE";
      container.classList.add("error");
      setStatusMessage("Could not load image.");
      return;
    }

    const parsedSvg = sanitized.querySelector("svg")!;

    // Prevent the svg from inheriting its colour from surrounding links.
    parsedSvg.setAttribute("color", "var(--color-foreground)");

    // Remove background rectangles.
    for (const rect of parsedSvg.querySelectorAll("rect")) {
      rect.remove();
    }

    // Draw elements in the current colour wherever black was used.
    for (const tag of ["g", "path"]) {
      for (const element of parsedSvg.getElementsByTagName(tag)) {
        for (const attribute of ["stroke", "fill"]) {
          if (element.getAttribute(attribute) === "#000000") {
            element.setAttribute(attribute, "currentColor");
          }
        }
      }
    }

    // Render the svg using the current colour, and mark it as a compound icon.
    parsedSvg.setAttribute("color", "currentColor");
    parsedSvg.classList.add("compound");

    // The images are purely decorative, so they are hidden from assistive technology.
    parsedSvg.setAttribute("aria-hidden", "true");

    // Insert the svg into the container.
    container.appendChild(parsedSvg);
  };

  const { ref } = useInView({
    onChange(inView, entry) {
      if (inView && !loaded) {
        setLoaded(true);
        loadSvg(entry.target).catch((error: unknown) => props.onError(toError(error)));
      }
    },
    triggerOnce: true,
    threshold: 0,
  });

  return (
    <>
      <span className="inlinesvg flex flex-row grow items-center justify-center" ref={ref} />
      {/* Persistent live region so late-arriving errors are announced. */}
      <span role="status" aria-live="polite" className="sr-only">
        {statusMessage ?? ""}
      </span>
    </>
  );
}

export { InlineSvg };
