import { ComponentType, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { KeyboardAvoidingView, KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { makeStyles, mixColor, useTheme } from "../../theme";
import { markRoom } from "../markRoom";
import { Icon, IconName } from "../icons/Icon";
import { FIELD_KEYBOARD_GAP, useKeepFocusedFieldVisible, useKeyboardVisible } from "../keyboard";
import { DangerButton, IconButton, PrimaryButton, SecondaryButton } from "./buttons";
import { ModalDepthProvider, useModalBackdrop } from "./frosted";
import { useModalPresence } from "./modalPresence";
import { usePageShown } from "./keepAlive";
import { t } from "../../i18n";

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, sizing, typography: type } = t;
  const f = type.fontFamily;
  return {
    root: { flex: 1 },
    overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: c.overlay },
    sheet: {
      maxHeight: "90%",
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      backgroundColor: c.surface,
      overflow: "hidden",
      ...t.shadow.floating
    },
    handle: {
      width: 44,
      height: 5,
      borderRadius: radius.round,
      backgroundColor: c.controlStrong,
      alignSelf: "center",
      marginTop: space.sm + 2
    },
    header: {
      minHeight: sizing.sheetHeader,
      paddingLeft: space.xl,
      paddingRight: space.md,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.sm
    },
    title: { flex: 1, color: c.text, fontSize: type.size.heading, includeFontPadding: false, ...markRoom(type.size.heading), fontFamily: f.extraBold, letterSpacing: type.letterSpacing.tight },
    headerActions: { flexDirection: "row", alignItems: "center", gap: space.xs },
    body: { paddingHorizontal: space.xl, paddingTop: space.xs, paddingBottom: space.xl, gap: space.lg },
    footer: {
      paddingHorizontal: space.xl,
      paddingTop: space.md,
      flexDirection: "row",
      gap: space.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.divider,
      backgroundColor: c.surface
    },
    confirmOverlay: { flex: 1, justifyContent: "center", padding: space.xl, backgroundColor: c.confirmOverlay },
    confirmCard: {
      borderRadius: radius.xl,
      backgroundColor: c.surface,
      padding: space.xl,
      gap: space.md,
      ...t.shadow.floating
    },
    confirmIcon: { width: 48, height: 48, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    confirmTitle: { color: c.text, fontSize: type.size.heading, fontFamily: f.extraBold },
    confirmMessage: { color: c.subtle, fontSize: type.size.body, fontFamily: f.regular, lineHeight: 20 },
    confirmActions: { flexDirection: "row", gap: space.md, marginTop: space.sm },
    pageShell: { flex: 1, backgroundColor: c.background },
    pageHeader: {
      height: sizing.secondaryHeader + 4,
      paddingLeft: space.xl,
      paddingRight: space.md,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      overflow: "hidden"
    },
    pageHeaderArt: { ...StyleSheet.absoluteFillObject },
    pageTitle: { color: c.text, fontSize: type.size.display - 2, fontFamily: f.extraBold, letterSpacing: type.letterSpacing.tight },
    pageContent: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.lg },
    pageFooter: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      paddingHorizontal: space.lg,
      paddingTop: space.md,
      backgroundColor: c.surface,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.divider,
      flexDirection: "row",
      gap: space.md
    }
  };
});

type BottomSheetModalProps = {
  visible: boolean;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  headerAction?: ReactNode;
  onClose: () => void;
};

/**
 * A sheet left open on a page that another tab now covers (KeptScreen) closes, as it did when the
 * page was rebuilt on every visit: a Modal is a window of its own and would stay on top.
 */
function useClosedWhenPageHidden(visible: boolean, close: () => void) {
  const shown = usePageShown();
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (visible && !shown) closeRef.current();
  }, [visible, shown]);
}

export function BottomSheetModal({ visible, title, children, footer, headerAction, onClose }: BottomSheetModalProps) {
  const backdrop = useModalBackdrop(visible);
  useClosedWhenPageHidden(visible, onClose);
  // The body (with its keyboard tracking) only exists while the Modal shows it: the many
  // sheets that sit hidden across the app then cost nothing on mount or keyboard changes.
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <BottomSheetBody title={title} footer={footer} headerAction={headerAction} onClose={onClose} backdrop={backdrop}>
        {children}
      </BottomSheetBody>
    </Modal>
  );
}

function BottomSheetBody({ title, children, footer, headerAction, onClose, backdrop }: Omit<BottomSheetModalProps, "visible"> & { backdrop: string }) {
  const styles = useStyles();
  const { space } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const { scrollRef, trackScroll } = useKeepFocusedFieldVisible();
  const sheetScrollY = useRef(0);
  const shouldHandleSheetSwipe = (gesture: { dx: number; dy: number }) =>
    sheetScrollY.current <= 0 && gesture.dy > 12 && Math.abs(gesture.dy) > Math.abs(gesture.dx);
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) => shouldHandleSheetSwipe(gesture),
        onMoveShouldSetPanResponderCapture: (_event, gesture) => shouldHandleSheetSwipe(gesture),
        onPanResponderRelease: (_event, gesture) => {
          if (gesture.dy > 70) onClose();
        }
      }),
    [onClose]
  );

  return (
    <>
      {/* The whole sheet, footer included, rides up with the keyboard; the list then scrolls the field into view. */}
      <KeyboardAvoidingView style={[styles.root, { backgroundColor: backdrop }]} behavior="padding">
        {/* The backdrop colour sits on the outer view, so the strip behind the keyboard is dimmed too. */}
        <View style={[styles.overlay, { backgroundColor: "transparent" }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t("Close sheet")} />
          <View style={styles.sheet} {...panResponder.panHandlers}>
            <View style={styles.handle} />
            <View style={styles.header}>
              {/* Two lines before "…": a help sheet's title is a whole question. */}
              <Text style={styles.title} numberOfLines={2}>
                {title}
              </Text>
              <View style={styles.headerActions}>
                {headerAction}
                <IconButton icon="close" onPress={onClose} label={t("Close sheet")} />
              </View>
            </View>
            <ScrollView
              ref={scrollRef}
              contentContainerStyle={[styles.body, !footer && { paddingBottom: space.xl + (keyboardVisible ? 0 : insets.bottom) }]}
              keyboardShouldPersistTaps="handled"
              onScroll={(event) => {
                sheetScrollY.current = Math.max(0, event.nativeEvent.contentOffset.y);
                trackScroll(event.nativeEvent.contentOffset.y);
              }}
              scrollEventThrottle={16}
            >
              <ModalDepthProvider>{children}</ModalDepthProvider>
            </ScrollView>
            {footer ? (
              <View style={[styles.footer, { paddingBottom: keyboardVisible ? space.md : space.lg + insets.bottom }]}>
                <ModalDepthProvider>{footer}</ModalDepthProvider>
              </View>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmText: string;
  cancelText?: string;
  confirmIcon?: IconName;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmText,
  cancelText = t("Cancel"),
  confirmIcon,
  destructive,
  onCancel,
  onConfirm
}: ConfirmDialogProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const tone = destructive ? colors.danger : colors.accent;
  const backdrop = useModalBackdrop(visible, colors.confirmOverlay);
  useClosedWhenPageHidden(visible, onCancel);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={[styles.confirmOverlay, { backgroundColor: backdrop === "transparent" ? colors.blurBackdrop : backdrop }]} onPress={onCancel}>
        <Pressable style={styles.confirmCard} onPress={(event) => event.stopPropagation()}>
          <View style={[styles.confirmIcon, { backgroundColor: mixColor(tone, colors.surface, 0.14) }]}>
            <Icon name={confirmIcon ?? (destructive ? "warning" : "check")} size={22} color={tone} />
          </View>
          <Text style={styles.confirmTitle}>{title}</Text>
          {message ? <Text style={styles.confirmMessage}>{message}</Text> : null}
          <View style={styles.confirmActions}>
            <SecondaryButton icon="close" text={cancelText} onPress={onCancel} />
            {destructive ? (
              <DangerButton icon={confirmIcon ?? "warning"} text={confirmText} onPress={onConfirm} />
            ) : (
              <PrimaryButton icon={confirmIcon ?? "check"} text={confirmText} onPress={onConfirm} />
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Full-screen editor page with a decorated header and a sticky footer. */
export function PageModal({
  visible,
  title,
  onClose,
  closeLabel,
  footer,
  children
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  closeLabel: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  const styles = useStyles();
  const { space, artwork: art, sizing } = useTheme();
  const insets = useSafeAreaInsets();
  // Measured, so the focused field is kept above the footer and not only above the keyboard.
  const [footerHeight, setFooterHeight] = useState(0);
  // The library scrolls only the caret line into view, and only when its own focus and keyboard
  // events line up; this then makes sure the whole field ends up above the footer.
  const footerRef = useRef<View>(null);
  const { scrollRef, trackScroll } = useKeepFocusedFieldVisible(FIELD_KEYBOARD_GAP, footerRef);
  useModalPresence(visible);
  useClosedWhenPageHidden(visible, onClose);
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView edges={["top", "left", "right"]} style={styles.pageShell}>
        <View style={styles.root}>
          <PageHeader title={title} onClose={onClose} closeLabel={closeLabel} height={sizing.secondaryHeader + 4} Art={art.PageHeaderArt} />
          <KeyboardAwareScrollView
            ref={scrollRef}
            contentContainerStyle={[styles.pageContent, { paddingBottom: space.modalBottom + insets.bottom }]}
            keyboardShouldPersistTaps="handled"
            bottomOffset={Math.max(0, footerHeight - insets.bottom) + FIELD_KEYBOARD_GAP}
            onScroll={(event) => trackScroll(event.nativeEvent.contentOffset.y)}
          >
            <ModalDepthProvider>{children}</ModalDepthProvider>
          </KeyboardAwareScrollView>
          {/* Rides on top of the keyboard; its safe-area padding slides under the keyboard. */}
          <KeyboardStickyView
            ref={footerRef}
            offset={{ opened: insets.bottom }}
            style={[styles.pageFooter, { paddingBottom: space.lg + insets.bottom }]}
            onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
          >
            <ModalDepthProvider>{footer}</ModalDepthProvider>
          </KeyboardStickyView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function PageHeader({
  title,
  onClose,
  closeLabel,
  height,
  Art
}: {
  title: string;
  onClose: () => void;
  closeLabel: string;
  height: number;
  Art: ComponentType<{ width: number; height: number }>;
}) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  return (
    <View style={styles.pageHeader} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? (
        <View style={styles.pageHeaderArt} pointerEvents="none">
          <Art width={width} height={height} />
        </View>
      ) : null}
      <Text style={styles.pageTitle} numberOfLines={1}>
        {title}
      </Text>
      <IconButton icon="close" onPress={onClose} label={closeLabel} bordered />
    </View>
  );
}
