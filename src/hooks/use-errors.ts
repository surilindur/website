import { useState } from "react";

function useErrors() {
  const [errors, setErrors] = useState<Error[]>([]);

  const addError = (error: Error) => {
    setErrors((exs) => [...exs, error]);
  };

  const dismissError = (error: Error) => {
    setErrors((exs) => exs.filter((ex) => ex !== error));
  };

  return { errors, addError, dismissError };
}

export { useErrors };
