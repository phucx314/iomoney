import { Pressable, Text, View } from "react-native";
import { Icon } from "../../../shared/components";
import { PRESSED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, useTheme } from "../../../theme";

/**
 * A "?" that opens a short explanation in place, as the net formula's "?" on Home does: the button
 * toggles, the text shows under what it explains (HelpNote).
 */

/**
 * The circle is about one label line tall, and the button takes only a label line's height
 * (LABEL_LINE): next to a field label or a section title the row stays as tall as its text, and
 * the circle keeps clear of the box under the label. hitSlop makes the touch target 44.
 */
const HELP_BUTTON = 22;
const HELP_ICON = 14;
const LABEL_LINE = 16;
const HELP_SLOP = (44 - HELP_BUTTON) / 2;

const useStyles = makeStyles((theme) => {
  const { colors: c, space, radius, typography: type } = theme;
  return {
    button: {
      width: HELP_BUTTON,
      height: HELP_BUTTON,
      marginVertical: -(HELP_BUTTON - LABEL_LINE) / 2,
      borderRadius: radius.round,
      backgroundColor: c.surfaceSoft,
      alignItems: "center",
      justifyContent: "center"
    },
    // Same panel as the net formula on Home.
    note: { borderRadius: radius.lg, backgroundColor: c.surfaceSoft, padding: space.md, gap: space.xs },
    text: { color: c.subtle, fontSize: type.size.label + 1, fontFamily: type.fontFamily.medium, lineHeight: 18 }
  };
});

export function HelpButton({ open, onPress, label }: { open: boolean; onPress: () => void; label: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: open }}
      hitSlop={HELP_SLOP}
      style={({ pressed }) => [styles.button, pressed && { opacity: PRESSED_OPACITY }]}
      onPress={onPress}
    >
      <Icon name="help" size={HELP_ICON} color={open ? colors.accent : colors.muted} />
    </Pressable>
  );
}

/** The explanation a HelpButton opens: one or more short lines. */
export function HelpNote({ lines }: { lines: string[] }) {
  const styles = useStyles();
  return (
    <View style={styles.note}>
      {lines.map((line) => (
        <Text key={line} style={styles.text}>
          {line}
        </Text>
      ))}
    </View>
  );
}
