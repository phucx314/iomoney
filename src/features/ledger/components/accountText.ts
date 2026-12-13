import { AccountDetails, AccountKind, AccountStatus, CardWarning, labelParts } from "../../../domain/accounts";
import type { IconName } from "../../../shared/icons/Icon";
import { t } from "../../../i18n";

/** The icon of each kind of account. */
export const KIND_ICONS: Record<AccountKind, IconName> = { cash: "cash", bank: "landmark", ewallet: "phone", card: "card", other: "wallet" };

export function kindLabel(kind: AccountKind) {
  if (kind === "cash") return t("Cash");
  if (kind === "bank") return t("Bank account");
  if (kind === "ewallet") return t("E-wallet");
  if (kind === "card") return t("Card");
  return t("Other");
}

/** A group's title in the list ("Cards", "E-wallets"...). */
export function kindGroupLabel(kind: AccountKind) {
  if (kind === "cash") return t("Cash");
  if (kind === "bank") return t("Bank accounts");
  if (kind === "ewallet") return t("E-wallets");
  if (kind === "card") return t("Cards");
  return t("Other accounts");
}

export function accountStatusLabel(status: AccountStatus) {
  if (status === "locked") return t("Locked");
  if (status === "closed") return t("Closed");
  return t("In use");
}

/** "Techcombank ••4321 · expires 08/27", with "locked" / "closed" when it is. */
export function accountLabel(details: Pick<AccountDetails, "name" | "last4" | "expiry" | "kind" | "status">) {
  const parts = labelParts(details);
  return [
    parts.name,
    parts.expiry ? t("expires {{date}}", { date: parts.expiry }) : "",
    details.status !== "active" ? accountStatusLabel(details.status).toLowerCase() : ""
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "Card ••4321 expires soon: 3 plans need a new card." and the like, for the banner and the bell. */
export function cardWarningTitle(warning: CardWarning) {
  const name = labelParts(warning.account).name;
  const count = warning.plans.length;
  if (warning.reason === "expired") return t("{{name}} has expired: {{count}} plans need another card", { name, count });
  if (warning.reason === "soon") return t("{{name}} expires soon: {{count}} plans need another card", { name, count });
  if (warning.reason === "locked") return t("{{name}} is locked: {{count}} plans are still charged to it", { name, count });
  return t("{{name}} is closed: {{count}} plans are still charged to it", { name, count });
}

/** The plans, for under the title. */
export function cardWarningPlans(warning: CardWarning) {
  const plans = warning.plans.map((plan) => plan.name).join(", ");
  return warning.via.length > 0 ? `${plans} · ${t("via {{name}}", { name: warning.via.join(", ") })}` : plans;
}
