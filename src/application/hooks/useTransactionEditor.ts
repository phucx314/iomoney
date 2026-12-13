import { applyFunding } from "../../domain/walletLinks";
import { useCallback, useState } from "react";
import { isDdMmYyyy } from "../../data/csv";
import { createRecurringRule, deleteTransaction, makeBlankTransaction, todayCsvDate, upsertTransaction } from "../../data/db";
import { AppNotificationTargetType, RecurrenceDraft, Transaction, TransactionInput } from "../../domain/types";
import { ConfirmDialogState } from "../confirmDialog";
import { t } from "../../i18n";

const DEFAULT_RECURRENCE: RecurrenceDraft = {
  enabled: false,
  frequency: "monthly"
};

type UseTransactionEditorArgs = {
  refresh: () => Promise<void>;
  notify: (message: string, options?: { targetType?: AppNotificationTargetType; targetId?: number }) => void;
  requestConfirmation: (dialog: ConfirmDialogState) => void;
  setBusy: (busy: boolean) => void;
  onTransactionSaved?: (transactionId: number, editing: boolean) => Promise<void> | void;
  onEditorClosed?: () => void;
};

export function useTransactionEditor({ refresh, notify, requestConfirmation, setBusy, onTransactionSaved, onEditorClosed }: UseTransactionEditorArgs) {
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [draft, setDraft] = useState<TransactionInput | null>(null);
  const [draftBaseline, setDraftBaseline] = useState<TransactionInput | null>(null);
  const [recurrence, setRecurrence] = useState<RecurrenceDraft>(DEFAULT_RECURRENCE);
  const [recurrenceBaseline, setRecurrenceBaseline] = useState<RecurrenceDraft>(DEFAULT_RECURRENCE);

  /** `defaults`: e.g. the last-used category, so a new row starts where the user usually is. */
  const openCreate = (defaults: Partial<TransactionInput> = {}) => {
    const blank = { ...makeBlankTransaction(todayCsvDate()), ...defaults };
    openCreateFromDraft(blank);
  };

  const openCreateFromDraft = (input: TransactionInput) => {
    const blank = { ...input };
    setSelectedTransaction(null);
    setEditing(null);
    setDraft(blank);
    setDraftBaseline(blank);
    setRecurrence(DEFAULT_RECURRENCE);
    setRecurrenceBaseline(DEFAULT_RECURRENCE);
  };

  const openEdit = (tx: Transaction) => {
    const input = {
      externalId: tx.externalId,
      note: tx.note,
      amount: tx.amount,
      category: tx.category,
      reportGroup: tx.reportGroup,
      debtId: tx.debtId,
      account: tx.account,
      currency: tx.currency,
      date: tx.date,
      event: tx.event,
      excludeReport: tx.excludeReport,
      important: tx.important,
      amountUncertain: Boolean(tx.amountUncertain)
    };
    setSelectedTransaction(null);
    setEditing(tx);
    setDraft(input);
    setDraftBaseline(input);
    setRecurrence({ ...DEFAULT_RECURRENCE, enabled: false });
    setRecurrenceBaseline({ ...DEFAULT_RECURRENCE, enabled: false });
  };

  const closeEditor = useCallback(() => {
    setDraft(null);
    setDraftBaseline(null);
    setEditing(null);
    setRecurrence(DEFAULT_RECURRENCE);
    setRecurrenceBaseline(DEFAULT_RECURRENCE);
    onEditorClosed?.();
  }, [onEditorClosed]);

  const requestCloseEditor = useCallback(() => {
    if (!draft || (!isDraftDirty(draft, draftBaseline) && !isRecurrenceDirty(recurrence, recurrenceBaseline))) {
      closeEditor();
      return;
    }

    requestConfirmation({
      title: t("Discard changes?"),
      message: t("This transaction has unsaved changes."),
      confirmText: t("Discard"),
      cancelText: t("Keep editing"),
      destructive: true,
      onConfirm: closeEditor
    });
  }, [closeEditor, draft, draftBaseline, recurrence, recurrenceBaseline, requestConfirmation]);

  /** `fundedFrom`: a wallet's linked account picked in the editor; the row goes on that account (domain/walletLinks.applyFunding). */
  const saveDraft = async (fundedFrom = "") => {
    if (!draft) return;
    if (!draft.note.trim()) {
      notify(t("Note is required."));
      return;
    }
    if (!Number.isFinite(draft.amount)) {
      notify(t("Amount must be a valid number."));
      return;
    }
    if (!isDdMmYyyy(draft.date)) {
      notify(t("Date must be dd/MM/yyyy."));
      return;
    }
    setBusy(true);
    try {
      // The app is VND only; old rows in another currency are fixed on the Review old data screen.
      // No category chosen: "Other Expense" / "Other Income" by the sign (never a silent wrong preset).
      const category = draft.category.trim() || (draft.amount < 0 || Object.is(draft.amount, -0) ? "Other Expense" : "Other Income");
      const funded = applyFunding(draft, fundedFrom, t("via {{name}}", { name: draft.account }));
      const normalized = { ...funded, note: funded.note.trim(), category, currency: editing ? draft.currency : "VND" };
      if (!editing && recurrence.enabled) {
        // Only the rule is saved. It adds each row on its day; upcoming ones show in Planning.
        const { firstTransactionId } = await createRecurringRule(normalized, recurrence);
        if (firstTransactionId) await onTransactionSaved?.(firstTransactionId, false);
      } else {
        const savedId = await upsertTransaction(normalized, editing?.id);
        if (savedId) await onTransactionSaved?.(savedId, Boolean(editing));
      }
      closeEditor();
      await refresh();
      notify(
        editing
          ? t("Transaction updated.")
          : recurrence.enabled
            ? t("Repeating transaction saved. Each row is added on its day.")
            : t("Transaction added."),
        editing ? { targetType: "transaction", targetId: editing.id } : undefined
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Save failed"));
    } finally {
      setBusy(false);
    }
  };

  const removeTransaction = async (tx: Transaction) => {
    requestConfirmation({
      title: t("Delete transaction"),
      message: tx.note,
      confirmText: t("Delete"),
      confirmIcon: "trash",
      destructive: true,
      onConfirm: async () => {
        await deleteTransaction(tx.id);
        await refresh();
        notify(t("Transaction deleted."));
      }
    });
  };

  return {
    selectedTransaction,
    setSelectedTransaction,
    draft,
    setDraft,
    recurrence,
    setRecurrence,
    editing,
    openCreate,
    openCreateFromDraft,
    openEdit,
    requestCloseEditor,
    saveDraft,
    removeTransaction
  };
}

function isDraftDirty(draft: TransactionInput, baseline: TransactionInput | null) {
  if (!baseline) return true;
  return JSON.stringify(normalizeDraft(draft)) !== JSON.stringify(normalizeDraft(baseline));
}

function isRecurrenceDirty(recurrence: RecurrenceDraft, baseline: RecurrenceDraft) {
  return JSON.stringify(recurrence) !== JSON.stringify(baseline);
}

function normalizeDraft(draft: TransactionInput) {
  return {
    ...draft,
    note: draft.note.trim(),
    category: draft.category.trim(),
    account: draft.account.trim(),
    currency: draft.currency.trim(),
    event: draft.event.trim()
  };
}
