"use client";

import * as React from "react";

/* THE QUIET FIELDS — a real labeled input wearing the kit's field
   appearance (16px input text, 46px min height, 14px radius, danger
   border on aria-invalid). Label + error are wired through id /
   aria-describedby; the kit's field SVGs were references, this is the
   accessible control itself. */

export function MeField({
  label,
  error,
  id,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
}) {
  const uid = React.useId();
  const key = id || uid;
  return (
    <label className={`me-field${className ? ` ${className}` : ""}`} htmlFor={key}>
      {label}
      <input
        {...props}
        id={key}
        className="me-input"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${key}-error` : undefined}
      />
      {error ? (
        <span id={`${key}-error`} className="me-error" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}
