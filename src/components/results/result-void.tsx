import { SuccessAlert } from "@/components/alerts/success-alert";
import { formatDuration } from "@/logic/helpers";
import type { QueryResult } from "@/logic/types";

function ResultVoid(props: { result: QueryResult }) {
  return (
    <SuccessAlert
      message={`Successfully executed in ${formatDuration(props.result.duration)} seconds`}
    />
  );
}

export { ResultVoid };
