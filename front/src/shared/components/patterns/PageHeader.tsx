import "./PageHeader.css";

import React from "react";

export default function PageHeader({
  title,
  description,
  right,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div className="page-header">
      <div className="page-header__title-wrap">
        <h1 className="page-header__title">{title}</h1>
        {description && <div className="page-header__description">{description}</div>}
      </div>

      {right && <div className="page-header__right">{right}</div>}
    </div>
  );
}
