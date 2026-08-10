"use client";

import { useId } from "react";

interface FieldProps {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  error?: string;
  defaultValue?: string;
  autoFocus?: boolean;
  minLength?: number;
  inputMode?: "text" | "numeric" | "email" | "tel";
}

export function Field({
  label,
  name,
  type = "text",
  placeholder,
  autoComplete,
  required,
  error,
  defaultValue,
  autoFocus,
  minLength,
  inputMode,
}: FieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : undefined;

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-foreground">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        defaultValue={defaultValue}
        autoFocus={autoFocus}
        minLength={minLength}
        inputMode={inputMode}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
      />
      {error ? (
        <p id={describedBy} role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
