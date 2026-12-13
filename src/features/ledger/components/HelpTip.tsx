import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LayoutChangeEvent, Modal, Pressable, Text, View } from "react-native";
import { Icon } from "../../../shared/components";
import { PRESSED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, useTheme } from "../../../theme";

/**
 * A "?" that explains something in a small tip bubble next to it (HelpButton + HelpNote).
 *
 * The screen keeps the open state and draws `{open ? <HelpNote lines={...} /> : null}` anywhere:
 * HelpNote takes no room in the layout, so nothing moves. It shows a bubble pointing at the open
 * HelpButton, over everything; a tap anywhere (outside, on the bubble, or on the "?" again)
 * closes it by calling that button's onPress.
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
/** Widest a tip gets: it should read as a tip, not a panel. */
const TIP_MAX_WIDTH = 260;
const ARROW = 10;
/** Gap between the "?" and the bubble's arrow tip. */
const TIP_GAP = 4;

type Anchor = { x: number; y: number; width: number; height: number };
type OpenTip = { owner: object; anchor: Anchor; close: () => void };

// The open HelpButton: where it is on screen and how to close it. One tip shows at a time.
let openTip: OpenTip | null = null;
const listeners = new Set<() => void>();
function setOpenTip(next: OpenTip | null) {
  openTip = next;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const readOpenTip = () => openTip;

const useStyles = makeStyles((theme) => {
  const { colors: c, space, radius, typography: type, shadow } = theme;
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
    layer: { flex: 1 },
    bubble: {
      position: "absolute",
      borderRadius: radius.md,
      backgroundColor: c.surfaceRaised,
      borderWidth: 1,
      borderColor: c.floatingBorder,
      paddingHorizontal: space.md,
      paddingVertical: space.sm + 2,
      gap: space.xs,
      ...shadow.raised
    },
    // A square turned 45° with two borders: a caret pointing at the "?", drawn over the bubble's edge.
    arrow: {
      position: "absolute",
      width: ARROW,
      height: ARROW,
      backgroundColor: c.surfaceRaised,
      borderColor: c.floatingBorder,
      transform: [{ rotate: "45deg" }]
    },
    arrowUp: { borderTopWidth: 1, borderLeftWidth: 1 },
    arrowDown: { borderBottomWidth: 1, borderRightWidth: 1 },
    text: { color: c.text, fontSize: type.size.label + 1, fontFamily: type.fontFamily.medium, lineHeight: 18 }
  };
});

export function HelpButton({ open, onPress, label }: { open: boolean; onPress: () => void; label: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const ref = useRef<View>(null);
  const press = useRef(onPress);
  press.current = onPress;
  const [owner] = useState(() => ({}));
  // While open, this button is the tip's anchor; closed or gone, its tip goes too.
  useEffect(() => {
    if (!open) return;
    ref.current?.measureInWindow((x, y, width, height) => setOpenTip({ owner, anchor: { x, y, width, height }, close: () => press.current() }));
    return () => {
      if (openTip?.owner === owner) setOpenTip(null);
    };
  }, [open, owner]);
  return (
    <Pressable
      ref={ref}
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

/** What the open HelpButton explains: one or more short lines, in a bubble pointing at it. */
export function HelpNote({ lines }: { lines: string[] }) {
  const tip = useSyncExternalStore(subscribe, readOpenTip, readOpenTip);
  if (!tip) return null;
  return <TipBubble anchor={tip.anchor} lines={lines} onClose={tip.close} />;
}

function TipBubble({ anchor, lines, onClose }: { anchor: Anchor; lines: string[]; onClose: () => void }) {
  const styles = useStyles();
  const { space } = useTheme();
  // The layer's own place on screen: the anchor was measured in window coordinates, and the
  // modal may or may not start under the status bar.
  const layer = useRef<View>(null);
  const [frame, setFrame] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const onLayout = (_event: LayoutChangeEvent) => {
    layer.current?.measureInWindow((x, y, width, height) => setFrame({ x, y, width, height }));
  };

  let placed = null;
  if (frame) {
    // Close to the screen edge, so a "?" at the end of a row still has its arrow clear of the
    // bubble's rounded corner.
    const margin = space.sm;
    const left = anchor.x - frame.x;
    const top = anchor.y - frame.y;
    const centerX = left + anchor.width / 2;
    // Under the "?" when there is room, above it near the bottom of the screen.
    const below = top + anchor.height < frame.height * 0.62;
    const maxWidth = Math.min(TIP_MAX_WIDTH, frame.width - margin * 2);
    // Grows away from the screen edge the "?" is closer to; the arrow stays on the "?".
    const side = centerX > frame.width / 2 ? { right: Math.max(margin, frame.width - centerX - 2 * ARROW - space.sm) } : { left: Math.max(margin, centerX - 2 * ARROW - space.sm) };
    const vertical = below ? { top: top + anchor.height + TIP_GAP + ARROW / 2 } : { bottom: frame.height - top + TIP_GAP + ARROW / 2 };
    const arrowTop = below ? top + anchor.height + TIP_GAP : top - TIP_GAP - ARROW;
    placed = (
      <>
        <View style={[styles.bubble, side, vertical, { maxWidth }]}>
          {lines.map((line) => (
            <Text key={line} style={styles.text}>
              {line}
            </Text>
          ))}
        </View>
        <View style={[styles.arrow, below ? styles.arrowUp : styles.arrowDown, { left: centerX - ARROW / 2, top: arrowTop }]} />
      </>
    );
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable ref={layer} style={styles.layer} onLayout={onLayout} onPress={onClose} accessibilityRole="button" accessibilityLabel={lines.join(" ")}>
        {placed}
      </Pressable>
    </Modal>
  );
}
