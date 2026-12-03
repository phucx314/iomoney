import { memo } from "react";
import { Image, Text, View } from "react-native";
import type { Bank } from "../../../domain/banks";
import { findBank } from "../../../domain/banks";
import { Icon } from "../../../shared/components";
import { makeStyles, useTheme } from "../../../theme";
import { brandTextColor } from "./bankColors";
import { bankLogo } from "./bankLogos";

/** "Vietcombank" -> "V", "TPBank" -> "TP", "Nam A Bank" -> "NA". */
function monogram(shortName: string) {
  const capitals = shortName.replace(/bank$/i, "").match(/[A-ZĐ]/g);
  return (capitals?.slice(0, 3).join("") || shortName.slice(0, 1)).toUpperCase();
}

const padX = (height: number) => height * 0.18;
const padY = (height: number) => height * 0.14;

/** The logo on a plate of this size, or null for a monogram. */
export function plateLogo(bankId: string, height: number, width: number) {
  return bankLogo(bankId, width - padX(height) * 2);
}

/** White plate with the bank's logo, or its monogram on a square (with `mark`, as wide as a logo). Same on every theme. */
export const BankPlate = memo(function BankPlate({ bank, height, width, mark, onLogo }: { bank: Bank; height: number; width: number; mark?: boolean; onLogo?: (loaded: boolean) => void }) {
  const styles = useStyles();
  const logo = plateLogo(bank.id, height, width);
  const letters = logo ? "" : monogram(bank.shortName);
  return (
    <View style={[styles.plate, mark && styles.bordered, { width: logo || mark ? width : height, height, borderRadius: height * 0.26 }]}>
      {logo ? (
        <Image source={logo} style={{ width: width - padX(height) * 2, height: height - padY(height) * 2 }} resizeMode="contain" fadeDuration={0} onLoad={onLogo && (() => onLogo(true))} onError={onLogo && (() => onLogo(false))} />
      ) : (
        <Text allowFontScaling={false} style={[styles.letters, { color: brandTextColor(bank.color), fontSize: height * [0.54, 0.41, 0.35][letters.length - 1] }]}>
          {letters}
        </Text>
      )}
    </View>
  );
});

/** Plate for a list row or picker, a card icon when the bank is not known. Always the same size. */
export function BankMark({ bankId, height }: { bankId: string | null; height: number }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const bank = findBank(bankId);
  const width = height * 1.9;
  return (
    <View style={{ width, height }}>
      {bank ? (
        <BankPlate bank={bank} height={height} width={width} mark />
      ) : (
        <View style={[styles.plate, styles.unknown, { width, height, borderRadius: height * 0.26 }]}>
          <Icon name="card" size={height * 0.66} color={colors.muted} />
        </View>
      )}
    </View>
  );
}

/** `leading` of a bank picker (SelectButton). */
export const bankLeading = (bankId: string, size: number) => <BankMark bankId={bankId} height={size} />;

const useStyles = makeStyles((t) => ({
  plate: { backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  bordered: { borderWidth: 1, borderColor: t.colors.border },
  unknown: { backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border },
  letters: { fontFamily: t.typography.fontFamily.extraBold, includeFontPadding: false, letterSpacing: -0.3 }
}));
