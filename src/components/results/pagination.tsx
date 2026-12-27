import { Button } from "@/components/ui/button";

// "next disabled" uses resultCount < pageSize (a full page implies a possible next page);
// an empty result page shows no range message.
function Pagination(props: {
  note?: string;
  page: number;
  pageSize: number;
  resultCount: number;
  setPage: (page: number) => void;
}) {
  return (
    <div className="flex flex-row gap-2 justify-end items-center">
      {props.note ? (
        <span className="text-xs text-muted-foreground mr-auto">{props.note}</span>
      ) : null}
      {/* The row range changes without moving focus when a new page loads, so it is announced. */}
      {props.resultCount > 0 ? (
        <span className="text-xs text-muted-foreground" role="status">
          {`Showing rows [ ${props.page * props.pageSize + 1} .. ${
            props.page * props.pageSize + Math.min(props.pageSize, props.resultCount)
          } ]`}
        </span>
      ) : null}
      <Button
        variant="secondary"
        size="sm"
        aria-label="Previous page"
        onClick={() => props.setPage(props.page - 1)}
        disabled={props.page < 1}
      >
        Previous
      </Button>
      <Button
        variant="secondary"
        size="sm"
        aria-label="Next page"
        onClick={() => props.setPage(props.page + 1)}
        // A non-full page means the last page was reached.
        disabled={props.resultCount === 0 || props.resultCount < props.pageSize}
      >
        Next
      </Button>
    </div>
  );
}

export { Pagination };
