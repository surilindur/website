import { ButtonGroup } from "@/components/ui/button-group";
import { Button } from "@/components/ui/button";
import { useId } from "react";

function SelectToggle<T extends Record<string, string>>(props: {
  label: string;
  value: keyof T | undefined;
  items: T;
  disabled: boolean;
  onChange: (value: keyof T) => void;
}) {
  const uuid = useId();

  return (
    <ButtonGroup className="w-full flex flex-row col-start-1 col-end-3" aria-label={props.label}>
      {Object.entries(props.items).map(([value, label]) => (
        <Button
          id={`${uuid}-${value}`}
          className="grow"
          key={label}
          disabled={props.disabled}
          aria-pressed={props.value === value}
          variant={props.value === value ? "default" : "secondary"}
          onClick={() => props.onChange(value)}
        >
          {label}
        </Button>
      ))}
    </ButtonGroup>
  );
}

export { SelectToggle };
