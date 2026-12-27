import React, { useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { QueryDebugNode } from "@/logic/types";
import { Button } from "@/components/ui/button";
import { IconAlertCircle, IconChevronRight, IconCircleCheck } from "@tabler/icons-react";
import { Spinner } from "@/components/ui/spinner";
import { useDocumentText } from "@/hooks/use-document-text";
import { CopyButton } from "../inputs/copy-button";

function ResultDebug(props: { result: { tree: QueryDebugNode }; onError: (error: Error) => void }) {
  const [busy, setBusy] = useState<boolean>(false);

  const { documentText, documentUrl, setDocumentUrl } = useDocumentText(setBusy, props.onError);

  const renderNodeSummary = (node: QueryDebugNode): React.JSX.Element => (
    <>
      {node.state === "CANCELLED" ? (
        <IconAlertCircle aria-hidden="true" />
      ) : node.state === "ERROR" ? (
        <IconAlertCircle aria-hidden="true" className="text-destructive" />
      ) : node.state === "IN_PROGRESS" ? (
        <Spinner />
      ) : (
        <IconCircleCheck aria-hidden="true" className="text-confirm" />
      )}
      <span className="flex w-full gap-2 text-left font-normal">
        <span className="grow mb-auto mt-auto">{node.endpoint}</span>
        <small className="text-muted-foreground mb-auto mt-auto">
          {node.resultsCount ?? 0} results in {(node.duration / 1_000).toFixed(2)} seconds
        </small>
        {/* href is required for the anchor to be a real link; preventDefault keeps the
            navigation from reloading and shows the document inline instead. */}
        <a
          className="mb-auto mt-auto text-xs"
          href={node.requestDownloadUrl}
          onClick={(event) => {
            event.preventDefault();
            setDocumentUrl(node.requestDownloadUrl);
          }}
        >
          Request
        </a>
        <a
          className="mb-auto mt-auto text-xs"
          href={node.responseDownloadUrl}
          onClick={(event) => {
            event.preventDefault();
            setDocumentUrl(node.responseDownloadUrl);
          }}
        >
          Response
        </a>
      </span>
    </>
  );

  const renderNode = (node: QueryDebugNode): React.JSX.Element =>
    node.children ? (
      <Collapsible key={node.id} defaultOpen>
        <CollapsibleTrigger
          render={
            <Button
              variant="secondary"
              className="w-full justify-start aria-expanded:bg-transparent aria-expanded:hover:bg-muted dark:aria-expanded:hover:bg-muted/50"
            />
          }
        >
          {/* The chevron indicates expandability visually; the trigger's text carries the name. */}
          <IconChevronRight
            aria-hidden="true"
            className="transition-transform group-data-panel-open/button:rotate-90"
          />
          {renderNodeSummary(node)}
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="ml-8 flex flex-col">{node.children.map((node) => renderNode(node))}</div>
        </CollapsibleContent>
      </Collapsible>
    ) : (
      <Button key={node.id} variant="ghost" className="w-full justify-start">
        {renderNodeSummary(node)}
      </Button>
    );

  return (
    <>
      <ul className="rounded-md border">{renderNode(props.result.tree)}</ul>
      {busy ? (
        <div className="border rounded-md flex flex-row items-center justify-center py-8">
          <Spinner />
        </div>
      ) : documentText !== undefined ? (
        <div className="flex flex-col gap-2 border rounded-md">
          <div className="flex flex-row gap-2 items-center justify-between">
            <label htmlFor="debugtext" className="text-sm font-semibold px-2 pt-2">
              {documentUrl}
            </label>
            <CopyButton value={documentText} />
          </div>
          <pre id="debugtext" className="text-xs px-2 pb-2 overflow-x-scroll">
            {documentText}
          </pre>
        </div>
      ) : null}
    </>
  );
}

export { ResultDebug };
