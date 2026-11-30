import { RefObject, useCallback, useEffect, useRef } from "react";
import { findNodeHandle, ScrollView, TextInput, View } from "react-native";
import { KeyboardController, KeyboardEvents, useKeyboardState, useReanimatedFocusedInput } from "react-native-keyboard-controller";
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
 *   (see `ScrollScreen` and `PageModal`). Full-screen editors also run
 *   `useKeepFocusedFieldVisible` with their sticky footer as the limit: the library
 *   only lifts the caret line above its offset, and only when its own focus and
 *   keyboard events line up, which they do not always do inside a Modal.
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
 * Scrolls the focused field, whole, into the visible part of a ScrollView.
 *
 * The visible part is the ScrollView's own box, cut off at the top edge of
 * `limitRef` when given: a footer that rides on the keyboard (a full-screen
 * editor, whose ScrollView runs on behind the keyboard). Without it, the
 * ScrollView's bottom edge must already sit above the keyboard (a bottom sheet
 * lifted by `KeyboardAvoidingView`, with its footer under the list).
 *
 * Runs when the keyboard has finished opening, and when focus moves to another
 * field while it is open. Only acts on fields inside this ScrollView.
 */
export function useKeepFocusedFieldVisible(gap = FIELD_KEYBOARD_GAP, limitRef?: RefObject<View | null>) {
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { input } = useReanimatedFocusedInput();

  const reveal = useCallback(() => {
    pending.current = null;
    const scroll = scrollRef.current;
    const scrollHost = scroll?.getNativeScrollRef();
    const field = TextInput.State.currentlyFocusedInput();
    if (!scroll || !scrollHost || !field) return;
    // The library reports which ScrollView holds the focused field; skip fields in other sheets or
    // pages. Only trusted when its report is about this very field (it can lag behind in a Modal).
    const focused = input.value;
    const parent = focused?.parentScrollViewTarget;
    if (focused && focused.target === findNodeHandle(field as unknown as TextInput) && parent != null && parent !== -1 && parent !== findNodeHandle(scroll)) return;
    scrollHost.measureInWindow((_scrollX, scrollTop, _scrollWidth, scrollHeight) => {
      field.measureInWindow((_fieldX, fieldTop, _fieldWidth, fieldHeight) => {
        const place = (bottomEdge: number) => {
          const viewTop = scrollTop + gap;
          const viewBottom = bottomEdge - gap;
          let delta = 0;
          // A field taller than the visible area (a long note) shows its top.
          if (fieldHeight > viewBottom - viewTop || fieldTop < viewTop) delta = fieldTop - viewTop;
          else if (fieldTop + fieldHeight > viewBottom) delta = fieldTop + fieldHeight - viewBottom;
          if (Math.abs(delta) < 1) return;
          scroll.scrollTo({ y: Math.max(0, scrollY.current + delta), animated: true });
        };
        const scrollBottom = scrollTop + scrollHeight;
        const limit = limitRef?.current;
        if (!limit) return place(scrollBottom);
        limit.measureInWindow((_limitX, limitTop, _limitWidth, limitHeight) => {
          place(limitHeight > 0 ? Math.min(scrollBottom, limitTop) : scrollBottom);
        });
      });
    });
  }, [gap, input, limitRef]);

  // Wait one short beat so the sheet or footer has finished moving before measuring. Several
  // triggers in a row (focus moved and the keyboard changed type) measure once.
  const revealSoon = useCallback(() => {
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(reveal, 60);
  }, [reveal]);

  useEffect(() => {
    const shown = KeyboardEvents.addListener("keyboardDidShow", revealSoon);
    return () => {
      shown.remove();
      if (pending.current) clearTimeout(pending.current);
    };
  }, [revealSoon]);

  // Focus moved to another field while the keyboard stays open. (A fresh focus waits for
  // keyboardDidShow instead: measuring while the keyboard still slides in would come out short.)
  const revealAfterFocusMove = useCallback(() => {
    if (KeyboardController.isVisible()) revealSoon();
  }, [revealSoon]);
  useAnimatedReaction(
    () => input.value?.target ?? -1,
    (target, previous) => {
      if (target !== -1 && previous != null && target !== previous) runOnJS(revealAfterFocusMove)();
    },
    [revealAfterFocusMove]
  );

  const trackScroll = useCallback((y: number) => {
    scrollY.current = y;
  }, []);

  return { scrollRef, trackScroll };
}
