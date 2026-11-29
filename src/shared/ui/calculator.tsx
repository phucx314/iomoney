import { useMemo, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { makeStyles, useTheme } from "../../theme";
import { Icon } from "../icons/Icon";
import { calculateMoneyExpression, formatCalculatorNumber } from "../moneyCalculator";
import { PrimaryButton, SecondaryButton } from "./buttons";
import { BottomSheetModal } from "./sheets";
import { t } from "../../i18n";

const CALCULATOR_KEYS = ["C", "back", "÷", "×", "7", "8", "9", "-", "4", "5", "6", "+", "1", "2", "3", "=", "0", ".", "00"] as const;
type CalculatorKey = (typeof CALCULATOR_KEYS)[number];

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, sizing, typography: type } = t;
  const f = type.fontFamily;
  return {
    trigger: {
      width: 42,
      height: 42,
      borderRadius: radius.md,
      backgroundColor: c.accentSoft,
      alignItems: "center",
      justifyContent: "center"
    },
    display: {
      minHeight: 104,
      borderRadius: radius.lg,
      backgroundColor: c.surfaceSunken,
      borderWidth: 1,
      borderColor: c.border,
      padding: space.lg,
      justifyContent: "flex-end",
      alignItems: "flex-end",
      gap: space.xs
    },
    expression: { color: c.muted, fontSize: type.size.bodyLarge, fontFamily: f.semiBold },
    result: { color: c.text, fontSize: type.size.hero, fontFamily: f.numeric, fontVariant: ["lining-nums" as const], letterSpacing: type.letterSpacing.tight },
    resultInvalid: { color: c.danger },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    key: {
      width: "22.9%",
      minHeight: sizing.control + 6,
      borderRadius: radius.lg,
      backgroundColor: c.surfaceSoft,
      alignItems: "center",
      justifyContent: "center"
    },
    keyOperator: { backgroundColor: c.accentSoft },
    keyClear: { backgroundColor: c.highlightSoft },
    keyPrimary: { backgroundColor: c.accent },
    keyText: { color: c.text, fontSize: type.size.heading, fontFamily: f.bold },
    keyTextOperator: { color: c.accent },
    keyTextClear: { color: c.highlight },
    keyTextPrimary: { color: c.onAccent },
    disabled: { opacity: 0.45 }
  };
});

export function AmountCalculatorButton({ value, onApply, disabled }: { value: number; onApply: (amount: number) => void; disabled?: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [expression, setExpression] = useState("");
  const result = useMemo(() => calculateMoneyExpression(expression), [expression]);

  const openCalculator = () => {
    Keyboard.dismiss();
    setExpression(formatCalculatorNumber(value));
    setOpen(true);
  };
  const applyResult = () => {
    if (result === null) return;
    onApply(Math.abs(result));
    setOpen(false);
  };

  return (
    <>
      <Pressable
        accessibilityLabel={t("Open amount calculator")}
        style={[styles.trigger, disabled && styles.disabled]}
        onPress={openCalculator}
        disabled={disabled}
      >
        <Icon name="calculator" size={20} color={colors.accent} />
      </Pressable>
      <BottomSheetModal
        visible={open}
        title={t("Calculator")}
        onClose={() => setOpen(false)}
        footer={
          <>
            <SecondaryButton icon="close" text={t("Cancel")} onPress={() => setOpen(false)} />
            <PrimaryButton icon="check" text={t("Use amount")} onPress={applyResult} disabled={result === null} />
          </>
        }
      >
        <View style={styles.display}>
          <Text style={styles.expression} numberOfLines={1}>
            {expression || "0"}
          </Text>
          <Text style={[styles.result, result === null && styles.resultInvalid]} numberOfLines={1} adjustsFontSizeToFit>
            {result === null ? t("Invalid") : formatCalculatorPreview(result)}
          </Text>
        </View>
        <View style={styles.grid}>
          {CALCULATOR_KEYS.map((key) => {
            const operator = isCalculatorOperator(key);
            const clear = key === "C" || key === "back";
            const primary = key === "=";
            return (
              <Pressable
                key={key}
                accessibilityLabel={key === "back" ? t("Delete last digit") : key}
                style={({ pressed }) => [
                  styles.key,
                  operator && styles.keyOperator,
                  clear && styles.keyClear,
                  primary && styles.keyPrimary,
                  pressed && { opacity: 0.7 }
                ]}
                onPress={() => setExpression((current) => nextCalculatorExpression(current, key))}
              >
                {key === "back" ? (
                  <Icon name="backspace" size={22} color={colors.highlight} />
                ) : (
                  <Text
                    style={[
                      styles.keyText,
                      operator && styles.keyTextOperator,
                      clear && styles.keyTextClear,
                      primary && styles.keyTextPrimary
                    ]}
                  >
                    {key}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      </BottomSheetModal>
    </>
  );
}

function nextCalculatorExpression(current: string, key: CalculatorKey) {
  if (key === "C") return "";
  if (key === "back") return current.slice(0, -1);
  if (key === "=") {
    const result = calculateMoneyExpression(current);
    return result === null ? current : formatCalculatorNumber(result);
  }
  if (isCalculatorOperator(key)) return appendCalculatorOperator(current, key);
  if (key === ".") return appendCalculatorDecimal(current);
  return appendCalculatorDigit(current, key);
}

function appendCalculatorOperator(current: string, key: CalculatorKey) {
  const operator = key === "×" || key === "÷" || key === "+" || key === "-" ? key : "";
  if (!operator) return current;
  if (!current) return "";
  if (/[+\-*/×÷]$/.test(current)) return `${current.slice(0, -1)}${operator}`;
  return `${current}${operator}`;
}

function appendCalculatorDecimal(current: string) {
  const chunk = current.split(/[+\-*/×÷]/).pop() ?? "";
  if (chunk.includes(".")) return current;
  if (!current || /[+\-*/×÷]$/.test(current)) return `${current}0.`;
  return `${current || "0"}.`;
}

function appendCalculatorDigit(current: string, digit: string) {
  if (current === "0" && digit !== "00") return digit;
  return `${current}${digit}`;
}

function isCalculatorOperator(key: CalculatorKey) {
  return key === "+" || key === "-" || key === "×" || key === "÷";
}

function formatCalculatorPreview(value: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 }).format(value);
}
