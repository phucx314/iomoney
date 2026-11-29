import { useEffect, useRef } from "react";
import { Animated, Pressable, Text } from "react-native";
import { makeStyles, useTheme } from "../../theme";
import { Icon } from "../icons/Icon";
import { t } from "../../i18n";

export type UndoToastState = {
  /** Changes every time a toast is shown, so the same message can show twice. */
  id: number;
  message: string;
  onUndo: () => void;
};

const SHOW_MS = 5000;

/** A short message above the tab bar with an Undo button, gone after about 5 seconds. */
export function UndoToast({ toast, bottom, onDismiss }: { toast: UndoToastState | null; bottom: number; onDismiss: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!toast) return;
    opacity.setValue(0);
    Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
    const timer = setTimeout(onDismiss, SHOW_MS);
    return () => clearTimeout(timer);
  }, [toast?.id]);

  if (!toast) return null;
  return (
    <Animated.View style={[styles.toast, { bottom, opacity }]} accessibilityLiveRegion="polite">
      <Icon name="check-circle" size={18} color={colors.onAccent} />
      <Text style={styles.message} numberOfLines={2}>
        {toast.message}
      </Text>
      <Pressable
        accessibilityLabel={t("Undo")}
        hitSlop={8}
        style={styles.undo}
        onPress={() => {
          onDismiss();
          toast.onUndo();
        }}
      >
        <Icon name="undo" size={16} color={colors.onAccent} />
        <Text style={styles.undoText}>{t("Undo")}</Text>
      </Pressable>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  toast: {
    position: "absolute",
    left: t.space.lg,
    right: t.space.lg,
    minHeight: 52,
    borderRadius: t.radius.lg,
    paddingHorizontal: t.space.md,
    paddingVertical: t.space.sm,
    backgroundColor: t.colors.accent,
    flexDirection: "row",
    alignItems: "center",
    gap: t.space.sm,
    ...t.shadow.raised
  },
  message: { flex: 1, color: t.colors.onAccent, fontSize: t.typography.size.body, fontFamily: t.typography.fontFamily.semiBold },
  undo: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: t.space.sm, paddingVertical: t.space.xs },
  undoText: { color: t.colors.onAccent, fontSize: t.typography.size.body, fontFamily: t.typography.fontFamily.extraBold }
}));
