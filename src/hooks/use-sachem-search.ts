import {
  generateSearchQuery,
  type SearchParametersSimilarity,
  type SearchParametersSubstructure,
} from "@/logic/search";
import { serializeQuery } from "@/logic/helpers";
import type { QueryResult } from "@/logic/types";
import { useQueryExecution } from "@/hooks/use-query-execution";

function useSachemSearch(onError: (error: Error) => void): {
  startSachemSearch: (
    endpoint: string,
    parameters: SearchParametersSimilarity | SearchParametersSubstructure,
    offset: number,
    limit: number,
  ) => void;
  stopSachemSearch: () => void;
  busy: boolean;
  result: QueryResult | undefined;
} {
  const { startQueryExecution, stopQueryExecution, busy, result } = useQueryExecution(onError);

  // The query is generated before the busy state is raised, so a synchronously failing
  // generation cannot leave the UI stuck in the busy state.
  const startSachemSearch = (
    endpoint: string,
    parameters: SearchParametersSimilarity | SearchParametersSubstructure,
    offset: number,
    limit: number,
  ): void => {
    const query = serializeQuery(generateSearchQuery(parameters, offset, limit));
    startQueryExecution(endpoint, query);
  };

  return { startSachemSearch, stopSachemSearch: stopQueryExecution, busy, result };
}

export { useSachemSearch };
