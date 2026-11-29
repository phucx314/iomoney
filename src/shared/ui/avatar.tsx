import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { makeStyles, useTheme, useThemeController } from "../../theme";
import { AVATAR_PRESETS, findAvatarPreset, PresetAvatarArt } from "../../theme/avatars";
import { Icon } from "../icons/Icon";
import { GhostButton, SecondaryButton } from "./buttons";
import { t } from "../../i18n";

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
    preview: { alignItems: "center", gap: space.md, marginBottom: space.md },
    previewRing: { padding: 4, borderRadius: radius.round, borderWidth: 2, borderColor: c.accent },
    actions: { flexDirection: "row", gap: space.sm, alignSelf: "stretch" },
    sectionLabel: {
      color: c.muted,
      fontSize: type.size.caption,
      fontFamily: type.fontFamily.bold,
      textTransform: "uppercase",
      letterSpacing: type.letterSpacing.wide,
      marginTop: space.lg,
      marginBottom: space.sm
    },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, justifyContent: "space-between" },
    cell: { width: "18%", aspectRatio: 1, borderRadius: radius.round, padding: 3, borderWidth: 2, borderColor: "transparent" },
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
    error: { color: c.dangerText, fontSize: type.size.label, fontFamily: type.fontFamily.medium, textAlign: "center" }
  };
});

/** Renders an avatar value (see above) at `size`, clipped to a circle. */
export function AvatarImage({ value, size }: { value: string; size: number }) {
  const styles = useStyles();
  const { artwork: art } = useTheme();
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (value.startsWith(PRESET_PREFIX) && findAvatarPreset(value.slice(PRESET_PREFIX.length))) {
    return (
      <View style={[styles.clip, round]}>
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

/** Avatar chooser: a photo from the phone, the theme's avatar, or one of the built-in drawings. */
export function AvatarPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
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
    <View>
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
      <View style={styles.grid}>
        {AVATAR_PRESETS.map((preset) => {
          const id = `${PRESET_PREFIX}${preset.id}`;
          const active = value === id;
          return (
            <Pressable
              key={preset.id}
              accessibilityRole="radio"
              accessibilityLabel={t(preset.name)}
              accessibilityState={{ selected: active }}
              style={[styles.cell, active && styles.cellActive]}
              onPress={() => onChange(id)}
            >
              <View style={styles.cellInner}>
                <PresetCell id={preset.id} />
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
    </View>
  );
}

/** A preset drawing that fills its (square, round-clipped) cell. */
function PresetCell({ id }: { id: string }) {
  const [size, setSize] = useState(0);
  return (
    <View style={StyleSheet.absoluteFill} onLayout={(event) => setSize(Math.floor(event.nativeEvent.layout.width))}>
      {size > 0 ? <PresetAvatarArt id={id} size={size} /> : null}
    </View>
  );
}
