import { useCallback, useEffect, useRef } from "react";
import { findNodeHandle, ScrollView, TextInput } from "react-native";
import { KeyboardEvents, useKeyboardState, useReanimatedFocusedInput } from "react-native-keyboard-controller";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";

/**
 * Keyboard handling, app-wide.
 *
 * On Android the app and every Modal draw edge to edge, so the system no longer
 * shrinks the window when the keyboard opens, and React Native's own keyboard
 * events do not fire inside a Modal. react-native-keyboard-controller (set up by
 * `KeyboardProvider` in App.tsx) tracks the keyboard in both, and these helpers
 * build on it:
 *
 * - Full screens and full-screen editors use its `KeyboardAwareScrollView`
 *   (see `ScrollScreen` and `PageModal`).
 * - Bottom sheets move up with the keyboard, so they use
 *   `useKeepFocusedFieldVisible` below instead.
 */

/** Gap kept between the focused field and the keyboard, or the sticky footer above it. */
export const FIELD_KEYBOARD_GAP = 16;

/** True while the software keyboard is open (works inside Modals too). */
export function useKeyboardVisible() {
  return useKeyboardState((state) => state.isVisible);
}

/**
 * For a ScrollView whose bottom edge already sits above the keyboard (a bottom
 * sheet lifted by `KeyboardAvoidingView`, with its footer under the list):
 * scrolls the focused field into the visible part of that ScrollView.
 *
 * Runs when the keyboard has finished opening, and when focus moves to another
 * field while it is open. Only acts on fields inside this ScrollView.
 */
export function useKeepFocusedFieldVisible(gap = FIELD_KEYBOARD_GAP) {
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  const { input } = useReanimatedFocusedInput();

  const reveal = useCallback(() => {
    const scroll = scrollRef.current;
    const scrollHost = scroll?.getNativeScrollRef();
    const field = TextInput.State.currentlyFocusedInput();
    if (!scroll || !scrollHost || !field) return;
    // The library reports which ScrollView holds the focused field; skip fields in other sheets or pages.
    const parent = input.value?.parentScrollViewTarget;
    if (parent != null && parent !== findNodeHandle(scroll)) return;
    scrollHost.measureInWindow((_scrollX, scrollTop, _scrollWidth, scrollHeight) => {
      field.measureInWindow((_fieldX, fieldTop, _fieldWidth, fieldHeight) => {
        const viewTop = scrollTop + gap;
        const viewBottom = scrollTop + scrollHeight - gap;
        let delta = 0;
        // A field taller than the visible area (a long note) shows its top.
        if (fieldHeight > viewBottom - viewTop || fieldTop < viewTop) delta = fieldTop - viewTop;
        else if (fieldTop + fieldHeight > viewBottom) delta = fieldTop + fieldHeight - viewBottom;
        if (Math.abs(delta) < 1) return;
        scroll.scrollTo({ y: Math.max(0, scrollY.current + delta), animated: true });
      });
    });
  }, [gap, input]);

  // Wait one short beat so the sheet has finished moving before measuring.
  const revealSoon = useCallback(() => {
    setTimeout(reveal, 60);
  }, [reveal]);

  useEffect(() => {
    const shown = KeyboardEvents.addListener("keyboardDidShow", revealSoon);
    return () => shown.remove();
  }, [revealSoon]);

  // Focus moved to another field while the keyboard stays open: no keyboard event fires.
  useAnimatedReaction(
    () => input.value?.target ?? -1,
    (target, previous) => {
      if (target !== -1 && previous != null && target !== previous) runOnJS(revealSoon)();
    },
    [revealSoon]
  );

  const trackScroll = useCallback((y: number) => {
    scrollY.current = y;
  }, []);

  return { scrollRef, trackScroll };
}
