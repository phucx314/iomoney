import { forwardRef, memo, useMemo } from "react";
import { Image, ImageSourcePropType, Platform, StyleSheet, Text, View } from "react-native";
import { t } from "../../../i18n";
import { makeStyles, mixColor, opaqueColor, useTheme } from "../../../theme";
import { BankArt } from "./bankArt";
import { QrCode } from "./QrCode";

/** The part of Bank (src/domain/banks.ts) the card needs, plus an optional logo. */
export type BankCardInfo = {
  id: string;
  shortName: string;
  name: string;
  color: string;
  colorAlt: string;
  logo?: ImageSourcePropType | null;
};

type BankQrCardProps = {
  /** null = unknown bank: a neutral card in the theme's colors. */
  bank?: BankCardInfo | null;
  /** Text encoded in the QR. */
  payload: string;
  accountNumber?: string;
  accountName?: string;
  label?: string;
  /** Card width. Under THUMBNAIL_BELOW only the bank and the QR are drawn. */
  size?: number;
};

const DEFAULT_SIZE = 320;
const THUMBNAIL_BELOW = 200;
const WHITE = "#FFFFFF";
const INK = "#14161A";
const MONO = Platform.select({ ios: "Menlo", default: "monospace" });

/** 0..255 channels. mixColor normalizes any color format to #rrggbb. */
function rgb(color: string) {
  const hex = mixColor(color, "#000000", 1);
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
}

function luminance(color: string) {
  const [r, g, b] = rgb(color).map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Mixes `color` toward `toward` until it reaches `target` contrast against `against`. */
function reach(color: string, toward: string, against: string, target: number) {
  let result = mixColor(color, toward, 1);
  for (let keep = 0.95; keep > 0 && contrast(result, against) < target; keep -= 0.05) result = mixColor(color, toward, keep);
  return result;
}

/**
 * Card colors from a bank's brand color. Most brands take white text once slightly deepened;
 * bright ones (orange, yellow) would turn brown, so they keep their color and take dark text.
 */
function brandColors(color: string, colorAlt: string) {
  const [r, g, b] = rgb(color);
  const orange = r > 200 && b < 80 && g > 70;
  const onDark = !orange && contrast(color, WHITE) >= 2.5;
  const ink = onDark ? WHITE : INK;
  const start = onDark ? reach(color, "#000000", WHITE, 5.5) : reach(color, WHITE, INK, 5.2);
  return {
    ink,
    start,
    end: mixColor(start, onDark ? "#000000" : WHITE, onDark ? 0.74 : 0.82),
    // An accent too close to the card (VCB's two greens) would vanish.
    alt: contrast(colorAlt, start) < 1.35 ? mixColor(colorAlt, WHITE, 0.6) : mixColor(colorAlt, WHITE, 1),
    light: WHITE,
    dark: mixColor(start, "#000000", 0.45),
    brandText: reach(color, "#000000", WHITE, 4.5)
  };
}

/** "Vietcombank" -> "V", "TPBank" -> "TP", "Nam A Bank" -> "NA". */
function monogram(shortName: string) {
  const capitals = shortName.replace(/bank$/i, "").match(/[A-ZĐ]/g);
  return (capitals?.slice(0, 3).join("") || shortName.slice(0, 1)).toUpperCase();
}

/** Digits in groups of four so a number can be read out; phone-like and named accounts stay as they are. */
function groupDigits(value: string) {
  const compact = value.replace(/\s+/g, "");
  return /^\d{7,}$/.test(compact) ? compact.replace(/(\d{4})(?=\d)/g, "$1 ") : value;
}

/**
 * A saved payment QR on a card in the bank's colors. Only plain views and SVG, so the ref can be
 * captured as an image. The code itself always sits black on white, with a quiet zone.
 */
export const BankQrCard = memo(
  forwardRef<View, BankQrCardProps>(function BankQrCard({ bank, payload, accountNumber, accountName, label, size = DEFAULT_SIZE }, ref) {
    const styles = useStyles();
    const { colors } = useTheme();
    const brand = useMemo(() => {
      if (bank) return brandColors(bank.color, bank.colorAlt);
      const start = opaqueColor(colors.heroStart, colors.background);
      return {
        ink: colors.onHero,
        start,
        end: opaqueColor(colors.heroEnd, colors.background),
        alt: colors.onHero,
        light: colors.onHero,
        dark: "#000000",
        brandText: INK
      };
    }, [bank, colors]);

    const thumbnail = size < THUMBNAIL_BELOW;
    const k = size / (thumbnail ? 112 : DEFAULT_SIZE);
    const pad = (thumbnail ? 8 : 20) * k;
    const tile = (thumbnail ? 20 : 46) * k;
    // Quiet zone: about four modules of a VietQR code.
    const quiet = (thumbnail ? 6 : 20) * k;
    const panel = thumbnail ? size - pad * 2 : 248 * k;
    const qr = Math.floor(panel - quiet * 2);
    const letters = bank ? monogram(bank.shortName) : "";
    const title = bank?.shortName ?? (label || t("Payment QR"));
    // Already the title when the bank is unknown or has the same name.
    const subtitle = bank && label !== bank.shortName ? label : undefined;
    const number = accountNumber ? groupDigits(accountNumber) : "";

    return (
      <View
        ref={ref}
        collapsable={false}
        accessible
        accessibilityRole="image"
        accessibilityLabel={[title, subtitle, accountName, accountNumber].filter(Boolean).join(", ")}
        style={[styles.card, { width: size, padding: pad, paddingTop: pad * 0.9, borderRadius: (thumbnail ? 12 : 24) * k, backgroundColor: brand.start }]}
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <BankArt id={bank?.id} shortName={bank?.shortName} start={brand.start} end={brand.end} alt={brand.alt} light={brand.light} dark={brand.dark} />
        </View>

        <View style={[styles.header, { minHeight: tile, gap: (thumbnail ? 5 : 12) * k, marginBottom: (thumbnail ? 6 : 16) * k }]}>
          {bank ? (
            <View style={[styles.tile, { width: tile, height: tile, borderRadius: tile * 0.28 }]}>
              {bank.logo ? (
                <Image source={bank.logo} style={{ width: tile * 0.76, height: tile * 0.76 }} resizeMode="contain" />
              ) : (
                <Text allowFontScaling={false} style={[styles.letters, { color: brand.brandText, fontSize: tile * [0.54, 0.41, 0.35][letters.length - 1] }]}>
                  {letters}
                </Text>
              )}
            </View>
          ) : null}
          <View style={styles.titles}>
            <Text allowFontScaling={false} numberOfLines={1} style={[styles.title, { color: brand.ink, fontSize: (thumbnail ? 9.6 : 20) * k, lineHeight: (thumbnail ? 15 : 29) * k }]}>
              {title}
            </Text>
            {!thumbnail && subtitle ? (
              <Text allowFontScaling={false} numberOfLines={1} style={[styles.subtitle, { color: brand.ink, fontSize: 13 * k, lineHeight: 19 * k }]}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={[styles.panel, { width: panel, height: panel, borderRadius: (thumbnail ? 8 : 20) * k }]}>
          <QrCode value={payload} size={qr} />
        </View>

        {!thumbnail && (accountName || number) ? (
          <View style={[styles.account, { marginTop: 16 * k, gap: 3 * k }]}>
            {accountName ? (
              <Text allowFontScaling={false} numberOfLines={2} style={[styles.accountName, { color: brand.ink, fontSize: 14 * k, lineHeight: 21 * k, letterSpacing: 0.4 * k }]}>
                {accountName.toLocaleUpperCase("vi")}
              </Text>
            ) : null}
            {number ? (
              <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[styles.number, { color: brand.ink, fontSize: (number.length > 17 ? 17 : 21) * k, letterSpacing: 0.4 * k }]}>
                {number}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  })
);

const useStyles = makeStyles((tokens) => {
  const f = tokens.typography.fontFamily;
  return {
    card: { overflow: "hidden" },
    header: { flexDirection: "row", alignItems: "center" },
    tile: { backgroundColor: WHITE, alignItems: "center", justifyContent: "center", overflow: "hidden" },
    letters: { fontFamily: f.extraBold, includeFontPadding: false, letterSpacing: -0.3 },
    titles: { flex: 1 },
    title: { fontFamily: f.extraBold, includeFontPadding: false },
    subtitle: { fontFamily: f.medium, includeFontPadding: false },
    panel: { alignSelf: "center", backgroundColor: WHITE, alignItems: "center", justifyContent: "center" },
    account: { alignItems: "center" },
    // Roomy line boxes: stacked Vietnamese tones on capitals get clipped otherwise.
    accountName: { fontFamily: f.bold, textAlign: "center", includeFontPadding: false },
    number: { fontFamily: MONO, fontWeight: "700", textAlign: "center", includeFontPadding: false }
  };
});
