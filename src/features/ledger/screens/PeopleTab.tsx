import { createContext, ReactNode, useContext, useMemo } from "react";
import { View } from "react-native";
import { SegmentedControl, useCommonStyles } from "../../../shared/components";
import { makeStyles } from "../../../theme";
import { i18n, t } from "../../../i18n";
import { PEOPLE_VIEWS, PeopleView } from "../../../domain/peopleTab";

const useStyles = makeStyles(({ space }) => ({
  // Lines up with the page panels below it (Debts search, Contacts list): same side inset and top gap.
  switch: { paddingHorizontal: space.lg, paddingTop: space.sm }
}));

const PeopleSwitchContext = createContext<ReactNode>(null);

/**
 * The Debts | Contacts switch, for the Debts view to carry in its collapsing top block (so it
 * slides away with the search and filter); null in the Contacts view, which shows it above.
 */
export function usePeopleSwitch() {
  return useContext(PeopleSwitchContext);
}

/** The People tab: a Debts | Contacts switch over the chosen view (the debts list or the contact book). */
export function PeopleTab({ view, onViewChange, children }: { view: PeopleView; onViewChange: (view: PeopleView) => void; children: ReactNode }) {
  const styles = useStyles();
  const common = useCommonStyles();
  const language = i18n.language;
  // Kept the same between renders: the (memoized) Debts view only redraws when it changes.
  const viewSwitch = useMemo(
    () => (
      <View style={styles.switch}>
        <SegmentedControl options={PEOPLE_VIEWS} value={view} onChange={onViewChange} label={(item) => (item === "debts" ? t("Debts") : t("Contacts"))} />
      </View>
    ),
    // The language too: the labels are translated at render time.
    [onViewChange, styles, view, language]
  );
  return (
    <View style={common.content}>
      {view === "debts" ? null : viewSwitch}
      <PeopleSwitchContext.Provider value={view === "debts" ? viewSwitch : null}>{children}</PeopleSwitchContext.Provider>
    </View>
  );
}
