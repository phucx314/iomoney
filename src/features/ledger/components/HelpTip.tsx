import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Pressable, Text, View } from "react-native";
import { BottomSheetModal, Icon, IconName } from "../../../shared/components";
import { PRESSED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, useTheme } from "../../../theme";

/**
 * A "?" that explains something in a small bottom sheet (HelpButton + HelpNote), like the net
 * breakdown on Home. The sheet's title is the button's label ("What is the estimated rate?").
 *
 * The screen keeps the open state and draws `{open ? <HelpNote lines={...} /> : null}` where it
 * likes: HelpNote takes no room in the layout. Closing the sheet (its close button, the backdrop,
 * Android Back) calls the open button's onPress. Inside another sheet it opens on top of it, as
 * the amount calculator does, and Back closes only the help.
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

type OpenHelp = { owner: object; title: string; close: () => void };

// The open HelpButton: what it explains and how to close it. One help shows at a time.
let openHelp: OpenHelp | null = null;
const listeners = new Set<() => void>();
function setOpenHelp(next: OpenHelp | null) {
  openHelp = next;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const readOpenHelp = () => openHelp;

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
    lines: { gap: space.sm, paddingBottom: space.sm },
    text: { color: c.subtle, fontSize: type.size.body, fontFamily: type.fontFamily.medium, lineHeight: 21 }
  };
});

/** Another small action beside a field's label (copy, say), the same size as the help button. */
export function LabelIconButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={HELP_SLOP} style={({ pressed }) => [styles.button, pressed && { opacity: PRESSED_OPACITY }]} onPress={onPress}>
      <Icon name={icon} size={HELP_ICON} color={colors.muted} />
    </Pressable>
  );
}

export function HelpButton({ open, onPress, label }: { open: boolean; onPress: () => void; label: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const press = useRef(onPress);
  press.current = onPress;
  const [owner] = useState(() => ({}));
  // While open, this button's help is the one shown; closed or gone, its sheet goes too.
  useEffect(() => {
    if (!open) return;
    setOpenHelp({ owner, title: label, close: () => press.current() });
    return () => {
      if (openHelp?.owner === owner) setOpenHelp(null);
    };
  }, [open, owner, label]);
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

/** What the open HelpButton explains: one or more short lines, in a small bottom sheet. */
export function HelpNote({ lines }: { lines: string[] }) {
  const styles = useStyles();
  const help = useSyncExternalStore(subscribe, readOpenHelp, readOpenHelp);
  if (!help) return null;
  return (
    <BottomSheetModal visible title={help.title} onClose={help.close}>
      <View style={styles.lines}>
        {lines.map((line) => (
          <Text key={line} style={styles.text}>
            {line}
          </Text>
        ))}
      </View>
    </BottomSheetModal>
  );
}
