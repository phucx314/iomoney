import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import type { DownloadQuestion } from "../../../application/downloadGate";
import { sizeText } from "../../../domain/downloadPolicy";
import { t } from "../../../i18n";
import { BottomSheetModal, CheckboxRow, PrimaryButton, SecondaryButton, useCommonStyles } from "../../../shared/components";
import { makeStyles } from "../../../theme";

/**
 * Asks before a download the user tapped for, on mobile data or when it is large, with its size.
 * "Don't ask again" (mobile data only, never for a large one) turns off the matching switch in
 * Settings, which can turn it back on.
 */
export function DownloadConfirmSheet({
  question,
  what,
  onAnswer
}: {
  question: DownloadQuestion | null;
  /** What is downloaded ("Exchange rates", "Icon pack"). */
  what: string;
  onAnswer: (download: boolean, dontAskAgain: boolean) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const [dontAsk, setDontAsk] = useState(false);
  useEffect(() => {
    if (question) setDontAsk(false);
  }, [question]);
  const size = question?.bytes ? sizeText(question.bytes) : t("a few KB");
  const offerDontAsk = Boolean(question?.mobile && !question.large);
  return (
    <BottomSheetModal
      visible={Boolean(question)}
      title={question?.large ? t("Download {{size}}?", { size }) : t("Download on mobile data?")}
      onClose={() => onAnswer(false, false)}
      footer={
        <>
          <SecondaryButton icon="close" text={t("Cancel")} onPress={() => onAnswer(false, false)} />
          <PrimaryButton icon="download" text={t("Download")} onPress={() => onAnswer(true, offerDontAsk && dontAsk)} />
        </>
      }
    >
      <View style={styles.stack}>
        <Text style={common.rowMeta}>{t("{{what}}: about {{size}}.", { what, size })}</Text>
        {offerDontAsk ? <CheckboxRow checked={dontAsk} label={t("Don't ask again")} onPress={() => setDontAsk((value) => !value)} /> : null}
      </View>
    </BottomSheetModal>
  );
}

const useStyles = makeStyles((theme) => ({ stack: { gap: theme.space.md } }));
