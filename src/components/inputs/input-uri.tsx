import { Input } from "@/components/ui/input";

function InputUri(props: {
  value: string | undefined;
  disabled: boolean;
  onChange: (value: string | undefined) => void;
}) {
  return (
    <Input
      className="w-full"
      aria-label="Term IRI"
      value={props.value}
      disabled={props.disabled}
      onChange={(e) =>
        props.onChange(
          e.target.value.length > 0 && URL.canParse(e.target.value) ? e.target.value : undefined,
        )
      }
    />
  );
}

export { InputUri };
