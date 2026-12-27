import { useMemo } from "react";
import { IconBug, IconPlayerPlay } from "@tabler/icons-react";
import { QueryEngine } from "@comunica/query-sparql";
import { TemplateRenderer } from "@idsm-src/template-renderer";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { dataFactory, endpointFetcherOptions, sparqlParser } from "@/logic/helpers";
import { QueryEditor } from "@/components/inputs/query-editor";
import { QueryExamples } from "@/components/inputs/query-examples";
import { QueryEndpoint } from "@/components/inputs/query-endpoint";
import { ErrorList } from "@/components/alerts/error-list";
import { useSearchParameter, useSearchParameterArray } from "@/hooks/use-search-parameter";
import type { ValueWithLabel, QueryResult } from "@/logic/types";
import { Spinner } from "@/components/ui/spinner";
import { ResultView } from "@/components/results/result-view";
import { useDebugSession } from "@/hooks/use-debug-session";
import { useErrors } from "@/hooks/use-errors";
import { useQueryExecution } from "@/hooks/use-query-execution";
import { TemplateSources } from "@/components/inputs/template-sources";

function SPARQLInterface(props: {
  endpoints: ValueWithLabel[];
  query: string;
  sparqlDebugger: string;
  templates: string[];
}) {
  const [query, setQuery] = useSearchParameter("query", props.query);
  const [endpoint, setEndpoint] = useSearchParameter("endpoint", props.endpoints.at(0)?.value);
  const [templates, setTemplates] = useSearchParameterArray("templates", props.templates);

  const { errors, addError, dismissError } = useErrors();

  const debugSession = useDebugSession(addError);
  const execution = useQueryExecution(addError);
  // The two actions may interleave, so their busy flags and results are merged here.
  const busy = debugSession.busy || execution.busy;
  const result: QueryResult | undefined = execution.result ?? debugSession.result;

  const templateRenderer = useMemo(
    () =>
      new TemplateRenderer({
        dataFactory,
        sparqlParser,
        queryBatchWindow: 100,
        queryEngine: new QueryEngine(),
        queryIdentifierVariable: "query",
        endpointFetcherOptions,
      }),
    [],
  );

  const handleStop = (): void => {
    debugSession.stopDebugSession();
    execution.stopQueryExecution();
  };

  // Starting an action clears both results, including a stale sibling result that
  // would otherwise mask the new busy state.
  const handleExecute = (): void => {
    execution.resetResult();
    debugSession.resetResult();
    execution.startQueryExecution(endpoint!, query!);
  };

  const handleDebug = (): void => {
    execution.resetResult();
    debugSession.resetResult();
    debugSession.startDebugSession(endpoint!, query!, props.sparqlDebugger);
  };

  return (
    <div className="flex flex-col gap-2 py-4">
      <div className="flex flex-row gap-2">
        <QueryEndpoint
          disabled={busy}
          onChange={setEndpoint}
          value={endpoint}
          items={props.endpoints}
        />
        <QueryExamples
          disabled={busy}
          endpoint={endpoint}
          onError={addError}
          onSelect={(val) => {
            setQuery(val);
          }}
        />
        <TemplateSources
          value={templates}
          disabled={busy}
          renderer={templateRenderer}
          onError={addError}
          onChange={setTemplates}
        />
        <ButtonGroup>
          <Button
            onClick={handleDebug}
            disabled={busy || query === undefined || endpoint === undefined}
            aria-label="Debug query"
            variant="outline"
          >
            <IconBug aria-hidden="true" />
          </Button>
          <Button
            className="w-36"
            variant={busy ? "destructive" : "default"}
            onClick={busy ? handleStop : handleExecute}
            disabled={!busy && (query === undefined || endpoint === undefined)}
          >
            {busy ? (
              <>
                <Spinner />
                Stop
              </>
            ) : (
              <>
                <IconPlayerPlay aria-hidden="true" />
                Execute
              </>
            )}
          </Button>
        </ButtonGroup>
      </div>
      <QueryEditor disabled={busy} value={query} onChange={setQuery} />
      <ErrorList errors={errors} onDismiss={dismissError} />
      {result !== undefined ? (
        <ResultView result={result} renderer={templateRenderer} onError={addError} />
      ) : null}
    </div>
  );
}

export { SPARQLInterface };
