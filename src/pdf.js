import { jsPDF } from "jspdf";
import * as AT from "jspdf-autotable";
import { LOGO, LOGO_RATIO } from "./logo.js";
import { INTER_REG, INTER_BOLD } from "./fonts.js";
import { ORDER, KIND_LABEL, amountOf, glassGroups, sumOf, n, money, inr, amountInWords, fmtDate, simpleAmount, simpleTotal, matQty, sbAmount, sbTotal } from "./calc.js";

const autoTable = AT.autoTable || (typeof AT.default === "function" ? AT.default : AT.default && AT.default.default);

const NAVY = [26, 30, 38];
const ACCENT = [26, 30, 38];
const INK = [34, 38, 46];
const MUTED = [120, 126, 136];
const LINE = [222, 225, 230];
const SOFT = [248, 248, 249];
const SECTION = [240, 241, 243];
const HEADBG = [243, 244, 246];

const COMPANY = {
  addr: "Shop No.1, Starling Enclave, Near Shahpura, Bhopal",
  mobile: "7389404335",
};
const BANK = [
  ["Account Holder", "ATHARV RAJORIA"],
  ["Account No", "50100797591481"],
  ["IFSC Code", "HDFC0001058"],
  ["Branch", "Chuna Bhatti, Bhopal (M.P.)"],
];

export function buildPDF({ mode, site, ref, date, items, simple = [], sbill = [], notes }) {
  const isSimple = mode === "simple";
  const isSBill = mode === "sbill";
  const isQuote = mode !== "bill" && !isSBill;
  const title = isQuote ? "QUOTATION" : "BILL";
  const doc = new jsPDF("p", "mm", "a4");
  doc.addFileToVFS("Inter-Regular.ttf", INTER_REG);
  doc.addFont("Inter-Regular.ttf", "Inter", "normal");
  doc.addFileToVFS("Inter-SemiBold.ttf", INTER_BOLD);
  doc.addFont("Inter-SemiBold.ttf", "Inter", "bold");
  const PW = doc.internal.pageSize.getWidth();
  const PH = doc.internal.pageSize.getHeight();
  const ML = 14;
  const MR = 14;
  const CW = PW - ML - MR;

  // ---------- header (har page par) ----------
  const HEAD_END = 37;
  const header = () => {
    const lh = 24;
    try {
      doc.addImage(LOGO, "JPEG", ML - 2, 8, lh * LOGO_RATIO, lh);
    } catch (e) {}
    doc.setFont("Inter", "bold").setFontSize(22).setTextColor(...NAVY);
    doc.text(title, PW - MR, 17, { align: "right" });
    doc.setFont("Inter", "normal").setFontSize(8.5).setTextColor(...MUTED);
    doc.text(COMPANY.addr, PW - MR, 24, { align: "right" });
    doc.text(`Mobile: ${COMPANY.mobile}`, PW - MR, 28.5, { align: "right" });
    doc.setDrawColor(...NAVY).setLineWidth(0.5).line(ML, HEAD_END, PW - MR, HEAD_END);
  };

  header();
  let y = 44;

  // ---------- site / reference / date (boxed grid) ----------
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [dy, dm, dd] = (date || "").split("-");
  const dateTxt = dy && dm && dd ? `${parseInt(dd, 10)} ${MON[parseInt(dm, 10) - 1]} ${dy}` : "N/A";
  const infoCells = [
    { label: "SITE NAME", val: site || "N/A", w: CW * 0.45 },
    { label: "REFERENCE", val: ref || "N/A", w: CW * 0.33 },
    { label: "DATE", val: dateTxt, w: CW * 0.22 },
  ];
  doc.setFont("Inter", "bold").setFontSize(10.5);
  infoCells.forEach((c) => (c.lines = doc.splitTextToSize(c.val, c.w - 7).slice(0, 2)));
  const multi = infoCells.some((c) => c.lines.length > 1);
  const LH = 7;
  const VH = multi ? 13.5 : 9.5;
  let ix = ML;
  doc.setLineWidth(0.25).setDrawColor(...LINE);
  infoCells.forEach((c) => {
    doc.setFillColor(...HEADBG).rect(ix, y, c.w, LH, "FD");
    doc.setFillColor(255, 255, 255).rect(ix, y + LH, c.w, VH, "FD");
    doc.setFont("Inter", "bold").setFontSize(7.5).setTextColor(...MUTED);
    doc.text(c.label, ix + 3.5, y + 4.7);
    doc.setFont("Inter", "bold").setFontSize(multi ? 9.5 : 10.5).setTextColor(...NAVY);
    doc.text(c.lines, ix + 3.5, y + LH + (multi && c.lines.length > 1 ? 5 : VH / 2 + 1.6), { lineHeightFactor: 1.25 });
    ix += c.w;
  });
  y += LH + VH + 6;

  // ---------- table body ----------
  const body = [];
  let sno = 0;
  const secRow = (label) =>
    body.push([
      {
        content: label.toUpperCase(),
        colSpan: 6,
        styles: { fillColor: HEADBG, textColor: NAVY, fontStyle: "bold", fontSize: 7.5, halign: "left", cellPadding: { top: 2, bottom: 2, left: 3, right: 3 } },
      },
    ]);
  const dash = { content: "-", styles: { halign: "center", textColor: MUTED } };
  const c = (t, h = "center") => ({ content: String(t), styles: { halign: h } });

  if (isSimple)
    simple.forEach((r, i) =>
      body.push([
        c(i + 1),
        (r.desc || "").trim() || "-",
        c(n(r.sqft).toFixed(2)),
        c(`₹${n(r.rate).toFixed(2)}`),
        c(inr(simpleAmount(r)), "right"),
      ])
    );

  if (isSBill)
    sbill.forEach((r, i) => {
      const mat = r.type === "mat";
      const amt = sbAmount(r);
      const rate = n(r.rate);
      const qty = String(r.qty ?? "").trim() || (rate ? String(matQty(r.qty)) : "");
      body.push([
        c(i + 1),
        (r.desc || "").trim() || (mat ? "Hardware / Material" : "-"),
        mat && qty ? c(qty) : dash,
        !mat && n(r.sqft) ? c(n(r.sqft).toFixed(2)) : dash,
        rate ? c(`₹${rate.toFixed(2)}`) : dash,
        amt > 0 ? c(inr(amt), "right") : { content: "-", styles: { halign: "right", textColor: MUTED } },
      ]);
    });

  if (!isSimple && !isSBill) ORDER.forEach((kind) => {
    const list = items.filter((i) => i.kind === kind && amountOf(i) > 0);
    if (!list.length) return;
    secRow(KIND_LABEL[kind]);

    if (kind === "glass") {
      glassGroups(list).forEach((g) => {
        g.items.forEach((r) => {
          sno++;
          body.push([
            c(sno),
            [g.name, r.desc].filter(Boolean).join("  -  "),
            c(n(r.qty) || 1),
            c(n(r.sqft).toFixed(2)),
            c(`₹${n(r.rate).toFixed(2)}`),
            c(inr(amountOf(r)), "right"),
          ]);
        });
      });
    } else {
      list.forEach((r) => {
        sno++;
        const base = [c(sno), r.desc || KIND_LABEL[kind]];
        if (kind === "polish")
          body.push([...base, dash, c(n(r.sqft).toFixed(2)), c(`₹${n(r.rate).toFixed(2)}`), c(inr(amountOf(r)), "right")]);
        if (kind === "hw" || kind === "cut")
          body.push([...base, c(n(r.qty) || 1), dash, c(`₹${n(r.rate).toFixed(2)}`), c(inr(amountOf(r)), "right")]);
        if (kind === "lab")
          body.push(
            r.per
              ? [...base, dash, c(n(r.sqft).toFixed(2)), c(`₹${n(r.rate).toFixed(2)}`), c(inr(amountOf(r)), "right")]
              : [...base, dash, dash, dash, c(inr(amountOf(r)), "right")]
          );
        if (kind === "tran") body.push([...base, dash, dash, dash, c(inr(amountOf(r)), "right")]);
      });
    }
  });

  const total = isSBill ? sbTotal(sbill) : isSimple ? simpleTotal(simple) : sumOf(items);
  const lastCol = isSimple ? 4 : 5;

  autoTable(doc, {
    startY: y,
    head: [
      isSimple
        ? ["S.No", "Description", "Sqft", "Rate (₹/Sqft)", "Amount (₹)"]
        : ["S.No", "Description", "Qty", "Sqft", "Rate", "Amount (₹)"],
    ],
    body,
    theme: "grid",
    margin: { top: HEAD_END + 6, left: ML, right: MR, bottom: 18 },
    styles: { font: "Inter", fontSize: 9, cellPadding: { top: 2.7, bottom: 2.7, left: 3, right: 3 }, textColor: INK, lineColor: LINE, lineWidth: 0.25, valign: "middle" },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 8.5, halign: "center", lineColor: NAVY, lineWidth: 0.25, cellPadding: { top: 3.2, bottom: 3.2, left: 3, right: 3 } },
    columnStyles: isSimple
      ? {
          0: { cellWidth: 13, halign: "center" },
          1: { cellWidth: "auto", halign: "left" },
          2: { cellWidth: 22 },
          3: { cellWidth: 30 },
          4: { cellWidth: 32, fontStyle: "bold" },
        }
      : {
          0: { cellWidth: 13, halign: "center" },
          1: { cellWidth: "auto", halign: "left" },
          2: { cellWidth: 16 },
          3: { cellWidth: 22 },
          4: { cellWidth: 28 },
          5: { cellWidth: 32, fontStyle: "bold" },
        },
    didParseCell: (d) => {
      if (d.section === "head" && d.column.index === 1) d.cell.styles.halign = "left";
      if (d.section === "head" && d.column.index === lastCol) d.cell.styles.halign = "right";
    },
    didDrawPage: (d) => {
      if (d.pageNumber > 1) header();
    },
  });

  y = doc.lastAutoTable.finalY + 5;

  // ---------- total ----------
  const fy = PH - 48;
  if (y + 14 > fy) {
    doc.addPage();
    header();
    y = HEAD_END + 8;
  }
  const bw = 82;
  doc.setFillColor(...NAVY).rect(PW - MR - bw, y, bw, 12, "F");
  doc.setFont("Inter", "bold").setFontSize(9.5).setTextColor(255, 255, 255);
  doc.text(isQuote ? "FINAL AMOUNT" : "GRAND TOTAL", PW - MR - bw + 4, y + 7.6);
  doc.setFontSize(13);
  doc.text(money(total), PW - MR - 4, y + 8, { align: "right" });

  doc.setFont("Inter", "bold").setFontSize(7.5).setTextColor(...MUTED);
  doc.text("AMOUNT IN WORDS", ML, y + 4.5);
  doc.setFont("Inter", "normal").setFontSize(8.5).setTextColor(...INK);
  doc.text(doc.splitTextToSize(`Rupees ${amountInWords(total)} Only`, CW - bw - 8), ML, y + 9.5);
  y += 20;

  if (notes && notes.trim()) {
    doc.setFont("Inter", "bold").setFontSize(8.5).setTextColor(...NAVY);
    doc.text("NOTES", ML, y);
    doc.setFont("Inter", "normal").setFontSize(8.5).setTextColor(...INK);
    const lines = doc.splitTextToSize(notes.trim(), CW);
    doc.text(lines, ML, y + 5);
    y += 5 + lines.length * 4.2 + 4;
    if (y > fy - 2) {
      doc.addPage();
      header();
    }
  }

  // ---------- footer (bank + signature) ----------
  doc.setDrawColor(...LINE).setLineWidth(0.3).line(ML, fy, PW - MR, fy);
  doc.setFont("Inter", "bold").setFontSize(8.5).setTextColor(...NAVY);
  doc.text("BANK DETAILS", ML, fy + 7);
  doc.setFontSize(8.5);
  BANK.forEach((r, i) => {
    const ry = fy + 14 + i * 6;
    doc.setFont("Inter", "normal").setTextColor(...MUTED).text(r[0], ML, ry);
    doc.setFont("Inter", "bold").setTextColor(...INK).text(": " + r[1], ML + 30, ry);
  });
  doc.setDrawColor(...MUTED).setLineWidth(0.25).line(PW - MR - 58, fy + 33, PW - MR, fy + 33);
  doc.setFont("Inter", "bold").setFontSize(8.5).setTextColor(...INK);
  doc.text("Authorized Signatory", PW - MR - 29, fy + 38, { align: "center" });
  doc.setFont("Inter", "normal").setFontSize(8).setTextColor(...MUTED);
  doc.text("Thank you for your business!", PW - MR, fy + 7, { align: "right" });

  // ---------- page numbers ----------
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFont("Inter", "normal").setFontSize(7.5).setTextColor(...MUTED);
    doc.text(`Page ${p} of ${pages}`, PW / 2, PH - 4, { align: "center" });
  }

  const safe = (s) => (s || "").trim().replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "");
  const fname = `GlassArt_${isQuote ? "Quotation" : "Bill"}_${safe(site) || safe(ref) || "Customer"}_${fmtDate(date).replace(/-/g, "")}.pdf`;
  return { doc, fname };
}
