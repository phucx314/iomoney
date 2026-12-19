import { memo, useEffect, useId, useRef, useState } from "react";
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { canSaveToGallery } from "../../../application/gallery";
import { findBank } from "../../../domain/banks";
import { PaymentQrCode, PaymentQrUsage } from "../../../domain/types";
import { groupAccountNumber, hasPaymentQr, quickPayAccount } from "../../../domain/vietqr";
import { t } from "../../../i18n";
import { BottomSheetModal, Icon, IconName, ShowMoreList, useCommonStyles } from "../../../shared/components";
import { makeStyles, mixColor, useTheme } from "../../../theme";
import { markRoom } from "../../../shared/markRoom";
import { BankArt } from "./bankArt";
import { BankMark, BankPlate, plateLogo } from "./BankMark";
import { useCardColors } from "./BankQrCard";
import { ActionOption } from "./BulkActionsToolbar";
import { paymentQrCardNote, paymentQrLabel, paymentQrNote, paymentQrTitle, paymentQrUsageText, useCopied } from "./paymentQrInfo";
import { galleryProblemText, useSaveQrImage } from "./SaveQrImage";

/** Cards per page of the "see all" list. */
const PAGE = 5;
/** More dots than this would not be readable: "3 / 12" instead. */
const MAX_DOTS = 8;
/** `small` for a logo too small for the full plate (MoMo). */
const PLATE = { height: 30, width: 84, small: 62 };
/** The art is drawn for a 320 x 440 card; this one shows its top. */
const ART_RATIO = 440 / 320;
/** How much of a no-longer-used card's art still shows, over the plain surface. */
const UNUSED_ART = 0.22;

type AccountCardProps = {
  code: PaymentQrCode;
  width: number;
  onOpen: (code: PaymentQrCode) => void;
  onMore: (code: PaymentQrCode) => void;
};

/**
 * One account in its bank's colors. The copy button copies the number; tapping the card opens its
 * QR, or copies too when it has none. A favourite has a star; an account no longer used is drawn
 * faded on the plain surface, its text in the theme's own text color so it stays readable.
 */
function AccountCard({ code, width, onOpen, onMore }: AccountCardProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const bank = findBank(code.bankId);
  const brand = useCardColors(bank);
  const unused = code.usage === "unused";
  const usageText = paymentQrUsageText(code);
  // The card's own background and text: the bank's, or the theme's when no longer used.
  const surface = unused ? colors.surfaceSoft : brand.start;
  const inkColor = unused ? colors.text : brand.ink;
  const { copied, copy } = useCopied();
  const title = paymentQrTitle(code);
  // A logo is the bank's name already.
  const plate = [PLATE.width, PLATE.small].find((size) => bank && plateLogo(bank.id, PLATE.height, size));
  const number = groupAccountNumber(code.accountNumber);
  // How it was typed stays in the options sheet; the face keeps the label and what needs doing.
  const extra = [paymentQrLabel(code), paymentQrCardNote(code)].filter(Boolean).join(" · ");
  const canOpen = hasPaymentQr(code);
  const copyNumber = () => copy(code.accountNumber);
  const chip = mixColor(inkColor, surface, 0.18);
  const ink = { color: inkColor };

  return (
    <View style={[styles.card, { width, backgroundColor: surface }, unused && styles.cardUnused]}>
      <View style={[StyleSheet.absoluteFill, unused && { opacity: UNUSED_ART }]} pointerEvents="none">
        <CardArt bankId={bank?.id} shortName={bank?.shortName} brand={brand} width={width} />
      </View>
      {/* Beside the buttons, not around them, so a screen reader reaches each one. */}
      <Pressable
        style={({ pressed }) => [StyleSheet.absoluteFill, pressed && { backgroundColor: inkColor, opacity: 0.12 }]}
        disabled={!canOpen && !code.accountNumber}
        accessibilityRole="button"
        accessibilityLabel={[canOpen ? t("Show QR: {{name}}", { name: title }) : `${t("Copy account number")}, ${title}`, usageText, number, code.accountName, paymentQrLabel(code), paymentQrNote(code)].filter(Boolean).join(", ")}
        onPress={() => (canOpen ? onOpen(code) : copyNumber())}
      />

      <View style={styles.top} pointerEvents="box-none">
        <View style={styles.titleBox} pointerEvents="none">
          {bank ? <BankPlate bank={bank} height={PLATE.height} width={plate ?? PLATE.width} /> : null}
          {plate ? null : <Text style={[styles.title, ink]}>{title}</Text>}
        </View>
        <View style={[styles.tools, { backgroundColor: chip }]} pointerEvents="box-none">
          {code.usage === "favourite" ? (
            <View pointerEvents="none">
              <Icon name="star-filled" size={16} color={inkColor} />
            </View>
          ) : null}
          {canOpen ? (
            <View pointerEvents="none">
              <Icon name="qr" size={16} color={inkColor} />
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Options for {{name}}", { name: title })}
            hitSlop={{ top: 12, bottom: 12, left: 6, right: 14 }}
            style={({ pressed }) => pressed && styles.pressed}
            onPress={() => onMore(code)}
          >
            <Icon name="more-vertical" size={18} color={inkColor} />
          </Pressable>
        </View>
      </View>

      <View style={styles.bottom} pointerEvents="box-none">
        <View style={styles.texts} pointerEvents="none">
          {unused ? (
            <View style={[styles.tag, { backgroundColor: chip }]}>
              <Text style={[styles.tagText, ink]}>{usageText}</Text>
            </View>
          ) : null}
          {number ? <Text style={[styles.number, ink]}>{number}</Text> : null}
          {code.accountName ? <Text style={[styles.holder, ink]}>{code.accountName.toLocaleUpperCase("vi")}</Text> : null}
          {extra ? <Text style={[styles.extra, ink]}>{extra}</Text> : null}
        </View>
        {code.accountNumber ? (
          <View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copied ? t("Copied") : t("Copy account number")}
              hitSlop={8}
              style={({ pressed }) => [styles.copy, { backgroundColor: chip }, pressed && styles.pressed]}
              onPress={copyNumber}
            >
              <Icon name={copied ? "check" : "copy"} size={18} color={inkColor} />
            </Pressable>
            {copied ? (
              <View style={[styles.copied, { backgroundColor: inkColor }]} pointerEvents="none">
                <Text style={[styles.copiedText, { color: surface }]} numberOfLines={1}>
                  {t("Copied")}
                </Text>
              </View>
            ) : null}
          </View>
        ) : code.imageUri && !code.payload ? (
          <Image source={{ uri: code.imageUri }} style={styles.picture} resizeMode="cover" />
        ) : null}
      </View>
    </View>
  );
}

/** The bank's art, with the card's own color faded over it where the account is written. */
const CardArt = memo(function CardArt({ bankId, shortName, brand, width }: { bankId?: string; shortName?: string; brand: ReturnType<typeof useCardColors>; width: number }) {
  const gradient = `account${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={{ height: width * ART_RATIO }}>
        <BankArt id={bankId} shortName={shortName} start={brand.start} end={brand.end} alt={brand.alt} light={brand.light} dark={brand.dark} />
      </View>
      <View style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.12" stopColor={brand.start} stopOpacity={0} />
              <Stop offset="0.5" stopColor={brand.start} stopOpacity={0.8} />
              <Stop offset="1" stopColor={brand.start} stopOpacity={0.92} />
            </LinearGradient>
          </Defs>
          <Rect width={100} height={100} fill={`url(#${gradient})`} />
        </Svg>
      </View>
    </View>
  );
});

/**
 * A person's accounts as bank cards: one fills the width, several swipe sideways (dots, and "see
 * all" for a list). `focusId` brings that card into view, e.g. while it is being moved.
 */
export function AccountCards({
  codes,
  focusId,
  onOpen,
  onMore
}: {
  codes: PaymentQrCode[];
  focusId: number | null;
  onOpen: (code: PaymentQrCode) => void;
  onMore: (code: PaymentQrCode) => void;
}) {
  const styles = useStyles();
  const { space, colors } = useTheme();
  const screen = useWindowDimensions();
  const scroll = useRef<ScrollView>(null);
  const [measured, setMeasured] = useState(0);
  const [index, setIndex] = useState(0);
  const [all, setAll] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const full = measured || screen.width - space.lg * 2;
  const single = codes.length === 1;
  const gap = space.sm + 2;
  const width = single ? full : Math.round(Math.min(full * 0.82, 340));
  const maxScroll = Math.max(0, codes.length * width + (codes.length - 1) * gap - full);
  const offsets = codes.map((_, at) => Math.min(at * (width + gap), maxScroll));

  const show = (at: number, animated = true) => {
    if (at < 0) return;
    setIndex(at);
    setShown((current) => Math.max(current, at + 1));
    scroll.current?.scrollTo({ x: offsets[at], animated });
  };
  const focusAt = focusId == null ? -1 : codes.findIndex((code) => code.id === focusId);
  useEffect(() => show(focusAt), [focusAt]);
  // A new account goes to the end: make sure it is seen, once the row is laid out with it.
  const count = useRef(codes.length);
  useEffect(() => {
    const added = codes.length > count.current;
    count.current = codes.length;
    if (!added) {
      setIndex((current) => Math.min(current, Math.max(0, codes.length - 1)));
      return;
    }
    const timeout = setTimeout(() => show(codes.length - 1), 80);
    return () => clearTimeout(timeout);
  }, [codes.length]);

  if (codes.length === 0) return null;
  return (
    <View style={styles.bleed} onLayout={(event) => setMeasured(event.nativeEvent.layout.width - space.lg * 2)}>
      {single ? (
        <View style={styles.inset}>
          <AccountCard code={codes[0]} width={full} onOpen={onOpen} onMore={onMore} />
        </View>
      ) : null}
      {!single && all ? (
        <View style={[styles.inset, { gap }]}>
          <ShowMoreList
            items={codes}
            first={PAGE}
            step={PAGE}
            shown={shown}
            onShownChange={setShown}
            moreText={(more) => t("Show {{count}} more accounts", { count: more })}
            renderItem={(code) => <AccountCard key={code.id} code={code} width={full} onOpen={onOpen} onMore={onMore} />}
          />
        </View>
      ) : null}
      {!single && !all ? (
        <ScrollView
          ref={scroll}
          horizontal
          directionalLockEnabled
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.inset, { gap }]}
          snapToOffsets={offsets}
          decelerationRate="fast"
          disableIntervalMomentum
          scrollEventThrottle={32}
          // Back from "see all": the same card again.
          onLayout={() => scroll.current?.scrollTo({ x: offsets[index] ?? 0, animated: false })}
          onScroll={(event) => {
            const x = event.nativeEvent.contentOffset.x;
            setIndex(offsets.reduce((best, offset, at) => (Math.abs(offset - x) < Math.abs(offsets[best] - x) ? at : best), 0));
          }}
        >
          {codes.map((code) => (
            <AccountCard key={code.id} code={code} width={width} onOpen={onOpen} onMore={onMore} />
          ))}
        </ScrollView>
      ) : null}
      {single ? null : (
        <View style={[styles.foot, codes.length > 2 && styles.footTall, all && styles.footAll]}>
          {all ? null : codes.length > MAX_DOTS ? (
            <Text style={styles.count}>{`${index + 1} / ${codes.length}`}</Text>
          ) : (
            <View style={styles.dots} accessible accessibilityLabel={t("Account {{index}} of {{count}}", { index: index + 1, count: codes.length })}>
              {codes.map((code, at) => (
                <View key={code.id} style={[styles.dot, at === index && styles.dotActive]} />
              ))}
            </View>
          )}
          {codes.length > 2 ? (
            <Pressable accessibilityRole="button" style={({ pressed }) => [styles.toggle, pressed && styles.pressed]} onPress={() => setAll(!all)}>
              <Icon name={all ? "swap" : "chevron-down"} size={16} color={colors.accent} />
              <Text style={styles.toggleText}>{all ? t("Swipe through cards") : t("See all")}</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}

/** What can be done with one account. Stays open while it is moved, so it can go several places. */
export function AccountActionsSheet({
  codes,
  code,
  onClose,
  onOpen,
  onEdit,
  onMove,
  onUsage,
  onDelete,
  onPay
}: {
  codes: PaymentQrCode[];
  code: PaymentQrCode | null;
  onClose: () => void;
  onOpen: (code: PaymentQrCode) => void;
  onEdit: (code: PaymentQrCode) => void;
  onMove?: (code: PaymentQrCode, step: -1 | 1) => void;
  onUsage?: (code: PaymentQrCode, usage: PaymentQrUsage) => void;
  onDelete?: (code: PaymentQrCode) => void;
  /** Pay by QR with an amount and note; only for accounts a QR can be made for. */
  onPay?: (code: PaymentQrCode) => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const { copied, copy } = useCopied();
  const image = useSaveQrImage(code);
  if (!code) return null;
  const at = codes.findIndex((item) => item.id === code.id);
  const number = groupAccountNumber(code.accountNumber);
  const details = [paymentQrUsageText(code), paymentQrLabel(code), paymentQrNote(code)].filter(Boolean).join(" · ");
  // Moving stays inside the account's group: favourites, normal, no longer used.
  const canMove = (step: -1 | 1) => codes[at + step]?.usage === code.usage;
  const leave = (next?: (code: PaymentQrCode) => void) => () => {
    onClose();
    next?.(code);
  };

  return (
    <BottomSheetModal visible title={paymentQrTitle(code)} onClose={onClose}>
      <View style={styles.sheetHead}>
        <BankMark bankId={code.bankId} height={34} />
        <View style={common.flex}>
          {number ? <Text style={styles.sheetNumber}>{number}</Text> : null}
          {code.accountName ? <Text style={common.rowMeta}>{code.accountName}</Text> : null}
          {details ? <Text style={common.rowMeta}>{details}</Text> : null}
          {codes.length > 1 ? <Text style={common.rowMeta}>{t("Account {{index}} of {{count}}", { index: at + 1, count: codes.length })}</Text> : null}
        </View>
      </View>
      <View style={styles.options}>
        {hasPaymentQr(code) ? <ActionOption icon="qr" text={t("Show QR")} onPress={leave(onOpen)} /> : null}
        {onPay && quickPayAccount(code) ? <ActionOption icon="hand-coins" text={t("Pay by QR")} onPress={leave(onPay)} /> : null}
        {hasPaymentQr(code) && canSaveToGallery ? (
          <ActionOption
            icon={image.state === "saved" ? "check" : "download"}
            text={image.state === "saving" ? t("Saving image...") : image.state === "saved" ? t("Saved to gallery") : t("Save QR image")}
            disabled={image.state !== "idle"}
            onPress={image.save}
          />
        ) : null}
        {image.problem ? <Text style={common.hint}>{galleryProblemText(image.problem)}</Text> : null}
        {image.problem === "blocked" ? <ActionOption icon="settings" text={t("Open Settings")} onPress={() => void Linking.openSettings().catch(() => undefined)} /> : null}
        {code.accountNumber ? <ActionOption icon={copied ? "check" : "copy"} text={copied ? t("Copied") : t("Copy account number")} onPress={() => copy(code.accountNumber)} /> : null}
        {code.payload || code.source === "typed" ? <ActionOption icon="edit" text={code.source === "typed" ? t("Edit account") : t("Edit QR details")} onPress={leave(onEdit)} /> : null}
        {codes.length > 1 ? (
          <>
            <ActionOption icon="chevron-left" text={t("Move earlier")} disabled={!canMove(-1)} onPress={() => onMove?.(code, -1)} />
            <ActionOption icon="chevron-right" text={t("Move later")} disabled={!canMove(1)} onPress={() => onMove?.(code, 1)} />
          </>
        ) : null}
        {onUsage ? (
          <>
            <ActionOption
              icon={code.usage === "favourite" ? "star" : "star-filled"}
              text={code.usage === "favourite" ? t("Remove from often used") : t("Mark as often used")}
              onPress={leave((item) => onUsage(item, item.usage === "favourite" ? "normal" : "favourite"))}
            />
            <ActionOption
              icon={code.usage === "unused" ? "refresh" : "minus"}
              text={code.usage === "unused" ? t("Use again") : t("Mark as no longer used")}
              onPress={leave((item) => onUsage(item, item.usage === "unused" ? "normal" : "unused"))}
            />
          </>
        ) : null}
        <ActionOption icon="trash" text={hasPaymentQr(code) ? t("Delete QR code") : t("Delete account")} destructive iconColor={colors.danger} onPress={leave(onDelete)} />
      </View>
      {image.host}
    </BottomSheetModal>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  // Tight line boxes with room for Vietnamese marks (markRoom: stacked tones on capitals reach past them).
  const line = (fontSize: number, ratio: number) => ({ fontSize, lineHeight: Math.round(fontSize * ratio), includeFontPadding: false, ...markRoom(fontSize, Math.round(fontSize * ratio)) });
  return {
    card: { minHeight: 132, borderRadius: radius.lg, overflow: "hidden", padding: space.md, justifyContent: "space-between", gap: space.lg },
    cardUnused: { borderWidth: 1, borderColor: c.border },
    tag: { alignSelf: "flex-start", borderRadius: radius.round, paddingHorizontal: space.sm, paddingVertical: 2, marginBottom: space.xs },
    tagText: { ...line(type.size.caption, 1.4), fontFamily: f.bold },
    top: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
    titleBox: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: PLATE.height },
    title: { flexShrink: 1, ...line(type.size.bodyLarge, 1.4), fontFamily: f.extraBold },
    tools: { minHeight: PLATE.height, flexDirection: "row", alignItems: "center", gap: space.xs + 2, paddingHorizontal: space.sm, borderRadius: radius.round },
    bottom: { flexDirection: "row", alignItems: "flex-end", gap: space.sm },
    texts: { flex: 1 },
    number: { ...line(type.size.bodyLarge + 1, 1.35), fontFamily: f.numeric, fontVariant: ["tabular-nums" as const, "lining-nums" as const] },
    holder: { ...line(type.size.caption, 1.55), fontFamily: f.bold, letterSpacing: 0.2 },
    extra: { ...line(type.size.caption, 1.45), fontFamily: f.medium },
    copy: { width: 38, height: 38, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    // Over the card, so nothing moves when it shows.
    copied: { position: "absolute", right: 0, bottom: 44, borderRadius: radius.round, paddingHorizontal: space.sm, paddingVertical: 3 },
    copiedText: { ...line(type.size.caption, 1.4), fontFamily: f.bold },
    picture: { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: "#FFFFFF" },
    // The swipe row runs to the screen's edges, over the page's side padding.
    bleed: { marginHorizontal: -space.lg },
    inset: { paddingHorizontal: space.lg },
    foot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md, paddingTop: space.md, paddingHorizontal: space.lg + space.xs },
    footTall: { minHeight: 44, paddingTop: space.xs },
    // Under "show more", on its side.
    footAll: { paddingTop: 0, paddingHorizontal: space.lg },
    dots: { flexDirection: "row", alignItems: "center", gap: 6 },
    dot: { width: 7, height: 7, borderRadius: radius.round, backgroundColor: c.borderStrong },
    dotActive: { width: 18, backgroundColor: c.accent },
    count: { color: c.muted, ...line(type.size.label, 1.35), fontFamily: f.bold },
    toggle: { flexShrink: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: space.xs },
    toggleText: { flexShrink: 1, color: c.accent, ...line(type.size.label + 1, 1.35), fontFamily: f.bold },
    pressed: { opacity: 0.6 },
    sheetHead: { flexDirection: "row", alignItems: "center", gap: space.md },
    sheetNumber: { color: c.text, ...line(type.size.bodyLarge, 1.35), fontFamily: f.numeric, fontVariant: ["tabular-nums" as const, "lining-nums" as const] },
    options: { gap: space.sm }
  };
});
