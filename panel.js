// Property panel: the same detail as the dashboard's drawer on the home PC, read from d/<id>.json.
// Left: figures, strategies, evidence. Right: photo gallery (arrows, swipe, keyboard).
const DET = {}, LOADING = {}, GAL = {};
const pct = (n, d = 1) => n == null ? "—" : (+n).toFixed(d) + "%";
const TYPE = {F: "Flat", T: "Terraced", S: "Semi", D: "Detached", O: "Other"};
const fileOf = id => "d/" + id.replace(/[^A-Za-z0-9_-]/g, "-") + ".json";
const brow = (label, v, cls = "") => `<tr class="${cls}"><td>${label}</td><td>${v}</td></tr>`;
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s;

const FOLD = 5;
function folded(head, rowsHtml, n, what) {
  if (!n) return "";
  const btn = n > FOLD ? `<button class="foldb" data-fold data-label="Show all ${n} ${what} ▾">Show all ${n} ${what} ▾</button>` : "";
  return `<div class="fold"><table class="mini">${head}<tbody>${rowsHtml}</tbody></table>${btn}</div>`;
}
const fr = i => i >= FOLD ? ' class="fx"' : "";

function loadDet(id) {
  if (DET[id] || LOADING[id]) return;
  LOADING[id] = true;
  fetch(fileOf(id) + "?" + (window.DATA_VERSION || "")).then(r => r.ok ? r.json() : Promise.reject(r.status))
    .then(d => { DET[id] = d; }).catch(() => { DET[id] = {error: true}; })
    .finally(() => { LOADING[id] = false; render(); });
}

function taxLabel(a, kind) {
  if (a.stamp_duty && a.stamp_duty.buyer_type === "company") return "After corporation tax (19–25%), kept in the company";
  const r = a.assumptions.income_tax_rate;
  return kind === "flip" ? `After income tax ${r}% + National Insurance (taxed as trading)` : `After income tax ${r}% (mortgage interest gets a 20% credit only)`;
}

function gallery(d, det) {
  const imgs = (det && det.images && det.images.length) ? det.images : (d.image ? [d.image] : []);
  if (!imgs.length) return '<div class="gal empty-gal">No photos</div>';
  const i = Math.min(GAL[d.id] || 0, imgs.length - 1);
  const pre = imgs[(i + 1) % imgs.length];
  return `<div class="gal" data-gal="${esc(d.id)}" data-n="${imgs.length}">
    <img class="gimg" src="${esc(imgs[i])}" alt="Photo ${i + 1} of ${imgs.length}" referrerpolicy="no-referrer" draggable="false">
    ${imgs.length > 1 ? `<button class="gnav prev" data-gstep="-1" aria-label="Previous photo">‹</button><button class="gnav next" data-gstep="1" aria-label="Next photo">›</button>` : ""}
    <span class="gcount">${i + 1} / ${imgs.length}</span>
    <link rel="prefetch" href="${esc(pre)}">
  </div>
  ${imgs.length > 1 ? `<div class="gthumbs">${imgs.map((u, j) => `<img src="${esc(u)}" loading="lazy" referrerpolicy="no-referrer" class="${j === i ? "on" : ""}" data-gto="${j}" alt="">`).join("")}</div>` : ""}`;
}

function stepGallery(id, step, to) {
  const det = DET[id], d = data.deals.find(x => x.id === id);
  const n = (det && det.images && det.images.length) || (d && d.image ? 1 : 0);
  if (!n) return;
  GAL[id] = to != null ? to : ((GAL[id] || 0) + step + n) % n;
  // swap the image in place (no full re-render, so the page doesn't jump)
  const box = document.querySelector(`.gal[data-gal="${CSS.escape(id)}"]`);
  const imgs = det && det.images && det.images.length ? det.images : [d.image];
  if (box) {
    box.querySelector(".gimg").src = imgs[GAL[id]];
    box.querySelector(".gcount").textContent = `${GAL[id] + 1} / ${n}`;
    box.parentNode.querySelectorAll(".gthumbs img").forEach((t, j) => { t.classList.toggle("on", j === GAL[id]); if (j === GAL[id]) t.scrollIntoView({block: "nearest", inline: "center", behavior: "smooth"}); });
  }
}

// "Deep check: listing, street & agent": each phrase the analysis understood, what it means, and what it changed in the numbers
function readBox(r) {
  if (!r || !r.length) return "";
  const tone = k => ["construction", "street_build", "cash_only", "spray_foam", "subsidence", "resale_restriction", "flying_freehold", "distressed", "no_epc", "type_check", "two_flats", "flood_zone3", "listed", "photo_skip", "photo_build", "overpriced"].includes(k) ? "bad"
                  : ["street", "agent", "probate", "flips", "competing", "rent_evidence", "no_size", "cash_pref", "as_seen", "shared_drive", "beds_check", "few_photos", "flood_zone2", "conservation", "photo_caution"].includes(k) ? "warn"
                  : ["motivated", "photo_ok"].includes(k) ? "good" : "";
  return `<div class="rbox"><h4>Deep check: listing, street &amp; agent</h4>${r.map(x => `<div class="ritem ${tone(x.key)}">
      <div class="rt">${esc(x.title)}</div>${x.quote ? `<div class="rq">“${esc(x.quote)}”</div>` : ""}
      <div class="rm">${esc(x.meaning)}</div>${x.effect ? `<div class="re">→ ${esc(x.effect)}</div>` : ""}</div>`).join("")}</div>`;
}

function tenureBox(t, d) {
  if (!t) return "";
  const type = t.type ? cap(t.type) : "Not stated";
  const warn = !t.type || t.type === "LEASEHOLD";
  const lease = t.lease_years ? `${t.lease_years} years left` : t.type === "LEASEHOLD" ? "lease length not stated" : "";
  return `<div class="ten ${warn ? "warn" : "ok"}">
    <div><span>Tenure</span><b>${esc(type)}</b>${lease ? `<em>${esc(lease)}</em>` : ""}</div>
    ${t.ground_rent ? `<div><span>Ground rent</span><b>${gbp(t.ground_rent)}/yr</b></div>` : ""}
    ${t.service_charge ? `<div><span>Service charge</span><b>${gbp(t.service_charge)}/yr</b></div>` : ""}
    <div class="tnote">${t.comps ? esc(cap(t.comps)) + ". " : ""}${t.effects && t.effects.length ? "Effect on the numbers: " + t.effects.map(esc).join("; ") + "." : t.type ? "No adjustment needed." : ""}</div>
  </div>`;
}

function breakdown(a, which) {
  const v = a.valuation || {}, b = a.btl || {}, f = a.flip || {}, m = a.bmv || {}, h = a.hmo || {}, A = a.assumptions || {};
  if (which === "btl") return `<table class="break">
    ${brow("Purchase price", gbp(b.price))}
    ${brow(`Rent (${esc(a.rent.source)})`, gbp(b.rent) + " pcm")}
    ${brow(`Mortgage interest (${A.ltv}% LTV, ${A.mortgage_rate}%)`, "−" + gbp(b.interest_m))}
    ${brow(`Running costs (mgmt ${A.management_pct}%, voids/maint ${A.voids_maint_pct}%, insurance${b.service_ground_pa ? ", service charge/ground rent " + gbp(b.service_ground_pa) + "/yr" : ""})`, "−" + gbp(b.costs_m))}
    ${brow("Monthly cashflow" + (b.admin_pa ? ` (incl. company admin ${gbp(b.admin_pa)}/yr)` : ""), `<span class="${b.cashflow_m >= 0 ? "pos" : "neg"}">${gbp(b.cashflow_m)}</span>`, "tot")}
    ${brow(taxLabel(a, "let"), `${gbp(b.after_tax_m)} pcm <span class="hint">(tax ${gbp(b.tax_pa)}/yr)</span>`)}
    ${brow("Gross / net yield", pct(b.gross_yield) + " / " + pct(b.net_yield))}
    ${brow(`Stamp duty (${esc(a.stamp_duty.basis)})`, gbp(a.stamp_duty.amount))}
    ${b.refurb ? brow("Refurb before letting (listing says it needs work)", gbp(b.refurb)) : ""}${b.fee ? brow((a.auction_fee && a.auction_fee.kind === "reservation fee" ? "Reservation fee (to the auctioneer, on top of the price)" : "Auction fees"), gbp(b.fee)) : ""}
    ${brow(b.refurb ? "Cash needed (deposit, stamp duty, legal, survey, fees, refurb)" : "Cash needed (deposit, stamp duty, legal, survey, fees)", gbp(b.cash_in))}
    ${brow("Cash-on-cash return", pct(b.coc))}
    ${brow("Lender rent cover (ICR) test", b.icr_pass ? '<span class="pos">Pass</span>' : '<span class="neg">Fail: the lender may cut the loan</span>')}
  </table>${b.note_unmortgageable ? '<p class="hint neg">Score cut: this property probably can\'t get a mortgage.</p>' : ""}`;
  if (which === "bmv") return `<table class="break">
    ${brow("Asking price", gbp(a.price_used))}
    ${brow(v.method === "£/sqft" ? `Estimated value (median £${v.ppsf}/sqft from ${v.comps_used} ${esc((v.comp_type || "").toLowerCase())} sales)`
                               : `Estimated value (${v.comps_used} ${esc((v.comp_type || "").toLowerCase())} sales, bed factor ×${v.bed_factor} ${esc(v.bed_factor_source || "")})`, gbp(m.value))}
    ${brow("Discount to value", m.discount_pct == null ? "—" : `<span class="${m.discount_pct > 0 ? "pos" : "neg"}">${pct(m.discount_pct)} (${gbp(m.discount_gbp)})</span>`, "tot")}
    ${brow("Confidence", esc(v.confidence || "—"))}
  </table>`;
  if (which === "hmo") return h.applicable ? `<table class="break">
    ${brow("Purchase price", gbp(a.price_used))}
    ${brow(`Rooms (${h.existing ? "existing HMO" : h.former ? "former HMO layout" : "beds + 1 reception converted"}) × rent (${esc(h.room_source || "")})`, `${h.rooms} × ${gbp(h.room_rent)} = ${gbp(h.gross_m)} pcm`)}
    ${brow("Bills you pay (energy, water, broadband, council tax)", "−" + gbp(h.bills_m))}
    ${brow(`Management ${A.hmo_management_pct}%, voids ${A.hmo_voids_pct}%, maintenance ${A.hmo_maint_pct}%, licence, insurance`, "−" + gbp(h.running_m))}
    ${brow(`HMO mortgage interest (${A.ltv}% LTV, ${A.hmo_mortgage_rate}%)`, "−" + gbp(h.interest_m))}
    ${brow("Monthly cashflow", `<span class="${h.cashflow_m >= 0 ? "pos" : "neg"}">${gbp(h.cashflow_m)}</span>`, "tot")}
    ${brow(taxLabel(a, "let"), `${gbp(h.after_tax_m)} pcm <span class="hint">(tax ${gbp(h.tax_pa)}/yr)</span>`)}
    ${brow("Set-up (fire safety, doors, furniture)" + (h.former ? ", half for a former HMO" : ""), h.existing ? "already an HMO" : gbp(h.setup))}
    ${h.fee ? brow((a.auction_fee && a.auction_fee.kind === "reservation fee" ? "Reservation fee (to the auctioneer, on top of the price)" : "Auction fees"), gbp(h.fee)) : ""}${brow(`Cash needed (incl. stamp duty ${gbp(a.stamp_duty.amount)})`, gbp(h.cash_in))}
    ${brow("Gross yield · cash-on-cash", pct(h.gross_yield) + " · " + pct(h.coc))}
  </table>${(h.notes || []).length ? `<div class="notes">${h.notes.map(n => `<div>⚑ ${esc(n)}</div>`).join("")}</div>` : ""}`
    : `<p class="hint">${esc(h.reason || "Not suitable for an HMO")}</p>`;
  return f.arv ? `<table class="break">
    ${brow("Purchase price", gbp(a.price_used))}
    ${brow(`Refurb (${esc(f.refurb_level)}, £${f.refurb_rate}/sqft × ${f.sqft} sqft + contingency)`, gbp(f.refurb))}
    ${brow(`Stamp duty ${gbp(a.stamp_duty.amount)} (${esc((a.stamp_duty.basis || "").toLowerCase())}), legal, survey`, gbp(f.buy_costs))}${f.fee ? brow((a.auction_fee && a.auction_fee.kind === "reservation fee" ? "Reservation fee (to the auctioneer, on top of the price)" : "Auction fees"), gbp(f.fee)) : ""}
    ${brow("Bridging interest + fee", gbp(f.finance))}
    ${brow("Total cost in", gbp(f.total_cost))}
    ${brow("Done-up value (75th percentile of comps)", gbp(f.arv))}
    ${brow("Selling costs", "−" + gbp(f.sell_costs))}
    ${brow("Flip profit (before tax)", `<span class="${f.profit >= 0 ? "pos" : "neg"}">${gbp(f.profit)}</span> · ROI ${pct(f.roi)} on ${gbp(f.cash_in)} cash`, "tot")}
    ${brow(taxLabel(a, "flip"), `<b>${gbp(f.profit_after_tax)}</b> <span class="hint">(tax ${gbp(f.tax)})</span>`)}
    ${brow(`BRRR: refinance at ${A.ltv}% of ARV`, gbp(f.brrr_remortgage))}
    ${brow("BRRR: cash left in deal", f.brrr_left_in <= 0 ? `<span class="pos">All out (+${gbp(-f.brrr_left_in)})</span>` : gbp(f.brrr_left_in))}
    ${brow("BRRR: cashflow after refinance", gbp(f.brrr_cashflow_m) + " pcm")}
  </table>` : '<p class="hint">Not enough comparable sales to estimate a done-up value.</p>';
}

function panelHTML(d) {
  const det = DET[d.id];
  if (!det) loadDet(d.id);
  const right = `<div class="pgal">${gallery(d, det)}</div>`;
  if (!det) return `<div class="panel"><div class="pleft"><p class="hint">Loading the full analysis…</p></div>${right}</div>`;
  if (det.error) return `<div class="panel"><div class="pleft">${detailHTML(d, d.b[st.buyer])}<p class="hint">Full analysis not available for this house.</p>
    <a class="go" href="${esc(d.url)}" target="_blank" rel="noopener">Open on ${srcName(d)} ↗</a></div>${right}</div>`;
  const a = det.b[st.buyer], v = a.valuation || {}, b = a.btl || {}, f = a.flip || {}, m = a.bmv || {}, h = a.hmo || {}, ep = det.epc || {}, A = a.assumptions || {};
  const which = (st.dstrat && st.dstrat[d.id]) || a.best;
  const sd = a.stamp_duty || {};
  const tile = (key, title, big, sub) => `<div class="strat ${which === key ? "on" : ""}" data-ds="${key}" data-dsid="${esc(d.id)}"><div class="nm">${title}</div>
    <div class="big"><span class="sc ${cls(a.scores[key])}">${a.scores[key]}</span> ${big}</div><div class="sub">${sub}</div></div>`;
  const comps = (det.comps || []).map((c, i) => `<tr${fr(i)} ${i >= 15 ? 'style="opacity:.55"' : ""}><td>${esc(c.address)}<div class="t2">${esc(c.postcode)}${c.tenure ? " · " + (c.tenure === "L" ? "leasehold" : "freehold") : ""}</div></td><td>${esc(c.date)}</td><td class="n">${c.miles} mi</td><td class="n hide-xs">${c.sqft || "—"}</td><td class="n hide-xs">${gbp(c.price)}</td><td class="n">${gbp(c.adj_price)}</td></tr>`).join("");
  const rc = (det.rent_comps || []).map((c, i) => `<tr${fr(i)}><td>${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.address)}</a>` : esc(c.address)}</td><td class="n">${c.beds ?? ""}</td><td class="n">${c.miles ?? "—"} mi</td><td class="n">${gbp(c.rent)}</td></tr>`).join("");
  const hc = (det.room_comps || []).map((c, i) => `<tr${fr(i)}><td>${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.address)}</a>` : esc(c.address)}</td><td class="n">${c.miles} mi</td><td class="n">${gbp(c.rent)}</td></tr>`).join("");
  const sp = (det.postcode_sales || []).map((x, i) => `<tr${fr(i)}><td>${esc([x.saon, x.paon, x.street].filter(Boolean).join(" "))}</td><td>${esc(x.date)}</td><td>${TYPE[x.ptype] || ""}${x.new_build ? " (new)" : ""}</td><td class="n">${gbp(x.price)}</td></tr>`).join("");
  const ph = det.price_history || [];
  const left = `<div class="pleft">
    <div class="ph-title"><b>${esc(d.title)} · ${gbp(d.price)}</b><div class="hint">${esc(d.address)}${det.postcode ? " · " + esc(det.postcode) : ""}${det.district ? " · " + esc(det.district) : ""}</div></div>
    <div class="kv">
      <div><span>Overall score</span><b>${a.score}${a.bonus ? ` <small class="hint">(+${a.bonus})</small>` : ""}</b></div>
      <div><span>Est. value</span><b>${gbp(v.value)}</b></div>
      <div><span>Rent estimate</span><b>${gbp(a.rent && a.rent.monthly)}</b></div>
      <div><span>Type · sale</span><b class="sm">${esc(det.sub_type || "—")}</b><div class="t2" title="${SALE[saleOf(d)][2]}">${SALE[saleOf(d)][0]}${d.auctioneer && d.auctioneer[0] ? " · " + (d.auctioneer[1] === "via" ? "via " : "") + esc(d.auctioneer[0]) : ""}</div></div>
      <div><span>Size · EPC</span><b class="sm">${ep.sqft ? ep.sqft + " sq ft" : "not stated"}${ep.band ? ` · ${esc(ep.band)}` : ""}</b></div>
      <div><span>On market</span><b class="sm">${d.days ?? "?"} days</b></div>
      ${sd.amount != null ? `<div class="sd ${sd.buyer_type === "company" ? "co" : sd.first_time_buyer && sd.amount === 0 ? "ftb" : ""}">
        <span>Stamp duty</span><b>${gbp(sd.amount)}</b><span>${esc(sd.basis || "")}${sd.first_time_buyer && sd.saving ? ` · saves ${gbp(sd.saving)} vs normal rates` : ""}</span>
        ${sd.compare ? `<span class="sdc">First-time buyer ${gbp(sd.compare.ftb)} · Individual ${gbp(sd.compare.individual)} · Company ${gbp(sd.compare.company)}</span>` : ""}</div>` : ""}
    </div>
    ${tenureBox(det.tenure, d)}
    ${readBox(det.reading)}
    ${(det.flags || []).length || (det.motivated || []).length || d.cuts ? `<div class="pflags">${(det.flags || []).map(x => `<span class="chip warn">⚑ ${esc(x)}</span>`).join("")}${d.cuts ? cutTag(d.cuts).replace("tag g", "chip amber") : ""}${(det.motivated || []).map(x => `<span class="chip">${esc(x)}</span>`).join("")}</div>` : ""}
    ${d.cuts ? `<table class="break">${cutRows(d.cuts)}</table>` : ""}
    <h4>Strategies</h4>
    <div class="strats">
      ${tile("btl", "Buy-to-let", pct(b.gross_yield), `${gbp(b.cashflow_m)}/mo cashflow`)}
      ${tile("bmv", "Below market", m.discount_pct == null ? "—" : (m.discount_pct > 0 ? "−" : "+") + Math.abs(m.discount_pct).toFixed(0) + "%", `vs ${gbp(m.value)} est.`)}
      ${tile("flip", "Flip / BRRR", f.profit == null ? "—" : gbp(f.profit), f.roi == null ? "" : `ROI ${pct(f.roi)} · ${esc(f.refurb_level || "")} refurb`)}
      ${tile("hmo", "HMO", h.applicable ? gbp(h.cashflow_m) + "<small>/mo</small>" : "—", h.applicable ? `${h.rooms} rooms · ${pct(h.gross_yield)}${h.existing ? " · existing HMO" : h.former ? " · former HMO" : h.article4 ? " · needs planning" : ""}` : "not suitable")}
    </div>
    ${breakdown(a, which)}
    <h4>Maximum offer to hit your targets</h4>
    <div class="offer">
      <div><span>For a ${A.target_yield}% gross yield</span><b>${gbp(b.max_offer)}</b></div>
      <div><span>For ${A.target_bmv}% below value</span><b>${gbp(m.max_offer)}</b></div>
      <div><span>For a ${A.target_flip_roi}% flip ROI</span><b>${gbp(f.max_offer)}</b></div>
      <div><span>For a ${A.target_hmo_yield}% HMO yield</span><b>${gbp(h.max_offer)}</b></div>
    </div>
    ${ph.length > 1 ? `<h4>Price history (seen by Deal Finder)</h4><table class="mini">${ph.map(p => `<tr><td>${esc(p.date)}</td><td class="n">${gbp(p.price)}</td></tr>`).join("")}</table>` : ""}
    ${!det.detail_fetched ? '<p class="hint">Read from the search results only: postcode, size and lease come from the full listing, which the PC fetches for promising houses.</p>' : ""}
    <p class="hint">Change the offer, rent or refurb on the dashboard on the home PC; this page is read-only.</p>
    <a class="go" href="${esc(d.url)}" target="_blank" rel="noopener">Open on ${srcName(d)} ↗</a>
    <button class="soldb" data-sold="${esc(d.id)}">${OWNER ? "Sold – remove for everyone" : "Sold? Hide on this device"}</button>
    ${mapBlock(d, det)}
  </div>`;
  const ev = `<div class="pev">
    <h4>Comparable sales (${(det.comps || []).length}${(det.comps || []).length > 15 ? ", nearest 15 used" : ""})</h4>
    ${comps ? `${folded('<thead><tr><th>Address</th><th>Sold</th><th class="n">Dist.</th><th class="n hide-xs">Sq ft</th><th class="n hide-xs">Price</th><th class="n">Today*</th></tr></thead>', comps, det.comps.length, "sales")}
      <p class="hint">*grown at ${A.annual_growth}%/yr. Land Registry, open-market, second-hand, same type. ${det.tenure && det.tenure.comps ? esc(cap(det.tenure.comps)) + "." : ""}</p>` : '<p class="hint">No comparable sales found nearby.</p>'}
    ${sp ? `<h4>Sales at this postcode (${det.postcode_sales.length})</h4>${folded('<thead><tr><th>Address</th><th>Date</th><th>Type</th><th class="n">Price</th></tr></thead>', sp, det.postcode_sales.length, "sales")}` : ""}
    <h4>Rent evidence${rc ? ` (${det.rent_comps.length})` : ""}</h4>
    ${rc ? folded('<thead><tr><th>Rental</th><th class="n">Beds</th><th class="n">Dist.</th><th class="n">Rent</th></tr></thead>', rc, det.rent_comps.length, "rentals") : `<p class="hint">${esc(a.rent && a.rent.source)}.</p>`}
    ${h.applicable ? `<h4>Room rent evidence (HMO${hc ? ", " + det.room_comps.length : ""})</h4>${hc ? folded('<thead><tr><th>Room let</th><th class="n">Dist.</th><th class="n">Rent</th></tr></thead>', hc, det.room_comps.length, "room lets") : `<p class="hint">${esc(h.room_source || "")}.</p>`}` : ""}
  </div>`;
  return `<div class="panel">${left}<div class="pgal">${gallery(d, det)}</div>${ev}</div>`;
}

// gallery + strategy tile interactions (delegated, so they survive re-renders)
document.addEventListener("click", e => {
  const g = e.target.closest("[data-gstep]");
  if (g) { e.preventDefault(); e.stopPropagation(); stepGallery(g.closest(".gal").dataset.gal, +g.dataset.gstep); return; }
  const t = e.target.closest("[data-gto]");
  if (t) { e.stopPropagation(); stepGallery(t.closest(".pgal").querySelector(".gal").dataset.gal, 0, +t.dataset.gto); return; }
  const fb = e.target.closest("[data-fold]");
  if (fb) { e.stopPropagation(); const box = fb.closest(".fold"), open = box.classList.toggle("open");
    fb.textContent = open ? "Show fewer ▴" : fb.dataset.label; return; }
  const s = e.target.closest("[data-ds]");
  if (s) { e.stopPropagation(); st.dstrat = Object.assign({}, st.dstrat, {[s.dataset.dsid]: s.dataset.ds}); render(); }
}, true);
let touchX = null, touchY = null;
document.addEventListener("touchstart", e => { if (e.target.closest(".gal")) { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; } }, {passive: true});
document.addEventListener("touchend", e => {
  const box = e.target.closest(".gal");
  if (!box || touchX == null) return;
  const dx = e.changedTouches[0].clientX - touchX, dy = e.changedTouches[0].clientY - touchY;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) stepGallery(box.dataset.gal, dx < 0 ? 1 : -1);
  touchX = null;
});
document.addEventListener("keydown", e => {
  if (!st.open || !["ArrowLeft", "ArrowRight"].includes(e.key) || /input|select|textarea/i.test(document.activeElement.tagName)) return;
  stepGallery(st.open, e.key === "ArrowRight" ? 1 : -1);
});

// ---- area map: the house, its comparable sales, rent evidence and room lets (Leaflet + OpenStreetMap, loaded on first use)
let leafletReady = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (leafletReady) return leafletReady;
  leafletReady = new Promise((ok, fail) => {
    const css = document.createElement("link");
    css.rel = "stylesheet"; css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    css.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="; css.crossOrigin = "";
    document.head.appendChild(css);
    const js = document.createElement("script");
    js.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    js.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="; js.crossOrigin = "";
    js.onload = ok; js.onerror = fail;
    document.head.appendChild(js);
  });
  return leafletReady;
}

function mapBlock(d, det) {
  if (det.lat == null) return "";
  return `<h4>Area map</h4><div class="amap" data-map="${esc(d.id)}"></div>
    <div class="legend"><span><i style="background:#1f6f5c"></i>This house</span><span><i style="background:#3b6fd8"></i>Sold nearby</span>
      <span><i style="background:#e08a1e"></i>Rentals</span>${(det.room_comps || []).length ? '<span><i style="background:#8a4fd0"></i>Room lets</span>' : ""}
      <span><i class="ring"></i>½ mile</span></div>`;
}

function initMaps() {
  const boxes = [...document.querySelectorAll(".amap:not(.ready)")];
  if (!boxes.length) return;
  loadLeaflet().then(() => boxes.forEach(box => {
    const det = DET[box.dataset.map];
    if (!det || box.classList.contains("ready")) return;
    box.classList.add("ready");
    // fill the space beside the photos and evidence on wide screens
    const panel = box.closest(".panel"), ev = panel && panel.querySelector(".pev");
    if (ev && getComputedStyle(panel).gridTemplateColumns.split(" ").length > 1) {
      const room = ev.getBoundingClientRect().bottom - box.getBoundingClientRect().top - 40;
      box.style.height = Math.max(320, Math.min(room, 900)) + "px";
    }
    const map = L.map(box, {scrollWheelZoom: false, attributionControl: true}).setView([det.lat, det.lng], 15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(map);
    const pts = [[det.lat, det.lng]];
    const dot = (lat, lng, color, html, r = 6) => {
      if (lat == null || lng == null) return;
      pts.push([lat, lng]);
      L.circleMarker([lat, lng], {radius: r, color: "#fff", weight: 1.5, fillColor: color, fillOpacity: .9}).bindPopup(html).addTo(map);
    };
    (det.comps || []).slice(0, 15).forEach(c => dot(c.lat, c.lng, "#3b6fd8",
      `<b>${esc(c.address)}</b><br>Sold ${gbp(c.price)} · ${esc(c.date)}<br>Today ≈ ${gbp(c.adj_price)}${c.tenure ? " · " + (c.tenure === "L" ? "leasehold" : "freehold") : ""}`));
    (det.rent_comps || []).forEach(c => dot(c.lat, c.lng, "#e08a1e",
      `<b>${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.address)}</a>` : esc(c.address)}</b><br>${gbp(c.rent)} pcm${c.beds ? " · " + c.beds + " bed" : ""}`));
    (det.room_comps || []).forEach(c => dot(c.lat, c.lng, "#8a4fd0",
      `<b>${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.address)}</a>` : esc(c.address)}</b><br>Room ${gbp(c.rent)} pcm`, 5));
    L.circle([det.lat, det.lng], {radius: 804.7, color: "#1f6f5c", weight: 1, dashArray: "4 4", fill: false, interactive: false}).addTo(map);
    const d = data.deals.find(x => x.id === det.id);
    L.circleMarker([det.lat, det.lng], {radius: 10, color: "#fff", weight: 3, fillColor: "#1f6f5c", fillOpacity: 1})
      .bindPopup(`<b>${esc(d ? d.title : "This house")}</b><br>${esc(d ? d.address : "")}${d ? "<br>" + gbp(d.price) : ""}`).addTo(map);
    if (pts.length > 1) map.fitBounds(pts, {padding: [24, 24], maxZoom: 16});
  })).catch(() => boxes.forEach(b => { b.classList.add("ready"); b.innerHTML = '<p class="hint" style="padding:12px">Map couldn\'t load.</p>'; }));
}
