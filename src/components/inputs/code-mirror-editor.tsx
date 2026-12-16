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

  return <div className="code-mirror-editor" ref={editor}></div>;
}

export { CodeMirrorEditor };
