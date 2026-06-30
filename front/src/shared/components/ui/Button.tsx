import React from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
};

const sizeStyle: Record<Size, React.CSSProperties> = {
  sm: { height: 32, padding: "0 12px", fontSize: 13, borderRadius: "var(--r-md)" },
  md: { height: 38, padding: "0 14px", fontSize: 14, borderRadius: "var(--r-md)" },
  lg: { height: 44, padding: "0 16px", fontSize: 14, borderRadius: "var(--r-md)" },
};

const variantStyle: Record<Variant, React.CSSProperties> = {
  primary: { background: "var(--primary)", color: "var(--primary-contrast)", border: "1px solid transparent", fontWeight: 600 },
  secondary: { background: "var(--surface)", color: "var(--fg)", border: "1px solid var(--border)", fontWeight: 500 },
  ghost: { background: "transparent", color: "var(--fg)", border: "1px solid transparent", fontWeight: 500 },
  danger: { background: "var(--danger)", color: "#fff", border: "1px solid transparent", fontWeight: 600 },
};

export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  children,
  style,
  ...rest
}: Props) {
  const isDisabled = disabled || loading;

  return (
    <button
      {...rest}
      disabled={isDisabled}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        cursor: isDisabled ? "not-allowed" : "pointer",
        opacity: isDisabled ? 0.6 : 1,
        boxShadow: "var(--shadow-sm)",
        outline: "none",
        ...sizeStyle[size],
        ...variantStyle[variant],
        ...style,
      }}
      onFocus={(e) => (e.currentTarget.style.boxShadow = `var(--shadow-sm), var(--focus)`)}
      onBlur={(e) => (e.currentTarget.style.boxShadow = `var(--shadow-sm)`)}
    >
      {loading ? "..." : children}
    </button>
  );
}
