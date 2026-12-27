import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { IconCheck, IconCopy } from "@tabler/icons-react";

function CopyButton(props: { value: string }) {
  const [copied, setCopied] = useState<boolean>(false);
  const copiedTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const copyHandler = () => {
    navigator.clipboard.writeText(props.value).then(() => {
      clearTimeout(copiedTimeoutRef.current);
      setCopied(true);
      copiedTimeoutRef.current = setTimeout(() => setCopied(false), 1_000);
    });
  };

  return (
    <Button
      aria-label={copied ? "Copied" : "Copy to clipboard"}
      variant="ghost"
      className="text-muted-foreground"
      onClick={copyHandler}
    >
      {copied ? (
        <IconCheck aria-hidden="true" className="size-3" />
      ) : (
        <IconCopy aria-hidden="true" className="size-3" />
      )}
    </Button>
  );
}

export { CopyButton };
