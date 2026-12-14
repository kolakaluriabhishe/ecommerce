import { formatIstDate } from "@/lib/date";
import { formatPaise } from "@/lib/money";

export interface GstInvoiceData {
  invoiceNo: string;
  orderNo: string;
  issuedAt: string;
  sellerName: string;
  sellerGstin: string;
  buyerName: string;
  buyerAddressLine: string;
  items: {
    title: string;
    hsn: string;
    qty: number;
    taxablePaise: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    totalPaise: number;
  }[];
  grandTotalPaise: number;
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

/**
 * Generates a valid single-page PDF 1.4 Tax Invoice on the server.
 * Enforces Section 13 India Compliance: Seller name rendered at the exact same font size (16pt) as DesiCart.
 */
export function buildGstInvoicePdf(data: GstInvoiceData): Uint8Array {
  const lines: string[] = [
    "BT",
    "/F1 16 Tf 50 770 Td (DesiCart Tax Invoice) Tj",
    `/F1 16 Tf 0 -22 Td (Sold by: ${escapePdfText(data.sellerName)}) Tj`,
    `/F1 10 Tf 0 -18 Td (Seller GSTIN: ${escapePdfText(data.sellerGstin)} | Invoice: ${escapePdfText(data.invoiceNo)} | Order: ${escapePdfText(data.orderNo)}) Tj`,
    `/F1 10 Tf 0 -14 Td (Date: ${escapePdfText(formatIstDate(data.issuedAt))}) Tj`,
    `/F1 10 Tf 0 -18 Td (Bill To: ${escapePdfText(data.buyerName)} - ${escapePdfText(data.buyerAddressLine)}) Tj`,
    "0 -22 Td (------------------------------------------------------------------------------------) Tj",
  ];

  for (const item of data.items.slice(0, 12)) {
    const row = `${item.title.slice(0, 28)} | HSN:${item.hsn} | Qty:${item.qty} | Tax:${formatPaise(item.taxablePaise)} | CGST:${formatPaise(item.cgstPaise)} | SGST:${formatPaise(item.sgstPaise)} | IGST:${formatPaise(item.igstPaise)} | Total:${formatPaise(item.totalPaise)}`;
    lines.push(`0 -14 Td (${escapePdfText(row)}) Tj`);
  }

  lines.push(
    "0 -18 Td (------------------------------------------------------------------------------------) Tj",
    `/F1 12 Tf 0 -20 Td (Grand Total (incl. GST): ${escapePdfText(formatPaise(data.grandTotalPaise))}) Tj`,
    "ET",
  );

  const streamContent = lines.join("\n");
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, "utf8")} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return new Uint8Array(Buffer.from(pdf, "utf8"));
}
