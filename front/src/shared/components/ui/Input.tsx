import React from "react";

type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  helperText?: string;
  errorText?: string;
};

export default function Input({ label, helperText, errorText, style, ...rest }: Props) {
  const hasError = Boolean(errorText);

  return (
    <label style={{ display: "grid", gap: 6 }}>
      {label && <span style={{ fontSize: 13, color: "var(--muted)" }}>{label}</span>}

      <input
        {...rest}
        style={{
          height: 40,
          padding: "0 12px",
          borderRadius: "var(--r-md)",
          border: `1px solid ${hasError ? "var(--danger)" : "var(--border)"}`,
          background: "var(--surface)",
          color: "var(--fg)",
          outline: "none",
          ...style,
        }}
        onFocus={(e) => (e.currentTarget.style.boxShadow = "var(--focus)")}
        onBlur={(e) => (e.currentTarget.style.boxShadow = "none")}
      />

      {hasError ? (
        <span style={{ fontSize: 12, color: "var(--danger)" }}>{errorText}</span>
      ) : helperText ? (
        <span style={{ fontSize: 12, color: "var(--muted)" }}>{helperText}</span>
      ) : null}
    </label>
  );
}
