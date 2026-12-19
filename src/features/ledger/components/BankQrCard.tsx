import { forwardRef, memo, useMemo, useRef } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { Bank } from "../../../domain/banks";
import { t } from "../../../i18n";
import { Icon } from "../../../shared/icons/Icon";
import { PRESSED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, mixColor, opaqueColor, useTheme } from "../../../theme";
import { markRoomFor } from "../../../domain/textMarks";
import { BankArt } from "./bankArt";
import { brandCardColors, readableUnder } from "./bankColors";
import { BankPlate, plateLogo } from "./BankMark";
import { QrCode } from "./QrCode";

type BankQrCardProps = {
  /** null = unknown bank: a neutral card in the theme's colors. */
  bank?: Bank | null;
  /** Text encoded in the QR. */
  payload: string;
  accountNumber?: string;
  accountName?: string;
  label?: string;
  /** Card width. Under THUMBNAIL_BELOW only the bank and the QR are drawn. */
  size?: number;
  /** Laid out, with its logo loaded: ready to be captured. */
  onDrawn?: () => void;
  /** The logo or the QR could not be drawn: must not be captured. */
  onDrawFailed?: () => void;
  /**
   * On-screen cards only: a copy button right after the account number. Never pass it to a card
   * that is only drawn to be captured; an on-screen card that is captured sets `copyHidden` meanwhile.
   */
  onCopyNumber?: () => void;
  /** Shows a check on the copy button for a moment after copying. */
  numberCopied?: boolean;
  /** Keeps the copy button's place but draws nothing there (while the card is captured). */
  copyHidden?: boolean;
};

const DEFAULT_SIZE = 320;
const THUMBNAIL_BELOW = 200;
const WHITE = "#FFFFFF";
const MONO = Platform.select({ ios: "Menlo", default: "monospace" });

/** Digits in groups of four so a number can be read out; phone-like and named accounts stay as they are. */
function groupDigits(value: string) {
  const compact = value.replace(/\s+/g, "");
  return /^\d{7,}$/.test(compact) ? compact.replace(/(\d{4})(?=\d)/g, "$1 ") : value;
}

/** Colors of a bank's card; the theme's hero colors when the bank is not known. */
export function useCardColors(bank: Bank | null | undefined) {
  const { colors } = useTheme();
  return useMemo(() => {
    if (bank) return brandCardColors(bank.color, bank.colorAlt);
    const start = readableUnder(opaqueColor(colors.heroStart, colors.background), colors.onHero);
    return {
      ink: colors.onHero,
      start,
      end: readableUnder(opaqueColor(colors.heroEnd, colors.background), colors.onHero),
      alt: colors.onHero,
      light: colors.onHero,
      dark: "#000000"
    };
  }, [bank, colors]);
}

/**
 * A saved payment QR on a card in the bank's colors. Only plain views and SVG, so the ref can be
 * captured as an image. The code itself always sits black on white, with a white margin.
 */
export const BankQrCard = memo(
  forwardRef<View, BankQrCardProps>(function BankQrCard(
    { bank, payload, accountNumber, accountName, label, size = DEFAULT_SIZE, onDrawn, onDrawFailed, onCopyNumber, numberCopied, copyHidden },
    ref
  ) {
    const styles = useStyles();
    const drawn = useRef({ layout: false, logo: false });
    const brand = useCardColors(bank);

    const thumbnail = size < THUMBNAIL_BELOW;
    const k = size / (thumbnail ? 112 : DEFAULT_SIZE);
    // One column: the logo, the QR panel and the text all start at `pad`.
    const pad = (thumbnail ? 8 : 20) * k;
    const panel = size - pad * 2;
    const tile = (thumbnail ? 20 : 40) * k;
    // A square-ish logo (MoMo) gets a narrower plate rather than a monogram.
    const wide = (thumbnail ? 60 : 124) * k;
    const plate = (bank && [wide, wide * 0.62].find((width) => plateLogo(bank.id, tile, width))) || wide;
    const title = bank?.shortName ?? (label || t("Payment QR"));
    // Already the title when the bank is unknown or has the same name.
    const subtitle = bank && label !== bank.shortName ? label : undefined;
    // A logo is the bank's name already.
    const named = Boolean(bank && plateLogo(bank.id, tile, plate));
    const number = accountNumber ? groupDigits(accountNumber) : "";
    const ink = { color: brand.ink };
    const copyable = Boolean(onCopyNumber && number && !thumbnail);
    const copySize = 30 * k;
    const mark = (part: "layout" | "logo") => {
      if (drawn.current[part]) return;
      drawn.current[part] = true;
      if (drawn.current.layout && (drawn.current.logo || !named)) onDrawn?.();
    };

    return (
      <View
        ref={ref}
        collapsable={false}
        onLayout={onDrawn && (() => mark("layout"))}
        accessible
        accessibilityRole="image"
        accessibilityLabel={[title, subtitle, accountName, accountNumber].filter(Boolean).join(", ")}
        // The card reads as one image, so a screen reader gets the copy button as an action on it.
        accessibilityActions={copyable ? [{ name: "copy", label: t("Copy account number") }] : undefined}
        onAccessibilityAction={copyable ? (event) => (event.nativeEvent.actionName === "copy" ? onCopyNumber?.() : undefined) : undefined}
        style={[styles.card, { width: size, padding: pad, borderRadius: (thumbnail ? 12 : 24) * k, backgroundColor: brand.start }]}
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <BankArt id={bank?.id} shortName={bank?.shortName} start={brand.start} end={brand.end} alt={brand.alt} light={brand.light} dark={brand.dark} wideHeader={Boolean(subtitle && !thumbnail)} />
        </View>

        <View style={[styles.header, { minHeight: tile, gap: (thumbnail ? 5 : 12) * k, marginBottom: (thumbnail ? 6 : 16) * k }]}>
          {bank ? <BankPlate bank={bank} height={tile} width={plate} onLogo={onDrawn && ((loaded) => (loaded ? mark("logo") : onDrawFailed?.()))} /> : null}
          {named ? (
            // The label sits at the right, ending at the panel's right edge.
            !thumbnail && subtitle ? (
              <Text allowFontScaling={false} numberOfLines={2} style={[styles.label, ink, textBox(13 * k, 18 * k)]}>
                {subtitle}
              </Text>
            ) : null
          ) : (
            <Text allowFontScaling={false} numberOfLines={thumbnail ? 1 : 2} style={[styles.title, ink, textBox((thumbnail ? 9.6 : 20) * k, (thumbnail ? 15 : 28) * k)]}>
              {title}
            </Text>
          )}
        </View>

        <View style={[styles.panel, { width: panel, height: panel, borderRadius: (thumbnail ? 8 : 16) * k }]}>
          <QrCode value={payload} size={panel} onError={onDrawFailed} />
        </View>

        {!thumbnail && (accountName || number || (!named && subtitle)) ? (
          <View style={{ marginTop: 16 * k, gap: 2 * k }}>
            {/* Beside a monogram the header holds the name, so the label comes here. */}
            {!named && subtitle ? (
              <Text allowFontScaling={false} numberOfLines={2} style={[styles.subtitle, ink, textBox(13 * k, 19 * k)]}>
                {subtitle}
              </Text>
            ) : null}
            {accountName ? (
              <Text allowFontScaling={false} numberOfLines={2} style={[styles.accountName, ink, { ...textBox(14 * k, 21 * k), letterSpacing: 0.4 * k }]}>
                {accountName.toLocaleUpperCase("vi")}
              </Text>
            ) : null}
            {number ? (
              <View style={[styles.numberRow, { gap: 8 * k }]}>
                <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[styles.number, ink, { fontSize: (number.length > 15 ? 17 : 21) * k, lineHeight: 28 * k, letterSpacing: 0.4 * k }]}>
                  {number}
                </Text>
                {copyable ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("Copy account number")}
                    // 30dp drawn, 46dp to tap.
                    hitSlop={8}
                    disabled={copyHidden}
                    onPress={onCopyNumber}
                    style={({ pressed }) => [
                      styles.copy,
                      { width: copySize, height: copySize, backgroundColor: mixColor(brand.ink, brand.start, 0.2) },
                      pressed && { opacity: PRESSED_OPACITY },
                      copyHidden && { opacity: 0 }
                    ]}
                  >
                    <Icon name={numberCopied ? "check" : "copy"} size={16 * k} color={brand.ink} />
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  })
);

/**
 * A text's size and line box on the card, with room for Vietnamese marks: the holder's name is in
 * capitals ("NGUYỄN", "ĐỖ"), whose stacked tones reach past any line box (the card does not scale with the font).
 */
function textBox(fontSize: number, lineHeight: number) {
  return { fontSize, lineHeight, ...markRoomFor(fontSize, lineHeight, 1) };
}

const useStyles = makeStyles((tokens) => {
  const f = tokens.typography.fontFamily;
  return {
    card: { overflow: "hidden" },
    header: { flexDirection: "row", alignItems: "center" },
    title: { flex: 1, fontFamily: f.extraBold, includeFontPadding: false },
    label: { flex: 1, textAlign: "right", fontFamily: f.medium, includeFontPadding: false },
    subtitle: { fontFamily: f.medium, includeFontPadding: false },
    panel: { backgroundColor: WHITE, overflow: "hidden" },
    accountName: { fontFamily: f.bold, includeFontPadding: false },
    numberRow: { flexDirection: "row", alignItems: "center" },
    number: { flexShrink: 1, fontFamily: MONO, fontWeight: "700", includeFontPadding: false },
    copy: { borderRadius: tokens.radius.round, alignItems: "center", justifyContent: "center" }
  };
});
