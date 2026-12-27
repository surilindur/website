import { AlertAction } from "@/components/ui/alert";
import { IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

function DismissibleAlertAction(props: { onDismiss?: () => void }) {
  return props.onDismiss ? (
    <AlertAction>
      <Button size="icon-xs" variant="ghost" aria-label="Dismiss" onClick={props.onDismiss}>
        <IconX aria-hidden="true" />
      </Button>
    </AlertAction>
  ) : (
    <></>
  );
}

export { DismissibleAlertAction };
