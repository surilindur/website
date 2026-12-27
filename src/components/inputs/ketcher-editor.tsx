import { useEffect, useRef } from "react";
import type { Ketcher } from "ketcher-core";
import { StandaloneStructServiceProvider } from "ketcher-standalone";
import { Editor } from "ketcher-react";
import "ketcher-react/dist/index.css";
import { toError } from "@/logic/helpers";
import "./ketcher-editor.css";

type KetcherChangeListener = (event: { operations: { type: string }[] }) => void;

type KetcherChangeEventType = {
  add: (callback: KetcherChangeListener, priority?: number) => void;
  remove: (callback: KetcherChangeListener) => void;
};

const structServiceProvider = new StandaloneStructServiceProvider();

const emptyRegex = /^\s+Ketcher[ 0-9A-Z.]+\n\n[ 0-9]+V2000\nM  END$/mu;

function KetcherEditor(props: {
  disabled: boolean;
  molfile: string | undefined;
  onError: (error: Error) => void;
  onChange: (molfile: string | undefined) => void;
}) {
  // The change handler is registered on Ketcher's event subscription, which outlives
  // the component; keep a handle so it can be removed on unmount.
  const subscription = useRef<KetcherChangeEventType | undefined>(undefined);
  const listener = useRef<KetcherChangeListener | undefined>(undefined);

  useEffect(
    () => () => {
      if (subscription.current !== undefined && listener.current !== undefined) {
        subscription.current.remove(listener.current);
      }
    },
    [],
  );

  const handleKetcherInit = (ketcher: Ketcher): void => {
    if (props.molfile) {
      ketcher.setMolecule(props.molfile).catch((error: unknown) => {
        props.onError(toError(error));
      });
    }
    // Add handler to capture changes in the drawn compound
    subscription.current = ketcher.changeEvent as KetcherChangeEventType;
    const onChange = (event: { operations: { type: string }[] }): void => {
      if (event.operations.some((op) => op.type !== "Load canvas")) {
        ketcher
          .getMolfile("v2000")
          .then((molfile) => props.onChange(emptyRegex.test(molfile) ? undefined : molfile))
          .catch((error: unknown) => {
            props.onError(toError(error));
          });
      }
    };
    listener.current = onChange;
    subscription.current.add(onChange);
  };

  return (
    // The wrapper carries a role and name so the drawing area is announced; Ketcher's
    // internal toolbar remains reachable through its own controls.
    <div
      className="flex flex-col grow ketcher-container"
      role="group"
      aria-label="Structure drawing editor"
      aria-disabled={props.disabled}
    >
      <Editor
        structServiceProvider={structServiceProvider}
        disableMacromoleculesEditor
        buttons={{ fullscreen: { hidden: true }, settings: { hidden: true } }}
        onInit={handleKetcherInit}
        staticResourcesUrl={import.meta.env.BASE_URL}
        errorHandler={(message: string) => {
          props.onError(new Error(message));
        }}
      />
    </div>
  );
}

export { KetcherEditor };
