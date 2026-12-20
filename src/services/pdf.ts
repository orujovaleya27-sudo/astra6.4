import { PDFDocument, PageSizes } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { Application } from "./university";
export type Line = {
  x: number;
  y: number;
  text: string;
  size: number;
  bold: boolean;
};
export const [width, height] = PageSizes.A4;
const loadFont = async (weight: string) => {
  const response = await fetch("/NotoSerif-" + weight + ".ttf");
  if (!response.ok) throw Error("Font unavailable");
  return response.arrayBuffer();
};
let fonts: Promise<ArrayBuffer[]> | undefined;
export async function renderDocument(doc: Application) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const buffers = await (fonts ??= Promise.all(
    ["Regular", "Bold"].map(loadFont),
  ));
  const [regular, bold] = await Promise.all(
    buffers.map((buffer) =>
      pdf.embedFont(buffer, {
        subset: true,
        features: { liga: false, clig: false },
      }),
    ),
  );
  const pages: Line[][] = [[]];
  let page = pdf.addPage(PageSizes.A4),
    y = 75;
  const left = 78,
    right = width - 58;
  function ensure(space: number) {
    if (y + space > height - 55) {
      page = pdf.addPage(PageSizes.A4);
      pages.push([]);
      y = 75;
    }
  }
  function block(
    value: string,
    x = left,
    size = 13,
    center = false,
    indent = 0,
    leading = 21,
  ) {
    const font = center ? bold : regular;
    const measure = (s: string) => font.widthOfTextAtSize(s, size);
    let text = "",
      start = x + indent;
    function flush() {
      if (!text) return;
      ensure(leading);
      const pos = center ? (width - measure(text)) / 2 : start;
      pages.at(-1)!.push({ x: pos, y, text, size, bold: center });
      page.drawText(text, { x: pos, y: height - y, font, size });
      y += leading;
      start = x;
      text = "";
    }
    for (const word of value.trim().split(/\s+/)) {
      if (text && measure(text + " " + word) > right - start) flush();
      if (measure(word) > right - start) {
        for (const char of word) {
          if (measure(text + char) > right - start) flush();
          text += char;
        }
      } else text += (text ? " " : "") + word;
    }
    flush();
  }
  if (doc.draft) {
    block("Qaralama", left, 11);
    y -= 21;
  }
  doc.recipient.forEach((line) => block(line, 264, 12, false, 0, 18));
  y += 48;
  ensure(140);
  block(doc.title, left, 16, true);
  y += 24;
  if (doc.salutation) {
    block(doc.salutation, left, 13, false, 32);
    y += 10;
  }
  for (const paragraph of doc.body.split("\n"))
    block(paragraph, left, 13, false, 32, 23);
  y += 55;
  ensure(78);
  block(doc.signature);
  y += 12;
  block(doc.issued);
  if (doc.footer) {
    y += 24;
    ensure(82);
    y = Math.max(y, height - 155);
    doc.footer.forEach((line) => block(line, left, 10, false, 0, 16));
  }
  return { pages, bytes: await pdf.save() };
}
