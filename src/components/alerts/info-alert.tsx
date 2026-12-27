import { Alert, AlertTitle } from "@/components/ui/alert";
import { IconInfoCircle } from "@tabler/icons-react";

function InfoAlert(props: { message: string }) {
  return (
    <Alert variant="default">
      <IconInfoCircle aria-hidden="true" />
      <AlertTitle>{props.message}</AlertTitle>
    </Alert>
  );
}

export { InfoAlert };
