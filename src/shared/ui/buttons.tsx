import { useState } from "react";
import { LayoutChangeEvent, StyleProp, Pressable, Text, ViewStyle } from "react-native";
import { makeStyles, useTheme } from "../../theme";
import { markRoom } from "../markRoom";
import { Icon, IconName } from "../icons/Icon";
import { PRESSED_OPACITY } from "./common";
import { FrostedFill } from "./frosted";

type ButtonProps = {
  icon?: IconName;
  text: string;
  onPress: () => void;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
};

type Variant = "primary" | "secondary" | "danger" | "ghost";

const LABEL_LINE = 18;

const useStyles = makeStyles((t) => {
  const { colors: c, radius, space, sizing, typography: type } = t;
  const base = {
    flex: 1,
    minHeight: sizing.control,
    borderRadius: radius.round,
    paddingHorizontal: space.lg,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: space.sm
  };
  return {
    primary: { ...base, backgroundColor: c.accent, ...t.shadow.card },
    secondary: { ...base, backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderStrong },
    danger: { ...base, backgroundColor: c.danger },
    ghost: { ...base, backgroundColor: c.accentSoft },
    compact: { flex: 0, flexGrow: 0, flexShrink: 0, flexBasis: "auto", alignSelf: "center", minHeight: 38, paddingHorizontal: space.md },
    // The label sizes its own box and wraps to a second line when it is long (e.g. "Trả 1.500.000
    // VND" in a half-width footer button), so icon + label stay one centred group. Not
    // adjustsFontSizeToFit: on Android it shrinks the glyphs (down to 4dp, minimumFontScale is
    // iOS-only) inside a box measured at full size, which drew them left of centre.
    text: { flexShrink: 1, textAlign: "center", fontSize: type.size.body, lineHeight: LABEL_LINE, includeFontPadding: false, ...markRoom(type.size.body, LABEL_LINE), fontFamily: type.fontFamily.bold },
    buttonIcon: { flexShrink: 0 },
    disabled: { opacity: 0.45 },
    iconButton: {
      width: sizing.iconButton,
      height: sizing.iconButton,
      borderRadius: radius.round,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surfaceSoft
    },
    iconButtonBordered: {
      backgroundColor: "transparent",
      overflow: "hidden",
      borderWidth: 1,
      borderColor: c.floatingBorder
    },
    pillButton: {
      maxWidth: "100%",
      minHeight: 32,
      borderRadius: radius.round,
      paddingHorizontal: space.md,
      // Only shows when large text wraps the label: one line stays 32 high.
      paddingVertical: space.xs,
      flexDirection: "row",
      alignItems: "center",
      gap: space.xs,
      backgroundColor: c.accentSoft
    },
    pillText: { flexShrink: 1, color: c.accent, fontSize: type.size.label, lineHeight: 16, includeFontPadding: false, ...markRoom(type.size.label, 16), fontFamily: type.fontFamily.bold },
    pillIcon: { flexShrink: 0 }
  };
});

function ButtonBase({ icon, text, onPress, disabled, compact, style, variant }: ButtonProps & { variant: Variant }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const color =
    variant === "primary" ? colors.onAccent : variant === "danger" ? colors.onSignal : variant === "ghost" ? colors.accent : colors.text;
  // A wrapped label's box takes the full width, so an icon beside it would push the pair off
  // centre. Once this label needs two lines, drop the icon: the label gets the room (often fitting
  // one line again) and centres on its own. Remembered per text so it does not flip back and forth.
  const [wrappedText, setWrappedText] = useState<string | null>(null);
  const showIcon = icon && wrappedText !== text;
  const onLabelLayout = (event: LayoutChangeEvent) => {
    if (!compact && event.nativeEvent.layout.height > LABEL_LINE * 1.5 && wrappedText !== text) setWrappedText(text);
  };
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [styles[variant], compact && styles.compact, disabled && styles.disabled, pressed && { opacity: PRESSED_OPACITY }, style]}
      onPress={onPress}
      disabled={disabled}
    >
      {showIcon ? <Icon name={icon} size={18} color={color} style={styles.buttonIcon} /> : null}
      <Text style={[styles.text, { color }]} numberOfLines={compact ? 1 : 2} onLayout={onLabelLayout}>
        {text}
      </Text>
    </Pressable>
  );
}

export function PrimaryButton(props: ButtonProps) {
  return <ButtonBase {...props} variant="primary" />;
}

export function SecondaryButton(props: ButtonProps) {
  return <ButtonBase {...props} variant="secondary" />;
}

export function DangerButton(props: ButtonProps) {
  return <ButtonBase {...props} variant="danger" />;
}

export function GhostButton(props: ButtonProps) {
  return <ButtonBase {...props} variant="ghost" />;
}

export function IconButton({
  icon,
  onPress,
  label,
  color,
  bordered,
  size = 20,
  style
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  color?: string;
  bordered?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, bordered && styles.iconButtonBordered, pressed && { opacity: 0.7 }, style]}
      onPress={onPress}
    >
      {bordered ? <FrostedFill /> : null}
      <Icon name={icon} size={size} color={color ?? colors.text} />
    </Pressable>
  );
}

/** Small rounded action, e.g. "Add" next to a section title. `accessibilityLabel`: when the text alone is too short ("Remind" -> "Remind Lan"). */
export function PillButton({
  icon,
  text,
  onPress,
  color,
  accessibilityLabel
}: {
  icon?: IconName;
  text: string;
  onPress: () => void;
  color?: string;
  accessibilityLabel?: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const tint = color ?? colors.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.pillButton, pressed && { opacity: 0.75 }]}
      onPress={onPress}
      hitSlop={6}
    >
      {icon ? <Icon name={icon} size={15} color={tint} style={styles.pillIcon} /> : null}
      <Text style={[styles.pillText, { color: tint }]} numberOfLines={2}>
        {text}
      </Text>
    </Pressable>
  );
}
