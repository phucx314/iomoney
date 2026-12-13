import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  ACCOUNT_KINDS,
  ACCOUNT_STATUSES,
  AccountDetails,
  AccountKind,
  AccountStatus,
  expiryState,
  expiryText,
  hasAccountNumber,
  parseExpiryInput,
  plansPaidFrom,
  sanitizeAccountNumber,
  sanitizeLast4,
  switchKind
} from "../../../domain/accounts";
import { copyAccountNumber, PictureRead, pickQrFromPhotos, QrScannerUnavailableError, readCameraPicture } from "../../../application/paymentQr";
import type { PaymentQrDraft } from "../../../data/paymentQrRepository";
import { accountFromQr, accountQrs, freeAccountName } from "../../../domain/accountFromQr";
import { BANKS, findBank } from "../../../domain/banks";
import type { Subscription } from "../../../domain/subscriptions";
import { AccountBalance } from "../../../domain/types";
import { parsePaymentQr } from "../../../domain/vietqr";
import { canLink, shortLinkNames, walletWarnings, WalletWarning } from "../../../domain/walletLinks";
import { t } from "../../../i18n";
import {
  BottomSheetModal,
  Card,
  CheckboxRow,
  DangerButton,
  Field,
  Icon,
  IconButton,
  MultiSelectButton,
  PrimaryButton,
  ScreenHeader,
  ScrollScreen,
  SecondaryButton,
  SectionHeader,
  SegmentedControl,
  SelectButton,
  useCommonStyles
} from "../../../shared/components";
import { typeExpiryInput } from "../../../shared/expiryInput";
import { formatSignedVnd } from "../../../shared/format";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { PRESSED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, useTheme } from "../../../theme";
import { AccountKindIcon, AccountMark, useAccountLook } from "../components/accountLook";
import { accountLabel, accountStatusLabel, kindGroupLabel, kindLabel } from "../components/accountText";
import { bankLeading } from "../components/BankMark";
import { HelpButton, HelpNote, LabelIconButton } from "../components/HelpTip";
import { oneOffQrProblem, QrScanner } from "../components/PaymentQrSheet";

type AccountsScreenProps = {
  accounts: AccountBalance[];
  /** For a card's plans and the plan count on each row. */
  subscriptions: Subscription[];
  today: string;
  onBack: () => void;
  /** Saves details (id null: a new account), and the opening balance when it was changed; returns an error to show, or null once saved. */
  onSave: (id: number | null, details: AccountDetails, openingBalance?: number, receiving?: PaymentQrDraft, links?: number[]) => Promise<string | null>;
  /** Deletes an unused account, or offers to mark a used one closed. */
  onDelete: (account: AccountBalance) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

/** Size of the logo or icon at the start of a row. */
const ROW_MARK = 40;

/**
 * Settings > Accounts & cards (also from Planning): what each account is (cash, bank, e-wallet,
 * card), its bank, a card's last 4 digits and expiry, and whether it is still in use. The opening
 * balance is there too, folded away: nobody is asked to fill it in.
 */
export function AccountsScreen({ accounts, subscriptions, today, onBack, onSave, onDelete, scrollOffset, onScrollOffsetChange }: AccountsScreenProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  /** undefined: closed; null: a new account. */
  const [editing, setEditing] = useState<AccountBalance | null | undefined>(undefined);
  const look = useAccountLook();
  const groups = useMemo(
    () => ACCOUNT_KINDS.map((kind) => ({ kind, items: accounts.filter((account) => account.kind === kind) })).filter((group) => group.items.length > 0),
    [accounts]
  );
  // A wallet whose linked card or bank account needs attention shows it on its own row.
  const linkWarnings = useMemo(() => new Map(walletWarnings(accounts, today).map((warning) => [warning.wallet, warning])), [accounts, today]);

  const titleColor = (account: AccountBalance) => {
    if (account.status === "closed") return colors.muted;
    if (account.status === "locked") return colors.warning;
    const linked = linkWarnings.get(account.name);
    if (linked) return linked.reason === "expired" ? colors.dangerText : colors.warning;
    const state = account.kind === "card" ? expiryState(account.expiry, today) : null;
    return state === "expired" ? colors.dangerText : state === "soon" ? colors.warning : undefined;
  };

  return (
    <View style={common.content}>
      <ScreenHeader
        title={t("Accounts & cards")}
        subtitle={t("Wallets, cards and bank accounts")}
        onBack={onBack}
        right={<IconButton icon="add" size={18} bordered label={t("Add account")} onPress={() => setEditing(null)} />}
      />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange} keyboardShouldPersistTaps="handled">
        {groups.map((group) => (
          <View key={group.kind}>
            <SectionHeader title={kindGroupLabel(group.kind)} />
            <Card style={common.rowsCard}>
              {group.items.map((account, index) => {
                const plans = plansPaidFrom(account.name, subscriptions).length;
                const linked = linkWarnings.get(account.name);
                const meta = [
                  account.issuer && account.issuer !== account.name ? account.issuer : "",
                  account.kind === "ewallet" && account.linkedTo.length ? t("linked {{names}}", { names: shortLinkNames(account.linkedTo, look.details) }) : "",
                  plans ? t("{{count}} plans", { count: plans }) : ""
                ]
                  .filter(Boolean)
                  .join(" · ");
                const color = titleColor(account);
                return (
                  <Pressable
                    key={account.id}
                    accessibilityRole="button"
                    accessibilityLabel={[accountLabel(account), meta].filter(Boolean).join(", ")}
                    style={({ pressed }) => [common.rowsCardRow, styles.row, index < group.items.length - 1 && common.rowDivider, pressed && styles.pressed]}
                    onPress={() => setEditing(account)}
                  >
                    <View style={[styles.mark, account.status === "closed" && styles.faded]}>
                      <AccountMark details={account} size={ROW_MARK} />
                    </View>
                    <View style={common.flex}>
                      <Text style={[common.rowTitle, color ? { color } : null]}>{accountLabel(account)}</Text>
                      {meta ? (
                        <Text style={common.rowMeta} numberOfLines={1}>
                          {meta}
                        </Text>
                      ) : null}
                      {linked ? <Text style={[common.rowMeta, { color: color ?? colors.warning }]}>{linkWarningText(linked, look.label(linked.account))}</Text> : null}
                    </View>
                    <Icon name="chevron-right" size={18} color={colors.muted} />
                  </Pressable>
                );
              })}
            </Card>
          </View>
        ))}
      </ScrollScreen>
      <AccountSheet
        account={editing}
        subscriptions={subscriptions}
        accounts={accounts}
        onClose={() => setEditing(undefined)}
        onSave={async (details, openingBalance, receiving, links) => {
          const error = await onSave(editing ? editing.id : null, details, openingBalance, receiving, links);
          if (!error) setEditing(undefined);
          return error;
        }}
        onDelete={(account) => {
          setEditing(undefined);
          onDelete(account);
        }}
      />
    </View>
  );
}

/** A wallet's row when a linked card or bank account needs attention: which one and why. */
export function linkWarningText(warning: WalletWarning, account: string) {
  if (warning.reason === "expired") return t("Linked card has expired: {{name}}", { name: account });
  if (warning.reason === "soon") return t("Linked card expires soon: {{name}}", { name: account });
  if (warning.reason === "locked") return t("Linked account is locked: {{name}}", { name: account });
  return t("Linked account is closed: {{name}}", { name: account });
}

const emptyDetails = (): AccountDetails => ({ name: "", kind: "bank", issuer: "", bankId: "", accountNumber: "", last4: "", expiry: "", status: "active" });

/** "Other" in the bank picker: a name typed by hand. */
const OTHER_BANK = "";
const BANK_OPTIONS = [...BANKS.map((bank) => bank.id), OTHER_BANK];
const bankOptionLabel = (id: string) => findBank(id)?.shortName ?? t("Other");

/**
 * Adds (account null) or edits an account. Also opened from any account picker's "+ Add account"
 * (the app renders it then, with no delete).
 */
export function AccountSheet({
  account,
  subscriptions,
  accounts,
  onClose,
  onSave,
  onDelete
}: {
  account: AccountBalance | null | undefined;
  subscriptions: Subscription[];
  /** Every account: a name suggested from a QR is a free one, and a wallet picks its links from them. */
  accounts: AccountBalance[];
  onClose: () => void;
  /**
   * `receiving`: the scanned QR, when the user also wants it in My receiving accounts. `links`: a
   * wallet's linked accounts by id (undefined for other kinds).
   */
  onSave: (details: AccountDetails, openingBalance?: number, receiving?: PaymentQrDraft, links?: number[]) => Promise<string | null>;
  onDelete?: (account: AccountBalance) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const look = useAccountLook();
  const names = accounts.map((item) => item.name);
  const visible = account !== undefined;
  const [details, setDetails] = useState<AccountDetails>(emptyDetails);
  const [expiryInput, setExpiryInput] = useState("");
  const [problem, setProblem] = useState("");
  const [last4Note, setLast4Note] = useState(false);
  const [help, setHelp] = useState(false);
  const [balanceOpen, setBalanceOpen] = useState(false);
  const [balanceText, setBalanceText] = useState("");
  const [balanceChanged, setBalanceChanged] = useState(false);
  // A scanned QR: what it offers for My receiving accounts, and whether the user wants that.
  const [scanning, setScanning] = useState(false);
  const [reading, setReading] = useState(false);
  const [receiving, setReceiving] = useState<PaymentQrDraft | null>(null);
  const [alsoReceive, setAlsoReceive] = useState(true);
  const [copied, setCopied] = useState(false);
  // A wallet's linked bank accounts and cards, by name while editing (saved by id).
  const [links, setLinks] = useState<string[]>([]);

  useEffect(() => {
    if (!visible) return;
    const next: AccountDetails = account
      ? {
          name: account.name,
          kind: account.kind,
          issuer: account.issuer,
          bankId: account.bankId,
          accountNumber: account.accountNumber,
          last4: account.last4,
          expiry: account.expiry,
          status: account.status
        }
      : emptyDetails();
    setDetails(next);
    setExpiryInput(expiryText(next.expiry));
    setProblem("");
    setLast4Note(false);
    setHelp(false);
    setBalanceOpen(false);
    setBalanceText(account && account.openingBalance ? formatMoneyInput(account.openingBalance) : "");
    setBalanceChanged(false);
    setScanning(false);
    setReading(false);
    setReceiving(null);
    setAlsoReceive(true);
    setCopied(false);
    setLinks(account?.linkedTo ?? []);
  }, [visible, account?.id]);

  /**
   * The first QR that is an account of a known bank or wallet fills the form; the user can change
   * anything before saving. Anything else, a code made for one payment too, leaves the form as it
   * is and says why.
   */
  const fillFromRead = ({ codes }: PictureRead) => {
    const { usable, blocked } = accountQrs(codes);
    const fill = usable.map(accountFromQr).find((item) => item !== null);
    if (!fill) {
      setProblem(
        blocked
          ? oneOffQrProblem(blocked)
          : codes.length === 0
            ? t("No QR code found in this picture. Nothing was saved. Try a clearer or closer one.")
            : codes.every((code) => code.kind === "damaged")
              ? t("This QR code is damaged: its check digits do not match. Nothing was saved. Try a clearer picture.")
              : t("This QR is not a bank or wallet account IOMoney knows.")
      );
      return;
    }
    const otherNames = names.filter((name) => name !== account?.name);
    setDetails((current) => ({
      ...current,
      kind: fill.kind,
      bankId: fill.bankId,
      issuer: fill.issuer,
      accountNumber: fill.accountNumber,
      last4: fill.last4,
      expiry: "",
      name: current.name.trim() ? current.name : freeAccountName(fill.suggestedName, otherNames)
    }));
    setLast4Note(false);
    setReceiving(fill.receiving);
    setAlsoReceive(true);
    setProblem("");
  };

  const readPicture = async (read: () => Promise<PictureRead | null>) => {
    setReading(true);
    try {
      const result = await read();
      if (result) fillFromRead(result);
    } catch (error) {
      setProblem(
        error instanceof QrScannerUnavailableError ? t("This phone cannot read QR codes from pictures (Google Play services are missing).") : t("This picture could not be opened.")
      );
    } finally {
      setReading(false);
    }
  };

  const change = (part: Partial<AccountDetails>) => {
    setDetails((current) => ({ ...current, ...part }));
    setProblem("");
    setCopied(false);
  };
  const changeKind = (kind: AccountKind) => {
    setDetails((current) => switchKind(current, kind));
    setLast4Note(false);
    setProblem("");
    setCopied(false);
  };
  const copyNumber = () => {
    copyAccountNumber(details.accountNumber)
      .then(() => setCopied(true))
      .catch(() => undefined);
  };
  const save = async () => {
    const expiry = details.kind === "card" ? parseExpiryInput(expiryInput) : "";
    if (expiry === null) {
      setProblem(t("Enter the expiry as MM/YY."));
      return;
    }
    // Only a balance the user opened and changed is written; otherwise the saved one stays.
    const error = await onSave(
      { ...details, expiry },
      balanceChanged ? parseMoneyInput(balanceText) : undefined,
      receiving && alsoReceive && details.kind !== "card" ? receiving : undefined,
      details.kind === "ewallet" ? linkable.filter((item) => links.includes(item.name)).map((item) => item.id) : undefined
    );
    if (error) setProblem(error);
  };
  const plans = account ? plansPaidFrom(account.name, subscriptions) : [];
  // What this wallet may be linked to: the user's bank accounts and cards that are not closed.
  const linkable = accounts.filter((item) => item.id !== account?.id && canLink({ ...details, name: details.name || "\u0000" }, item));
  const linkNames = linkable.map((item) => item.name);
  const isCard = details.kind === "card";
  const numbered = hasAccountNumber(details.kind);
  // An older bank account or wallet with only its last 4: shown until the full number is typed.
  const onlyLast4 = numbered && !details.accountNumber && details.last4 ? details.last4 : "";

  return (
    <BottomSheetModal
      visible={visible}
      title={account ? t("Edit account") : t("New account")}
      onClose={onClose}
      footer={
        <>
          {account && onDelete ? <DangerButton icon="trash" text={t("Delete")} onPress={() => onDelete(account)} /> : null}
          <PrimaryButton icon="save" text={t("Save")} onPress={() => void save()} />
        </>
      }
    >
      <View style={styles.stack}>
        {problem ? <Text style={[common.hint, { color: colors.dangerText }]}>{problem}</Text> : null}
        {/* Cards have no payment QR: they stay typed by hand. */}
        {details.kind !== "card" ? (
          <View style={styles.scanRow}>
            <SecondaryButton icon="qr" text={t("Scan QR")} onPress={() => setScanning(true)} disabled={reading} style={styles.scanButton} />
            <SecondaryButton icon="image" text={t("QR photo")} onPress={() => void readPicture(pickQrFromPhotos)} disabled={reading} style={styles.scanButton} />
          </View>
        ) : null}
        <Field label={t("Name")} value={details.name} onChangeText={(name) => change({ name })} placeholder={t("e.g. Techcombank, MoMo")} />
        <SelectButton<AccountKind>
          title={t("Kind")}
          options={ACCOUNT_KINDS}
          value={details.kind}
          onChange={changeKind}
          label={kindLabel}
          leading={(kind, size) => <AccountKindIcon kind={kind} size={size} />}
        />
        {details.kind !== "cash" ? (
          <SelectButton
            title={t("Bank or wallet")}
            options={BANK_OPTIONS}
            value={details.bankId || OTHER_BANK}
            onChange={(bankId) => change({ bankId, issuer: bankId ? "" : details.issuer })}
            label={bankOptionLabel}
            leading={bankLeading}
            searchable
            pinned={[OTHER_BANK]}
          />
        ) : null}
        {details.kind !== "cash" && !details.bankId ? (
          <Field label={t("Bank or wallet name")} value={details.issuer} onChangeText={(issuer) => change({ issuer })} placeholder={t("Optional")} />
        ) : null}
        {numbered ? (
          <Field
            label={t("Account number")}
            labelAction={details.accountNumber ? <LabelIconButton icon="copy" label={t("Copy account number")} onPress={copyNumber} /> : undefined}
            value={details.accountNumber}
            keyboardType="numeric"
            placeholder={onlyLast4 ? `••${onlyLast4}` : "0123456789"}
            onChangeText={(value) => change({ accountNumber: sanitizeAccountNumber(value) })}
            hint={copied ? t("Copied") : onlyLast4 ? t("Only the last 4 digits are saved. Type the full number to keep it.") : undefined}
          />
        ) : null}
        {isCard ? (
          <Field
            label={t("Last 4 digits")}
            labelAction={<HelpButton open={help} onPress={() => setHelp((open) => !open)} label={t("Why only 4 digits?")} />}
            value={details.last4}
            keyboardType="numeric"
            placeholder="4321"
            onChangeText={(value) => {
              const clean = sanitizeLast4(value);
              setLast4Note(clean.trimmed);
              change({ last4: clean.last4 });
            }}
            hint={last4Note ? t("Only the last 4 digits are kept. IOMoney never saves a full card number.") : undefined}
          />
        ) : null}
        {help && isCard ? <HelpNote lines={[t("Enough to tell your cards apart; the full number and CVV are never stored.")]} /> : null}
        {details.kind === "card" ? (
          <Field
            label={t("Expires")}
            value={expiryInput}
            keyboardType="numeric"
            placeholder="MM/YY"
            format={typeExpiryInput}
            onChangeText={(value) => {
              setExpiryInput(value);
              setProblem("");
            }}
          />
        ) : null}
        {details.kind === "ewallet" ? (
          <MultiSelectButton
            title={t("Linked to")}
            options={linkNames}
            values={links.filter((name) => linkNames.includes(name))}
            onChange={setLinks}
            label={look.label}
            leading={look.leading}
            summary={links.some((name) => linkNames.includes(name)) ? shortLinkNames(links.filter((name) => linkNames.includes(name)), look.details) : t("Not linked")}
            empty={t("Add a bank account or card first.")}
          />
        ) : null}
        {account && account.kind !== "ewallet" && account.linkedBy.length > 0 ? (
          <Text style={common.hint}>{t("Linked to {{names}}", { names: account.linkedBy.join(", ") })}</Text>
        ) : null}
        {receiving && details.kind !== "card" ? (
          <CheckboxRow
            checked={alsoReceive}
            label={t("Also use to receive money")}
            hint={t("Saves the QR in My receiving accounts too.")}
            onPress={() => setAlsoReceive((on) => !on)}
          />
        ) : null}
        {account ? (
          <SegmentedControl<AccountStatus> title={t("Status")} options={ACCOUNT_STATUSES} value={details.status} onChange={(status) => change({ status })} label={accountStatusLabel} />
        ) : null}
        {/* Folded away: nothing asks for it, and an old value stays unless it is changed here. */}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: balanceOpen }}
          style={({ pressed }) => [styles.foldRow, pressed && styles.pressed]}
          onPress={() => setBalanceOpen((open) => !open)}
        >
          <Text style={[common.rowTitle, common.flex]}>{t("Opening balance (optional)")}</Text>
          <Icon name={balanceOpen ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
        </Pressable>
        {balanceOpen ? (
          <Field
            label={t("Opening balance")}
            value={balanceText}
            money
            keyboardType="decimal-pad"
            onChangeText={(value) => {
              setBalanceText(value);
              setBalanceChanged(true);
            }}
            hint={account ? t("Balance now: {{amount}}", { amount: formatSignedVnd(account.currentBalance) }) : undefined}
          />
        ) : null}
        {plans.length > 0 ? (
          <View>
            <Text style={[common.label, styles.groupLabel]}>{t("Plans paid from it")}</Text>
            {plans.map((plan) => (
              <Text key={plan.uid} style={common.rowMeta}>
                {plan.name}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
      <QrScanner
        visible={scanning}
        onClose={() => setScanning(false)}
        onCode={(payload) => {
          setScanning(false);
          fillFromRead({ codes: [parsePaymentQr(payload)], text: null, textLoading: false });
        }}
        onPicture={(uri) => {
          setScanning(false);
          void readPicture(() => readCameraPicture(uri));
        }}
      />
    </BottomSheetModal>
  );
}

const useStyles = makeStyles((theme) => ({
  stack: { gap: theme.space.md },
  scanRow: { flexDirection: "row", flexWrap: "wrap", gap: theme.space.sm },
  scanButton: { flexGrow: 1, flexBasis: "40%" },
  groupLabel: { marginTop: theme.space.sm, marginBottom: theme.space.xs },
  row: { flexDirection: "row", alignItems: "center", gap: theme.space.md },
  mark: { alignItems: "center" },
  faded: { opacity: PRESSED_OPACITY },
  pressed: { opacity: PRESSED_OPACITY },
  foldRow: { flexDirection: "row", alignItems: "center", gap: theme.space.sm, paddingVertical: theme.space.xs }
}));
