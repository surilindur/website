import { ErrorAlert } from "@/components/alerts/error-alert";
import { SuccessAlert } from "@/components/alerts/success-alert";
import { formatDuration } from "@/logic/helpers";
import type { QueryResult } from "@/logic/types";

type BooleanResult = Extract<QueryResult, { type: "boolean" }>;

function ResultBoolean(props: { result: BooleanResult }) {
  const duration = formatDuration(props.result.duration);
  return props.result.value ? (
    <SuccessAlert message={`Found matching data in ${duration} seconds`} />
  ) : (
    <ErrorAlert error={new Error(`No matching data found in ${duration} seconds`)} />
  );
}

export { ResultBoolean };
