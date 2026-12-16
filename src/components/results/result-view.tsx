import type { QueryResult } from "@/logic/types";
import { ResultTable } from "@/components/results/result-table";
import type { TemplateRenderer } from "@idsm-src/template-renderer";
import { ResultBoolean } from "@/components/results/result-boolean";
import { ResultDebug } from "@/components/results/result-debug";
import { ResultVoid } from "@/components/results/result-void";

function ResultView(props: {
  result: QueryResult;
  renderer: TemplateRenderer;
  onError: (error: Error) => void;
}) {
  switch (props.result.type) {
    case "bindings":
    case "quads":
      return <ResultTable renderer={props.renderer} result={props.result} />;
    case "boolean":
      return <ResultBoolean result={props.result} />;
    case "debug":
      return <ResultDebug result={props.result} onError={props.onError} />;
    case "void":
      return <ResultVoid result={props.result} />;
  }
}

export { ResultView };
