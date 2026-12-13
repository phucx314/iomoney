import { useEffect, useRef, useState } from "react";
import { PixelRatio, View } from "react-native";
import { askToSaveToGallery, GalleryError, GalleryProblem, saveToGallery } from "../../../application/gallery";
import { captureQrCard, dropQrCapture, oldQrImageUri } from "../../../application/paymentQr";
import { rememberQrPicture, savedQrPicture } from "../../../application/qrGallerySaves";
import { findBank } from "../../../domain/banks";
import { qrSaveKey, qrSaveSlot } from "../../../domain/qrGallerySaves";
import { qrImageName } from "../../../domain/qrImageName";
import { PaymentQrCode } from "../../../domain/types";
import { t } from "../../../i18n";
import { BankQrCard } from "./BankQrCard";

/** Width of the saved card in real pixels, the same on every phone. */
const IMAGE_WIDTH = 1080;
const SAVED_FOR = 2500;
const DRAW_TIMEOUT = 8000;
/** Enough for the native views to be drawn after the last layout. */
const SETTLE = 80;

type Job = { code: PaymentQrCode; done: (uri: string) => void; fail: () => void };

/**
 * Saves a code's picture to the gallery: its card, drawn for this in full size off screen, or the
 * original of an old picture. `host` must be rendered while saving. A second tap does nothing until
 * the first save is over and its result was shown. A picture already in the gallery (the same QR,
 * amount, note and name) is not saved again. With `replacePrevious` (quick pay), a new amount or
 * note replaces this account's previous picture, where Android allows that without asking.
 */
export function useSaveQrImage(code: PaymentQrCode | null, { replacePrevious = false }: { replacePrevious?: boolean } = {}) {
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [problem, setProblem] = useState<GalleryProblem | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  /** The code a save is running or shown for; anything else is out of date. */
  const current = useRef<object | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Where the last picture is, while it is shown as saved. */
  const placed = useRef("");

  const stop = () => {
    current.current = null;
    if (timer.current) clearTimeout(timer.current);
  };
  useEffect(() => {
    setState("idle");
    setProblem(null);
    setJob(null);
    return stop;
  }, [code?.id]);

  /**
   * Where the gallery has the picture ("" when this build cannot tell), or null when it could not
   * be saved. Also when it was just saved and is still shown as saved, or was saved before.
   */
  const place = async (): Promise<string | null> => {
    if (!code) return null;
    if (current.current) return state === "saved" ? placed.current : null;
    const mine = {};
    current.current = mine;
    setState("saving");
    setProblem(null);
    let captured = "";
    let drawing: Job | null = null;
    try {
      const key = qrSaveKey(code);
      let uri = await savedQrPicture(key).catch(() => null);
      if (current.current !== mine) return null;
      if (uri === null) {
        await askToSaveToGallery();
        if (current.current !== mine) return null;
        if (code.payload) {
          captured = await new Promise<string>((done, reject) => {
            drawing = { code, done, fail: () => reject(new GalleryError("failed")) };
            setJob(drawing);
          });
        }
        if (current.current !== mine) return null;
        uri = await saveToGallery(captured || oldQrImageUri(code.imageUri), qrImageName(code));
        // Remembered even if the sheet moved on: the picture is in the gallery either way.
        await rememberQrPicture({ key, slot: replacePrevious ? qrSaveSlot(code) : null, uri }).catch(() => undefined);
      }
      if (current.current !== mine) return null;
      placed.current = uri;
      setState("saved");
      timer.current = setTimeout(() => {
        setState("idle");
        current.current = null;
      }, SAVED_FOR);
      return uri;
    } catch (error) {
      if (current.current !== mine) return null;
      current.current = null;
      setState("idle");
      setProblem(error instanceof GalleryError ? error.problem : "failed");
      return null;
    } finally {
      if (captured) dropQrCapture(captured);
      // The card is only kept while it is needed.
      setJob((shown) => (shown === drawing ? null : shown));
    }
  };

  /** True once the picture is in the gallery. */
  const save = async () => (await place()) !== null;

  return { state, problem, save, place, host: job ? <QrCardCapture job={job} /> : null };
}

/** What went wrong and what to do about it. */
export function galleryProblemText(problem: GalleryProblem) {
  if (problem === "permission") return t("IOMoney needs your permission to save pictures on this phone. Tap again and allow it.");
  if (problem === "blocked") return t("IOMoney is not allowed to save pictures. Allow it in the phone's Settings, or share the QR instead.");
  if (problem === "space") return t("There is no room left on this phone. Free some space, then try again.");
  return t("Could not save the image. Try again, or share the QR instead.");
}

/** The card in full size, off screen: captured once its layout, logo and QR are all there. */
function QrCardCapture({ job }: { job: Job }) {
  const frame = useRef<View>(null);
  const over = useRef(false);
  const finish = (end: () => void) => {
    if (over.current) return;
    over.current = true;
    end();
  };

  useEffect(() => {
    const timeout = setTimeout(() => finish(job.fail), DRAW_TIMEOUT);
    return () => {
      clearTimeout(timeout);
      finish(job.fail);
    };
  }, []);

  const capture = () =>
    requestAnimationFrame(() =>
      setTimeout(() => {
        if (over.current) return;
        captureQrCard(frame)
          .then((uri) => {
            if (over.current) dropQrCapture(uri);
            else finish(() => job.done(uri));
          })
          .catch(() => finish(job.fail));
      }, SETTLE)
    );

  const size = IMAGE_WIDTH / PixelRatio.get();
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: "absolute", top: 0, left: -size * 4, width: size }}>
      {/* White behind the rounded corners, so the picture has no see-through parts. */}
      <View ref={frame} collapsable={false} style={{ width: size, backgroundColor: "#FFFFFF" }}>
        <BankQrCard
          bank={findBank(job.code.bankId)}
          payload={job.code.payload}
          accountNumber={job.code.accountNumber}
          accountName={job.code.accountName}
          label={job.code.label}
          size={size}
          onDrawn={capture}
          onDrawFailed={() => finish(job.fail)}
        />
      </View>
    </View>
  );
}
