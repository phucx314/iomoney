import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { runOnJS, runOnUI, useFrameCallback, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * A diagnostic for tab switches, off by default (long press "What's new" in Settings to show or
 * hide it). About a second after each switch it shows, for the two threads that make a frame,
 * how many frames each dropped and its longest frame:
 * - JS: where React renders (a whole page rendering again shows here);
 * - UI: where Android lays out and draws the views (react-native-svg draws its art in software
 *   here, so an Svg drawn again shows here).
 * It only reads frame times while shown: nothing is logged, stored or sent.
 */

/** From the switch on: the tab bar's slide and what follows it. */
const WINDOW_MS = 1200;
/** Frame times kept, a few seconds' worth even at 120 Hz. */
const KEEP = 600;
/** Read a little before the switch too: its first frame may end before the timer starts. */
const MARGIN_MS = 200;
const HISTORY = 4;

type ThreadStats = { dropped: number; maxMs: number; hz: number };
type SwitchStats = { to: string; js: ThreadStats; ui: ThreadStats };

/**
 * Frames missed in these gaps between frames, against the display's own rate: the median gap
 * (most frames are on time), so a 120 Hz phone is not read as dropping half its frames.
 */
function statsOf(gaps: number[]): ThreadStats {
  if (gaps.length === 0) return { dropped: 0, maxMs: 0, hz: 0 };
  const sorted = [...gaps].sort((a, b) => a - b);
  const period = Math.max(4, sorted[Math.floor(sorted.length / 2)]);
  let dropped = 0;
  for (const gap of gaps) dropped += Math.max(0, Math.round(gap / period) - 1);
  return { dropped, maxMs: Math.round(sorted[sorted.length - 1]), hz: Math.round(1000 / period) };
}

/** Gaps of the frames that ended in the last `ms`, from [end time, gap] pairs in time order. */
function recentGaps(frames: number[], ms: number) {
  "worklet";
  const gaps: number[] = [];
  if (frames.length < 2) return gaps;
  const from = frames[frames.length - 2] - ms;
  for (let i = 0; i < frames.length; i += 2) if (frames[i] >= from) gaps.push(frames[i + 1]);
  return gaps;
}

export function FrameMeter({ tab }: { tab: string }) {
  const insets = useSafeAreaInsets();
  const [history, setHistory] = useState<SwitchStats[]>([]);
  // UI thread: [end time, gap] of each frame, by the UI thread's own clock.
  const uiFrames = useSharedValue<number[]>([]);
  useFrameCallback((info) => {
    "worklet";
    const gap = info.timeSincePreviousFrame;
    if (gap == null) return;
    const frames = uiFrames.value;
    frames.push(info.timestamp, gap);
    if (frames.length > KEEP * 2) frames.splice(0, frames.length - KEEP * 2);
    uiFrames.value = frames;
  });
  // JS thread: the same, from requestAnimationFrame.
  const jsFrames = useRef<number[]>([]);
  useEffect(() => {
    let last = 0;
    let handle = 0;
    const step = (time: number) => {
      if (last) {
        const frames = jsFrames.current;
        frames.push(time, time - last);
        if (frames.length > KEEP * 2) frames.splice(0, frames.length - KEEP * 2);
      }
      last = time;
      handle = requestAnimationFrame(step);
    };
    handle = requestAnimationFrame(step);
    return () => cancelAnimationFrame(handle);
  }, []);

  const firstTab = useRef(true);
  useEffect(() => {
    if (firstTab.current) {
      firstTab.current = false;
      return;
    }
    const to = tab;
    const timer = setTimeout(() => {
      const js = statsOf(recentGaps(jsFrames.current, WINDOW_MS + MARGIN_MS));
      const report = (uiGaps: number[]) => setHistory((current) => [{ to, js, ui: statsOf(uiGaps) }, ...current].slice(0, HISTORY));
      runOnUI(() => {
        "worklet";
        runOnJS(report)(recentGaps(uiFrames.value, WINDOW_MS + MARGIN_MS));
      })();
    }, WINDOW_MS);
    return () => clearTimeout(timer);
  }, [tab, uiFrames]);

  return (
    <View style={[styles.box, { top: insets.top + 4 }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {history.length === 0 ? (
        <Text style={styles.line}>frames: switch a tab</Text>
      ) : (
        history.map((item, index) => (
          <Text key={index} style={[styles.line, index > 0 && styles.older]}>
            {`→${item.to}  JS ${item.js.dropped} drop / ${item.js.maxMs} ms   UI ${item.ui.dropped} drop / ${item.ui.maxMs} ms`}
            {index === 0 ? `   ${item.ui.hz} Hz` : ""}
          </Text>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: "absolute", left: 8, right: 8, alignItems: "center", zIndex: 1000, elevation: 1000 },
  line: {
    color: "#ffffff",
    backgroundColor: "rgba(0,0,0,0.72)",
    fontSize: 11,
    fontVariant: ["tabular-nums"],
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 2
  },
  older: { opacity: 0.7 }
});
