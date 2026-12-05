import { ReactNode } from "react";
import { View } from "react-native";
import { SegmentedControl, useCommonStyles } from "../../../shared/components";
import { makeStyles } from "../../../theme";
import { t } from "../../../i18n";
import { PEOPLE_VIEWS, PeopleView } from "../../../domain/peopleTab";

const useStyles = makeStyles(({ space }) => ({
  // Lines up with the page panels below it (Debts search, Contacts list): same side inset and top gap.
  switch: { paddingHorizontal: space.lg, paddingTop: space.sm }
}));

/** The People tab: a Debts | Contacts switch over the chosen view (the debts list or the contact book). */
export function PeopleTab({ view, onViewChange, children }: { view: PeopleView; onViewChange: (view: PeopleView) => void; children: ReactNode }) {
  const styles = useStyles();
  const common = useCommonStyles();
  return (
    <View style={common.content}>
      <View style={styles.switch}>
        <SegmentedControl options={PEOPLE_VIEWS} value={view} onChange={onViewChange} label={(item) => (item === "debts" ? t("Debts") : t("Contacts"))} />
      </View>
      {children}
    </View>
  );
}
