import { Input } from "@/components/ui/input";
import { useId } from "react";

function QueryEndpoint(props: {
  value: string | undefined;
  items: { value: string; label: string }[];
  onChange: (value: string | undefined) => void;
  disabled: boolean;
}) {
  const id = useId();

  return (
    <>
      <datalist id={id}>
        {props.items.map((i) => (
          <option value={i.value} key={i.value}>
            {i.label}
          </option>
        ))}
      </datalist>
      <Input
        aria-label="Query source"
        disabled={props.disabled}
        list={id}
        placeholder="https://example.org/sparql"
        defaultValue={props.value}
        onBlur={(e) => props.onChange(e.target.value.length > 0 ? e.target.value : undefined)}
      />
    </>
  );
}

export { QueryEndpoint };
