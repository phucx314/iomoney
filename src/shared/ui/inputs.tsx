import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { memo, ReactNode, RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { FlatList, Modal, Platform, Pressable, ScrollView, StyleProp, StyleSheet, Switch, Text, TextInput, View, ViewStyle } from "react-native";
import { makeStyles, mixColor, useTheme, withAlpha } from "../../theme";
import { csvDateToPickerDate, pickerDateToCsvDate } from "../date";
import { MoneyEdit, typeMoneyInput } from "../moneyInput";
import { Icon, IconName } from "../icons/Icon";
import { IconButton } from "./buttons";
import { AmountCalculatorButton } from "./calculator";
import { PRESSED_OPACITY, useCommonStyles } from "./common";
import { useModalBackdrop } from "./frosted";
import { t } from "../../i18n";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { searchMatches } from "../search";

/** The amount box is this much taller than a plain field. */
const AMOUNT_ROW_HEIGHT_EXTRA = 8;
/** AmountCalculatorButton's size. */
const CALCULATOR_BUTTON = 42;

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, sizing, typography: type } = t;
  const f = type.fontFamily;
  const control = {
    minHeight: sizing.control,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surfaceSoft
  };
  return {
    // The action (a HelpButton) takes no more height than the label line itself.
    labelLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
    labelText: { flexShrink: 1 },
    input: {
      ...control,
      paddingHorizontal: space.md + 2,
      color: c.text,
      fontSize: type.size.bodyLarge,
      fontFamily: f.medium
    },
    multiline: { minHeight: 112, paddingTop: space.md, textAlignVertical: "top" },
    search: {
      ...control,
      minHeight: sizing.search,
      borderRadius: radius.round,
      backgroundColor: c.surface,
      paddingHorizontal: space.lg,
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm,
      ...t.shadow.card
    },
    searchInput: { flex: 1, minWidth: 0, minHeight: sizing.search, color: c.text, fontSize: type.size.body, fontFamily: f.medium },
    segmented: { gap: space.xs + 2 },
    segmentTrack: {
      flexDirection: "row",
      backgroundColor: c.segmentTrack,
      borderRadius: radius.round,
      padding: 4,
      gap: 4
    },
    segment: {
      flex: 1,
      minHeight: 38,
      borderRadius: radius.round,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: space.sm,
      paddingVertical: 4
    },
    segmentActive: { backgroundColor: c.segmentActive, ...t.shadow.card },
    segmentText: { color: c.subtle, fontSize: type.size.label + 1, fontFamily: f.bold, textAlign: "center" },
    segmentTextActive: { color: c.onSegmentActive },
    select: {
      ...control,
      paddingHorizontal: space.md + 2,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.sm
    },
    selectText: { flex: 1, color: c.text, fontSize: type.size.bodyLarge, fontFamily: f.semiBold },
    dropdownKeyboard: { flex: 1 },
    dropdownOverlay: { flex: 1, justifyContent: "center", padding: space.xl, backgroundColor: c.overlay },
    dropdownSheet: {
      maxHeight: "72%",
      borderRadius: radius.xl,
      backgroundColor: c.surface,
      overflow: "hidden",
      ...t.shadow.floating
    },
    dropdownSearch: { paddingHorizontal: space.lg, paddingBottom: space.sm },
    dropdownHeader: {
      minHeight: sizing.sheetHeader,
      paddingLeft: space.lg,
      paddingRight: space.sm,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.divider
    },
    dropdownTitle: { color: c.text, fontSize: type.size.title, fontFamily: f.extraBold },
    option: {
      minHeight: 50,
      paddingHorizontal: space.lg,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.md
    },
    optionActive: { backgroundColor: c.selection },
    optionText: { flex: 1, color: c.text, fontSize: type.size.bodyLarge, fontFamily: f.medium },
    optionTextActive: { color: c.accent, fontFamily: f.bold },
    emptyOptions: { padding: space.lg, color: c.muted, fontFamily: f.medium },
    // "Recent" / "All" above the options of a SelectButton.
    optionGroup: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xs },
    filterButton: {
      minHeight: 54,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      paddingHorizontal: space.lg,
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      ...t.shadow.card
    },
    filterRow: { flexDirection: "row", gap: space.sm },
    filterLabel: { color: c.muted, fontSize: type.size.caption, fontFamily: f.bold, textTransform: "uppercase", letterSpacing: type.letterSpacing.wide },
    filterValue: { color: c.text, fontSize: type.size.body, fontFamily: f.bold, marginTop: 1 },
    filterIcon: { width: 32, height: 32, borderRadius: radius.round, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" },
    filterReset: {
      width: 54,
      minHeight: 54,
      borderRadius: radius.lg,
      backgroundColor: c.accentSoft,
      alignItems: "center",
      justifyContent: "center"
    },
    amountRow: {
      ...control,
      minHeight: sizing.control + AMOUNT_ROW_HEIGHT_EXTRA,
      flexDirection: "row",
      alignItems: "center",
      overflow: "hidden",
      // The calculator button sits as far from the right edge as from the top and bottom.
      paddingRight: (AMOUNT_ROW_HEIGHT_EXTRA + sizing.control - 2 - CALCULATOR_BUTTON) / 2
    },
    amountSign: {
      width: sizing.control,
      alignSelf: "stretch",
      alignItems: "center",
      justifyContent: "center",
      borderRightWidth: 1,
      borderRightColor: c.border
    },
    amountInput: {
      flex: 1,
      minWidth: 0,
      minHeight: sizing.control + 6,
      paddingHorizontal: space.md,
      color: c.text,
      fontSize: type.size.heading,
      fontFamily: f.numeric, fontVariant: ["lining-nums" as const],
      letterSpacing: type.letterSpacing.tight
    },
    suggestions: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    // Chips keep their padding at any label length: capped at the row width, the label shrinks
    // and ends in "…" inside the padding, and the icon never shrinks.
    suggestion: {
      maxWidth: "100%",
      minHeight: 34,
      borderRadius: radius.round,
      paddingHorizontal: space.md,
      backgroundColor: c.accentSoft,
      flexDirection: "row",
      alignItems: "center"
    },
    suggestionWithIcon: { gap: space.xs + 2 },
    suggestionText: { flexShrink: 1, color: c.accent, fontSize: type.size.label + 1, fontFamily: f.bold },
    chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    chipLine: { flexDirection: "row", gap: space.sm },
    chipIcon: { flexShrink: 0 },
    chip: {
      maxWidth: "100%",
      minHeight: 36,
      borderRadius: radius.round,
      paddingHorizontal: space.md + 2,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      justifyContent: "center"
    },
    chipActive: { backgroundColor: c.segmentActive, borderColor: c.segmentActive },
    chipText: { flexShrink: 1, color: c.subtle, fontSize: type.size.label + 1, fontFamily: f.bold },
    chipTextActive: { color: c.onSegmentActive }
  };
});

/**
 * Focus look shared by every text field: an accent border, a soft accent ring around the box,
 * a faint accent tint inside it and an accent label. An error wins over focus (danger colours).
 */
export function useFieldFocus({ error, onFocus, onBlur }: { error?: boolean; onFocus?: () => void; onBlur?: () => void } = {}) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const tone = error ? theme.colors.danger : focused ? theme.colors.accent : null;
  return {
    focused,
    /** Accent while focused, danger on error, otherwise null. */
    tone,
    onFocus: () => {
      setFocused(true);
      onFocus?.();
    },
    onBlur: () => {
      setFocused(false);
      onBlur?.();
    },
    /** Border and tint for the field box; `base` is the box's normal background. */
    box: (base: string) => (tone ? { borderColor: tone, backgroundColor: mixColor(tone, base, theme.dark ? 0.12 : 0.06) } : null),
    /** For the field's label above the box. */
    label: tone ? { color: error ? theme.colors.dangerText : theme.colors.accent } : null
  };
}

/** Wraps a field box and draws the soft focus ring just outside it (outside any overflow clipping of the box). */
export function FocusFrame({ tone, radius, style, children }: { tone: string | null; radius: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { dark } = useTheme();
  return (
    <View style={style}>
      {children}
      {tone ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: -3,
            left: -3,
            right: -3,
            bottom: -3,
            borderRadius: radius + 3,
            borderWidth: 3,
            borderColor: withAlpha(tone, dark ? 0.42 : 0.24)
          }}
        />
      ) : null}
    </View>
  );
}

/**
 * Thousands grouped while typing in an amount box (typeMoneyInput), with the caret kept after the
 * same digit: once the new text is drawn, the caret is put back where the edit left it.
 */
function useMoneyTyping(
  value: string,
  onChangeText: (value: string) => void,
  { enabled = true, decimals = false, inputRef }: { enabled?: boolean; decimals?: boolean; inputRef?: RefObject<TextInput | null> }
) {
  return useFormattedTyping(value, onChangeText, enabled ? (before, after) => typeMoneyInput(before, after, { decimals }) : undefined, inputRef);
}

/**
 * A box that formats itself while typing: `format` turns the box's text before and after an edit
 * into the text to show and where the caret goes. Without `format`, text passes through.
 * `inputRef`: the caller's ref to the box (to focus it), used instead of an own one.
 */
function useFormattedTyping(
  value: string,
  onChangeText: (value: string) => void,
  format?: (before: string, after: string) => MoneyEdit,
  inputRef?: RefObject<TextInput | null>
) {
  const ownRef = useRef<TextInput>(null);
  const ref = inputRef ?? ownRef;
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    const at = caret.current;
    if (at === null) return;
    caret.current = null;
    // Native: setSelection. Web (react-native-web): the DOM input's setSelectionRange.
    const input = ref.current as (TextInput & { setSelectionRange?: (start: number, end: number) => void }) | null;
    if (typeof input?.setSelection === "function") input.setSelection(at, at);
    else input?.setSelectionRange?.(at, at);
  });
  const change = (next: string) => {
    if (!format) return onChangeText(next);
    const edit = format(value, next);
    // Only when the text differs from what the keyboard left (a mark came or went) does the caret move.
    caret.current = edit.text !== next && edit.text !== value ? edit.caret : null;
    onChangeText(edit.text);
  };
  return { ref, onChangeText: change };
}

/** A field's label; with an action, the action sits at the end of the line without making it taller. */
function FieldLabel({ label, style, action }: { label: string; style: StyleProp<any>; action?: ReactNode }) {
  const styles = useStyles();
  const common = useCommonStyles();
  if (!action) return <Text style={[common.fieldLabel, style]}>{label}</Text>;
  return (
    <View style={styles.labelLine}>
      <Text style={[common.fieldLabel, style, styles.labelText]}>{label}</Text>
      {action}
    </View>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  onBlur,
  keyboardType,
  hint,
  error,
  placeholder,
  multiline,
  secureTextEntry,
  labelAction,
  money,
  decimals,
  format,
  inputRef
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onBlur?: () => void;
  /** The text box, for the form to focus it (on a field that stops a save, say). */
  inputRef?: RefObject<TextInput | null>;
  keyboardType?: "default" | "numeric" | "decimal-pad" | "phone-pad" | "email-address" | "url";
  /** An amount: thousands are grouped while typing (see typeMoneyInput). */
  money?: boolean;
  /** With `money`: amounts that often have decimals (a USD price, a rate). */
  decimals?: boolean;
  /** Formats the text while typing (e.g. typeExpiryInput): before and after an edit → text and caret. */
  format?: (before: string, after: string) => MoneyEdit;
  hint?: string;
  /** A small control at the end of the label line (e.g. a "?" that explains the field). */
  labelAction?: ReactNode;
  /** Shown under the field in red; the field keeps its red outline even while focused. */
  error?: string;
  placeholder?: string;
  multiline?: boolean;
  secureTextEntry?: boolean;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors, radius } = useTheme();
  const focus = useFieldFocus({ error: Boolean(error), onBlur });
  const typing = useFormattedTyping(value, onChangeText, format ?? (money ? (before, after) => typeMoneyInput(before, after, { decimals }) : undefined), inputRef);
  return (
    <View style={common.field}>
      <FieldLabel label={label} style={focus.label} action={labelAction} />
      <FocusFrame tone={focus.tone} radius={radius.lg}>
        <TextInput
          ref={typing.ref}
          value={value}
          onChangeText={typing.onChangeText}
          onFocus={focus.onFocus}
          onBlur={focus.onBlur}
          keyboardType={keyboardType}
          // Links and emails are typed as they are: no capital first letter, no autocorrect.
          autoCapitalize={keyboardType === "url" || keyboardType === "email-address" ? "none" : undefined}
          autoCorrect={keyboardType === "url" || keyboardType === "email-address" ? false : undefined}
          placeholder={placeholder}
          multiline={multiline}
          secureTextEntry={secureTextEntry}
          style={[styles.input, multiline && styles.multiline, focus.box(colors.surfaceSoft)]}
          placeholderTextColor={colors.placeholder}
        />
      </FocusFrame>
      {error ? <Text style={[common.hint, { color: colors.dangerText }]}>{error}</Text> : hint ? <Text style={common.hint}>{hint}</Text> : null}
    </View>
  );
}

/** `onFocusChange`: told when the box gains or loses focus (a collapsing list header stays shown meanwhile). */
export function SearchBox({
  value,
  onChangeText,
  placeholder,
  onFocusChange
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  onFocusChange?: (focused: boolean) => void;
}) {
  const styles = useStyles();
  const { colors, radius } = useTheme();
  const focus = useFieldFocus({ onFocus: () => onFocusChange?.(true), onBlur: () => onFocusChange?.(false) });
  return (
    <FocusFrame tone={focus.tone} radius={radius.round}>
      <View style={[styles.search, focus.box(colors.surface)]}>
        <Icon name="search" size={18} color={focus.tone ?? colors.muted} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={focus.onFocus}
          onBlur={focus.onBlur}
          placeholder={placeholder}
          style={styles.searchInput}
          placeholderTextColor={colors.placeholder}
        />
        {value ? (
          <Pressable accessibilityLabel={t("Clear search")} hitSlop={8} onPress={() => onChangeText("")}>
            <Icon name="close" size={16} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
    </FocusFrame>
  );
}

export function SegmentedControl<T extends string>({
  title,
  options,
  value,
  onChange,
  label = (option: T) => option
}: {
  title?: string;
  options: T[];
  value: T;
  onChange: (value: T) => void;
  label?: (value: T) => string;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  return (
    <View style={styles.segmented}>
      {title ? <Text style={common.fieldLabel}>{title}</Text> : null}
      <View style={styles.segmentTrack}>
        {options.map((option) => {
          const active = option === value;
          return (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.segment, active && styles.segmentActive]}
              onPress={() => onChange(option)}
            >
              {/* Two lines: long Vietnamese choices ("Chưa, ghi chi tiêu khi trả") were cut off on 360dp phones. */}
              <Text style={[styles.segmentText, active && styles.segmentTextActive]} numberOfLines={2}>
                {label(option)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Wrapping chips for picking one option (e.g. a range or a recent counterparty). */
export function ChipGroup<T extends string | number>({
  options,
  value,
  onChange,
  label
}: {
  options: T[];
  value: T | null;
  onChange: (value: T) => void;
  label: (value: T) => string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.chipWrap}>
      {options.map((option) => {
        const active = option === value;
        return (
          <Pressable key={String(option)} style={[styles.chip, active && styles.chipActive]} onPress={() => onChange(option)}>
            <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
              {label(option)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Choice chips on one line that scrolls sideways, for a page's filters. The row runs to the screen's
 * edges: `inset` (the page's side padding, space.lg by default) is taken back with a negative margin
 * and given to the content, so the first chip lines up with the page and the last one ends with the
 * same room. The chosen chip scrolls into view, also when it changes from outside.
 */
export function ChipScroller<T extends string | number>({
  options,
  value,
  onChange,
  label,
  inset,
  style
}: {
  options: T[];
  value: T | null;
  onChange: (value: T) => void;
  label: (value: T) => string;
  inset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const { space } = useTheme();
  const side = inset ?? space.lg;
  const scrollRef = useRef<ScrollView>(null);
  const chips = useRef(new Map<string, { x: number; width: number }>());
  const view = useRef({ width: 0, x: 0 });

  const reveal = (option: T | null, animated: boolean) => {
    const chip = option === null ? undefined : chips.current.get(String(option));
    const { width, x } = view.current;
    if (!chip || width <= 0) return;
    // Only as far as needed, keeping the page's side room around the chip.
    if (chip.x - side < x) scrollRef.current?.scrollTo({ x: Math.max(0, chip.x - side), animated });
    else if (chip.x + chip.width + side > x + width) scrollRef.current?.scrollTo({ x: chip.x + chip.width + side - width, animated });
  };
  useEffect(() => reveal(value, true), [value]);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[{ marginHorizontal: -side }, style]}
      contentContainerStyle={[styles.chipLine, { paddingHorizontal: side }]}
      onLayout={(event) => {
        view.current.width = event.nativeEvent.layout.width;
        reveal(value, false);
      }}
      onScroll={(event) => {
        view.current.x = event.nativeEvent.contentOffset.x;
      }}
      scrollEventThrottle={32}
    >
      {options.map((option) => {
        const active = option === value;
        return (
          <Pressable
            key={String(option)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && !active && { opacity: PRESSED_OPACITY }]}
            onLayout={(event) => {
              chips.current.set(String(option), { x: event.nativeEvent.layout.x, width: event.nativeEvent.layout.width });
              if (active) reveal(option, false);
            }}
            onPress={() => onChange(option)}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
              {label(option)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const plainLabel = (option: string) => option;

/** Something drawn in front of an option's label (e.g. a category's icon), at the given size. */
export type SelectLeading<T extends string> = (value: T, size: number) => ReactNode;


export function SelectButton<T extends string>({
  title,
  options,
  value,
  onChange,
  label = plainLabel,
  leading,
  recent,
  searchable,
  pinned
}: {
  title: string;
  options: T[];
  value: T;
  onChange: (value: T) => void;
  label?: (value: T) => string;
  /** Keep it a stable (module-level) function so the option rows stay memoized. */
  leading?: SelectLeading<T>;
  /**
   * Shown first under "Recent", then all options under "All" (the recent ones stay in the full list
   * too). Nothing extra when empty.
   */
  recent?: T[];
  /**
   * A search box over the options (long lists: banks, icons, categories): each typed word in the
   * label or the option itself, without marks ("an ngoai" finds "Ăn ngoài"). Never focused on open:
   * a tap on a recent one needs no keyboard. While searching, one flat list (no "Recent").
   */
  searchable?: boolean;
  /** Options that stay in the list whatever is searched ("Other", "Add account"). */
  pinned?: T[];
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wanted = searchable ? query.trim() : "";
  const shown = wanted ? options.filter((item) => pinned?.includes(item) || searchMatches(wanted, label(item), item)) : options;
  // Searching found nothing (pinned ones like "Other" may still be listed under the line).
  const noMatch = Boolean(wanted) && shown.every((item) => pinned?.includes(item));
  const backdrop = useModalBackdrop(open);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const pick = useCallback((item: T) => {
    onChangeRef.current(item);
    setOpen(false);
  }, []);
  const renderItem = useCallback(
    ({ item }: { item: T }) => <SelectOption item={item} active={item === value} label={label} leading={leading} onPick={pick} />,
    [label, leading, pick, value]
  );
  return (
    <View style={common.field}>
      <Text style={common.fieldLabel}>{title}</Text>
      <Pressable
        style={styles.select}
        onPress={() => {
          setQuery("");
          setOpen(true);
        }}
      >
        {leading ? leading(value, 28) : null}
        <Text style={styles.selectText} numberOfLines={1}>
          {label(value)}
        </Text>
        <Icon name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        {/* Typing in the search box: the list stays above the keyboard and scrolls there. */}
        <KeyboardAvoidingView style={styles.dropdownKeyboard} behavior="padding">
          <Pressable style={[styles.dropdownOverlay, { backgroundColor: backdrop }]} onPress={() => setOpen(false)}>
            <Pressable style={styles.dropdownSheet} onPress={(event) => event.stopPropagation()}>
              <View style={styles.dropdownHeader}>
                <Text style={styles.dropdownTitle}>{title}</Text>
                <IconButton icon="close" onPress={() => setOpen(false)} label={t("Close dropdown")} />
              </View>
              {searchable ? (
                <View style={styles.dropdownSearch}>
                  <SearchBox value={query} onChangeText={setQuery} placeholder={t("Search")} />
                </View>
              ) : null}
              <FlatList
                data={shown}
                keyboardShouldPersistTaps="handled"
                keyExtractor={(item) => item}
                renderItem={renderItem}
                ListHeaderComponent={
                  noMatch && shown.length > 0 ? (
                    <Text style={styles.emptyOptions}>{t("Nothing matches \"{{text}}\".", { text: wanted })}</Text>
                  ) : recent && recent.length > 0 && !wanted ? (
                    <>
                      <Text style={[common.label, styles.optionGroup]}>{t("Recent")}</Text>
                      {recent.map((item) => (
                        <SelectOption key={item} item={item} active={item === value} label={label} leading={leading} onPick={pick} />
                      ))}
                      <Text style={[common.label, styles.optionGroup]}>{t("All")}</Text>
                    </>
                  ) : null
                }
                ListEmptyComponent={<Text style={styles.emptyOptions}>{wanted ? t("Nothing matches \"{{text}}\".", { text: wanted }) : t("No options.")}</Text>}
              />
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

/**
 * Like SelectButton, for several values: each option toggles, the dropdown stays open until closed.
 * `summary` says what is chosen (shown in the field).
 */
export function MultiSelectButton<T extends string>({
  title,
  options,
  values,
  onChange,
  label = plainLabel,
  summary,
  leading,
  empty
}: {
  title: string;
  options: T[];
  values: T[];
  onChange: (values: T[]) => void;
  label?: (value: T) => string;
  summary: string;
  leading?: SelectLeading<T>;
  /** Shown in the dropdown when there is nothing to choose. */
  empty?: string;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const backdrop = useModalBackdrop(open);
  const toggle = (item: T) => onChange(values.includes(item) ? values.filter((value) => value !== item) : [...values, item]);
  return (
    <View style={common.field}>
      <Text style={common.fieldLabel}>{title}</Text>
      <Pressable style={styles.select} onPress={() => setOpen(true)}>
        {leading && values[0] ? leading(values[0], 28) : null}
        <Text style={styles.selectText} numberOfLines={1}>
          {summary}
        </Text>
        <Icon name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={[styles.dropdownOverlay, { backgroundColor: backdrop }]} onPress={() => setOpen(false)}>
          <Pressable style={styles.dropdownSheet} onPress={(event) => event.stopPropagation()}>
            <View style={styles.dropdownHeader}>
              <Text style={styles.dropdownTitle}>{title}</Text>
              <IconButton icon="close" onPress={() => setOpen(false)} label={t("Close dropdown")} />
            </View>
            <FlatList
              data={options}
              keyExtractor={(item) => item}
              renderItem={({ item }) => <SelectOption item={item} active={values.includes(item)} label={label} leading={leading} onPick={toggle} />}
              ListEmptyComponent={<Text style={styles.emptyOptions}>{empty ?? t("No options.")}</Text>}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

type SelectOptionProps<T extends string> = {
  item: T;
  active: boolean;
  label: (value: T) => string;
  leading?: SelectLeading<T>;
  onPick: (value: T) => void;
};

const SelectOption = memo(function SelectOption<T extends string>({ item, active, label, leading, onPick }: SelectOptionProps<T>) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable style={[styles.option, active && styles.optionActive]} onPress={() => onPick(item)}>
      {leading ? leading(item, 32) : null}
      <Text style={[styles.optionText, active && styles.optionTextActive]} numberOfLines={1}>
        {label(item)}
      </Text>
      {active ? <Icon name="check" size={20} color={colors.accent} /> : null}
    </Pressable>
  );
}) as <T extends string>(props: SelectOptionProps<T>) => ReactNode;

export function DateField({
  label,
  value,
  onChange,
  style
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors, dark } = useTheme();
  const [open, setOpen] = useState(false);
  const handleChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS !== "ios") setOpen(false);
    if (selected) onChange(pickerDateToCsvDate(selected));
  };
  return (
    <View style={[common.field, style]}>
      <Text style={common.fieldLabel}>{label}</Text>
      <Pressable style={styles.select} onPress={() => setOpen(true)}>
        <Text style={styles.selectText}>{value}</Text>
        <Icon name="calendar" size={18} color={colors.muted} />
      </Pressable>
      {open ? (
        <DateTimePicker
          value={csvDateToPickerDate(value)}
          mode="date"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          themeVariant={dark ? "dark" : "light"}
          accentColor={colors.accent}
          onChange={handleChange}
        />
      ) : null}
    </View>
  );
}

export function FilterButton({
  label,
  value,
  onPress,
  onReset,
  resetVisible
}: {
  label: string;
  value: string;
  onPress: () => void;
  onReset?: () => void;
  resetVisible?: boolean;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const button = (
    <Pressable style={[styles.filterButton, resetVisible && common.flex]} onPress={onPress}>
      <View style={styles.filterIcon}>
        <Icon name="filter" size={16} color={colors.accent} />
      </View>
      <View style={common.flex}>
        <Text style={styles.filterLabel}>{label}</Text>
        <Text style={styles.filterValue} numberOfLines={1}>
          {value}
        </Text>
      </View>
      <Icon name="chevron-down" size={18} color={colors.muted} />
    </Pressable>
  );
  if (resetVisible && onReset) {
    return (
      <View style={styles.filterRow}>
        {button}
        <Pressable accessibilityLabel={t("Reset {{label}}", { label: label.toLowerCase() })} style={styles.filterReset} onPress={onReset}>
          <Icon name="filter-reset" size={20} color={colors.accent} />
        </Pressable>
      </View>
    );
  }
  return button;
}

/** Money input with a leading sign slot and the calculator button. */
export function AmountField({
  label,
  value,
  onChangeText,
  onBlur,
  calculatorValue,
  onCalculatorApply,
  sign,
  hint,
  error,
  autoFocus,
  labelAction,
  decimals,
  inputRef
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onBlur?: () => void;
  /** The amount box, for the form to focus it (when the amount stops a save, say). */
  inputRef?: RefObject<TextInput | null>;
  /** Amounts that often have decimals (a USD price, a rate): see typeMoneyInput. */
  decimals?: boolean;
  calculatorValue: number;
  onCalculatorApply: (amount: number) => void;
  sign?: ReactNode;
  hint?: string;
  /** Shown under the amount in red; the box keeps its red outline even while focused. */
  error?: string;
  /** Opens the keyboard on the amount right away (e.g. the person is already filled in). */
  autoFocus?: boolean;
  /** A small control at the end of the label line (e.g. a "?" that explains the field). */
  labelAction?: ReactNode;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors, radius } = useTheme();
  const focus = useFieldFocus({ error: Boolean(error), onBlur });
  const typing = useMoneyTyping(value, onChangeText, { decimals, inputRef });
  return (
    <View style={common.field}>
      <FieldLabel label={label} style={focus.label} action={labelAction} />
      <FocusFrame tone={focus.tone} radius={radius.lg}>
        <View style={[styles.amountRow, focus.box(colors.surfaceSoft)]}>
          {sign ? <View style={[styles.amountSign, focus.tone ? { borderRightColor: withAlpha(focus.tone, 0.4) } : null]}>{sign}</View> : null}
          <TextInput
            ref={typing.ref}
            value={value}
            keyboardType="decimal-pad"
            onChangeText={typing.onChangeText}
            onFocus={focus.onFocus}
            onBlur={focus.onBlur}
            autoFocus={autoFocus}
            style={styles.amountInput}
            placeholder="0"
            placeholderTextColor={colors.placeholder}
          />
          <AmountCalculatorButton value={calculatorValue} onApply={onCalculatorApply} />
        </View>
      </FocusFrame>
      {error ? <Text style={[common.hint, { color: colors.dangerText }]}>{error}</Text> : hint ? <Text style={common.hint}>{hint}</Text> : null}
    </View>
  );
}

/**
 * Chips that fill something in. They wrap onto more lines; with `scroll`, they stay on one line
 * that scrolls sideways edge to edge, as ChipScroller does: the row reaches past the container's
 * side room (`inset`, the sheet body's by default) and starts and ends with that room.
 */
export function SuggestionChips({
  items,
  onPick,
  icon,
  scroll,
  inset
}: {
  items: string[];
  onPick: (value: string) => void;
  icon?: IconName;
  scroll?: boolean;
  inset?: number;
}) {
  const styles = useStyles();
  const { colors, space } = useTheme();
  if (items.length === 0) return null;
  const chips = items.map((item) => (
    <Pressable
      key={item}
      accessibilityRole="button"
      style={({ pressed }) => [styles.suggestion, icon && styles.suggestionWithIcon, pressed && { opacity: PRESSED_OPACITY }]}
      onPress={() => onPick(item)}
    >
      {icon ? <Icon name={icon} size={14} color={colors.accent} style={styles.chipIcon} /> : null}
      <Text style={styles.suggestionText} numberOfLines={1}>
        {item}
      </Text>
    </Pressable>
  ));
  if (!scroll) return <View style={styles.suggestions}>{chips}</View>;
  const side = inset ?? space.xl;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ marginHorizontal: -side, flexGrow: 0 }}
      contentContainerStyle={[styles.chipLine, { paddingHorizontal: side }]}
    >
      {chips}
    </ScrollView>
  );
}

/**
 * The house on/off switch: the theme's accent when on (Settings, the bank app check). Off, the thumb
 * takes the muted text color, so the switch stands out at 3:1 or more on every theme's surfaces
 * (a raised-surface thumb on a control-colored track all but vanished, in dark themes most of all).
 */
export function ToggleSwitch({
  value,
  onValueChange,
  disabled,
  accessibilityLabel
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      trackColor={{ false: colors.controlStrong, true: colors.accent }}
      thumbColor={value ? colors.surfaceRaised : colors.muted}
      ios_backgroundColor={colors.controlStrong}
    />
  );
}
