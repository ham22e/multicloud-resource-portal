import React from "react";

type CardStyle = {
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
};

export function Card({ children, style, className }: CardStyle) {
  return (
    <div
      className={className}
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        boxShadow: "var(--shadow-md)",
        overflow: "hidden",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  right,
  style,
  className,
}: {
  title: React.ReactNode;
  right?: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
}) {
  return (
    <div
      className={className}
      style={{
        padding: "var(--s-5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        borderBottom: "1px solid var(--border)",
        ...style,
      }}
    >
      <div style={{ fontWeight: 700, fontSize: 16, color: "var(--fg)" }}>{title}</div>
      {right}
    </div>
  );
}

export function CardBody({
  children,
  style,
  className,
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
}) {
  return (
    <div className={className} style={{ padding: "var(--s-5)", ...style }}>
      {children}
    </div>
  );
}
