import { useState } from "react";
import { IconBulb } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Spinner } from "@/components/ui/spinner";
import { useAbortableEffect } from "@/hooks/use-abortable-effect";
import { collectQueryExamples } from "@/logic/examples";
import { reportAbortableError } from "@/logic/helpers";
import type { ValueWithLabel } from "@/logic/types";

function QueryExamples(props: {
  disabled: boolean;
  endpoint: string | undefined;
  onSelect: (value: string) => void;
  onError: (error: Error) => void;
}) {
  const [open, setOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [examples, setExamples] = useState<ValueWithLabel[]>([]);

  useAbortableEffect(
    (signal) => {
      if (props.endpoint) {
        setLoading(true);
        collectQueryExamples(props.endpoint, signal)
          .then((examples) => {
            if (!signal.aborted) {
              setExamples(examples);
            }
          })
          .catch((ex: unknown) => reportAbortableError(ex, signal, props.onError))
          .finally(() => {
            setLoading(false);
          });
      } else {
        setExamples([]);
      }
    },
    [props.endpoint],
  );

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        disabled={props.disabled || loading || examples.length === 0}
        aria-label="Query examples"
        variant="outline"
      >
        {loading ? <Spinner /> : <IconBulb aria-hidden="true" />}
      </Button>
      <CommandDialog className="min-w-4/5 top-1/5" open={open} onOpenChange={setOpen}>
        <Command>
          <CommandInput aria-label="Search query examples" />
          <CommandList className="p-1">
            <CommandEmpty>No results found.</CommandEmpty>
            {examples.map((e) => (
              <CommandItem
                key={e.label}
                onSelect={() => {
                  setOpen(false);
                  props.onSelect(e.value);
                }}
              >
                <p>{e.label}</p>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}

export { QueryExamples };
