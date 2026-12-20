import { useState } from "react";
import { fetchOkText, toError } from "@/logic/helpers";
import { useAbortableEffect } from "./use-abortable-effect";

function useDocumentText(onBusy: (busy: boolean) => void, onError: (error: Error) => void) {
  const [documentUrl, setDocumentUrl] = useState<string>();
  const [documentText, setDocumentText] = useState<string>();

  useAbortableEffect(
    async (signal) => {
      setDocumentText(undefined);
      if (!documentUrl) {
        return;
      }

      onBusy(true);
      try {
        const text = await fetchOkText(
          await fetch(documentUrl, { signal }),
          `Fetching text from ${documentUrl}`,
        );
        setDocumentText(text);
      } catch (ex: unknown) {
        onError(toError(ex));
      } finally {
        onBusy(false);
      }
    },
    [documentUrl],
  );

  return { documentText, documentUrl, setDocumentUrl };
}

export { useDocumentText };
