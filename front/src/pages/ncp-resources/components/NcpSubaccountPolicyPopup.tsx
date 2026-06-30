import type { NcpSubaccountRow } from "../../account-resources/accountResourcesTypes";
import { toText } from "../../account-resources/accountResourcesUtils";

type Props = {
  row: NcpSubaccountRow | null;
  onClose: () => void;
};

export default function NcpSubaccountPolicyPopup({ row, onClose }: Props) {
  if (!row) return null;

  return (
    <section
      className="account-resource-page__acg-policy-popup-backdrop"
      onClick={onClose}
    >
      <section
        className="account-resource-page__subaccount-policy-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="subaccount-policy-popup-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="account-resource-page__subaccount-policy-popup__header">
          <div className="account-resource-page__subaccount-policy-popup__meta-wrap">
            <h3 className="account-resource-page__subaccount-policy-popup__title" id="subaccount-policy-popup-title">
              할당 정책
            </h3>
            <div className="account-resource-page__subaccount-policy-popup__meta-row">
              <p className="account-resource-page__subaccount-policy-popup__meta-line">
                <span className="account-resource-page__subaccount-policy-popup__meta-label">로그인 아이디</span>
                <span className="account-resource-page__subaccount-policy-popup__meta-value">
                  {toText(row.loginId, "-")}
                </span>
              </p>
              <p className="account-resource-page__subaccount-policy-popup__meta-line">
                <span className="account-resource-page__subaccount-policy-popup__meta-label">사용자명</span>
                <span className="account-resource-page__subaccount-policy-popup__meta-value">
                  {toText(row.userName, "-")}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            className="account-resource-page__acg-policy-popup__close"
            onClick={onClose}
            aria-label="팝업 닫기"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              close
            </span>
          </button>
        </header>
        {(row.policyNames ?? []).length === 0 ? (
          <p className="account-resource-page__subaccount-policy-popup__empty">할당된 정책이 없습니다.</p>
        ) : (
          <ul className="account-resource-page__subaccount-policy-popup__list">
            {row.policyNames.map((policyName, index) => (
              <li key={`${policyName}-${index}`} className="account-resource-page__subaccount-policy-popup__item">
                {policyName}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
