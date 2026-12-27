import { useState } from "react";
import { IconTemplate } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { TemplateRenderer } from "@idsm-src/template-renderer";
import { useAbortableEffect } from "@/hooks/use-abortable-effect";
import { reportAbortableError } from "@/logic/helpers";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function TemplateSources(props: {
  value: string[];
  disabled: boolean;
  renderer: TemplateRenderer;
  onError: (error: Error) => void;
  onChange: (value: string[]) => void;
}) {
  const [input, setInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);

  useAbortableEffect(
    (signal) => {
      setLoading(true);
      props.renderer
        .loadTemplates(props.value, signal)
        .catch((ex: unknown) => reportAbortableError(ex, signal, props.onError))
        .finally(() => {
          if (!signal.aborted) {
            setLoading(false);
          }
        });
    },
    [props.value],
  );

  const handleRemove = (value: string) => {
    props.onChange(props.value.filter((s) => s !== value));
  };

  // The Add button is disabled unless `input` holds a parsable URL; no guard needed here.
  const handleAdd = () => {
    props.onChange([...new Set([...props.value, input])]);
  };

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            disabled={props.disabled || loading}
            aria-label="Query templates"
            variant="outline"
          >
            {loading ? <Spinner /> : <IconTemplate aria-hidden="true" />}
          </Button>
        }
      />
      <DialogContent className="min-w-4/5 top-1/5">
        <Table>
          <TableCaption>
            {`There are currently ${props.renderer.templates
              .values()
              .map((s) => s.length)
              .reduce((acc, curr) => acc + curr, 0)} templates loaded.`}
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Template source</TableHead>
              <TableHead className="w-0">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {props.value.map((v) => (
              <TableRow key={v}>
                <TableCell>{v}</TableCell>
                <TableCell>
                  <Button variant="destructive" size="sm" onClick={() => handleRemove(v)}>
                    Remove
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>
                <Input
                  aria-label="Template source URL"
                  onChange={(event) => setInput(event.target.value)}
                  placeholder="https://localhost/templates.nt"
                />
              </TableCell>
              <TableCell>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!input || !URL.canParse(input)}
                  onClick={handleAdd}
                >
                  Add
                </Button>
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </DialogContent>
    </Dialog>
  );
}

export { TemplateSources };
