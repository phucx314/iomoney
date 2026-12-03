import { forwardRef, memo, useMemo, useRef } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import type { Bank } from "../../../domain/banks";
import { t } from "../../../i18n";
import { makeStyles, opaqueColor, useTheme } from "../../../theme";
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
  forwardRef<View, BankQrCardProps>(function BankQrCard({ bank, payload, accountNumber, accountName, label, size = DEFAULT_SIZE, onDrawn, onDrawFailed }, ref) {
    const styles = useStyles();
    const drawn = useRef({ layout: false, logo: false });
    const brand = useCardColors(bank);

    const thumbnail = size < THUMBNAIL_BELOW;
    const k = size / (thumbnail ? 112 : DEFAULT_SIZE);
    const pad = (thumbnail ? 8 : 20) * k;
    const tile = (thumbnail ? 20 : 46) * k;
    const plate = (thumbnail ? 60 : 130) * k;
    const panel = thumbnail ? size - pad * 2 : 248 * k;
    const title = bank?.shortName ?? (label || t("Payment QR"));
    // Already the title when the bank is unknown or has the same name.
    const subtitle = bank && label !== bank.shortName ? label : undefined;
    // A logo is the bank's name already.
    const named = Boolean(bank && plateLogo(bank.id, tile, plate));
    const number = accountNumber ? groupDigits(accountNumber) : "";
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
        style={[styles.card, { width: size, padding: pad, paddingTop: pad * 0.9, borderRadius: (thumbnail ? 12 : 24) * k, backgroundColor: brand.start }]}
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <BankArt id={bank?.id} shortName={bank?.shortName} start={brand.start} end={brand.end} alt={brand.alt} light={brand.light} dark={brand.dark} wideHeader={Boolean(named && subtitle && !thumbnail)} />
        </View>

        <View style={[styles.header, { minHeight: tile, gap: (thumbnail ? 5 : 12) * k, marginBottom: (thumbnail ? 6 : 16) * k }]}>
          {bank ? <BankPlate bank={bank} height={tile} width={plate} onLogo={onDrawn && ((loaded) => (loaded ? mark("logo") : onDrawFailed?.()))} /> : null}
          <View style={styles.titles}>
            {named ? null : (
              <Text allowFontScaling={false} numberOfLines={1} style={[styles.title, { color: brand.ink, fontSize: (thumbnail ? 9.6 : 20) * k, lineHeight: (thumbnail ? 15 : 29) * k }]}>
                {title}
              </Text>
            )}
            {!thumbnail && subtitle ? (
              <Text allowFontScaling={false} numberOfLines={named ? 2 : 1} style={[styles.subtitle, { color: brand.ink, fontSize: 13 * k, lineHeight: 19 * k }]}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={[styles.panel, { width: panel, height: panel, borderRadius: (thumbnail ? 8 : 20) * k }]}>
          <QrCode value={payload} size={panel} onError={onDrawFailed} />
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
    titles: { flex: 1 },
    title: { fontFamily: f.extraBold, includeFontPadding: false },
    subtitle: { fontFamily: f.medium, includeFontPadding: false },
    panel: { alignSelf: "center", backgroundColor: WHITE, overflow: "hidden" },
    account: { alignItems: "center" },
    // Roomy line boxes: stacked Vietnamese tones on capitals get clipped otherwise.
    accountName: { fontFamily: f.bold, textAlign: "center", includeFontPadding: false },
    number: { fontFamily: MONO, fontWeight: "700", textAlign: "center", includeFontPadding: false }
  };
});
