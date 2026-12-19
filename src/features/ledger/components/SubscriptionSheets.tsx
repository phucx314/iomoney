import { AccountMark, useAccountLook } from "./accountLook";
import { BrandTile, SubscriptionIcon, useBrandIcons } from "./brandIconLook";
import { ICON_MONOGRAM, matchBrandIcon } from "../../../domain/brandIcons";
import { ReactNode, useEffect, useRef, useState } from "react";
import { Linking, Text, TextInput, View } from "react-native";
import type { SubscriptionDraft } from "../../../data/subscriptionRepository";
import { categoryLabel } from "../../../domain/category";
import {
  compareDates,
  dateOf,
  isDate,
  paymentHistory,
  Subscription,
  parseKeywords,
  Rates,
  SUBSCRIPTION_CATEGORY,
  SUBSCRIPTION_CURRENCIES,
  SUBSCRIPTION_UNITS,
  suggestKeywords,
  forecastVnd,
  listPriceGap,
  SubscriptionCycleUnit,
  SubscriptionPayment
} from "../../../domain/subscriptions";
import { t } from "../../../i18n";
import {
  AmountField,
  BottomSheetModal,
  categoryLeading,
  ChipGroup,
  DateField,
  DetailRow,
  Field,
  Icon,
  Pill,
  PillButton,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
  SelectButton,
  SuggestionChips,
  ToggleSwitch,
  useCommonStyles
} from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, useTheme } from "../../../theme";
import { markMargins } from "../../../shared/markRoom";
import { ActionOption } from "./BulkActionsToolbar";
import { dueQuestion, everyText, formatPrice, priceText, renewalText, statusLabel, statusTone, unitLabel, vndEstimate } from "./subscriptionText";
import { renewalInfo } from "../../../domain/subscriptions";
import { SubscriptionField, subscriptionDraftProblem } from "../../../domain/subscriptionDraft";
import { HelpButton, HelpNote } from "./HelpTip";
import { MANAGE_PRESETS, orderedPresets } from "../../../domain/manageLinks";
import { fetchedAtText, FetchedRates, rateOrigin } from "../../../domain/exchangeRates";
import { billAnchor, billDueDay, DEFAULT_REMIND_DAYS, DEFAULT_REMIND_TIME, isBill, nextDueDate, SubscriptionKind } from "../../../domain/bills";

/** Bills: how many days before the due date the first reminder comes, and at what time. */
const REMIND_DAYS = [0, 1, 2, 3, 5, 7];
const REMIND_TIMES = ["07:00", "09:00", "12:00", "18:00", "20:00"];
const KINDS: SubscriptionKind[] = ["subscription", "bill"];
/** A new bill's category until the user picks one. */
const BILL_CATEGORY = "Electricity";

/** "Automatic" in the icon picker: matched by name or link. */
const AUTO_ICON = "";
/** The plan's icon at the start of its details. */
const DETAIL_ICON = 44;

/** The logo or icon before the account in "Paid from". */
const PAID_FROM_MARK = 24;

/** Payments shown in a subscription's history before the rest are summed up. */
const HISTORY_ROWS = 6;

/** A subscription's status as the shared Pill, in its status role's pair. */
export function StatusPill({ subscription }: { subscription: Pick<Subscription, "status"> }) {
  const { colors } = useTheme();
  const tone = statusTone(subscription.status, colors);
  return <Pill text={statusLabel(subscription.status)} color={tone.color} background={tone.background} />;
}

/** A save that failed: at the top of the form, in the danger text color. */
function FormProblem({ text }: { text: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.hintRow} accessibilityRole="alert">
      <Icon name="alert" size={16} color={colors.danger} />
      <Text style={[styles.problem, { flex: 1 }]}>{text}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Add / edit
// ---------------------------------------------------------------------------

const emptyDraft = (account: string, category: string): SubscriptionDraft => {
  const today = dateOf(new Date());
  return {
    name: "",
    amount: 0,
    cycleCount: 1,
    cycleUnit: "month",
    nextRenewal: today,
    account,
    category,
    note: "",
    startDate: today,
    trial: false,
    trialEnd: "",
    currency: "VND",
    merchantKeywords: [],
    kind: "subscription",
    remindDays: DEFAULT_REMIND_DAYS,
    remindTime: DEFAULT_REMIND_TIME,
    recordOnPaid: false
  };
};

const draftOf = (item: Subscription): SubscriptionDraft => ({
  name: item.name,
  amount: item.amount,
  cycleCount: item.cycleCount,
  cycleUnit: item.cycleUnit,
  nextRenewal: item.nextRenewal,
  account: item.account,
  category: item.category,
  note: item.note,
  startDate: item.startDate,
  trial: item.status === "trial",
  trialEnd: item.trialEnd,
  currency: item.currency,
  merchantKeywords: item.merchantKeywords,
  manageUrl: item.manageUrl,
  iconSlug: item.iconSlug,
  kind: item.kind ?? "subscription",
  remindDays: item.remindDays ?? DEFAULT_REMIND_DAYS,
  remindTime: item.remindTime ?? DEFAULT_REMIND_TIME,
  recordOnPaid: item.recordOnPaid === true,
  anchorDate: item.anchorDate
});

/**
 * Adds or edits a subscription. A trial's first charge is when it ends, so the next renewal follows
 * the trial's end while it is a trial. `onSave` returns an error to show, or null once saved.
 */
export function SubscriptionEditorSheet({
  visible,
  subscription,
  accounts,
  categories,
  busy,
  rates,
  ownRates,
  fetchedRates,
  onRateChange,
  onClose,
  onSave
}: {
  visible: boolean;
  subscription: Subscription | null;
  accounts: string[];
  categories: string[];
  busy: boolean;
  /** VND per unit of each currency for estimates: the user's own rate, else the fetched one. */
  rates: Rates;
  /** The rates the user typed, and the ones fetched from the bank: the field says which one it shows. */
  ownRates: Rates;
  fetchedRates: FetchedRates | null;
  /** Saves the user's own rate; 0 removes it (back to the fetched rate). */
  onRateChange: (currency: string, rate: number) => void;
  onClose: () => void;
  onSave: (draft: SubscriptionDraft) => Promise<string | null>;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const fallbackCategory = categories.includes(SUBSCRIPTION_CATEGORY) ? SUBSCRIPTION_CATEGORY : categories[0] ?? SUBSCRIPTION_CATEGORY;
  const [draft, setDraft] = useState<SubscriptionDraft>(() => emptyDraft(accounts[0] ?? "", fallbackCategory));
  const [amountText, setAmountText] = useState("");
  const [countText, setCountText] = useState("1");
  const [dueDayText, setDueDayText] = useState("");
  const dueDayRef = useRef<TextInput>(null);
  const [problem, setProblem] = useState("");
  // A field that stops the save: its message shows under it, and the box gets the focus.
  const [fieldError, setFieldError] = useState<{ field: SubscriptionField; message: string } | null>(null);
  const nameRef = useRef<TextInput>(null);
  const amountRef = useRef<TextInput>(null);
  const countRef = useRef<TextInput>(null);
  const linkRef = useRef<TextInput>(null);
  const [keywordsText, setKeywordsText] = useState("");
  const [rateText, setRateText] = useState("");
  const [help, setHelp] = useState<"price" | "rate" | "manage" | "remind" | null>(null);
  const toggleHelp = (which: "price" | "rate" | "manage" | "remind") => setHelp((open) => (open === which ? null : which));

  useEffect(() => {
    if (!visible) return;
    const next = subscription ? draftOf(subscription) : emptyDraft(accounts[0] ?? "", fallbackCategory);
    setDraft(next);
    setAmountText(next.amount > 0 ? formatMoneyInput(next.amount) : "");
    setCountText(String(next.cycleCount));
    setDueDayText(String(billDueDay({ anchorDate: next.anchorDate ?? next.nextRenewal, nextRenewal: next.nextRenewal })));
    setKeywordsText((next.merchantKeywords ?? []).join(", "));
    setHelp(null);
    setProblem("");
    setFieldError(null);
  }, [visible, subscription?.id]);
  const currency = draft.currency ?? "VND";
  // What the plan's last charge taught, while it is still in that currency.
  const learned = subscription && subscription.currency === currency ? subscription.learnedRate ?? null : null;
  useEffect(() => {
    if (visible) setRateText(rates[currency] ? formatMoneyInput(rates[currency]) : "");
  }, [visible, currency]);
  const origin = rateOrigin(currency, ownRates, fetchedRates);
  // New rates fetched while the form is open show at once, unless the user's own rate is in the field.
  useEffect(() => {
    if (visible && origin.kind === "auto") setRateText(formatMoneyInput(origin.rate));
  }, [fetchedRates?.fetchedAt]);
  const originText =
    origin.kind === "own" ? t("Your own rate") : origin.kind === "auto" ? t("Vietcombank sell rate · updated {{time}}", { time: fetchedAtText(origin.fetchedAt) }) : "";

  // A known service gets its usual merchant words, until the user types their own.
  const setName = (name: string) => {
    const before = suggestKeywords(draft.name).join(", ");
    if (!subscription && (keywordsText === "" || keywordsText === before)) {
      const words = suggestKeywords(name);
      setKeywordsText(words.join(", "));
      change({ name, merchantKeywords: words });
      return;
    }
    change({ name });
  };

  const change = (part: Partial<SubscriptionDraft>) => {
    setDraft((current) => ({ ...current, ...part }));
    setProblem("");
    setFieldError((current) => (current && current.field in part ? null : current));
  };
  const errorFor = (field: SubscriptionField) => (fieldError?.field === field ? fieldError.message : undefined);
  // Editing a trial's end moves its first charge with it.
  const setTrialEnd = (trialEnd: string) => change({ trialEnd, nextRenewal: trialEnd });
  const setTrial = (trial: boolean) => change(trial ? { trial, trialEnd: isDate(draft.trialEnd) ? draft.trialEnd : draft.nextRenewal } : { trial });
  const bill = isBill(draft);
  // A monthly bill is set by its due day; the 31st comes back after shorter months (billAnchor).
  const monthlyBill = bill && draft.cycleUnit === "month" && draft.cycleCount === 1;
  const setKind = (kind: SubscriptionKind) =>
    change(
      kind === "bill"
        ? // "Subscriptions" is no bill's category: the usual one instead (the user may pick another).
          { kind, trial: false, currency: "VND", category: draft.category === SUBSCRIPTION_CATEGORY ? (categories.includes(BILL_CATEGORY) ? BILL_CATEGORY : categories[0] ?? draft.category) : draft.category }
        : { kind }
    );
  const setDueDay = (text: string) => {
    const digits = text.replace(/\D/g, "").slice(0, 2);
    setDueDayText(digits);
    setFieldError((current) => (current?.field === "dueDay" ? null : current));
    const day = Number(digits);
    if (day < 1 || day > 31) return;
    const nextRenewal = nextDueDate(day, dateOf(new Date()));
    change({ nextRenewal, anchorDate: billAnchor(day, nextRenewal, draft) });
  };

  const save = async () => {
    // A monthly bill's due day is checked as typed, before the date it gives.
    const found = subscriptionDraftProblem(monthlyBill ? { ...draft, dueDay: Number(dueDayText) } : draft);
    if (found) {
      setFieldError(found);
      setProblem("");
      const box = { name: nameRef, amount: amountRef, cycleCount: countRef, manageUrl: linkRef, dueDay: dueDayRef, nextRenewal: null, trialEnd: null, remindDays: null, remindTime: null }[found.field];
      // Focusing scrolls the sheet to the box (useKeepFocusedFieldVisible).
      box?.current?.focus();
      return;
    }
    const error = await onSave(draft);
    if (error) setProblem(error);
  };

  const look = useAccountLook();
  const accountOptions = accounts.includes(draft.account) || !draft.account ? accounts : [draft.account, ...accounts];
  // Icon: matched by name or link ("Automatic"), letters, or any brand of the bundled set and the pack.
  const brandIcons = useBrandIcons();
  const iconOptions = [AUTO_ICON, ICON_MONOGRAM, ...brandIcons.map((icon) => icon.slug)];
  const autoIcon = matchBrandIcon(draft.name, draft.manageUrl ?? "", brandIcons);
  const iconLabel = (slug: string) =>
    slug === AUTO_ICON
      ? autoIcon
        ? t("Automatic: {{name}}", { name: autoIcon.title })
        : t("Automatic: letters")
      : slug === ICON_MONOGRAM
        ? t("Letters")
        : brandIcons.find((icon) => icon.slug === slug)?.title ?? slug;
  const iconLeading = (slug: string, size: number) => (
    <BrandTile icon={slug === AUTO_ICON ? autoIcon : slug === ICON_MONOGRAM ? null : brandIcons.find((icon) => icon.slug === slug) ?? null} name={draft.name} size={size} />
  );
  const categoryOptions = categories.includes(draft.category) || !draft.category ? categories : [draft.category, ...categories];

  return (
    <BottomSheetModal
      visible={visible}
      title={bill ? (subscription ? t("Edit bill") : t("New bill")) : subscription ? t("Edit subscription") : t("New subscription")}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton icon="close" text={t("Cancel")} onPress={onClose} />
          <PrimaryButton icon="save" text={t("Save")} onPress={() => void save()} disabled={busy} />
        </>
      }
    >
      <View style={styles.stack}>
        {problem ? <FormProblem text={problem} /> : null}
        <SegmentedControl<SubscriptionKind> options={KINDS} value={draft.kind ?? "subscription"} onChange={setKind} label={(kind) => (kind === "bill" ? t("Bill") : t("Subscription"))} />
        <Field
          label={t("Name")}
          value={draft.name}
          onChangeText={setName}
          placeholder={bill ? t("e.g. Electricity, Water, Rent") : t("e.g. Netflix, Spotify, iCloud")}
          error={errorFor("name")}
          inputRef={nameRef}
        />
        <SelectButton
          title={t("Icon")}
          options={iconOptions}
          value={draft.iconSlug ?? ""}
          onChange={(iconSlug) => change({ iconSlug })}
          label={iconLabel}
          leading={iconLeading}
          searchable
          pinned={[AUTO_ICON, ICON_MONOGRAM]}
        />
        {bill ? null : <SelectButton title={t("Currency")} options={SUBSCRIPTION_CURRENCIES} value={currency} onChange={(value) => change({ currency: value })} />}
        <AmountField
          label={bill ? t("Usual amount") : currency === "VND" ? t("Price per renewal") : t("Price per renewal ({{currency}})", { currency })}
          labelAction={currency !== "VND" ? <HelpButton open={help === "price"} onPress={() => toggleHelp("price")} label={t("Why can the charge differ from the price?")} /> : undefined}
          hint={
            bill
              ? t("Leave empty if it changes every time.")
              : currency !== "VND"
                ? t("The price you see at checkout. Your bank may take more for tax, card fees or its own rate.")
                : undefined
          }
          error={errorFor("amount")}
          inputRef={amountRef}
          value={amountText}
          decimals={currency !== "VND"}
          onChangeText={(value) => {
            setAmountText(value);
            change({ amount: Math.abs(parseMoneyInput(value)) });
          }}
          onBlur={() => setAmountText(draft.amount > 0 ? formatMoneyInput(draft.amount) : "")}
          calculatorValue={draft.amount}
          onCalculatorApply={(amount) => {
            setAmountText(amount > 0 ? formatMoneyInput(amount) : "");
            change({ amount });
          }}
        />
        {currency !== "VND" && help === "price" ? (
          <HelpNote lines={[t("The app works out tax and card fees after the first real charge.")]} />
        ) : null}
        {currency !== "VND" ? (
          <AmountField
            label={t("Estimated rate: 1 {{currency}} in VND", { currency })}
            labelAction={<HelpButton open={help === "rate"} onPress={() => toggleHelp("rate")} label={t("What is the estimated rate?")} />}
            value={rateText}
            decimals
            hint={
              [
                originText,
                // Once the plan learned its real rate, that is what counts, not this one.
                learned
                  ? t("Now using your last charge: 1 {{currency}} = {{amount}}", { currency, amount: formatVnd(Math.round(learned)) })
                  : vndEstimate({ amount: draft.amount, currency, learnedRate: learned }, rates)
              ]
                .filter(Boolean)
                .join(" · ") || undefined
            }
            onChangeText={(value) => {
              setRateText(value);
              onRateChange(currency, Math.abs(parseMoneyInput(value)));
            }}
            onBlur={() => setRateText(rates[currency] ? formatMoneyInput(rates[currency]) : "")}
            calculatorValue={rates[currency] ?? 0}
            onCalculatorApply={(rate) => {
              setRateText(rate > 0 ? formatMoneyInput(rate) : "");
              onRateChange(currency, rate);
            }}
          />
        ) : null}
        {currency !== "VND" && origin.kind === "own" && origin.autoRate ? (
          <View style={styles.pills}>
            <PillButton
              icon="refresh"
              text={t("Use the automatic rate ({{rate}})", { rate: formatVnd(origin.autoRate) })}
              onPress={() => {
                setRateText(formatMoneyInput(origin.autoRate ?? 0));
                onRateChange(currency, 0);
              }}
            />
          </View>
        ) : null}
        {currency !== "VND" && help === "rate" ? (
          <HelpNote lines={[fetchedRates ? t("Updated by itself when online; type another number if you prefer.") : t("Type it, or turn on automatic rates in Settings.")]} />
        ) : null}
        <View style={styles.cycleRow}>
          <View style={common.flex}>
            <Field
              label={t("Every")}
              value={countText}
              error={errorFor("cycleCount")}
              inputRef={countRef}
              keyboardType="numeric"
              onChangeText={(value) => {
                const digits = value.replace(/\D/g, "");
                setCountText(digits);
                change({ cycleCount: Math.max(1, Number(digits) || 1) });
              }}
              onBlur={() => setCountText(String(draft.cycleCount))}
            />
          </View>
          <View style={common.flex}>
            <SelectButton<SubscriptionCycleUnit> title={t("Unit")} options={SUBSCRIPTION_UNITS} value={draft.cycleUnit} onChange={(cycleUnit) => change({ cycleUnit })} label={unitLabel} />
          </View>
        </View>
        {bill ? null : <Text style={common.hint}>{t("Renews {{every}}", { every: everyText(draft) })}</Text>}

        {monthlyBill ? (
          <Field
            label={t("Due day (1–31)")}
            value={dueDayText}
            keyboardType="numeric"
            onChangeText={setDueDay}
            onBlur={() => setDueDayText(String(billDueDay({ anchorDate: draft.anchorDate ?? draft.nextRenewal, nextRenewal: draft.nextRenewal })))}
            hint={t("Next due date: {{date}}", { date: draft.nextRenewal })}
            error={errorFor("dueDay") ?? errorFor("nextRenewal")}
            inputRef={dueDayRef}
          />
        ) : null}
        {bill && !monthlyBill ? (
          <DateField label={t("Next due date")} value={draft.nextRenewal} onChange={(nextRenewal) => change({ nextRenewal, anchorDate: undefined })} />
        ) : null}
        {bill ? (
          <>
            <View style={styles.labelLine}>
              <Text style={common.fieldLabel}>{t("Remind me")}</Text>
              <HelpButton open={help === "remind"} onPress={() => toggleHelp("remind")} label={t("When do bill reminders come?")} />
            </View>
            {help === "remind" ? (
              <HelpNote
                lines={[
                  t("Android may show a reminder a few minutes late, as IOMoney uses no exact alarms."),
                  t("An overdue bill is reminded every day until you mark it paid."),
                  t("A matching payment in your ledger (from a bank notification, say) marks it paid by itself.")
                ]}
              />
            ) : null}
            <ChipGroup
              options={REMIND_DAYS}
              value={draft.remindDays ?? DEFAULT_REMIND_DAYS}
              onChange={(remindDays) => change({ remindDays })}
              label={(days) => (days === 0 ? t("On the day only") : t("{{count}} days before", { count: days }))}
            />
            <Text style={common.fieldLabel}>{t("At")}</Text>
            <ChipGroup
              options={Array.from(new Set([...REMIND_TIMES, draft.remindTime ?? DEFAULT_REMIND_TIME])).sort()}
              value={draft.remindTime ?? DEFAULT_REMIND_TIME}
              onChange={(remindTime) => change({ remindTime })}
              label={(time) => time}
            />
            <Text style={common.hint}>{t("Daily while overdue.")}</Text>
            <View style={styles.switchLine}>
              <View style={common.flex}>
                <Text style={common.rowTitle}>{t("Record the expense when paid")}</Text>
                <Text style={common.rowMeta}>{t("Off: \"Mark paid\" on a reminder only closes it, and Home asks for the amount.")}</Text>
              </View>
              <ToggleSwitch value={draft.recordOnPaid === true} onValueChange={(recordOnPaid) => change({ recordOnPaid })} accessibilityLabel={t("Record the expense when paid")} />
            </View>
          </>
        ) : null}

        {bill ? null : !subscription || subscription.status === "trial" || subscription.status === "active" ? (
          <View style={styles.switchLine}>
            <View style={common.flex}>
              <Text style={common.rowTitle}>{t("Free trial")}</Text>
              <Text style={common.rowMeta}>{t("Not charged until the trial ends")}</Text>
            </View>
            <ToggleSwitch value={draft.trial} onValueChange={setTrial} accessibilityLabel={t("Free trial")} />
          </View>
        ) : null}
        {bill ? null : draft.trial ? (
          <DateField label={t("Trial ends (first charge)")} value={draft.trialEnd} onChange={setTrialEnd} />
        ) : (
          <DateField label={t("Next renewal")} value={draft.nextRenewal} onChange={(nextRenewal) => change({ nextRenewal })} />
        )}
        {/* A date field has no error line of its own: the same red hint as the other fields. */}
        {!monthlyBill && errorFor(draft.trial ? "trialEnd" : "nextRenewal") ? (
          <Text style={[common.hint, styles.fieldError]}>{errorFor(draft.trial ? "trialEnd" : "nextRenewal")}</Text>
        ) : null}
        <SelectButton
          title={t("Paid from")}
          value={draft.account}
          {...look.picker(accountOptions.length ? accountOptions : [""], (account) => change({ account }), t("Choose an account"))}
        />
        <SelectButton title={t("Category")} options={categoryOptions} value={draft.category} onChange={(category) => change({ category })} label={categoryLabel} leading={categoryLeading} searchable />
        <DateField label={t("Started on")} value={draft.startDate} onChange={(startDate) => change({ startDate })} />
        <Field
          label={t("Words on the bank notification")}
          value={keywordsText}
          onChangeText={(value) => {
            setKeywordsText(value);
            change({ merchantKeywords: parseKeywords(value) });
          }}
          placeholder={bill ? "EVN" : "NETFLIX.COM"}
          hint={t("Used to find its charge in the ledger and in bank notifications. Separate with commas.")}
        />
        {/* Where a plan is managed or cancelled: not a bill's. */}
        {bill ? null : (
          <Field
            label={t("Manage link")}
            labelAction={<HelpButton open={help === "manage"} onPress={() => toggleHelp("manage")} label={t("What is the manage link?")} />}
            value={draft.manageUrl ?? ""}
            onChangeText={(manageUrl) => change({ manageUrl })}
            error={errorFor("manageUrl")}
            inputRef={linkRef}
            keyboardType="url"
            placeholder="https://"
          />
        )}
        {!bill && help === "manage" ? <HelpNote lines={[t("Where you cancel or change the plan, usually Google Play or the App Store.")]} /> : null}
        {/* The usual places, the one the name points to first; a tap fills the link (never on its own). */}
        {!bill && !MANAGE_PRESETS.some((preset) => preset.url === draft.manageUrl) ? (
          <SuggestionChips
            icon="open"
            scroll
            items={orderedPresets(draft.name).map((preset) => preset.label)}
            onPick={(label) => change({ manageUrl: MANAGE_PRESETS.find((preset) => preset.label === label)?.url ?? "" })}
          />
        ) : null}
        <Field label={t("Note")} value={draft.note} onChangeText={(note) => change({ note })} placeholder={t("Optional, e.g. family plan")} />
      </View>
    </BottomSheetModal>
  );
}

// ---------------------------------------------------------------------------
// A renewal is due
// ---------------------------------------------------------------------------

/**
 * "Netflix renews today for 260.000đ. Was it charged?" Record adds the expense (amount and account
 * can be changed first); Skip moves on without recording; "I had cancelled it" ends it.
 */
export function SubscriptionDueSheet({
  subscription,
  today,
  accounts,
  busy,
  rates,
  charged = null,
  confirming = false,
  onRecord,
  onSkip,
  onEnded,
  onClose
}: {
  subscription: Subscription | null;
  /** A bill closed from its reminder: only its amount is asked (Record, or Don't record). */
  confirming?: boolean;
  today: string;
  accounts: string[];
  busy: boolean;
  /** Estimated rates: a foreign price starts as its VND estimate (the user types what was really charged). */
  rates: Rates;
  /** What a bank notification showed was taken for it, when that is how this was found. */
  charged?: number | null;
  onRecord: (amount: number, account: string) => void;
  onSkip: () => void;
  onEnded: () => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const [amountText, setAmountText] = useState("");
  const [amount, setAmount] = useState(0);
  const [account, setAccount] = useState("");

  useEffect(() => {
    if (!subscription) return;
    const start = charged ?? forecastVnd(subscription, rates) ?? 0;
    setAmount(start);
    setAmountText(start > 0 ? formatMoneyInput(start) : "");
    setAccount(subscription.account || accounts[0] || "");
  }, [subscription?.id, subscription?.nextRenewal, charged]);

  const look = useAccountLook();
  const accountOptions = accounts.includes(account) || !account ? accounts : [account, ...accounts];
  // A bill: paid (recorded, or only marked paid), never "cancelled".
  const bill = Boolean(subscription && isBill(subscription));

  return (
    <BottomSheetModal
      visible={Boolean(subscription)}
      title={
        subscription
          ? confirming
            ? t("Amount paid: {{name}}", { name: subscription.name })
            : bill
              ? t("Pay bill: {{name}}", { name: subscription.name })
              : t("{{name}} renewal", { name: subscription.name })
          : ""
      }
      onClose={onClose}
      footer={
        <>
          <SecondaryButton icon={bill ? "check" : "close"} text={confirming ? t("Don't record") : bill ? t("Paid, no record") : t("Skip")} onPress={onSkip} disabled={busy} />
          <PrimaryButton icon="check" text={bill ? t("Record payment") : t("Record")} onPress={() => onRecord(amount, account)} disabled={busy || amount <= 0} />
        </>
      }
    >
      {subscription ? (
        <View style={styles.stack}>
          <View style={styles.hintRow}>
            <Icon name={bill ? "clock" : "repeat"} size={16} color={colors.warning} />
            <Text style={[common.rowTitle, common.flex]}>
              {confirming
                ? t("You marked {{name}} paid for {{date}}: how much was it?", { name: subscription.name, date: subscription.paidUnconfirmed ?? "" })
                : bill
                  ? billQuestion(subscription, today)
                  : dueQuestion(subscription, subscription.amount, today)}
            </Text>
          </View>
          <AmountField
            label={bill ? t("Amount paid") : subscription.currency !== "VND" ? t("Amount charged (VND)") : t("Amount charged")}
            // What explains the amount sits under it, as the field's hint: the bank's figure, the foreign price.
            hint={
              [
                charged ? t("Your bank's notification shows {{amount}} taken for it.", { amount: formatVnd(charged) }) : "",
                subscription.currency !== "VND"
                  ? t("Price {{price}} {{estimate}}. Enter the VND your bank really took.", { price: formatPrice(subscription.amount, subscription.currency), estimate: vndEstimate(subscription, rates) })
                  : ""
              ]
                .filter(Boolean)
                .join(" ") || undefined
            }
            value={amountText}
            onChangeText={(value) => {
              setAmountText(value);
              setAmount(Math.abs(parseMoneyInput(value)));
            }}
            onBlur={() => setAmountText(amount > 0 ? formatMoneyInput(amount) : "")}
            calculatorValue={amount}
            onCalculatorApply={(value) => {
              setAmount(value);
              setAmountText(value > 0 ? formatMoneyInput(value) : "");
            }}
          />
          <SelectButton
            title={t("Paid from")}
            value={account}
            {...look.picker(accountOptions.length ? accountOptions : [""], setAccount, t("Choose an account"))}
          />
          <Text style={common.hint}>
            {confirming
              ? t("Record adds this expense to your ledger on that day, with Undo.")
              : bill
              ? t("Record adds this expense to your ledger, with Undo; \"Paid, no record\" only marks it paid.")
              : t("Record adds this expense to your ledger, with Undo. Skip records nothing and waits for the next renewal.")}
          </Text>
          {bill ? null : (
            <View style={styles.pills}>
              <PillButton icon="close" text={t("I had cancelled it")} onPress={onEnded} />
            </View>
          )}
        </View>
      ) : null}
    </BottomSheetModal>
  );
}

/** "Electricity is due on 10/12." / "... is due today." / "... was due on 10/12." */
function billQuestion(bill: Pick<Subscription, "name" | "nextRenewal">, today: string) {
  if (bill.nextRenewal === today) return t("{{name}} is due today.", { name: bill.name });
  return compareDates(bill.nextRenewal, today) < 0 ? t("{{name}} was due on {{date}}.", { name: bill.name, date: bill.nextRenewal }) : t("{{name}} is due on {{date}}.", { name: bill.name, date: bill.nextRenewal });
}

// ---------------------------------------------------------------------------
// Cancel renewing
// ---------------------------------------------------------------------------

/** Turns off renewing, asking until when it can still be used (the renewal it would have had, by default). */
export function SubscriptionCancelSheet({ subscription, busy, onConfirm, onClose }: { subscription: Subscription | null; busy: boolean; onConfirm: (endDate: string) => void; onClose: () => void }) {
  const styles = useStyles();
  const common = useCommonStyles();
  const [endDate, setEndDate] = useState("");
  useEffect(() => {
    if (subscription) setEndDate(subscription.status === "trial" && isDate(subscription.trialEnd) ? subscription.trialEnd : subscription.nextRenewal);
  }, [subscription?.id]);
  return (
    <BottomSheetModal
      visible={Boolean(subscription)}
      title={subscription ? t("Stop renewing {{name}}?", { name: subscription.name }) : ""}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton icon="close" text={t("Back")} onPress={onClose} />
          <PrimaryButton icon="check" text={t("Stop renewing")} onPress={() => onConfirm(endDate)} disabled={busy || !isDate(endDate)} />
        </>
      }
    >
      <View style={styles.stack}>
        <Text style={common.hint}>{t("It stays in the list until this day, then it is marked ended. No renewal is asked about meanwhile.")}</Text>
        <DateField label={t("Usable until")} value={endDate} onChange={setEndDate} />
      </View>
    </BottomSheetModal>
  );
}

// ---------------------------------------------------------------------------
// Details and history
// ---------------------------------------------------------------------------

export function SubscriptionDetailSheet({
  subscription,
  payments,
  today,
  rates,
  onClose,
  onEdit,
  onSettle,
  onCancel,
  onPause,
  onResume,
  onDelete,
  sharing,
  onShare
}: {
  subscription: Subscription | null;
  payments: SubscriptionPayment[];
  today: string;
  rates: Rates;
  /** Who shares it, their parts and whether they paid (SubscriptionMemberRows); null when nobody does. */
  sharing: ReactNode;
  onShare: (item: Subscription) => void;
  onClose: () => void;
  onEdit: (item: Subscription) => void;
  onSettle: (item: Subscription) => void;
  onCancel: (item: Subscription) => void;
  onPause: (item: Subscription) => void;
  onResume: (item: Subscription) => void;
  onDelete: (item: Subscription) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const item = subscription;
  const history = paymentHistory(item ? payments.filter((payment) => payment.subscriptionUid === item.uid) : []);
  const [gapHelp, setGapHelp] = useState(false);
  const gaps = new Map(history.payments.map((payment) => [payment.uid, listPriceGap(payment, rates)]));
  const anyGap = [...gaps.values()].some((gap) => gap !== null);
  const act = (run: (value: Subscription) => void) => () => {
    if (!item) return;
    onClose();
    run(item);
  };
  const info = item ? renewalInfo(item, today) : null;
  const due = item && info?.kind === "renews" && info.days <= 0;
  const look = useAccountLook();
  // Only the details there are: an empty one is left out, not shown as "-".
  const details = item
    ? [
        // The card's label ("Techcombank ••4321 · expires 08/27"), so a plan shows which card pays it.
        { label: t("Paid from"), value: item.account ? look.fullLabel(item.account) : "" },
        { label: t("Category"), value: item.category ? categoryLabel(item.category) : "" },
        { label: t("Started on"), value: item.startDate },
        { label: t("Note"), value: item.note }
      ].filter((detail) => detail.value)
    : [];

  return (
    <BottomSheetModal visible={Boolean(item)} title={item?.name ?? ""} onClose={onClose}>
      {item && info ? (
        <View style={styles.stack}>
          <View style={styles.headLine}>
            <SubscriptionIcon plan={item} size={DETAIL_ICON} />
            <Text style={[styles.price, common.flex]} numberOfLines={1} adjustsFontSizeToFit>
              {priceText(item)}
            </Text>
            <StatusPill subscription={item} />
          </View>
          <Text style={common.rowMeta}>{[vndEstimate(item, rates), renewalText(info)].filter(Boolean).join(" · ")}</Text>
          {details.length > 0 ? (
            <View>
              {details.map((detail, index) =>
                // "Paid from" with the bank's logo (or the kind's icon) before the account's label.
                detail.label === t("Paid from") ? (
                  <View key={detail.label} style={[common.detailRow, index === details.length - 1 && common.detailRowLast]}>
                    <Text style={common.detailLabel}>{detail.label}</Text>
                    <View style={styles.paidFrom}>
                      <AccountMark details={look.details(item.account)} size={PAID_FROM_MARK} />
                      <View style={styles.paidFromText}>
                        <Text style={common.detailValue}>{detail.value}</Text>
                        {/* A wallet: the card or bank account behind it. */}
                        {look.linkedTo(item.account).length > 0 ? (
                          <Text style={common.rowMeta}>{t("Linked to {{names}}", { names: look.linkedTo(item.account).map(look.label).join(", ") })}</Text>
                        ) : null}
                      </View>
                    </View>
                  </View>
                ) : (
                  <DetailRow key={detail.label} label={detail.label} value={detail.value} last={index === details.length - 1} />
                )
              )}
            </View>
          ) : null}

          {sharing ? (
            <>
              <Text style={[common.label, styles.groupLabel]}>{t("Shared with")}</Text>
              {sharing}
            </>
          ) : null}

          <View style={[styles.groupLine, styles.groupLabel]}>
            <Text style={[common.label, common.flex]}>{t("Payments")}</Text>
            {anyGap ? <HelpButton open={gapHelp} onPress={() => setGapHelp((open) => !open)} label={t("What is the difference to the list price?")} /> : null}
          </View>
          {anyGap && gapHelp ? (
            <HelpNote lines={[t("The difference comes from tax, card fees and the bank's rate.")]} />
          ) : null}
          {history.rise ? (
            <View style={styles.hintRow}>
              <Icon name="trending-up" size={16} color={colors.danger} />
              <Text style={[common.rowMeta, common.flex, { color: colors.dangerText }]}>
                {t("Price went up from {{from}} to {{to}}", { from: formatVnd(history.rise.from), to: formatVnd(history.rise.to) })}
              </Text>
            </View>
          ) : null}
          {history.payments.length === 0 ? (
            <Text style={common.hint}>{t("No payments yet. Renewals you record, or that are found in your ledger, show here.")}</Text>
          ) : (
            <View>
              {history.payments.slice(0, HISTORY_ROWS).map((payment, index, shown) => (
                <PaymentRow
                  key={payment.uid}
                  label={[
                    payment.dueDate,
                    payment.originalAmount !== null && payment.currency !== "VND" ? formatPrice(payment.originalAmount, payment.currency) : "",
                    payment.linked === "auto" ? t("found in ledger") : ""
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  gap={gaps.get(payment.uid) ?? null}
                  value={formatVnd(payment.amount)}
                  last={index === shown.length - 1}
                />
              ))}
              <Text style={[common.rowMeta, styles.total]}>{t("{{count}} payments · {{amount}} in all", { count: history.payments.length, amount: formatVnd(history.total) })}</Text>
            </View>
          )}

          <View style={[styles.actions, styles.groupLabel]}>
            {due ? <ActionOption icon="check-circle" text={t("Settle this renewal")} onPress={act(onSettle)} /> : null}
            <ActionOption icon="edit" text={t("Edit")} onPress={act(onEdit)} />
            <ActionOption icon="people" text={sharing ? t("Change who shares it") : t("Share with others")} onPress={act(onShare)} />
            {item.manageUrl ? (
              <ActionOption icon="open" text={t("Open manage / cancel page")} onPress={() => void Linking.openURL(item.manageUrl).catch(() => undefined)} />
            ) : null}
            {item.status === "active" || item.status === "trial" ? <ActionOption icon="close" text={t("Stop renewing")} onPress={act(onCancel)} /> : null}
            {item.status === "active" || item.status === "trial" ? <ActionOption icon="pause" text={t("Pause")} onPress={act(onPause)} /> : null}
            {item.status === "paused" || item.status === "cancelled" || item.status === "ended" ? <ActionOption icon="play" text={t("Resume")} onPress={act(onResume)} /> : null}
          </View>
          {/* Apart from the others, in the danger colors. */}
          <View style={styles.deleteAction}>
            <ActionOption icon="trash" text={t("Delete")} iconColor={colors.danger} destructive onPress={act(onDelete)} />
          </View>
        </View>
      ) : null}
    </BottomSheetModal>
  );
}

/** One paid renewal: date and price on the left, the VND taken on the right; under a foreign one, how far it was from the list price. */
function PaymentRow({ label, gap, value, last }: { label: string; gap: number | null; value: string; last: boolean }) {
  const common = useCommonStyles();
  if (gap === null) return <DetailRow label={label} value={value} last={last} />;
  const percent = `${gap > 0 ? "+" : ""}${gap}%`;
  return (
    <View style={[common.detailRow, last && common.detailRowLast]}>
      <View style={common.flex}>
        <Text style={common.detailLabel}>{label}</Text>
        <Text style={common.hint}>{t("{{percent}} vs list price", { percent })}</Text>
      </View>
      <Text style={common.detailValue}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    labelLine: { flexDirection: "row", alignItems: "center", gap: t.space.sm },
    stack: { gap: space.md },
    problem: { color: c.dangerText, fontSize: type.size.label + 1, fontFamily: f.semiBold },
    fieldError: { color: c.dangerText },
    // Two fields of equal width: their labels and controls line up.
    cycleRow: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
    switchLine: { flexDirection: "row", alignItems: "center", gap: space.md },
    hintRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
    pills: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    headLine: { flexDirection: "row", alignItems: "center", gap: space.md },
    price: { color: c.text, fontSize: type.size.display, fontFamily: f.extraBold, includeFontPadding: false },
    total: { ...markMargins(type.size.label, Math.round(type.size.label * 1.35), { top: space.sm }) },
    // A group of its own (Shared with, Payments, the actions): more room above than between fields.
    groupLabel: { marginTop: space.sm },
    paidFrom: { flexDirection: "row", alignItems: "center", gap: space.sm, flexShrink: 1 },
    paidFromText: { flexShrink: 1 },
    // A group's label with a "?" at its end.
    groupLine: { flexDirection: "row", alignItems: "center", gap: space.sm },
    // Each action its own soft card, space.sm apart (as in the other action sheets).
    actions: { gap: space.sm },
    deleteAction: { marginTop: space.sm }
  };
});
