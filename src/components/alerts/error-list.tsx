import { ErrorAlert } from "@/components/alerts/error-alert";

function ErrorList(props: { errors: Error[]; onDismiss: (error: Error) => void }) {
  return (
    <>
      {/* The list is announced as a status region so newly rendered errors reach screen
          readers without re-announcing dismissed ones. Each alert keeps its own
          role="alert" for imperative announcement of the error itself. */}
      <div role="status">
        {props.errors.map((e, i) => (
          <ErrorAlert error={e} key={i} onDismiss={() => props.onDismiss(e)} />
        ))}
      </div>
    </>
  );
}

export { ErrorList };
