import { memo } from "react";
import { LEDGER_SCOPE_LABEL } from "../../../domain/category";
import { TransactionFilter } from "../../../domain/types";
import { SegmentedControl } from "../../../shared/components";
import { t } from "../../../i18n";

const SCOPE_OPTIONS: TransactionFilter["scope"][] = ["all", "operating", "debt"];

type LedgerScopeSwitchProps = {
  value: TransactionFilter["scope"];
  onChange: (scope: TransactionFilter["scope"]) => void;
};

/** Memoized: pass a stable `onChange`. Remounted with its screen when the language changes. */
export const LedgerScopeSwitch = memo(function LedgerScopeSwitch({ value, onChange }: LedgerScopeSwitchProps) {
  return (
    <SegmentedControl
      title={t("View")}
      options={SCOPE_OPTIONS}
      value={value}
      onChange={onChange}
      label={(scope) => t(LEDGER_SCOPE_LABEL[scope])}
    />
  );
});
