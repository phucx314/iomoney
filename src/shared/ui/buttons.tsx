import { StyleProp, Pressable, Text, ViewStyle } from "react-native";
import { makeStyles, useTheme } from "../../theme";
import { Icon, IconName } from "../icons/Icon";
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
    text: { fontSize: type.size.body, lineHeight: 18, includeFontPadding: false, fontFamily: type.fontFamily.bold },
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
      flexDirection: "row",
      alignItems: "center",
      gap: space.xs,
      backgroundColor: c.accentSoft
    },
    pillText: { flexShrink: 1, color: c.accent, fontSize: type.size.label, lineHeight: 16, includeFontPadding: false, fontFamily: type.fontFamily.bold },
    pillIcon: { flexShrink: 0 }
  };
});

function ButtonBase({ icon, text, onPress, disabled, compact, style, variant }: ButtonProps & { variant: Variant }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const color =
    variant === "primary" ? colors.onAccent : variant === "danger" ? colors.onSignal : variant === "ghost" ? colors.accent : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [styles[variant], compact && styles.compact, disabled && styles.disabled, pressed && { opacity: 0.82 }, style]}
      onPress={onPress}
      disabled={disabled}
    >
      {icon ? <Icon name={icon} size={18} color={color} /> : null}
      <Text style={[styles.text, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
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

/** Small rounded action, e.g. "Add" next to a section title. */
export function PillButton({ icon, text, onPress, color }: { icon?: IconName; text: string; onPress: () => void; color?: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const tint = color ?? colors.accent;
  return (
    <Pressable accessibilityRole="button" style={({ pressed }) => [styles.pillButton, pressed && { opacity: 0.75 }]} onPress={onPress} hitSlop={6}>
      {icon ? <Icon name={icon} size={15} color={tint} style={styles.pillIcon} /> : null}
      <Text style={[styles.pillText, { color: tint }]} numberOfLines={1}>
        {text}
      </Text>
    </Pressable>
  );
}
