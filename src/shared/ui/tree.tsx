import { Children, isValidElement, ReactNode, useState } from "react";
import { Pressable, StyleProp, View, ViewStyle } from "react-native";
import { useTheme } from "../../theme";

/**
 * Threaded lists, like nested comments: a thin line runs down from a parent's mark and each
 * child hangs off it on a rounded L. The line and its elbow are the only indent: no tinted
 * panel. Tapping the line folds the branch (`onCollapse`), as on Reddit; keep a chevron on the
 * parent as well, since the line is hidden from screen readers.
 *
 * Geometry is in the branch's own coordinates:
 * - `lineX`: the line's centre from the branch's left edge (under the centre of the parent's mark);
 * - `gap`: room from the line to each child's content (the child's left edge is `lineX + gap`);
 * - `anchorY`: where the elbow meets a child, from that child's top (the centre of its own mark).
 *
 * Keep it to two levels on a phone: each level costs `gap` plus the parent's half mark.
 *
 * A tint (a selected child) goes on the item through `itemStyle`, not on the child: the item
 * spans the gutter too, so the tint reaches the card's edge and the line stays drawn on it.
 */

/** Width of every tree line. */
export const TREE_LINE_WIDTH = 1.5;
const ELBOW_RADIUS = 8;
/** The tap area left of the line; it runs right up to the child's content. */
const HIT_LEFT = 14;

type TreeLineProps = {
  /** Line colour; theme borderStrong when not given. */
  color?: string;
  /** Tap on the line: fold the branch. No tap area without it. */
  onCollapse?: () => void;
};

type TreeGeometry = { lineX: number; gap?: number; anchorY: number };

/** Children of one parent, each on an elbow off the same line; the last one ends the line. */
export function TreeBranch({
  children,
  style,
  itemStyle,
  ...line
}: TreeGeometry &
  TreeLineProps & {
    children: ReactNode;
    style?: StyleProp<ViewStyle>;
    /** Style of the item holding the child at `index`, gutter included (e.g. a selected tint). */
    itemStyle?: (index: number) => StyleProp<ViewStyle>;
  }) {
  // One press lights up the whole branch, not only the segment under the finger.
  const [active, setActive] = useState(false);
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <View style={style}>
      {items.map((child, index) => (
        <TreeItem key={child.key ?? index} last={index === items.length - 1} active={active} onActiveChange={setActive} style={itemStyle?.(index)} {...line}>
          {child}
        </TreeItem>
      ))}
    </View>
  );
}

/**
 * One child on the line: TreeBranch draws these. Use it alone only when items of one branch
 * need different `anchorY`; then pass `last` on the final one.
 */
export function TreeItem({
  children,
  last,
  lineX,
  gap = 12,
  anchorY,
  color,
  onCollapse,
  active,
  onActiveChange,
  style
}: TreeGeometry &
  TreeLineProps & {
    children: ReactNode;
    last: boolean;
    style?: StyleProp<ViewStyle>;
    /** Pressed state shared by a branch; the item keeps its own when not given. */
    active?: boolean;
    onActiveChange?: (active: boolean) => void;
  }) {
  const { colors } = useTheme();
  const [ownActive, setOwnActive] = useState(false);
  const lit = active ?? ownActive;
  const setLit = onActiveChange ?? setOwnActive;
  const tint = lit ? colors.accent : (color ?? colors.borderStrong);
  const left = lineX - TREE_LINE_WIDTH / 2;
  return (
    <View style={[{ paddingLeft: lineX + gap }, style]}>
      {last ? null : <View pointerEvents="none" style={{ position: "absolute", left, top: 0, bottom: 0, width: TREE_LINE_WIDTH, backgroundColor: tint }} />}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left,
          top: 0,
          width: gap - 3,
          height: anchorY + TREE_LINE_WIDTH / 2,
          borderLeftWidth: TREE_LINE_WIDTH,
          borderBottomWidth: TREE_LINE_WIDTH,
          borderBottomLeftRadius: ELBOW_RADIUS,
          borderColor: tint
        }}
      />
      {children}
      {onCollapse ? (
        <Pressable
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          onPress={onCollapse}
          onPressIn={() => setLit(true)}
          onPressOut={() => setLit(false)}
          // From left of the line to just short of the child's content; the last one stops at its elbow.
          style={{ position: "absolute", left: Math.max(0, lineX - HIT_LEFT), top: 0, width: Math.min(lineX, HIT_LEFT) + gap - 2, ...(last ? { height: anchorY + ELBOW_RADIUS } : { bottom: 0 }) }}
        />
      ) : null}
    </View>
  );
}

/**
 * The line's start, inside the parent: from just under the parent's mark down to the parent's
 * bottom edge, where its TreeBranch carries on. Put it in a parent with no padding at the bottom
 * edge it should meet, and only while the branch is open.
 */
export function TreeStem({ x, top, color, onCollapse }: TreeLineProps & { x: number; top: number }) {
  const { colors } = useTheme();
  const [lit, setLit] = useState(false);
  const tint = lit ? colors.accent : (color ?? colors.borderStrong);
  return (
    <>
      <View pointerEvents="none" style={{ position: "absolute", left: x - TREE_LINE_WIDTH / 2, top, bottom: 0, width: TREE_LINE_WIDTH, backgroundColor: tint }} />
      {onCollapse ? (
        <Pressable
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          onPress={onCollapse}
          onPressIn={() => setLit(true)}
          onPressOut={() => setLit(false)}
          style={{ position: "absolute", left: Math.max(0, x - HIT_LEFT), top, bottom: 0, width: HIT_LEFT * 2 }}
        />
      ) : null}
    </>
  );
}
