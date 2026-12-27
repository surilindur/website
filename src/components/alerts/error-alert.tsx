import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { IconAlertCircle } from "@tabler/icons-react";
import { DismissibleAlertAction } from "@/components/alerts/dismissible-alert-action";

function ErrorAlert(props: { error: Error; onDismiss?: () => void }) {
  return (
    <Alert variant="destructive">
      <IconAlertCircle aria-hidden="true" />
      <AlertTitle>{props.error.message}</AlertTitle>
      <DismissibleAlertAction onDismiss={props.onDismiss} />
      {props.error.stack ? (
        <AlertDescription>
          <pre className="text-xs">{props.error.stack}</pre>
        </AlertDescription>
      ) : (
        <></>
      )}
    </Alert>
  );
}

export { ErrorAlert };
