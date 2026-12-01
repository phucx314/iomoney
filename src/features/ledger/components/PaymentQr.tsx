import { useState } from "react";
import { Image, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { sharePaymentQr } from "../../../application/paymentQr";
import { PaymentQrCode } from "../../../domain/types";
import { t } from "../../../i18n";
import { Icon, IconButton, PrimaryButton, SecondaryButton, useCommonStyles } from "../../../shared/components";
import { makeStyles, useTheme } from "../../../theme";

/**
 * A person's payment QR codes: thumbnails with labels. Tapping one opens it full screen, big
 * enough to scan from another phone, with Share (to pay from a bank app, or save it).
 * With \`onAdd\` etc. the list can also add, rename, reorder and delete (person sheet).
 */
export function PaymentQrList({
  codes,
  personName,
  onAdd,
  onRename,
  onMove,
  onDelete
}: {
  codes: PaymentQrCode[];
  personName: string;
  onAdd?: (source: "library" | "camera") => void;
  onRename?: (code: PaymentQrCode, label: string) => void;
  onMove?: (code: PaymentQrCode, step: -1 | 1) => void;
  onDelete?: (code: PaymentQrCode) => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState<PaymentQrCode | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [labelText, setLabelText] = useState("");
  const manage = Boolean(onAdd);

  return (
    <View style={styles.wrap}>
      <Text style={common.fieldLabel}>{t("Payment QR codes")}</Text>
      {codes.length === 0 ? <Text style={common.hint}>{manage ? t("Add their bank or MoMo QR to pay them back quickly.") : t("No payment QR yet.")}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {codes.map((code, index) => (
          <View key={code.id} style={styles.item}>
            <Pressable accessibilityRole="imagebutton" accessibilityLabel={code.label || t("Payment QR")} onPress={() => setOpen(code)} style={styles.thumbFrame}>
              <Image source={{ uri: code.imageUri }} style={styles.thumb} resizeMode="contain" />
            </Pressable>
            {editingId === code.id ? (
              <TextInput
                value={labelText}
                onChangeText={setLabelText}
                autoFocus
                placeholder={t("Label, e.g. MoMo")}
                placeholderTextColor={colors.placeholder}
                style={styles.labelInput}
                onBlur={() => {
                  onRename?.(code, labelText);
                  setEditingId(null);
                }}
                onSubmitEditing={() => {
                  onRename?.(code, labelText);
                  setEditingId(null);
                }}
              />
            ) : (
              <Pressable
                disabled={!manage}
                onPress={() => {
                  setLabelText(code.label);
                  setEditingId(code.id);
                }}
              >
                <Text style={styles.label} numberOfLines={1}>
                  {code.label || (manage ? t("Add label") : t("Payment QR"))}
                </Text>
              </Pressable>
            )}
            {manage ? (
              <View style={styles.tools}>
                {index > 0 ? <IconButton icon="chevron-left" size={15} label={t("Move left")} onPress={() => onMove?.(code, -1)} /> : null}
                <IconButton icon="trash" size={15} color={colors.danger} label={t("Delete QR code")} onPress={() => onDelete?.(code)} />
                {index < codes.length - 1 ? <IconButton icon="chevron-right" size={15} label={t("Move right")} onPress={() => onMove?.(code, 1)} /> : null}
              </View>
            ) : null}
          </View>
        ))}
      </ScrollView>
      {manage ? (
        <View style={common.buttonRow}>
          <View style={common.flex}>
            <SecondaryButton icon="image" text={t("From photos")} onPress={() => onAdd?.("library")} />
          </View>
          <View style={common.flex}>
            <SecondaryButton icon="add" text={t("Take photo")} onPress={() => onAdd?.("camera")} />
          </View>
        </View>
      ) : null}
      <PaymentQrViewer code={open} personName={personName} onClose={() => setOpen(null)} />
    </View>
  );
}

/** Full-screen QR, big and on a plain background so another phone or a bank app can scan it. */
export function PaymentQrViewer({ code, personName, onClose }: { code: PaymentQrCode | null; personName: string; onClose: () => void }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  return (
    <Modal visible={Boolean(code)} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.viewer, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.viewerHead}>
          <View style={styles.viewerTitles}>
            <Text style={styles.viewerName} numberOfLines={1}>
              {personName}
            </Text>
            {code?.label ? (
              <Text style={styles.viewerLabel} numberOfLines={1}>
                {code.label}
              </Text>
            ) : null}
          </View>
          <IconButton icon="close" label={t("Close")} onPress={onClose} bordered />
        </View>
        {code ? <Image source={{ uri: code.imageUri }} style={styles.viewerImage} resizeMode="contain" /> : null}
        <View style={styles.viewerActions}>
          <Icon name="info" size={14} color={colors.muted} />
          <Text style={styles.viewerHint}>{t("Turn your screen brightness up if the scan fails.")}</Text>
        </View>
        {code ? (
          <PrimaryButton
            icon="share"
            text={t("Share or save")}
            onPress={() => {
              sharePaymentQr(code.imageUri, code.label || personName).catch(() => undefined);
            }}
          />
        ) : null}
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    wrap: { gap: space.sm, marginTop: space.md },
    row: { gap: space.md, paddingVertical: space.xs },
    item: { width: 112, gap: 4, alignItems: "center" },
    thumbFrame: {
      width: 112,
      height: 112,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surfaceRaised,
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center"
    },
    thumb: { width: 104, height: 104 },
    label: { color: c.text, fontSize: type.size.label, fontFamily: f.bold, maxWidth: 112 },
    labelInput: {
      width: 112,
      borderBottomWidth: 1,
      borderBottomColor: c.accent,
      color: c.text,
      fontSize: type.size.label,
      fontFamily: f.medium,
      paddingVertical: 2,
      textAlign: "center"
    },
    tools: { flexDirection: "row", alignItems: "center", gap: 2 },
    viewer: { flex: 1, backgroundColor: c.background, paddingHorizontal: space.lg, gap: space.md },
    viewerHead: { flexDirection: "row", alignItems: "center", gap: space.md },
    viewerTitles: { flex: 1 },
    viewerName: { color: c.text, fontSize: type.size.title, fontFamily: f.extraBold },
    viewerLabel: { color: c.muted, fontSize: type.size.body, fontFamily: f.medium },
    viewerImage: { flex: 1, width: "100%", borderRadius: radius.lg, backgroundColor: c.surfaceRaised },
    viewerActions: { flexDirection: "row", alignItems: "center", gap: space.xs, justifyContent: "center" },
    viewerHint: { color: c.muted, fontSize: type.size.caption, fontFamily: f.medium }
  };
});
