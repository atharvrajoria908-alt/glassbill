export const n = (v) => parseFloat(v) || 0;

export const ORDER = ["glass", "polish", "cut", "hw", "lab", "tran"];
export const KIND_LABEL = {
  glass: "Glass",
  polish: "Polish / Finishing",
  cut: "Cutout / Hole",
  hw: "Hardware & Fittings",
  lab: "Labour",
  tran: "Transport & Delivery",
};

export function amountOf(it) {
  switch (it.kind) {
    case "glass":
    case "polish":
      return n(it.sqft) * n(it.rate);
    case "cut":
    case "hw":
      return n(it.qty) * n(it.rate);
    case "lab":
      return it.per ? n(it.sqft) * n(it.rate) : n(it.amt);
    case "tran":
      return n(it.amt);
    default:
      return 0;
  }
}

export const sumOf = (items) => items.reduce((s, i) => s + amountOf(i), 0);

// Glass rows ko (glass type + rate) ke hisaab se automatic group karta hai
export function glassGroups(items) {
  const map = new Map();
  items
    .filter((i) => i.kind === "glass")
    .forEach((i) => {
      const key = `${(i.name || "").trim().toLowerCase()}|${n(i.rate)}`;
      if (!map.has(key)) map.set(key, { key, name: i.name || "Glass", rate: n(i.rate), items: [] });
      map.get(key).items.push(i);
    });
  return [...map.values()];
}

export const inr = (v) => Math.round(v).toLocaleString("en-IN");
export const money = (v) => `₹${inr(v)}`;

const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const two = (x) => (x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? " " + ones[x % 10] : ""));
const three = (x) =>
  (x >= 100 ? ones[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " " : "") : "") + (x % 100 ? two(x % 100) : "");

export function amountInWords(num) {
  num = Math.round(num);
  if (!num) return "Zero";
  const cr = Math.floor(num / 1e7);
  const lk = Math.floor(num / 1e5) % 100;
  const th = Math.floor(num / 1e3) % 100;
  const rest = num % 1000;
  const p = [];
  if (cr) p.push(three(cr) + " Crore");
  if (lk) p.push(two(lk) + " Lakh");
  if (th) p.push(two(th) + " Thousand");
  if (rest) p.push(three(rest));
  return p.join(" ");
}

export const fmtDate = (iso) => {
  if (!iso) return "N/A";
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
};

// Simple Quotation: har row = Sqft × Rate
export const simpleAmount = (r) => n(r.sqft) * n(r.rate);
export const simpleTotal = (rows) => rows.reduce((s, r) => s + simpleAmount(r), 0);

// Simple Bill: "work" row = Sqft × Rate, "mat" row (hardware / material) = Qty × Rate (rate optional)
// Qty me "10", "10 pcs", "2 set" kuch bhi likh sakte ho. Qty khaali ho to 1 maani jati hai.
export const matQty = (q) => {
  const v = parseFloat(String(q ?? "").replace(/,/g, ""));
  return Number.isNaN(v) ? 1 : v;
};
export const sbAmount = (r) => (r.type === "mat" ? matQty(r.qty) * n(r.rate) : simpleAmount(r));
export const sbTotal = (rows) => rows.reduce((s, r) => s + sbAmount(r), 0);
