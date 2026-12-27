import { Alert, AlertTitle } from "@/components/ui/alert";
import { IconCircleCheck } from "@tabler/icons-react";
import { DismissibleAlertAction } from "@/components/alerts/dismissible-alert-action";

function SuccessAlert(props: { message: string; onDismiss?: () => void }) {
  return (
    <Alert variant="default" className="text-confirm">
      <IconCircleCheck aria-hidden="true" />
      <AlertTitle className="text-confirm">{props.message}</AlertTitle>
      <DismissibleAlertAction onDismiss={props.onDismiss} />
    </Alert>
  );
}

export { SuccessAlert };
