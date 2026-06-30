import type { ReactNode } from "react";
import "./patterns/ListToolbar.css";

type Props = {
  q: string;
  onChangeQ: (value: string) => void;
  right?: ReactNode;
  placeholder?: string;
};

export default function ListToolbar({ q, onChangeQ, right, placeholder = "검색..." }: Props) {
  return (
    <div className="list-toolbar">
      <input
        value={q}
        onChange={(e) => onChangeQ(e.target.value)}
        placeholder={placeholder}
        className="list-toolbar__query"
      />
      <div className="list-toolbar__right">{right}</div>
    </div>
  );
}
