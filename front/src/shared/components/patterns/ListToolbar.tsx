import Button from "../ui/Button";
import Input from "../ui/Input";
import "./ListToolbar.css";

type Props = {
  q: string;
  onChangeQ: (v: string) => void;
  placeholder?: string;
  onReset?: () => void;
  right?: React.ReactNode;
};

export default function ListToolbar({ q, onChangeQ, placeholder = "검색...", onReset, right }: Props) {
  return (
    <div className="list-toolbar">
      <div className="list-toolbar__left">
        <Input
          className="list-toolbar__query"
          value={q}
          onChange={(e) => onChangeQ(e.target.value)}
          placeholder={placeholder}
        />
        {onReset && (
          <Button variant="ghost" onClick={onReset}>
            초기화
          </Button>
        )}
      </div>

      <div className="list-toolbar__right">{right}</div>
    </div>
  );
}
