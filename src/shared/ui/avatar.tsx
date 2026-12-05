import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import { Image, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, Text, View } from "react-native";
import { makeStyles, useTheme, useThemeController } from "../../theme";
import { AVATAR_PRESETS, findAvatarPreset, PresetAvatarArt } from "../../theme/avatars";
import { Icon } from "../icons/Icon";
import { GhostButton, SecondaryButton } from "./buttons";
import { useCommonStyles } from "./common";
import { Field } from "./inputs";
import { t } from "../../i18n";

/** Built-in drawings per page: 5 across, 3 down. More presets just add pages. */
const GRID_COLUMNS = 5;
const GRID_ROWS = 3;
const PER_PAGE = GRID_COLUMNS * GRID_ROWS;

/**
 * Profile avatar. The saved value is "" (the theme's own avatar),
 * "preset:<id>" (one of the built-in drawings) or "file:<uri>" (a photo the
 * user picked, copied into the app's documents folder).
 */

const PRESET_PREFIX = "preset:";
const FILE_PREFIX = "file:";
const AVATAR_DIR = "avatars";

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  return {
    clip: { overflow: "hidden", alignItems: "center", justifyContent: "center" },
    // Profile sheet: fields space.md apart, as in the add forms.
    form: { gap: space.md },
    preview: { alignItems: "center", gap: space.md },
    previewRing: { padding: 4, borderRadius: radius.round, borderWidth: 2, borderColor: c.accent },
    actions: { flexDirection: "row", gap: space.sm, alignSelf: "stretch" },
    sectionLabel: {
      color: c.muted,
      fontSize: type.size.caption,
      fontFamily: type.fontFamily.bold,
      textTransform: "uppercase",
      letterSpacing: type.letterSpacing.wide,
      marginTop: space.sm
    },
    pager: { gap: space.sm },
    // One page of the preset grid; every page keeps the full three rows so the dots never move.
    page: { flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start", gap: space.sm },
    cell: { aspectRatio: 1, borderRadius: radius.round, padding: 3, borderWidth: 2, borderColor: "transparent" },
    cellActive: { borderColor: c.accent },
    cellInner: { flex: 1, borderRadius: radius.round, overflow: "hidden" },
    check: {
      position: "absolute",
      right: -2,
      bottom: -2,
      width: 20,
      height: 20,
      borderRadius: radius.round,
      backgroundColor: c.accent,
      borderWidth: 2,
      borderColor: c.surface,
      alignItems: "center",
      justifyContent: "center"
    },
    error: { color: c.dangerText, fontSize: type.size.label, fontFamily: type.fontFamily.medium, textAlign: "center" },
    dots: { flexDirection: "row", justifyContent: "center", gap: space.xs },
    // 24dp tall tap target around each 8dp dot.
    dotHit: { height: 24, paddingHorizontal: 3, justifyContent: "center" },
    dot: { width: 8, height: 8, borderRadius: radius.round, backgroundColor: c.controlStrong },
    dotActive: { width: 20, backgroundColor: c.accent }
  };
});

/** Renders an avatar value (see above) at `size`, clipped to a circle. */
export function AvatarImage({ value, size }: { value: string; size: number }) {
  const styles = useStyles();
  const { artwork: art } = useTheme();
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (value.startsWith(PRESET_PREFIX) && findAvatarPreset(value.slice(PRESET_PREFIX.length))) {
    return (
      // The clip carries the drawing's own background, so a sub-pixel gap never shows as a flat edge.
      <View style={[styles.clip, round, { backgroundColor: findAvatarPreset(value.slice(PRESET_PREFIX.length))?.background }]}>
        <PresetAvatarArt id={value.slice(PRESET_PREFIX.length)} size={size} />
      </View>
    );
  }
  if (value.startsWith(FILE_PREFIX)) {
    return <Image source={{ uri: value.slice(FILE_PREFIX.length) }} style={round} resizeMode="cover" />;
  }
  return <art.Avatar size={size} />;
}

/** The user's saved avatar. */
export function UserAvatar({ size }: { size: number }) {
  const { avatar } = useThemeController();
  return <AvatarImage value={avatar} size={size} />;
}

/** Copies a picked photo into the app's own storage so it survives cache cleanup. */
function keepPhoto(uri: string) {
  const dir = new Directory(Paths.document, AVATAR_DIR);
  if (!dir.exists) dir.create({ intermediates: true });
  const extension = uri.split("?")[0].split(".").pop()?.toLowerCase();
  const target = new File(dir, `avatar-${Date.now()}.${extension && extension.length <= 4 ? extension : "jpg"}`);
  new File(uri).copy(target);
  return `${FILE_PREFIX}${target.uri}`;
}

/** Deletes a photo avatar file that is no longer used. Presets and the theme avatar are left alone. */
export function discardAvatarFile(value: string) {
  if (!value.startsWith(FILE_PREFIX)) return;
  try {
    const file = new File(value.slice(FILE_PREFIX.length));
    if (file.exists) file.delete();
  } catch {
    // A stale file is harmless; never block saving the profile on it.
  }
}

/** The Profile sheet's fields: the name first, then the avatar. */
export function ProfileForm({
  name,
  onNameChange,
  avatar,
  onAvatarChange
}: {
  name: string;
  onNameChange: (name: string) => void;
  avatar: string;
  onAvatarChange: (value: string) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.form}>
      <Field label={t("Name")} value={name} onChangeText={onNameChange} />
      <AvatarPicker value={avatar} onChange={onAvatarChange} />
    </View>
  );
}

/** Avatar chooser: a photo from the phone, the theme's avatar, or one of the built-in drawings. */
export function AvatarPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const styles = useStyles();
  const common = useCommonStyles();
  const [error, setError] = useState("");

  const pickPhoto = async () => {
    setError("");
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
      if (result.canceled || !result.assets[0]) return;
      onChange(keepPhoto(result.assets[0].uri));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("Cannot open the photo library"));
    }
  };

  return (
    <View style={common.field}>
      <Text style={common.fieldLabel}>{t("Avatar")}</Text>
      <View style={styles.preview}>
        <View style={styles.previewRing}>
          <AvatarImage value={value} size={88} />
        </View>
        <View style={styles.actions}>
          <GhostButton icon="image" text={t("From phone")} onPress={pickPhoto} />
          <SecondaryButton icon="refresh" text={t("Theme default")} onPress={() => onChange("")} disabled={value === ""} />
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
      <Text style={styles.sectionLabel}>{t("Or pick one")}</Text>
      <PresetPager value={value} onChange={onChange} />
    </View>
  );
}

/** Pages a list into chunks of `size` (the last one may be shorter). */
export function pageChunks<T>(items: T[], size: number): T[][] {
  const pages: T[][] = [];
  for (let start = 0; start < items.length; start += size) pages.push(items.slice(start, start + size));
  return pages;
}

/**
 * The built-in drawings in pages of 5 x 3, swiped sideways, with page dots under them (hidden for a
 * single page). Opens on the page holding the chosen drawing.
 */
function PresetPager({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const styles = useStyles();
  const { colors, space } = useTheme();
  const pages = pageChunks(AVATAR_PRESETS, PER_PAGE);
  const chosen = AVATAR_PRESETS.findIndex((preset) => `${PRESET_PREFIX}${preset.id}` === value);
  const [page, setPage] = useState(chosen >= 0 ? Math.floor(chosen / PER_PAGE) : 0);
  const [width, setWidth] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  // Same cell size as before: five across the sheet with space.sm between them.
  const cell = width > 0 ? (width - space.sm * (GRID_COLUMNS - 1)) / GRID_COLUMNS : 0;
  const pageHeight = cell * GRID_ROWS + space.sm * (GRID_ROWS - 1);

  // Once the width is known, show the chosen drawing's page (no animation: it is where the sheet opens).
  useEffect(() => {
    if (width > 0 && page > 0) scrollRef.current?.scrollTo({ x: page * width, animated: false });
    // Only on the first layout; later page changes come from the user's swipe or a dot.
  }, [width]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width <= 0) return;
    const next = Math.round(event.nativeEvent.contentOffset.x / width);
    if (next !== page && next >= 0 && next < pages.length) setPage(next);
  };
  const goTo = (index: number) => {
    setPage(index);
    scrollRef.current?.scrollTo({ x: index * width, animated: true });
  };

  return (
    <View style={styles.pager} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? (
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={32}
        >
          {pages.map((presets, index) => (
            <View key={index} style={[styles.page, { width, height: pageHeight }]}>
              {presets.map((preset) => {
                const id = `${PRESET_PREFIX}${preset.id}`;
                const active = value === id;
                return (
                  <Pressable
                    key={preset.id}
                    accessibilityRole="radio"
                    accessibilityLabel={t(preset.name)}
                    accessibilityState={{ selected: active }}
                    style={[styles.cell, { width: cell }, active && styles.cellActive]}
                    onPress={() => onChange(id)}
                  >
                    <View style={[styles.cellInner, { backgroundColor: preset.background }]}>
                      <PresetAvatarArt id={preset.id} size="100%" />
                    </View>
                    {active ? (
                      <View style={styles.check}>
                        <Icon name="check" size={11} strokeWidth={3} color={colors.onAccent} />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </ScrollView>
      ) : null}
      {pages.length > 1 ? (
        <View style={styles.dots}>
          {pages.map((_, index) => (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={t("Page {{page}} of {{count}}", { page: index + 1, count: pages.length })}
              accessibilityState={{ selected: index === page }}
              hitSlop={8}
              style={styles.dotHit}
              onPress={() => goTo(index)}
            >
              <View style={[styles.dot, index === page && styles.dotActive]} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

