import { useEffect, useRef } from "react";
import { type UseCodeMirror, useCodeMirror } from "@uiw/react-codemirror";
import { sparql } from "@/logic/sparql";

const extensions = [sparql()];

function CodeMirrorEditor(props: UseCodeMirror) {
  const editor = useRef<HTMLDivElement>(null);

  const { setContainer } = useCodeMirror({
    ...props,
    container: editor.current,
    extensions: [...(props.extensions ?? []), extensions],
  });

  useEffect(() => {
    setContainer(editor.current);
  }, [editor.current]);

  // CodeMirror's editable content is a contenteditable region, which most assistive
  // technologies do not announce. The mount point stands in as its labelled proxy:
  // `aria-label` is spread onto this div by ReactCodeMirror, so reuse it here too and
  // keep the container a plain group when no name is given.
  return (
    <div
      className="code-mirror-editor"
      ref={editor}
      role={props["aria-label"] ? "group" : undefined}
      aria-label={props["aria-label"]}
    ></div>
  );
}

export { CodeMirrorEditor };
