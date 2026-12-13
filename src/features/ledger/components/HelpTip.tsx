import { Text, View } from "react-native";
import { IconButton } from "../../../shared/components";
import { makeStyles, useTheme } from "../../../theme";

/**
 * A "?" that opens a short explanation in place, as the net formula's "?" on Home does: the button
 * toggles, the text shows under what it explains (HelpNote).
 */

/** Smaller than a header icon button: it sits on a label line. hitSlop keeps it easy to tap. */
const HELP_BUTTON = 28;
const HELP_ICON = 16;

const useStyles = makeStyles((theme) => {
  const { colors: c, space, radius, typography: type } = theme;
  return {
    button: { width: HELP_BUTTON, height: HELP_BUTTON },
    // Same panel as the net formula on Home.
    note: { borderRadius: radius.lg, backgroundColor: c.surfaceSoft, padding: space.md, gap: space.xs },
    text: { color: c.subtle, fontSize: type.size.label + 1, fontFamily: type.fontFamily.medium, lineHeight: 18 }
  };
});

export function HelpButton({ open, onPress, label }: { open: boolean; onPress: () => void; label: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return <IconButton icon="help" size={HELP_ICON} color={open ? colors.accent : colors.muted} label={label} onPress={onPress} style={styles.button} />;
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
