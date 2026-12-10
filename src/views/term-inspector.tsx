import { ErrorList } from "@/components/alerts/error-list";
import { InputUri } from "@/components/inputs/input-uri";
import { QueryEndpoint } from "@/components/inputs/query-endpoint";
import { TemplateSources } from "@/components/inputs/template-sources";
import { ResultClasses } from "@/components/results/result-classes";
import { ResultProperties } from "@/components/results/result-properties";
import { Spinner } from "@/components/ui/spinner";
import { useAbortableEffect } from "@/hooks/use-abortable-effect";
import { useErrors } from "@/hooks/use-errors";
import { useSearchParameter, useSearchParameterArray } from "@/hooks/use-search-parameter";
import {
  algebraFactory,
  dataFactory,
  sparqlGenerator,
  sparqlParser,
  toError,
} from "@/logic/helpers";
import { collectProperties } from "@/logic/inspector";
import type { ValueWithLabel } from "@/logic/types";
import { rdfs } from "@/logic/vocabularies";
import { TemplateRenderer } from "@idsm-src/template-renderer";
import { useEffect, useMemo, useState } from "react";

function TermInspector(props: {
  templates: string[];
  endpoints: ValueWithLabel[];
  pageSize: number;
}) {
  const { addError, dismissError, errors } = useErrors();

  const [collectingProperties, setCollectingProperties] = useState<boolean>(false);

  const [properties, setProperties] = useState<Awaited<ReturnType<typeof collectProperties>>>();
  const [page, setPage] = useState<number>(0);

  const [termValue, setTermValue] = useSearchParameter<string>("term", rdfs.Class.value);

  const [templates, setTemplates] = useSearchParameterArray("templates", props.templates);
  const [endpoint, setEndpoint] = useSearchParameter<string>(
    "endpoint",
    props.endpoints.at(0)?.value,
  );

  // Reset pagination whenever the inspected term changes.
  useEffect(() => {
    setPage(0);
  }, [termValue]);

  const templateRenderer = useMemo(
    () =>
      new TemplateRenderer({
        algebraFactory,
        dataFactory,
        queryBatchWindow: 100,
        sparqlGenerator,
        endpointFetcherOptions: {
          dataFactory,
          directPost: true,
          method: "POST",
          sparqlQueryParser: sparqlParser,
        },
        sparqlParser,
      }),
    [],
  );

  useAbortableEffect(
    async (signal) => {
      if (!endpoint || !termValue) return;
      setCollectingProperties(true);
      await collectProperties(endpoint, termValue, page * props.pageSize, props.pageSize, signal)
        .then((result) => {
          if (!signal.aborted) {
            setProperties(result);
          }
        })
        .catch((ex: unknown) => {
          if (!signal.aborted) {
            setProperties(undefined);
            addError(toError(ex));
          }
        })
        .finally(() => {
          if (!signal.aborted) {
            setCollectingProperties(false);
          }
        });
    },
    [endpoint, termValue, page, props.pageSize],
  );

  return (
    <div className="flex flex-col gap-2 py-4 grow">
      <div className="flex flex-row gap-2 items-center">
        <InputUri disabled={collectingProperties} value={termValue} onChange={setTermValue} />
        <QueryEndpoint
          disabled={collectingProperties}
          items={props.endpoints}
          onChange={setEndpoint}
          value={endpoint}
        />
        <TemplateSources
          disabled={collectingProperties}
          onChange={setTemplates}
          onError={addError}
          renderer={templateRenderer}
          value={templates}
        />
      </div>
      <ErrorList errors={errors} onDismiss={dismissError} />
      {collectingProperties ? (
        <div className="flex flex-col grow py-8 gap-2 border rounded-md justify-center">
          <Spinner className="mx-auto" />
          <span className="mx-auto text-muted-foreground text-sm">Loading properties...</span>
        </div>
      ) : endpoint && termValue ? (
        <>
          <ResultClasses endpoint={endpoint!} term={termValue!} onError={addError} />
          {properties && (
            <ResultProperties
              page={page}
              pageSize={props.pageSize}
              properties={properties}
              renderer={templateRenderer}
              setPage={setPage}
            />
          )}
        </>
      ) : null}
    </div>
  );
}

export { TermInspector };
