import { vscodeDark, vscodeLight } from "@uiw/codemirror-theme-vscode";
import { useTheme } from "@/components/theme-provider";
import { CodeMirrorEditor } from "@/components/inputs/code-mirror-editor";
import "./query-editor.css";

function QueryEditor(props: {
  disabled: boolean;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}) {
  const theme = useTheme();

  return (
    <CodeMirrorEditor
      aria-label="SPARQL query"
      className={"flex grow"}
      readOnly={props.disabled}
      value={props.value}
      theme={theme.theme === "dark" ? vscodeDark : vscodeLight}
      onChange={(v) => props.onChange(v.length > 0 ? v : undefined)}
    />
  );
}

export { QueryEditor };
