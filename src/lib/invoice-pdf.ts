import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { formatDateDDMMYYYY } from "@/lib/date";
import { buildUpiPaymentUri, formatINRForPdf } from "@/lib/invoice-config";
import type { BusinessProfile, Client, InvoiceItem } from "@/types/database";

export type PdfInvoiceInput = {
  number: string;
  isDraft: boolean;
  issue_date: string;
  due_date: string;
  period_label: string | null;
  subtotal: number;
  discount: number;
  total: number;
  notes: string | null;
  items: Pick<InvoiceItem, "description" | "quantity" | "rate">[];
  client: Pick<Client, "name" | "instagram_handle" | "phone">;
  business: Pick<
    BusinessProfile,
    | "business_name"
    | "owner_name"
    | "logo_url"
    | "phone"
    | "email"
    | "address"
    | "upi_id"
    | "bank_details"
  >;
};

async function tryLoadLogoDataUrl(
  logoUrl: string | null
): Promise<{ dataUrl: string; format: "PNG" | "JPEG" } | null> {
  if (!logoUrl) return null;

  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), 3000);
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || 120;
        canvas.height = img.naturalHeight || 120;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve({
          dataUrl: canvas.toDataURL("image/png"),
          format: "PNG",
        });
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };

    img.src = logoUrl;
  });
}

export async function downloadInvoicePdf(input: PdfInvoiceInput): Promise<void> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 18;

  // Optional logo (non-blocking if CORS fails)
  const logo = await tryLoadLogoDataUrl(input.business.logo_url);
  let leftTextX = margin;
  if (logo) {
    try {
      doc.addImage(logo.dataUrl, logo.format, margin, y - 2, 16, 16);
      leftTextX = margin + 20;
    } catch {
      leftTextX = margin;
    }
  }

  // Business header (left)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(24, 24, 27);
  doc.text(input.business.business_name, leftTextX, y + 3);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(82, 82, 91);

  let leftY = y + 9;
  if (input.business.owner_name) {
    doc.text(input.business.owner_name, leftTextX, leftY);
    leftY += 4.5;
  }
  if (input.business.address) {
    const addrLines = doc.splitTextToSize(input.business.address, 82) as string[];
    doc.text(addrLines, leftTextX, leftY);
    leftY += addrLines.length * 4.5;
  }
  const contactLine = [input.business.phone, input.business.email]
    .filter(Boolean)
    .join("  |  ");
  if (contactLine) {
    doc.text(contactLine, leftTextX, leftY);
    leftY += 4.5;
  }

  // Invoice heading & metadata (right)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(212, 84, 116);
  doc.text(input.isDraft ? "DRAFT INVOICE" : "INVOICE", pageWidth - margin, y + 3, {
    align: "right",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(24, 24, 27);
  doc.text(
    input.isDraft ? "Not yet numbered" : input.number,
    pageWidth - margin,
    y + 10,
    { align: "right" }
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(82, 82, 91);
  let rightY = y + 16;
  doc.text(
    `Issue date: ${formatDateDDMMYYYY(input.issue_date) ?? input.issue_date}`,
    pageWidth - margin,
    rightY,
    { align: "right" }
  );
  rightY += 4.5;
  doc.text(
    `Due date: ${formatDateDDMMYYYY(input.due_date) ?? input.due_date}`,
    pageWidth - margin,
    rightY,
    { align: "right" }
  );
  if (input.period_label) {
    rightY += 4.5;
    doc.text(`Period: ${input.period_label}`, pageWidth - margin, rightY, {
      align: "right",
    });
  }

  y = Math.max(leftY, rightY) + 6;
  doc.setDrawColor(228, 228, 231);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Bill To
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(113, 113, 122);
  doc.text("BILL TO", margin, y);
  y += 5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(24, 24, 27);
  doc.text(input.client.name, margin, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(82, 82, 91);
  const clientDetails = [
    input.client.instagram_handle,
    input.client.phone,
  ]
    .filter(Boolean)
    .join("  |  ");
  if (clientDetails) {
    doc.text(clientDetails, margin, y);
    y += 5;
  }

  y += 4;

  // Line Items Table Header
  const colDescX = margin + 3;
  const colQtyX = margin + 108;
  const colRateX = margin + 140;
  const colAmtX = pageWidth - margin - 3;

  doc.setFillColor(244, 244, 245);
  doc.rect(margin, y, contentWidth, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(63, 63, 70);
  doc.text("Description", colDescX, y + 5.5);
  doc.text("Qty", colQtyX, y + 5.5, { align: "right" });
  doc.text("Rate", colRateX, y + 5.5, { align: "right" });
  doc.text("Amount", colAmtX, y + 5.5, { align: "right" });
  y += 12;

  // Line Items Rows
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(24, 24, 27);

  for (const item of input.items) {
    const descLines = doc.splitTextToSize(item.description, 92) as string[];
    const rowHeight = Math.max(7, descLines.length * 4.5 + 3);

    if (y + rowHeight > pageHeight - 50) {
      doc.addPage();
      y = 20;
    }

    doc.text(descLines, colDescX, y);
    doc.text(String(item.quantity), colQtyX, y, { align: "right" });
    doc.text(formatINRForPdf(item.rate), colRateX, y, { align: "right" });
    doc.text(formatINRForPdf(item.quantity * item.rate), colAmtX, y, {
      align: "right",
    });

    y += rowHeight;
    doc.setDrawColor(244, 244, 245);
    doc.line(margin, y - 2, pageWidth - margin, y - 2);
  }

  y += 4;

  // Totals block
  const summaryLabelX = pageWidth - margin - 54;
  const summaryValX = pageWidth - margin - 3;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(82, 82, 91);
  doc.text("Subtotal", summaryLabelX, y);
  doc.setTextColor(24, 24, 27);
  doc.text(formatINRForPdf(input.subtotal), summaryValX, y, { align: "right" });
  y += 6;

  if (input.discount > 0) {
    doc.setTextColor(82, 82, 91);
    doc.text("Discount", summaryLabelX, y);
    doc.setTextColor(24, 24, 27);
    doc.text(`- ${formatINRForPdf(input.discount)}`, summaryValX, y, {
      align: "right",
    });
    y += 6;
  }

  doc.setFillColor(252, 231, 237);
  doc.rect(summaryLabelX - 4, y - 4, pageWidth - margin - (summaryLabelX - 4), 10, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(157, 45, 78);
  doc.text("Total", summaryLabelX, y + 2.5);
  doc.text(formatINRForPdf(input.total), summaryValX, y + 2.5, {
    align: "right",
  });
  y += 14;

  // Notes
  if (input.notes) {
    if (y > pageHeight - 60) {
      doc.addPage();
      y = 20;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(113, 113, 122);
    doc.text("NOTES", margin, y);
    y += 4.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(63, 63, 70);
    const noteLines = doc.splitTextToSize(input.notes, contentWidth) as string[];
    doc.text(noteLines, margin, y);
    y += noteLines.length * 4.5 + 6;
  }

  // Payment Details + UPI QR Code
  const hasPaymentInfo =
    Boolean(input.business.upi_id) || Boolean(input.business.bank_details);

  if (hasPaymentInfo) {
    if (y > pageHeight - 58) {
      doc.addPage();
      y = 20;
    }

    doc.setDrawColor(228, 228, 231);
    doc.line(margin, y, pageWidth - margin, y);
    y += 7;

    const paymentStartY = y;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(24, 24, 27);
    doc.text("PAYMENT DETAILS", margin, y);
    y += 5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(63, 63, 70);

    if (input.business.upi_id) {
      doc.text(`UPI ID: ${input.business.upi_id}`, margin, y);
      y += 5;
    }
    if (input.business.bank_details) {
      const bankLines = doc.splitTextToSize(
        input.business.bank_details,
        118
      ) as string[];
      doc.text(bankLines, margin, y);
    }

    if (input.business.upi_id && input.total > 0) {
      try {
        const upiUri = buildUpiPaymentUri({
          upiId: input.business.upi_id,
          payeeName:
            input.business.owner_name ?? input.business.business_name,
          amount: input.total,
          invoiceNumber: input.isDraft ? "Draft" : input.number,
        });
        const qrDataUrl = await QRCode.toDataURL(upiUri, {
          width: 240,
          margin: 1,
        });
        const qrSize = 34;
        const qrX = pageWidth - margin - qrSize;
        doc.addImage(qrDataUrl, "PNG", qrX, paymentStartY - 1, qrSize, qrSize);
        doc.setFontSize(7.5);
        doc.setTextColor(113, 113, 122);
        doc.text(
          "Scan to pay via UPI",
          qrX + qrSize / 2,
          paymentStartY + qrSize + 3,
          { align: "center" }
        );
      } catch {
        // Ignore QR generation errors silently; UPI ID text is still printed.
      }
    }
  }

  const safeFile = (input.isDraft ? "DRAFT-invoice" : input.number).replace(
    /[^a-zA-Z0-9_-]/g,
    "-"
  );
  doc.save(`${safeFile}.pdf`);
}
