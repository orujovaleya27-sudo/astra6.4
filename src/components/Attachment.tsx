import { Paperclip, X } from "lucide-react";
import { useRef, useState } from "react";
import type { FileData } from "../services/model";
import { useText } from "../locales";
export function Attachment({
  file,
  change,
}: {
  file?: FileData;
  change: (f?: FileData) => void;
}) {
  const t = useText(),
    input = useRef<HTMLInputElement>(null),
    [error, set] = useState(false);
  return (
    <div className="min-w-0">
      {file ? (
        <div className="flex items-center gap-2">
          <a className="truncate" href={file.url} download={file.name}>
            {file.name}
          </a>
          <button
            type="button"
            aria-label={t("remove")}
            onClick={() => change()}
          >
            <X />
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="attach"
          onClick={() => input.current?.click()}
        >
          <Paperclip />
          {t("attach")}
        </button>
      )}
      <input
        type="file"
        hidden
        ref={input}
        accept="application/pdf,image/jpeg,image/png"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          if (
            !["application/pdf", "image/jpeg", "image/png"].includes(f.type) ||
            f.size > 2097152
          ) {
            set(true);
            return;
          }
          set(false);
          const reader = new FileReader();
          reader.onerror = () => set(true);
          reader.onload = () =>
            change({ name: f.name, url: String(reader.result) });
          reader.readAsDataURL(f);
        }}
      />
      {error && <p role="alert">{t("fileError")}</p>}
    </div>
  );
}
export function Document({ file }: { file?: FileData }) {
  return file ? (
    <div className="my-4">
      <a download={file.name} href={file.url}>
        {file.name}
      </a>
      {file.url.startsWith("data:image/") ? (
        <img className="max-h-64" src={file.url} alt={file.name} />
      ) : (
        <iframe className="w-full h-72" title={file.name} src={file.url} />
      )}
    </div>
  ) : null;
}
