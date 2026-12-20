import { useEffect, useRef, useState } from "react";
import { ShieldCheck, LoaderCircle, Clock3, Check } from "lucide-react";
import {
  MockSimaSignatureService,
  type DemoState,
} from "../services/MockSimaSignatureService";
import { useText } from "../locales";
import { languages } from "../locales";
import i18n from "../locales";
import { motion } from "motion/react";
export function Verified() {
  return (
    <motion.div
      className="verified"
      initial={{ opacity: 0, scale: 0.86 }}
      animate={{ opacity: 1, scale: 1 }}
    >
      <Check />
    </motion.div>
  );
}
// Fixed ornamental pattern. No encoding, payload, identifiers or links.
function DemoPattern() {
  return (
    <svg viewBox="0 0 25 25" aria-hidden className="demoPattern">
      {Array.from({ length: 625 }, (_, i) => {
        const x = i % 25,
          y = Math.floor(i / 25);
        if (
          (x < 8 && y < 8) ||
          (x > 16 && y < 8) ||
          (x < 8 && y > 16) ||
          Math.sin(i * 31 + x * x) < 0
        )
          return null;
        return <rect key={i} x={x} y={y} width="1" height="1" rx=".14" />;
      })}
      {[
        [0, 0],
        [18, 0],
        [0, 18],
      ].map(([x, y]) => (
        <g key={x + "-" + y} transform={"translate(" + x + " " + y + ")"}>
          <rect width="7" height="7" rx="1" />
          <rect x="1" y="1" width="5" height="5" fill="white" />
          <rect x="2" y="2" width="3" height="3" />
        </g>
      ))}
    </svg>
  );
}
type Props = {
  snapshot: string;
  details: string[][];
  cancel: () => void;
  submit: (service: MockSimaSignatureService) => Promise<boolean>;
};
export function SimaConfirmationModal({
  snapshot,
  details,
  cancel,
  submit,
}: Props) {
  const t = useText(),
    ref = useRef<HTMLDialogElement>(null);
  const [service, setService] = useState(
    () => new MockSimaSignatureService(snapshot),
  );
  const [state, set] = useState<DemoState>("waiting"),
    [error, fail] = useState(false);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => set(service.status), service.remaining + 10);
    return () => {
      clearTimeout(timer);
      service.cancel();
    };
  }, [service]);
  function close() {
    service.cancel();
    cancel();
  }
  async function action() {
    if (state === "expired") {
      setService(new MockSimaSignatureService(snapshot));
      set("waiting");
      fail(false);
      return;
    }
    if (service.status === "expired") {
      set("expired");
      return;
    }
    if (state === "approved") {
      if (service.status !== "approved") return;
      try {
        if (await submit(service)) return;
      } catch {
        /* show retry below */
      }
      fail(true);
      set("expired");
      return;
    }
    if (state !== "waiting" || service.status !== "waiting") return;
    set("processing");
    await service.confirm();
    set(service.status);
  }
  return (
    <dialog
      ref={ref}
      className="sima"
      aria-labelledby="simaTitle"
      aria-describedby="simaDisclosure"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="simaTop">
        <ShieldCheck />
        <b>DEMO</b>
        <select
          aria-label={t("lang")}
          value={i18n.language}
          onChange={(e) => {
            localStorage.language = e.target.value;
            i18n.changeLanguage(e.target.value);
          }}
        >
          {languages.map((l) => (
            <option key={l} value={l}>
              {l.toUpperCase()}
            </option>
          ))}
        </select>
      </div>
      <h2 id="simaTitle">{t("simaTitle")}</h2>
      <p>{t("simaIntro")}</p>
      <dl>
        {details.map(([k, v]) => (
          <div key={k}>
            <dt>{t(k)}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <section className="simaState" role="status" aria-live="polite">
        {state === "waiting" ? (
          <DemoPattern />
        ) : state === "approved" ? (
          <Verified />
        ) : state === "processing" ? (
          <LoaderCircle className="animate-spin" />
        ) : (
          <Clock3 />
        )}
        <strong>{t(state)}</strong>
        {state === "waiting" && <small>{t("demoVisual")}</small>}
        {state === "approved" && <p>{t("readySend")}</p>}
      </section>
      <p id="simaDisclosure">{t("simaNotice")}</p>
      {error && <p role="alert">{t("storage")}</p>}
      <div className="simaActions">
        <button type="button" onClick={close}>
          {t("cancel")}
        </button>
        <button
          type="button"
          className="btn"
          disabled={state === "processing"}
          onClick={action}
        >
          {t(
            state === "approved"
              ? "submitAppeal"
              : state === "expired"
                ? "restart"
                : "demoAction",
          )}
        </button>
      </div>
    </dialog>
  );
}
