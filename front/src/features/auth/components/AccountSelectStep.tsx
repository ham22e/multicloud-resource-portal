import { useState } from "react";
import { Card, CardBody, CardHeader } from "../../../shared/components/ui/Card";
import Button from "../../../shared/components/ui/Button";

interface Props {
  accounts: string[];
  onConfirm: (selected: string) => void;
  onBack: () => void;
}

export default function AccountSelectStep({ accounts, onConfirm, onBack }: Props) {
  const [selected, setSelected] = useState(accounts[0] ?? "");

  return (
    <Card className="account-select-card">
      <CardHeader
        title="계정 선택"
        right={<span className="login-form-card__badge">관리자 포털</span>}
      />
      <CardBody className="account-select-card__body">
        <p className="account-select-card__lead">로그인한 사용자 계정 중 접속할 계정을 선택하세요.</p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onConfirm(selected);
          }}
          className="account-select-form"
        >
          <div className="account-select-list" role="group" aria-label="계정 선택">
            {accounts.map((account) => (
              <label key={account} className="account-select-item">
                <input
                  type="radio"
                  name="account"
                  value={account}
                  checked={selected === account}
                  onChange={() => setSelected(account)}
                />
                <span>{account}</span>
              </label>
            ))}
          </div>

          <div className="account-select-actions">
            <Button type="button" variant="ghost" onClick={onBack}>
              이전
            </Button>
            <Button type="submit">선택하고 진행</Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
