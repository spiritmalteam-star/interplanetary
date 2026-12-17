import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { displayMoney } from "./paypal/money.ts";

/* The receipt PDF itself — pure (no database), so it can be tested. receipt-doc.ts reads the purchase and calls this. */

const SELLER = ["ReflectMe", "Kind X", "Nr. 45, Rruga Isuf Balta", "Tirana, Albania"];

/** "RM-20261217-4F2KQX": the date it was paid and the purchase's own id — unique, stable, quotable */
export function receiptNumber(id: string, paidAt: Date): string {
  return `RM-${paidAt.toISOString().slice(0, 10).replace(/-/g, "")}-${id.slice(-6).toUpperCase()}`;
}

export interface ReceiptData {
  kind: string;
  /** the membership's name (memberships only) */
  plan?: string;
  number: string;
  ledgerId: string;
  paidAt: Date;
  buyer: string;
  item: string;
  amountMinor: number;
  currency: string;
  credits: number;
  method: string;
  providerRef: string;
  refundedMinor: number;
  status: string;
}

/** the standard PDF fonts speak WinAnsi only: anything else is replaced, never a crash */
const safe = (s: string) => s.replace(/[^\x20-\x7E\u00A0-\u00FF€–—·’]/g, "?");

export async function receiptPdf(d: ReceiptData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Receipt ${d.number}`);
  pdf.setAuthor("ReflectMe — Kind X");
  const page = pdf.addPage([595.28, 841.89]); // A4
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.12, 0.09, 0.22);
  const faint = rgb(0.45, 0.42, 0.55);
  const accent = rgb(0.36, 0.25, 0.69);
  const L = 56;
  const R = 595.28 - 56;
  const text = (s: string, x: number, y: number, size = 10.5, f: PDFFont = font, color = ink) => page.drawText(safe(s), { x, y, size, font: f, color });
  const right = (s: string, y: number, size = 10.5, f: PDFFont = font, color = ink) => text(s, R - f.widthOfTextAtSize(safe(s), size), y, size, f, color);
  const money = (minor: number) => displayMoney(minor, d.currency, "en");
  const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Europe/Tirane" }).format(d.paidAt);

  let y = 780;
  text("ReflectMe", L, y, 20, bold, accent);
  right("Receipt", y, 20, bold);
  y -= 34;
  SELLER.slice(1).forEach((line, i) => text(line, L, y - i * 14, 10, font, faint));
  right(`Receipt number  ${d.number}`, y, 10);
  right(`Date paid  ${date}`, y - 14, 10);
  right(`Payment method  ${d.method}`, y - 28, 10);
  y -= 70;
  text("Billed to", L, y, 10, bold, faint);
  text(d.buyer, L, y - 15, 11);
  y -= 58;

  text(`${money(d.amountMinor)} paid on ${date}`, L, y, 15, bold);
  y -= 34;
  page.drawLine({ start: { x: L, y: y + 12 }, end: { x: R, y: y + 12 }, thickness: 0.6, color: faint });
  text("Description", L, y, 9.5, bold, faint);
  text("Qty", 370, y, 9.5, bold, faint);
  right("Amount", y, 9.5, bold, faint);
  y -= 22;
  text(d.item, L, y, 11);
  text("1", 372, y, 11);
  right(money(d.amountMinor), y, 11);
  y -= 16;
  page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.6, color: faint });
  y -= 22;
  const totals: [string, string, boolean][] = [
    ["Subtotal", money(d.amountMinor), false],
    ["Total", money(d.amountMinor), false],
    ["Amount paid", money(d.amountMinor), true],
  ];
  if (d.refundedMinor > 0) totals.push(["Refunded", `- ${money(d.refundedMinor)}`, false], ["Net paid", money(Math.max(0, d.amountMinor - d.refundedMinor)), true]);
  for (const [k, v, strong] of totals) {
    text(k, 330, y, 10.5, strong ? bold : font);
    right(v, y, 10.5, strong ? bold : font);
    y -= 18;
  }
  y -= 18;
  text(`Credits added to your account: ${d.credits.toLocaleString("en-US")}`, L, y, 10.5);
  text(`Status: ${d.status}`, L, y - 16, 10.5);
  text(`Payment reference: ${d.providerRef}`, L, y - 32, 9.5, font, faint);
  text(`Purchase id: ${d.ledgerId}`, L, y - 46, 9.5, font, faint);
  y -= 86;
  [
    "Credits are used only when a creation is made, at the prices shown in your profile.",
    "If a creation fails, its credits return to your account automatically.",
    "To ask for a refund, open Profile > Credits > Purchases and refunds, and quote the receipt number.",
  ].forEach((line, i) => text(line, L, y - i * 14, 9.5, font, faint));
  text("ReflectMe · reflectme.space · operated by Kind X, Tirana, Albania", L, 48, 8.5, font, faint);
  return pdf.save();
}
