import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  ZoomIn,
  ZoomOut,
  Download,
  Printer,
  LoaderCircle,
  Check,
} from "lucide-react";
import type { Application } from "../services/university";
import { useText } from "../locales";
import type { renderDocument } from "../services/pdf";
export function Stepper({
  step,
  labels,
  back,
}: {
  step: number;
  labels?: string[];
  back?: (n: number) => void;
}) {
  const t = useText();
  return (
    <div className="steps">
      {[0, 1, 2, 3].map((i) => (
        <button
          data-label={t(labels?.[i] ?? "step" + i)}
          aria-label={t(labels?.[i] ?? "step" + i)}
          key={i}
          type="button"
          aria-current={step === i ? "step" : undefined}
          disabled={!back || i >= step}
          onClick={() => back?.(i)}
        >
          <span>{i < step ? <Check /> : i + 1}</span>
          {t(labels?.[i] ?? "step" + i)}
        </button>
      ))}
    </div>
  );
}
type Output = Awaited<ReturnType<typeof renderDocument>>;
export function ApplicationView({
  doc,
  id,
  cat,
  onReady,
  downloadOnly,
}: {
  downloadOnly?: boolean;
  onReady?: (ready: boolean) => void;
  doc: Application;
  id: string;
  cat: number;
}) {
  const t = useText(),
    [output, set] = useState<Output>(),
    [error, fail] = useState(false);
  const [zoom, toggle] = useState(false);
  const key = JSON.stringify(doc);
  useEffect(() => {
    let active = true;
    onReady?.(false);
    set(undefined);
    fail(false);
    import("../services/pdf")
      .then((m) => m.renderDocument(JSON.parse(key)))
      .then((result) => {
        if (active) {
          set(result);
          onReady?.(true);
        }
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [key]);
  if (error) return <p role="alert">{t("pdfError")}</p>;
  if (!output)
    return (
      <LoaderCircle
        role="status"
        aria-label={t("preview")}
        className="animate-spin mx-auto"
      />
    );
  function download() {
    if (!output) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([new Uint8Array(output.bytes)], { type: "application/pdf" }),
    );
    link.download =
      "UniFlow_" +
      (["Apellyasiya", "Mubadile", "TelebeEvi"][cat] || "Sorgu") +
      "_" +
      id +
      ".pdf";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  if (downloadOnly)
    return (
      <button className="outlineBtn" onClick={download}>
        <Download />
        {t("receiptPdf")}
      </button>
    );
  const sheets = output.pages.map((lines, i) => (
    <svg
      key={i}
      className="sheet"
      viewBox="0 0 595.28 841.89"
      lang="az"
      role="document"
      aria-label={doc.title}
    >
      {lines.map((l, j) => (
        <text
          x={l.x}
          y={l.y}
          key={j}
          fontSize={l.size}
          fontWeight={l.bold ? 700 : 400}
        >
          {l.text}
        </text>
      ))}
    </svg>
  ));
  return (
    <>
      <div className="exports">
        <button className="zoom" onClick={() => toggle(!zoom)}>
          {zoom ? <ZoomOut /> : <ZoomIn />}
          {t(zoom ? "fit" : "zoom")}
        </button>
        <button onClick={download}>
          <Download />
          {t("pdf")}
        </button>
        <button onClick={() => window.print()}>
          <Printer />
          {t("print")}
        </button>
      </div>
      <div
        tabIndex={zoom ? 0 : undefined}
        className={zoom ? "pages enlarged" : "pages"}
      >
        {sheets}
      </div>
      {createPortal(<div className="printPages">{sheets}</div>, document.body)}
    </>
  );
}
