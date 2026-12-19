import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { normalizeName, normalizePhone } from "../../../domain/people";
import { Counterparty } from "../../../domain/types";
import { t } from "../../../i18n";
import { BottomSheetModal, CounterpartyIcon, PrimaryButton, SearchBox, SecondaryButton, SelectionMark, ShowMoreList, useCommonStyles } from "../../../shared/components";
import { makeStyles, useTheme } from "../../../theme";
import { markRoom } from "../../../shared/markRoom";

/** People shown before "show more"; a longer list also gets a search box. */
const PAGE = 8;

/** Chooses the person another one is merged into. */
export function MergePersonSheet({
  visible,
  personName,
  people,
  label,
  onClose,
  onMerge
}: {
  visible: boolean;
  personName: string;
  people: Counterparty[];
  /** "Minh · …286" when the name alone is not enough. */
  label: (person: Counterparty) => string;
  onClose: () => void;
  onMerge: (target: Counterparty) => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [search, setSearch] = useState("");
  const [targetId, setTargetId] = useState<number | null>(null);
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    if (!visible) return;
    setSearch("");
    setTargetId(null);
    setShown(PAGE);
  }, [visible]);

  const name = normalizeName(search);
  const digits = normalizePhone(search);
  const found = name ? people.filter((person) => normalizeName(person.name).includes(name) || (digits.length >= 3 && normalizePhone(person.phone).includes(digits))) : people;
  // Only someone in the list can be merged into.
  const target = found.find((person) => person.id === targetId) ?? null;

  return (
    <BottomSheetModal
      visible={visible}
      title={t("Merge with another person")}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton icon="close" text={t("Cancel")} onPress={onClose} />
          <PrimaryButton
            icon="swap"
            text={t("Merge")}
            disabled={!target}
            onPress={() => {
              if (!target) return;
              onClose();
              onMerge(target);
            }}
          />
        </>
      }
    >
      <View>
        <Text style={styles.question}>{target ? t("Merge {{from}} into {{into}}", { from: personName, into: label(target) }) : t("Merge {{name}} into whom?", { name: personName })}</Text>
        <Text style={common.hint}>{t("Their debts move to that person and {{name}} goes to Trash. You can undo it.", { name: personName })}</Text>
      </View>
      {people.length > PAGE ? (
        <SearchBox
          value={search}
          onChangeText={(value) => {
            setSearch(value);
            setShown(PAGE);
          }}
          placeholder={t("Search name or phone")}
        />
      ) : null}
      <View>
        {found.length === 0 ? <Text style={[common.muted, common.rowsCardRow]}>{t("No one matches this search.")}</Text> : null}
        <ShowMoreList
          items={found}
          first={PAGE}
          step={20}
          shown={shown}
          onShownChange={setShown}
          moreText={(count) => t("Show {{count}} more people", { count })}
          renderItem={(person, _index, last) => (
            <Pressable
              key={person.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: person.id === targetId }}
              style={({ pressed }) => [common.rowsCardRow, styles.row, !last && common.rowDivider, pressed && styles.pressed]}
              onPress={() => setTargetId(person.id)}
            >
              <CounterpartyIcon type={person.type} color={colors.accent} size={40} photoUri={person.avatarUri} name={person.name} />
              <View style={styles.text}>
                <Text style={common.rowTitle}>{label(person)}</Text>
                {person.phone || person.note ? (
                  <Text style={common.rowMeta} numberOfLines={1}>
                    {person.phone || person.note}
                  </Text>
                ) : null}
              </View>
              <View style={styles.markCenter}>
                <SelectionMark selected={person.id === targetId} />
              </View>
            </Pressable>
          )}
        />
      </View>
    </BottomSheetModal>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, typography: type } = t;
  return {
    question: { color: c.text, fontSize: type.size.body, lineHeight: Math.round(type.size.body * 1.35), includeFontPadding: false, ...markRoom(type.size.body, Math.round(type.size.body * 1.35)), fontFamily: type.fontFamily.bold },
    // Avatar at the top, level with the name; the selection mark stays centred (markCenter).
    row: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
    markCenter: { alignSelf: "center" },
    // A name alone is shorter than the avatar (40): centred on it; taller text starts at the top.
    text: { flex: 1, minHeight: 40, justifyContent: "center" },
    pressed: { opacity: 0.6 }
  };
});
