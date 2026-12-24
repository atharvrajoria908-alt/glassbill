import { useState, useEffect, useMemo } from "react";
import { LOGO } from "./logo.js";
import { ORDER, KIND_LABEL, amountOf, glassGroups, sumOf, n, inr, simpleAmount, simpleTotal, sbAmount, sbTotal } from "./calc.js";

let _id = Date.now();
const uid = () => ++_id;
const today = () => new Date().toISOString().split("T")[0];
const STORE = "glassbill-draft-v2";

const EMPTY_FORM = { name: "", rate: "", desc: "", qty: "1", sqft: "", amt: "", per: false };

// Har type ke liye form fields
const FIELDS = {
  glass: [
    { k: "name", ph: "Glass type  (e.g. 12mm Toughened)", type: "text", w: 2 },
    { k: "rate", ph: "Rate / sqft", type: "number" },
    { k: "desc", ph: "Size  (e.g. 8x22)", type: "text", w: 1.4 },
    { k: "qty", ph: "Qty", type: "number" },
    { k: "sqft", ph: "Sqft", type: "number" },
  ],
  polish: [
    { k: "desc", ph: "Polish type  (e.g. Bevelling)", type: "text", w: 2 },
    { k: "sqft", ph: "Sqft", type: "number" },
    { k: "rate", ph: "Rate / sqft", type: "number" },
  ],
  cut: [
    { k: "desc", ph: "Cutout / Hole  (e.g. Door Cutout, 12mm Hole)", type: "text", w: 2 },
    { k: "qty", ph: "Qty", type: "number" },
    { k: "rate", ph: "Rate / pc", type: "number" },
  ],
  hw: [
    { k: "desc", ph: "Hardware  (e.g. Patch Fitting)", type: "text", w: 2 },
    { k: "qty", ph: "Qty", type: "number" },
    { k: "rate", ph: "Rate / pc", type: "number" },
  ],
  lab: [{ k: "desc", ph: "Labour  (e.g. Fitting, Installation)", type: "text", w: 2 }],
  tran: [
    { k: "desc", ph: "Transport  (e.g. Delivery, Crane)", type: "text", w: 2 },
    { k: "amt", ph: "Amount", type: "number" },
  ],
};

// Add ke baad kaunsi fields yaad rakhni hain (baaki clear)
const KEEP = { glass: ["name", "rate"], polish: ["desc", "rate"], cut: [], hw: [], lab: ["per"], tran: [] };
const FOCUS = { glass: "desc", polish: "sqft", cut: "desc", hw: "desc", lab: "desc", tran: "desc" };

const TABS = [
  ["glass", "+ Glass", "t-glass"],
  ["polish", "+ Polish", "t-polish"],
  ["cut", "+ Cutout / Hole", "t-cut"],
  ["hw", "+ Hardware", "t-hw"],
  ["lab", "+ Labour", "t-lab"],
  ["tran", "+ Transport", "t-tran"],
];

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE));
    if (d && Array.isArray(d.items)) return d;
  } catch (e) {}
  return null;
}

/* ───────────── Quick Add (ek hi jagah entry) ───────────── */
function QuickAdd({ onAdd }) {
  const [kind, setKind] = useState("glass");
  const [f, setF] = useState(EMPTY_FORM);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const preview = amountOf({ kind, ...f });

  const switchKind = (k) => {
    setKind(k);
    setF((p) => ({ ...EMPTY_FORM, ...Object.fromEntries((KEEP[k] || []).map((x) => [x, p[x]])) }));
  };

  const submit = () => {
    if (!(amountOf({ kind, ...f }) > 0)) return;
    const item = { id: uid(), kind, ...f };
    if (kind === "glass" && !String(item.name).trim()) item.name = "Glass";
    onAdd(item);
    setF((p) => ({
      ...EMPTY_FORM,
      ...Object.fromEntries(KEEP[kind].map((x) => [x, p[x]])),
    }));
    setTimeout(() => document.getElementById("qa-" + FOCUS[kind])?.focus(), 30);
  };

  const onKey = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    }
  };

  const fields = [...FIELDS[kind]];
  if (kind === "lab") {
    if (f.per) {
      fields.push({ k: "sqft", ph: "Sqft", type: "number" }, { k: "rate", ph: "Rate / sqft", type: "number" });
    } else fields.push({ k: "amt", ph: "Fixed amount", type: "number" });
  }

  return (
    <div className="card qa">
      <div className="qa-head">
        <h2>Quick Entry</h2>
        <span className="hint">Bharo → Enter dabao → neeche table me add ho jayega</span>
      </div>
      <div className="tabs">
        {TABS.map(([k, label, cls]) => (
          <button key={k} className={`tab ${cls} ${kind === k ? "on" : ""}`} onClick={() => switchKind(k)}>
            {label}
          </button>
        ))}
      </div>

      {kind === "lab" && (
        <label className="per-toggle">
          <input type="checkbox" checked={f.per} onChange={(e) => set("per", e.target.checked)} />
          <span>Per sqft rate se calculate karna hai (warna direct amount)</span>
        </label>
      )}

      <div className="qa-row">
        {fields.map((fd) => (
          <input
            key={kind + fd.k}
            id={"qa-" + fd.k}
            className="qa-in"
            style={{ flex: fd.w || 1 }}
            type={fd.type}
            step="0.01"
            inputMode={fd.type === "number" ? "decimal" : "text"}
            placeholder={fd.ph}
            value={f[fd.k]}
            onChange={(e) => set(fd.k, e.target.value)}
            onKeyDown={onKey}
          />
        ))}
        <div className="qa-amt">₹{inr(preview)}</div>
        <button className="qa-add" onClick={submit} disabled={!(preview > 0)}>
          Add ↵
        </button>
      </div>
    </div>
  );
}

/* ───────────── Simple Quotation (Description + Sqft × Rate) ───────────── */
const emptySimple = () => ({ id: uid(), desc: "", sqft: "", rate: "" });

function SimpleEditor({ rows, setRows }) {
  const upd = (id, k, v) => setRows((p) => p.map((r) => (r.id === id ? { ...r, [k]: v } : r)));
  const rm = (id) => setRows((p) => (p.length > 1 ? p.filter((r) => r.id !== id) : [emptySimple()]));
  const addRow = () => {
    const r = emptySimple();
    setRows((p) => [...p, r]);
    setTimeout(() => document.getElementById("sd-" + r.id)?.focus(), 30);
  };
  return (
    <div className="card tbl">
      <div className="tbl-h">
        <h2>Simple Quotation</h2>
        <span className="hint">Description likho, Sqft aur Rate daalo — Amount apne aap aayega</span>
      </div>
      <div className="sec">
        <div className="thead s-grid">
          <div>#</div>
          <div>Description</div>
          <div style={{ textAlign: "center" }}>Sqft</div>
          <div style={{ textAlign: "center" }}>Rate / Sqft</div>
          <div style={{ textAlign: "right" }}>Amount</div>
          <div />
        </div>
        {rows.map((r, i) => (
          <div className="trow s-grid" key={r.id}>
            <div className="sno">{i + 1}</div>
            <textarea
              id={"sd-" + r.id}
              className="cell s-desc"
              rows={3}
              placeholder={"e.g. Spider fitting with Ozone with toughened Glass including Fitting\n(Enter dabake nayi line — accessories list bhi yahin likh sakte ho)"}
              value={r.desc}
              onChange={(e) => upd(r.id, "desc", e.target.value)}
            />
            <input className="cell s-num" type="number" step="0.01" inputMode="decimal" placeholder="Sqft" value={r.sqft} onChange={(e) => upd(r.id, "sqft", e.target.value)} />
            <input className="cell s-num" type="number" step="0.01" inputMode="decimal" placeholder="Rate" value={r.rate} onChange={(e) => upd(r.id, "rate", e.target.value)} />
            <div className="amt">₹{inr(simpleAmount(r))}</div>
            <button className="x" onClick={() => rm(r.id)} title="Delete">×</button>
          </div>
        ))}
      </div>
      <button className="s-add" onClick={addRow}>+ Add Row</button>
    </div>
  );
}

/* ───────────── Simple Bill (Simple Quotation jaisa + beech me Hardware / Material) ───────────── */
const emptyWork = () => ({ id: uid(), type: "work", desc: "", sqft: "", rate: "" });
const emptyMat = () => ({ id: uid(), type: "mat", desc: "", qty: "", rate: "" });

function SimpleBillEditor({ rows, setRows }) {
  const upd = (id, k, v) => setRows((p) => p.map((r) => (r.id === id ? { ...r, [k]: v } : r)));
  const rm = (id) => setRows((p) => (p.length > 1 ? p.filter((r) => r.id !== id) : [emptyWork()]));
  const focus = (r) => setTimeout(() => document.getElementById("sb-" + r.id)?.focus(), 30);
  const addEnd = (r) => {
    setRows((p) => [...p, r]);
    focus(r);
  };
  // is row ke theek neeche material jodo (pehle se lage materials ke baad)
  const addMatUnder = (id) => {
    const r = emptyMat();
    setRows((p) => {
      let at = p.findIndex((x) => x.id === id) + 1;
      while (at < p.length && p[at].type === "mat") at++;
      return [...p.slice(0, at), r, ...p.slice(at)];
    });
    focus(r);
  };
  const num = (r, k, ph) => (
    <input className="cell s-num" type="number" step="0.01" inputMode="decimal" placeholder={ph} value={r[k]} onChange={(e) => upd(r.id, k, e.target.value)} />
  );
  return (
    <div className="card tbl">
      <div className="tbl-h">
        <h2>Simple Bill</h2>
        <span className="hint">Kaam: Sqft × Rate — Material: Qty × Rate (rate khaali bhi chhod sakte ho)</span>
      </div>
      <div className="sec">
        <div className="thead s-grid">
          <div>#</div>
          <div>Description</div>
          <div style={{ textAlign: "center" }}>Sqft / Qty</div>
          <div style={{ textAlign: "center" }}>Rate</div>
          <div style={{ textAlign: "right" }}>Amount</div>
          <div />
        </div>
        {rows.map((r, i) =>
          r.type === "mat" ? (
            <div className="trow s-grid s-mat" key={r.id}>
              <div className="sno">{i + 1}</div>
              <input
                id={"sb-" + r.id}
                className="cell s-line"
                placeholder="Hardware / Material  (e.g. Patch Fitting, Door Handle)"
                value={r.desc}
                onChange={(e) => upd(r.id, "desc", e.target.value)}
              />
              <input className="cell s-num" type="text" placeholder="Qty" value={r.qty} onChange={(e) => upd(r.id, "qty", e.target.value)} />
              {num(r, "rate", "Rate / pc")}
              <div className="amt">{sbAmount(r) > 0 ? `₹${inr(sbAmount(r))}` : "—"}</div>
              <button className="x" onClick={() => rm(r.id)} title="Delete">×</button>
            </div>
          ) : (
            <div className="trow s-grid" key={r.id}>
              <div className="sno">{i + 1}</div>
              <div>
                <textarea
                  id={"sb-" + r.id}
                  className="cell s-desc"
                  rows={3}
                  placeholder="e.g. 12mm Toughened Glass Partition including Fitting"
                  value={r.desc}
                  onChange={(e) => upd(r.id, "desc", e.target.value)}
                />
                <button className="s-under" onClick={() => addMatUnder(r.id)}>+ Iske neeche material</button>
              </div>
              {num(r, "sqft", "Sqft")}
              {num(r, "rate", "Rate / sqft")}
              <div className="amt">₹{inr(sbAmount(r))}</div>
              <button className="x" onClick={() => rm(r.id)} title="Delete">×</button>
            </div>
          )
        )}
      </div>
      <div className="s-btns">
        <button className="s-add" onClick={() => addEnd(emptyWork())}>+ Add Row</button>
        <button className="s-add" onClick={() => addEnd(emptyMat())}>+ Add Material / Hardware</button>
      </div>
    </div>
  );
}

/* ───────────── Table pieces ───────────── */
function Cell({ item, k, type = "text", ph, onChange, align }) {
  return (
    <input
      className="cell"
      style={{ textAlign: align || (type === "number" ? "center" : "left") }}
      type={type}
      step="0.01"
      placeholder={ph}
      value={item[k] ?? ""}
      onChange={(e) => onChange({ ...item, [k]: e.target.value })}
    />
  );
}

const CFG = (it) => {
  if (it.kind === "glass") return { head: ["Size", "Qty", "Sqft"], cells: [["desc", "text"], ["qty", "number"], ["sqft", "number"]] };
  if (it.kind === "polish") return { head: ["Description", "Sqft", "Rate"], cells: [["desc", "text"], ["sqft", "number"], ["rate", "number"]] };
  if (it.kind === "hw" || it.kind === "cut") return { head: ["Description", "Qty", "Rate"], cells: [["desc", "text"], ["qty", "number"], ["rate", "number"]] };
  if (it.kind === "lab" && it.per) return { head: ["Description", "Sqft", "Rate"], cells: [["desc", "text"], ["sqft", "number"], ["rate", "number"]] };
  if (it.kind === "lab") return { head: ["Description", "Amount"], cells: [["desc", "text"], ["amt", "number"]] };
  return { head: ["Description", "Amount"], cells: [["desc", "text"], ["amt", "number"]] };
};

function Row({ it, sno, onChange, onRemove, hideAmount }) {
  const cfg = CFG(it);
  const cols = cfg.cells.length;
  const isAmtOnly = cols === 2 && cfg.cells[1][0] === "amt";
  return (
    <div className="trow" style={{ gridTemplateColumns: `44px 1fr repeat(${cols - 1}, 110px) ${isAmtOnly ? "" : "120px"} 36px` }}>
      <div className="sno">{sno}</div>
      {cfg.cells.map(([k, t], i) => (
        <Cell key={k} item={it} k={k} type={t} onChange={onChange} ph={i === 0 ? "Description" : ""} />
      ))}
      {!isAmtOnly && <div className="amt">₹{inr(amountOf(it))}</div>}
      <button className="x" onClick={onRemove} title="Delete">×</button>
    </div>
  );
}

function THead({ labels, amountCol = true }) {
  const cols = labels.length;
  return (
    <div className="thead" style={{ gridTemplateColumns: `44px 1fr repeat(${cols - 1}, 110px) ${amountCol ? "120px" : ""} 36px` }}>
      <div>#</div>
      {labels.map((l, i) => (
        <div key={l} style={{ textAlign: i === 0 ? "left" : "center" }}>{l}</div>
      ))}
      {amountCol && <div style={{ textAlign: "right" }}>Amount</div>}
      <div />
    </div>
  );
}

/* ───────────── App ───────────── */
export default function App() {
  const saved = useMemo(load, []);
  const [mode, setMode] = useState(saved?.mode || "quotation");
  const [site, setSite] = useState(saved?.site || "");
  const [ref, setRef] = useState(saved?.ref || "");
  const [date, setDate] = useState(saved?.date || today());
  const [notesBy, setNotesBy] = useState(
    typeof saved?.notes === "object" && saved.notes ? { simple: "", sbill: "", ...saved.notes } : { quotation: "", simple: "", bill: "", sbill: "" }
  );
  const [items, setItems] = useState(saved?.items || []);
  const [simple, setSimple] = useState(
    Array.isArray(saved?.simple) && saved.simple.length ? saved.simple : [emptySimple()]
  );
  const [sbill, setSbill] = useState(
    Array.isArray(saved?.sbill) && saved.sbill.length ? saved.sbill : [emptyWork()]
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify({ mode, site, ref, date, notes: notesBy, items, simple, sbill }));
    } catch (e) {}
  }, [mode, site, ref, date, notesBy, items, simple, sbill]);

  const add = (it) => setItems((p) => [...p, it]);
  const upd = (nit) => setItems((p) => p.map((i) => (i.id === nit.id ? nit : i)));
  const rm = (id) => setItems((p) => p.filter((i) => i.id !== id));
  const isSimple = mode === "simple";
  const isSBill = mode === "sbill";
  const sbillFilled = sbill.filter((r) => String(r.desc).trim() || sbAmount(r) > 0);
  const simpleFilled = simple.filter((r) => simpleAmount(r) > 0);
  const clearAll = () => {
    if (isSBill) {
      if (window.confirm("Simple Bill ki saari rows hata dein? (Site/Reference bhi clear hoga)")) {
        setSbill([emptyWork()]);
        setSite("");
        setRef("");
        setNotesBy((p) => ({ ...p, sbill: "" }));
        setDate(today());
      }
      return;
    }
    if (isSimple) {
      if (window.confirm("Simple Quotation ki saari rows hata dein? (Site/Reference bhi clear hoga)")) {
        setSimple([emptySimple()]);
        setSite("");
        setRef("");
        setNotesBy((p) => ({ ...p, simple: "" }));
        setDate(today());
      }
      return;
    }
    if (items.length === 0 || window.confirm("Saari entries hata dein? (Site/Reference bhi clear hoga)")) {
      setItems([]);
      setSite("");
      setRef("");
      setNotesBy((p) => ({ ...p, quotation: "", bill: "" }));
      setDate(today());
    }
  };
  // glass group header se pure group ka naam / rate ek saath badalna
  const updGroup = (g, patch) => {
    const ids = new Set(g.items.map((i) => i.id));
    setItems((p) => p.map((i) => (ids.has(i.id) ? { ...i, ...patch } : i)));
  };

  const total = isSBill ? sbTotal(sbill) : isSimple ? simpleTotal(simple) : sumOf(items);
  const isQ = mode !== "bill" && !isSBill;
  const count = isSBill ? sbillFilled.length : isSimple ? simpleFilled.length : items.length;
  let sno = 0;

  const download = async () => {
    setBusy(true);
    try {
      const { buildPDF } = await import("./pdf.js");
      const { doc, fname } = buildPDF({ mode, site, ref, date, items, simple: simpleFilled, sbill: sbillFilled, notes: notesBy[mode] });
      doc.save(fname);
    } catch (e) {
      console.error(e);
      alert("PDF banane me error aaya: " + e.message);
    }
    setBusy(false);
  };

  const section = (kind) => {
    const list = items.filter((i) => i.kind === kind);
    if (!list.length) return null;
    const sub = sumOf(list);

    if (kind === "glass") {
      return (
        <div className="sec" key={kind}>
          <div className="sec-h"><span>{KIND_LABEL[kind]}</span><b>₹{inr(sub)}</b></div>
          {glassGroups(list).map((g) => (
            <div className="grp" key={g.items[0].id}>
              <div className="grp-h">
                <input
                  className="grp-name"
                  value={g.items[0].name || ""}
                  onChange={(e) => updGroup(g, { name: e.target.value })}
                />
                <span className="at">@ ₹</span>
                <input
                  className="grp-rate"
                  type="number"
                  step="0.01"
                  value={g.items[0].rate}
                  onChange={(e) => updGroup(g, { rate: e.target.value })}
                />
                <span className="at">/ sqft</span>
                <span className="grp-sub">
                  {g.items.reduce((s, i) => s + n(i.sqft), 0).toFixed(2)} sqft · ₹{inr(sumOf(g.items))}
                </span>
              </div>
              <THead labels={["Size", "Qty", "Sqft"]} />
              {g.items.map((it) => (
                <Row key={it.id} it={it} sno={++sno} onChange={upd} onRemove={() => rm(it.id)} />
              ))}
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="sec" key={kind}>
        <div className="sec-h"><span>{KIND_LABEL[kind]}</span><b>₹{inr(sub)}</b></div>
        {kind === "lab" || kind === "tran" ? null : <THead labels={CFG(list[0]).head} />}
        {list.map((it) => (
          <Row key={it.id} it={it} sno={++sno} onChange={upd} onRemove={() => rm(it.id)} />
        ))}
      </div>
    );
  };

  return (
    <div className="pg">
      <div className="wrap">
        <div className="app-hdr">
          <img src={LOGO} alt="The Glass Art" className="hdr-logo" />
          <div className="hdr-div" />
          <div className="hdr-info">
            <h1>{isQ ? "Quotation" : "Bill"} System</h1>
            <p>Complete Glass Solution — Bhopal</p>
          </div>
          <div className="seg">
            <button className={mode === "quotation" ? "on" : ""} onClick={() => setMode("quotation")}>Quotation</button>
            <button className={isSimple ? "on" : ""} onClick={() => setMode("simple")}>Simple Quote</button>
            <button className={mode === "bill" ? "on" : ""} onClick={() => setMode("bill")}>Bill</button>
            <button className={isSBill ? "on" : ""} onClick={() => setMode("sbill")}>Simple Bill</button>
          </div>
        </div>

        <div className="card info">
          <div className="fld"><label>Site Name</label><input value={site} onChange={(e) => setSite(e.target.value)} placeholder="Enter Site Name" /></div>
          <div className="fld"><label>Reference Name</label><input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Enter Reference Name" /></div>
          <div className="fld"><label>Date</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        </div>

        {isSBill ? (
          <SimpleBillEditor rows={sbill} setRows={setSbill} />
        ) : isSimple ? (
          <SimpleEditor rows={simple} setRows={setSimple} />
        ) : (
        <>
        <QuickAdd onAdd={add} />

        <div className="card tbl">
          <div className="tbl-h">
            <h2>{isQ ? "Quotation" : "Bill"} Items</h2>
            <span className="cnt">{items.length} items</span>
          </div>
          {items.length === 0 && <div className="empty">Abhi koi item nahi. Upar se glass / polish / hardware add karo — table yahin banta jayega.</div>}
          {ORDER.map(section)}
        </div>
        </>
        )}

        <div className="card notes">
          <label>{isQ ? "Quotation" : "Bill"} Notes — Advance / Terms (optional)</label>
          <textarea
            rows={3}
            value={notesBy[mode]}
            onChange={(e) => setNotesBy((p) => ({ ...p, [mode]: e.target.value }))}
            placeholder="Khaali chhodoge to PDF me kuch nahi aayega. Jo likhoge wahi aayega, e.g. 50% advance, balance on completion"
          />
        </div>

        <div className="grand">
          <div>
            <div className="g-label">{isQ ? "Final Amount" : "Grand Total"}</div>
            <div className="g-sub">{count} items</div>
          </div>
          <div className="g-amt">₹{inr(total)}</div>
        </div>

        <div className="actions">
          <button className="pdf-btn" onClick={download} disabled={busy || count === 0 || (isSBill && !(total > 0))}>
            {busy ? "Ban raha hai..." : `Download ${isQ ? "Quotation" : "Bill"} PDF`}
          </button>
          <button className="clr-btn" onClick={clearAll}>Clear All</button>
        </div>
      </div>
    </div>
  );
}
