import { ReactNode, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { t } from "../../i18n";
import { makeStyles, useTheme } from "../../theme";
import { markRoom } from "../markRoom";
import { Icon, IconName } from "../icons/Icon";

/**
 * The first rows of a list, then "Show N more" / "Show less". Nothing extra is shown when the list
 * fits. `step` adds that many rows per tap (long lists); without it one tap shows everything.
 * `items` is the full list, so a row's index is its real position. Pass `shown` to hold the number
 * of rows outside (e.g. to go back to the first rows on a new search).
 */
export function ShowMoreList<T>({
  items,
  first,
  step,
  shown,
  onShownChange,
  moreText,
  note,
  renderItem
}: {
  items: T[];
  first: number;
  step?: number;
  shown?: number;
  onShownChange?: (count: number) => void;
  /** `count` is how many rows the next tap adds. */
  moreText: (count: number) => string;
  /** A line above the buttons about the rows not shown yet. */
  note?: (hidden: T[]) => string;
  /** Returns a keyed row. `last`: nothing follows it, so it needs no divider. */
  renderItem: (item: T, index: number, last: boolean) => ReactNode;
}) {
  const styles = useStyles();
  const [own, setOwn] = useState(first);
  const limit = Math.max(first, shown ?? own);
  const setLimit = (count: number) => {
    setOwn(count);
    onShownChange?.(count);
  };
  const hidden = Math.max(0, items.length - limit);
  const controls = items.length > first;
  const visible = hidden > 0 ? items.slice(0, limit) : items;
  const next = step ? Math.min(step, hidden) : hidden;
  const noteText = hidden > 0 && note ? note(items.slice(limit)) : "";

  return (
    <>
      {visible.map((item, index) => renderItem(item, index, !controls && index === visible.length - 1))}
      {controls ? (
        <View style={styles.footer}>
          {noteText ? <Text style={styles.note}>{noteText}</Text> : null}
          <View style={styles.buttons}>
            {hidden > 0 ? <ToggleButton icon="chevron-down" text={moreText(next)} onPress={() => setLimit(limit + next)} /> : null}
            {limit > first ? <ToggleButton icon="chevron-up" text={t("Show less")} onPress={() => setLimit(first)} /> : null}
          </View>
        </View>
      ) : null}
    </>
  );
}

function ToggleButton({ icon, text, onPress }: { icon: IconName; text: string; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" style={({ pressed }) => [styles.button, pressed && styles.pressed]} onPress={onPress}>
      <Icon name={icon} size={16} color={colors.accent} />
      <Text style={styles.buttonText}>{text}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, typography: type } = t;
  return {
    footer: { paddingVertical: space.xs },
    note: { color: c.muted, fontSize: type.size.label, includeFontPadding: false, ...markRoom(type.size.label, undefined, { top: space.xs }), fontFamily: type.fontFamily.medium },
    // Wraps on narrow screens or with large text.
    buttons: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: space.lg },
    button: { minHeight: 44, flexShrink: 1, flexDirection: "row", alignItems: "center", gap: space.xs },
    buttonText: { flexShrink: 1, color: c.accent, fontSize: type.size.body, includeFontPadding: false, ...markRoom(type.size.body), fontFamily: type.fontFamily.bold },
    pressed: { opacity: 0.7 }
  };
});
