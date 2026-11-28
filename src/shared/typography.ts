import { Text, TextInput, TextInputProps, TextProps } from "react-native";
import { baseTypography } from "../theme/base";

type TextComponentWithDefaults = typeof Text & { defaultProps?: TextProps };
type TextInputComponentWithDefaults = typeof TextInput & { defaultProps?: TextInputProps };

/** Fallback font for any Text that does not set one through theme styles. */
export function applyGlobalFont() {
  const text = Text as TextComponentWithDefaults;
  const textInput = TextInput as TextInputComponentWithDefaults;
  const fontFamily = baseTypography.fontFamily.regular;

  text.defaultProps = {
    ...text.defaultProps,
    style: [{ fontFamily }, text.defaultProps?.style]
  };

  textInput.defaultProps = {
    ...textInput.defaultProps,
    style: [{ fontFamily }, textInput.defaultProps?.style]
  };
}
