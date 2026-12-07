"use strict";
(async () => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const pct = (v, d = 1) => v == null ? "—" : (v > 0 ? "+" : "") + (100 * v).toFixed(d) + "%";
  const share = (v) => v == null ? "—" : Math.round(100 * v) + "%";
  const when = (s) => new Date(s).toLocaleString("en-US", {weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/New_York"}) + " ET";
  const day = (s) => new Date(s).toLocaleString("en-US", {month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York"}) + " ET";
  const list = (xs) => xs && xs.length ? `<ul>${xs.map(x => `<li>${x}</li>`).join("")}</ul>` : "";
  try {
    const res = await fetch("newsdesk-data.json", {cache: "no-store"});
    if (!res.ok) throw new Error("The digest could not be loaded");
    const d = await res.json();
    const a = d.analyzed || [];
    const count = (f) => a.filter(f).length;
    $("nd-status").textContent = `Updated ${new Date(d.generated).toLocaleString("en-US", {month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York"})} ET · last ${d.hours} hours`;
    $("nd-kpis").innerHTML = [[a.length, "Analyzed"], [count(s => s.verdict === "good"), "Good"],
      [count(s => s.verdict === "bad" || s.verdict === "dilutive"), "Bad or dilutive"], [d.other_count, "Other stories"]]
      .map(([v, l]) => `<div class="stat"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("");

    const card = (s) => {
      const m = s.move;
      const f = s.found || {};
      const up = (v) => `<span class="${v >= 0 ? "nd-up" : "nd-down"}">${pct(v)}</span>`;
      const mv = (f.price ? `$${f.price.toFixed(2)} when found (${esc(when(f.price_at))})`
          + (f.now ? ` → $${f.now.toFixed(2)} now ${up(f.pct)}` : "")
          : "when found: n/a")
        + (m ? ` · ${up(m.pct)} since the news came out` : "");
      const hw = s.headwinds.map(h => `<b>${esc(h.type.replace(/_/g, " "))}:</b> ${esc(h.reason)}`).concat(s.checked_headwinds.map(esc));
      return `<article class="nd-card v-${esc(s.verdict)}">
        <div class="nd-top"><b>${esc(s.symbol)}</b><span class="co">${esc(s.company)}</span><span class="nd-pill">${esc(s.verdict)} ${s.magnitude}/5</span></div>
        <p class="nd-meta"><span>${esc(when(s.published))}</span><span>${esc(s.category.replace(/_/g, " "))}</span>${s.new_information ? "" : "<span><i>not new information</i></span>"}</p>
        <p class="nd-head">${esc(s.headline)}</p>
        <p class="sum">${esc(s.summary)}</p>
        <p class="nd-meta"><span><b>Size:</b> ${esc(s.size)}</span></p>
        ${s.red_flags.length ? `<p class="nd-flags">⚑ ${esc(s.red_flags.join(", "))}</p>` : ""}
        ${s.hard_numbers.length ? `<details><summary>The numbers</summary>${list(s.hard_numbers.map(esc))}</details>` : ""}
        ${hw.length ? `<details><summary>Why it might not go up${s.raise_risk ? ` · raise risk ${esc(s.raise_risk)}` : ""}</summary>${list(hw)}</details>` : ""}
        ${s.check_next.length ? `<details><summary>Check next</summary>${list(s.check_next.map(esc))}</details>` : ""}
        <p class="nd-meta"><span><b>Price:</b> ${mv}</span><span class="nd-links">${s.links.map(l => `<a href="${esc(l.url)}" rel="noopener">${esc(l.label)}</a>`).join(" · ")}</span></p>
      </article>`;
    };
    const kinds = ["all", "good", "bad", "dilutive", "mixed", "neutral"];
    let pick = "all";
    const draw = () => {
      const shown = a.filter(s => pick === "all" || s.verdict === pick);
      $("nd-cards").innerHTML = shown.length ? shown.map(card).join("") : `<p class="note">No stories here in this window.</p>`;
      $("nd-filters").innerHTML = kinds.map(k => `<button data-k="${k}" aria-pressed="${k === pick}">${k} (${k === "all" ? a.length : count(s => s.verdict === k)})</button>`).join("");
    };
    $("nd-filters").addEventListener("click", (e) => { const k = e.target.dataset.k; if (k) { pick = k; draw(); } });
    draw();

    const tr = (d.tracker && d.tracker.rows) || [];
    $("nd-tracker-note").textContent = d.tracker ? `Prices as of ${new Date(d.tracker.generated).toLocaleString("en-US", {month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York"})} ET` : "";
    $("nd-tracker").querySelector("tbody").innerHTML = tr.length ? tr.map(r => `<tr><td><b>${esc(r.symbol)}</b></td>`
      + `<td>${esc(day(r.found))}</td><td class="num">${r.price_found ? "$" + r.price_found.toFixed(2) : "—"}</td>`
      + `<td class="num">${r.price_now ? "$" + r.price_now.toFixed(2) : "—"}</td>`
      + `<td class="num">${r.pct == null ? "—" : `<span class="${r.pct >= 0 ? "nd-up" : "nd-down"}">${pct(r.pct)}</span>`}</td>`
      + `<td><span class="nd-pill v-${esc(r.verdict)}">${esc(r.label)}</span></td><td class="nd-news">${esc(r.headline)}</td></tr>`).join("")
      : `<tr><td colspan="7" class="note">No stories yet.</td></tr>`;

    const sc = d.scorecard || [];
    $("nd-score").querySelector("tbody").innerHTML = sc.length ? sc.map(r => `<tr><td>${esc(r.verdict)}</td><td>${esc(r.magnitude)}</td>`
      + `<td class="num">${r.horizon}d</td><td class="num">${r.n}</td><td class="num">${pct(r.mean_vs_iwm)}</td>`
      + `<td class="num">${pct(r.median_vs_iwm)}</td><td class="num">${share(r.beat_iwm)}</td></tr>`).join("")
      : `<tr><td colspan="7" class="note">No settled outcomes yet. The first stories settle after one session.</td></tr>`;
    $("nd-hw").querySelector("tbody").innerHTML = (d.headwind_scorecard || []).map(h => `<tr><td>${esc(h.headwind)}</td>`
      + `<td class="num">${h.n_yes}</td><td class="num">${pct(h.mean_yes)}</td><td class="num">${share(h.fell_yes)}</td>`
      + `<td class="num">${h.n_no}</td><td class="num">${pct(h.mean_no)}</td></tr>`).join("");
    const o = d.others || [];
    $("nd-other").querySelector("tbody").innerHTML = o.length ? o.map(r => `<tr><td><b>${esc(r.symbol)}</b></td><td>${esc(r.category.replace(/_/g, " "))}</td>`
      + `<td class="num">${r.priority}</td><td>${esc(r.status)}</td></tr>`).join("") : `<tr><td colspan="4" class="note">None.</td></tr>`;
  } catch (err) {
    $("nd-status").textContent = err.message;
  }
})();
