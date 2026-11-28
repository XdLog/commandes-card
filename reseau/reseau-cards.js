/*
 * Cartes Réseau : switch Netgear Plus et courant porteur devolo, dans le style des Cartes Serveur HA
 * de Marlboro62 (MIT, https://github.com/Marlboro62/serveur-ha-card), dont elles reprennent le CSS.
 *
 *   custom:switch-netgear-card : switch Netgear « Plus » (GS105E, GS108E, GS308E…) via l'intégration HACS
 *                                Netgear Plus : ports en façade, vitesse de lien, débits, trafic, redémarrage.
 *   custom:cpl-devolo-card     : adaptateurs devolo (intégration devolo Home Network) : débits du courant
 *                                porteur entre adaptateurs, LED, identification, appairage, redémarrage.
 *
 * Aucune dépendance. Les entités sont trouvées seules ; tout ce qui manque est masqué.
 */
(() => {
const VERSION = "0.1.0";

/* ------------------------------------------------------------------ communs */

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (v, d = 0) => Number(v).toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
const DEAD = new Set(["unavailable", "unknown", "", undefined, null]);
const themeClass = (theme, hass) => {
  const light = hass?.themes?.darkMode === false;
  if (theme === "ha") return `th-ha${light ? " light" : ""}`;
  if (theme === "auto") return `th-v2${light ? " light" : ""}`;
  return "th-v2";
};
const zoomOf = (c) => {
  const v = Number(c?.text_size);
  return Number.isFinite(v) && v > 0 && v !== 100 ? `zoom:${Math.min(200, Math.max(70, v)) / 100}` : "";
};
/** Débit lisible : Mbit/s, ou kbit/s sous 1 Mbit/s. */
const mbit = (v) => (v === null ? ["—", ""] : v < 1 ? [fmt(v * 1000, 0), "kbit/s"] : [fmt(v, v < 10 ? 1 : 0), "Mbit/s"]);
/** Volume lisible depuis des Mo. */
const mo = (v) => (v === null ? "—" : v >= 1e6 ? `${fmt(v / 1e6, 2)} To` : v >= 1000 ? `${fmt(v / 1000, v >= 1e4 ? 0 : 1)} Go` : `${fmt(v, v < 10 ? 1 : 0)} Mo`);
const slug = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

const STYLE = `<style>
:host {
  --med-bg: #1a2434; --med-surface: #212d40; --med-line: #2f3d55;
  --med-text: #e7edf5; --med-muted: #8fa0b8;
  --med-green: #96d21f; --med-blue: #1d93e3;
  --t-red: #ee4a4a; --med-up: #f08a4b; --med-down: #5fcf8a; --med-warn: #f0a33a;
}
ha-card { display: block; background: var(--med-bg); color: var(--med-text); border: 1px solid var(--med-line); padding-bottom: 12px;
  border-radius: 18px; overflow: hidden; font-variant-numeric: tabular-nums; container-type: inline-size; }
ha-card.alert { border-color: var(--t-red); }
header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 18px 8px; flex-wrap: wrap; }
.brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
.brand ha-icon { --mdc-icon-size: 34px; width: 34px; height: 34px; flex: none; }
.title { font-size: 1.15rem; font-weight: 700; letter-spacing: .2px; }
.sub { font-size: .78rem; color: var(--med-muted); }
.leds { display: flex; flex-wrap: wrap; gap: 6px; }
.led { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font-size: .74rem;
  background: var(--med-surface); border: 1px solid var(--med-line); cursor: pointer; }
.led i { width: 8px; height: 8px; border-radius: 50%; background: var(--med-muted); }
.led.ok i { background: var(--med-down); } .led.bad i { background: var(--t-red); } .led.bad { border-color: var(--t-red); }
.led.upd i { background: var(--med-warn); } .led.upd { border-color: color-mix(in srgb, var(--med-warn) 55%, transparent); }
.sec { margin: 12px 12px 0; }
.sec-h { display: flex; align-items: center; gap: 6px; font-size: .86rem; font-weight: 600; margin: 0 2px 8px; }
.sec-h ha-icon { --mdc-icon-size: 18px; color: var(--med-accent, var(--med-blue)); }
.sec-h small { font-weight: 500; color: var(--med-muted); font-size: .76rem; margin-left: 4px; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; }
.g { padding: 10px 12px; border-radius: 12px; border: 1px solid var(--med-line); background: var(--med-surface); cursor: pointer; min-width: 0; }
.gt { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: .82rem; }
.gt span { display: inline-flex; align-items: center; gap: 6px; color: var(--med-muted); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gt ha-icon { --mdc-icon-size: 18px; color: var(--med-muted); }
.gt b { font-size: 1.15rem; white-space: nowrap; flex: none; }
.gt small { font-size: .74rem; font-weight: 500; color: var(--med-muted); margin-left: 3px; }
.bar { position: relative; height: 8px; border-radius: 6px; background: var(--med-line); margin: 8px 0 2px; overflow: hidden; }
.bar i { display: block; height: 100%; border-radius: 6px; background: var(--med-accent, var(--med-blue)); }
.in .bar i { background: var(--med-down); } .out .bar i { background: var(--med-up); }
.bar.b-ok i { background: linear-gradient(90deg, var(--med-accent, var(--med-blue)), var(--med-green)); }
.bar.b-warn i { background: var(--med-warn); } .bar.b-alert i { background: var(--t-red); }
.gs { font-size: .72rem; color: var(--med-muted); margin-top: 4px; }
.note { font-size: .75rem; color: var(--med-muted); margin-top: 6px; }
.kv { display: flex; justify-content: space-between; gap: 8px; font-size: .78rem; color: var(--med-muted); padding: 2px 0; }
.kv b { color: var(--med-text); font-weight: 600; text-align: right; }
.ok { color: var(--med-down) !important; } .bad { color: var(--t-red) !important; } .warn { color: var(--med-warn) !important; }
/* boutons : un clic arme, un second dans les 5 s confirme */
.btn { all: unset; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; padding: 0 12px; box-sizing: border-box;
  border-radius: 9px; border: 1px solid var(--med-line); color: var(--med-muted); font-size: .76rem; font-weight: 600; }
.btn ha-icon { --mdc-icon-size: 17px; }
.btn:hover { border-color: var(--med-accent, var(--med-blue)); color: var(--med-text); }
.btn:focus-visible { outline: 2px solid var(--med-accent, var(--med-blue)); }
.btn.stop { color: var(--t-red); border-color: color-mix(in srgb, var(--t-red) 40%, transparent); }
.btn.on { color: var(--med-down); border-color: color-mix(in srgb, var(--med-down) 45%, transparent); }
.btn.armed { color: var(--med-warn); border-color: var(--med-warn); background: color-mix(in srgb, var(--med-warn) 18%, transparent); animation: pulse 1s ease-in-out infinite; }
.btn.ico { width: 34px; padding: 0; }
@keyframes pulse { 50% { box-shadow: 0 0 0 3px color-mix(in srgb, var(--med-warn) 30%, transparent); } }
.acts { display: flex; flex-wrap: wrap; gap: 6px; }
.empty { padding: 18px; display: flex; flex-direction: column; gap: 6px; font-size: .9rem; }
.empty span { color: var(--med-muted); }
ha-card.th-ha {
  --med-accent: var(--primary-color, #1d93e3);
  --med-bg: var(--ha-card-background, var(--card-background-color, #fff));
  --med-surface: color-mix(in srgb, var(--primary-text-color, #000) 5%, transparent);
  --med-line: var(--divider-color, rgba(127, 127, 127, .25));
  --med-text: var(--primary-text-color, #1f2937);
  --med-muted: var(--secondary-text-color, #6b7280);
  border-radius: var(--ha-card-border-radius, 12px);
  border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color, #e0e0e0));
}
ha-card.th-ha.light { --med-green: #4c8a0b; --med-up: #c2560f; --med-down: #1d8a4b; --med-warn: #c27a12; }
ha-card.th-v2.light {
  --med-bg: #ffffff; --med-surface: #f2f5f9; --med-line: #dbe2ec;
  --med-text: #1a2434; --med-muted: #5b6b82;
  --med-green: #4c8a0b; --med-blue: #1673b8; --med-up: #c2560f; --med-down: #1d8a4b; --med-warn: #c27a12;
  box-shadow: 0 1px 3px rgba(26, 36, 52, .08);
}
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
</style>`;

/** Socle commun aux deux cartes : abonnement à hass, rendu sur changement, plus d'infos, double appui. */
class Base extends HTMLElement {
  setConfig(config) {
    this._config = { ...this.constructor.DEFAULTS, ...(config || {}) };
    this._sig = null;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    if (!this._clicks) this.shadowRoot.addEventListener("click", (this._clicks = (ev) => this._onClick(ev)));
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() { return 6; }

  _st(id) { return id ? this._hass?.states[id] : undefined; }
  _alive(id) { const s = this._st(id); return !!s && !DEAD.has(s.state); }
  _num(id) { const s = this._st(id); const v = s ? parseFloat(s.state) : NaN; return Number.isFinite(v) ? v : null; }

  _more(id) {
    const e = new Event("hass-more-info", { bubbles: true, composed: true });
    e.detail = { entityId: id };
    this.dispatchEvent(e);
  }

  _run(id) {
    const [domain] = id.split(".");
    if (domain === "button") this._hass.callService("button", "press", { entity_id: id });
    else if (domain === "update") this._hass.callService("update", "install", { entity_id: id });
    else this._hass.callService("homeassistant", "toggle", { entity_id: id });
  }

  _onClick(ev) {
    const t = ev.target;
    const fold = t.closest?.("[data-fold]");
    if (fold) { ev.stopPropagation(); this._fold = this._fold === fold.dataset.fold ? null : fold.dataset.fold; this._redraw(); return; }
    const now = t.closest?.("[data-now]");
    if (now) { ev.stopPropagation(); this._run(now.dataset.now); return; }
    const press = t.closest?.("[data-press]");
    if (press) {
      ev.stopPropagation();
      const id = press.dataset.press;
      if (this._armed === id) { this._armed = null; this._run(id); }
      else {
        this._armed = id;
        clearTimeout(this._armTimer);
        this._armTimer = setTimeout(() => { this._armed = null; this._redraw(); }, 5000);
      }
      this._redraw(); return;
    }
    const el = t.closest?.("[data-entity]");
    if (el?.dataset.entity) this._more(el.dataset.entity);
  }

  _redraw() { this._sig = null; this._render(); }

  /** Bouton à double appui (confirm) ou à appui simple. */
  _btn(id, icon, label, { cls = "", confirm = true, iconOnly = false } = {}) {
    if (!this._alive(id) && !(this._st(id) && this._st(id).state === "unknown")) return "";
    const armed = this._armed === id;
    const attr = confirm ? `data-press="${esc(id)}"` : `data-now="${esc(id)}"`;
    const tip = armed ? `${label} : appuyez encore pour confirmer` : label;
    return `<button class="btn ${cls} ${armed ? "armed" : ""} ${iconOnly && !armed ? "ico" : ""}" ${attr} title="${esc(tip)}" aria-label="${esc(tip)}">`
      + `<ha-icon icon="${esc(armed ? "mdi:check-bold" : icon)}"></ha-icon>${armed ? "<span>Confirmer</span>" : iconOnly ? "" : `<span>${esc(label)}</span>`}</button>`;
  }

  /** Signature des états suivis : la carte n'est redessinée que si l'un d'eux change. */
  _changed(ids, extra = "") {
    const sig = `${this._config.theme}|${this._hass.themes?.darkMode}|${this._armed}|${this._fold}|${extra}|`
      + ids.map((id) => { const s = this._st(id); return s ? `${s.state}|${s.last_updated}` : "-"; }).join("|");
    if (sig === this._sig) return false;
    this._sig = sig;
    return true;
  }

  _paint(cls, header, body) {
    this.shadowRoot.innerHTML = `${STYLE}${this.constructor.STYLE || ""}<ha-card style="${zoomOf(this._config)}" class="${themeClass(this._config.theme, this._hass)} ${cls}">${header}${body}</ha-card>`;
  }

  _header(icon, title, subs, leds) {
    const c = this._config;
    return `<header><div class="brand"><ha-icon icon="${esc(c.icon || icon)}" style="color:${esc(c.icon_color || "var(--med-accent, var(--med-blue))")}"></ha-icon>
      <div><div class="title">${esc(title)}</div>${subs.filter(Boolean).map((s) => `<div class="sub">${esc(s)}</div>`).join("")}</div></div>
      ${leds ? `<div class="leds">${leds}</div>` : ""}</header>`;
  }

  static _sec(icon, title, count, body) {
    return body ? `<div class="sec"><div class="sec-h"><ha-icon icon="${esc(icon)}"></ha-icon>${esc(title)}${count ? `<small>${esc(count)}</small>` : ""}</div>${body}</div>` : "";
  }
}

const THEME_SELECT = { name: "theme", selector: { select: { mode: "dropdown", options: [
  { value: "v2", label: "Style MyElectricalData (bleu nuit)" },
  { value: "auto", label: "Style MyElectricalData, clair ou sombre selon Home Assistant" },
  { value: "ha", label: "Thème Home Assistant" },
] } } };
const TEXT_SIZE = { name: "text_size", selector: { number: { min: 70, max: 200, step: 5, mode: "slider", unit_of_measurement: "%" } } };

/** Éditeur visuel : formulaire Home Assistant ; le schéma peut dépendre de hass (liste des switchs, des ports). */
function makeEditor(schemaOf, labels, defaults) {
  return class extends HTMLElement {
    setConfig(config) { this._config = { ...config }; this._draw(); }
    set hass(hass) { this._hass = hass; this._draw(); }
    _draw() {
      if (!this._hass || !this._config) return;
      if (!this._form) {
        this._form = document.createElement("ha-form");
        this._form.computeLabel = (f) => labels[f.name] || f.name;
        this._form.addEventListener("value-changed", (ev) => {
          const v = { ...ev.detail.value };
          // noms de ports vides : retirés pour garder un YAML court
          if (v.names) { v.names = Object.fromEntries(Object.entries(v.names).filter(([, n]) => String(n || "").trim())); if (!Object.keys(v.names).length) delete v.names; }
          this._config = v;
          this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: v }, bubbles: true, composed: true }));
        });
        this.appendChild(this._form);
      }
      this._form.hass = this._hass;
      const schema = schemaOf(this._hass, this._config);
      const key = JSON.stringify(schema);
      if (key !== this._key) { this._key = key; this._form.schema = schema; }
      this._form.data = { ...defaults, ...this._config };
    }
  };
}

/* ------------------------------------------------------------ switch Netgear */

const SW_DEFAULTS = {
  title: "",
  icon: "mdi:switch",
  icon_color: "",
  device: "", // préfixe des entités (ex. gs308ev4_192_168_1_31) ; vide = premier switch trouvé
  names: {}, // { p1: "Box", p4: "NAS" }
  uplink: 0, // port relié à la box : signalé et jamais coupé depuis la carte
  rate_max: 1000, // Mbit/s, pleine échelle des barres
  port_toggle: false, // boutons pour couper / rétablir un port (double appui)
  show_traffic: true, show_ports: true, show_info: true, show_actions: true,
  theme: "v2",
};

/** Switchs Netgear Plus présents : préfixe → numéros de ports. */
const findSwitches = (hass) => {
  const out = {};
  for (const id of Object.keys(hass?.states || {})) {
    const m = /^binary_sensor\.(.+)_port_(\d+)_status$/.exec(id);
    if (m) (out[m[1]] = out[m[1]] || new Set()).add(Number(m[2]));
  }
  return out;
};

class SwitchNetgearCard extends Base {
  static get DEFAULTS() { return SW_DEFAULTS; }
  static getConfigElement() { return document.createElement("switch-netgear-card-editor"); }
  static getStubConfig() { return {}; }

  _render() {
    if (!this._config || !this._hass || !this.shadowRoot) return;
    const c = this._config;
    const all = findSwitches(this._hass);
    const pfx = c.device && all[c.device] ? c.device : Object.keys(all).sort()[0];
    if (!pfx) {
      if (this._changed([], "none")) this._paint("", this._header("mdi:switch", c.title || "Switch", [], ""),
        `<div class="empty">Aucun switch Netgear Plus trouvé<span>Installez l'intégration Netgear Plus (HACS), ajoutez le switch dans Paramètres › Appareils et services, puis rechargez la page.</span></div>`);
      return;
    }
    const ports = [...all[pfx]].sort((a, b) => a - b);
    const e = (d, k) => `${d}.${pfx}_${k}`;
    const P = (n, k) => e("sensor", `port_${n}_${k}`);
    const ids = [
      ...ports.flatMap((n) => [e("binary_sensor", `port_${n}_status`), e("switch", `port_${n}`), ...["link_speed", "receiving", "sending", "total_received", "total_sent"].map((k) => P(n, k))]),
      ...["switch_name", "switch_firmware", "ip_address", "switch_io", "response_time_seconds", "switch_traffic_received", "switch_traffic_sent"].map((k) => e("sensor", k)),
      e("button", "reboot_switch"),
    ];
    if (!this._changed(ids, `${pfx}|${JSON.stringify(c.names || {})}`)) return;

    const name = (n) => String((c.names || {})[`p${n}`] || "").trim();
    const up = (n) => this._st(e("binary_sensor", `port_${n}_status`))?.state === "on";
    const enabled = (n) => { const s = this._st(e("switch", `port_${n}`)); return !s || s.state !== "off"; };
    const rateOf = (id) => { const v = this._num(id); return v === null ? null : v * 8; }; // Mo/s → Mbit/s
    const reachable = this._alive(e("sensor", "switch_firmware")) || ports.some((n) => this._alive(e("binary_sensor", `port_${n}_status`)));
    const upPorts = ports.filter(up);
    const sum = (k, f = (x) => x) => { const v = ports.map((n) => this._num(P(n, k))).filter((x) => x !== null); return v.length ? f(v.reduce((a, b) => a + b, 0)) : null; };

    // --- en-tête
    const fw = this._st(e("sensor", "switch_firmware"))?.state;
    const ip = this._st(e("sensor", "ip_address"))?.state;
    const title = c.title || (this._alive(e("sensor", "switch_name")) ? this._st(e("sensor", "switch_name")).state : "Switch");
    const slow = this._num(e("sensor", "response_time_seconds"));
    const leds = reachable
      ? `<span class="led ok" data-entity="${esc(e("binary_sensor", `port_${ports[0]}_status`))}"><i></i>${upPorts.length}/${ports.length} ports</span>`
      : `<span class="led bad" data-entity="${esc(e("sensor", "switch_firmware"))}"><i></i>Injoignable</span>`;
    const header = this._header("mdi:switch", title, [
      [DEAD.has(fw) ? null : `Firmware ${fw}`, DEAD.has(ip) ? null : ip].filter(Boolean).join(" · "),
    ], leds);

    // --- trafic : somme des ports
    let traffic = "";
    if (c.show_traffic !== false) {
      const max = Number(c.rate_max) || 1000;
      const gauge = (cls, icon, label, v, totalId, total) => {
        if (v === null) return "";
        const [val, unit] = mbit(v);
        return `<div class="g ${cls}" data-entity="${esc(totalId)}"><div class="gt"><span><ha-icon icon="${icon}"></ha-icon>${label}</span><b>${val}<small>${unit}</small></b></div>
          <div class="bar"><i style="width:${Math.max(v > 0 ? 1.5 : 0, Math.min(100, (v / max) * 100))}%"></i></div>${total !== null ? `<div class="gs">${mo(total)} au total</div>` : ""}</div>`;
      };
      const rx = sum("receiving", (x) => x * 8), tx = sum("sending", (x) => x * 8);
      const body = [
        gauge("in", "mdi:download", "Réception", rx, e("sensor", "switch_traffic_received"), sum("total_received")),
        gauge("out", "mdi:upload", "Envoi", tx, e("sensor", "switch_traffic_sent"), sum("total_sent")),
      ].join("");
      traffic = Base._sec("mdi:swap-vertical", "Trafic", "tous ports", body ? `<div class="grid">${body}</div>` : "");
    }

    // --- ports en façade
    let portsSec = "";
    if (c.show_ports !== false) {
      const speedTxt = (v) => (v === null ? null : v >= 1000 ? `${fmt(v / 1000, v % 1000 ? 1 : 0)} G` : v > 0 ? `${fmt(v, 0)} M` : null);
      const tiles = ports.map((n) => {
        const on = up(n), en = enabled(n), sp = this._num(P(n, "link_speed"));
        const io = (rateOf(P(n, "receiving")) || 0) + (rateOf(P(n, "sending")) || 0);
        const cls = !en ? "cut" : !on ? "off" : sp === null ? "g" : sp >= 1000 ? "g" : "m";
        const label = name(n) || `Port ${n}`;
        const speed = !en ? "Coupé" : !on ? "—" : speedTxt(sp) || "actif";
        const act = on && io > 0.05 ? Math.min(100, Math.max(6, (Math.log10(io * 10 + 1) / Math.log10(10 * (Number(c.rate_max) || 1000) + 1)) * 100)) : 0;
        return `<div class="port ${cls} ${this._fold === `p${n}` ? "sel" : ""} ${Number(c.uplink) === n ? "uplink" : ""}" data-fold="p${n}" title="${esc(`${label} : ${!en ? "port coupé" : on ? `connecté${sp ? `, ${speedTxt(sp)}bit/s` : ""}` : "déconnecté"}`)}">
          <div class="pn">${n}</div><ha-icon icon="${Number(c.uplink) === n ? "mdi:web" : "mdi:ethernet"}"></ha-icon><b>${esc(label)}</b><small>${esc(speed)}</small><i style="--a:${act}%"></i></div>`;
      }).join("");
      // détail du port choisi
      let detail = "";
      const sel = /^p(\d+)$/.exec(this._fold || "");
      if (sel && ports.includes(Number(sel[1]))) {
        const n = Number(sel[1]);
        const sp = this._num(P(n, "link_speed"));
        const r = (k) => { const [v, u] = mbit(rateOf(P(n, k))); return `${v} ${u}`; };
        const rows = [
          ["État", !enabled(n) ? "Coupé" : up(n) ? "Connecté" : "Déconnecté", !enabled(n) ? "bad" : up(n) ? "ok" : "", e("binary_sensor", `port_${n}_status`)],
          ["Vitesse du lien", sp === null ? (up(n) ? "Inconnue" : null) : sp > 0 ? `${fmt(sp, 0)} Mbit/s` : "—", sp !== null && sp > 0 && sp < 1000 ? "warn" : "", P(n, "link_speed")],
          ["Réception", this._st(P(n, "receiving")) ? r("receiving") : null, "", P(n, "receiving")],
          ["Envoi", this._st(P(n, "sending")) ? r("sending") : null, "", P(n, "sending")],
          ["Reçu au total", this._st(P(n, "total_received")) ? mo(this._num(P(n, "total_received"))) : null, "", P(n, "total_received")],
          ["Envoyé au total", this._st(P(n, "total_sent")) ? mo(this._num(P(n, "total_sent"))) : null, "", P(n, "total_sent")],
        ].filter(([, v]) => v !== null);
        const sw = e("switch", `port_${n}`);
        const toggle = c.port_toggle && this._st(sw) && Number(c.uplink) !== n
          ? `<div class="acts pd-acts">${this._btn(sw, enabled(n) ? "mdi:lan-disconnect" : "mdi:lan-connect", enabled(n) ? "Couper le port" : "Rétablir le port", { cls: enabled(n) ? "stop" : "on" })}</div>` : "";
        detail = `<div class="pd"><div class="pd-h"><b>${esc(name(n) || `Port ${n}`)}</b>${name(n) ? `<small>port ${n}</small>` : ""}${Number(c.uplink) === n ? `<small>· vers la box</small>` : ""}</div>
          ${rows.map(([k, v, cls, id]) => `<div class="kv" data-entity="${esc(id)}"><span>${k}</span><b class="${cls}">${esc(v)}</b></div>`).join("")}${toggle}</div>`;
      }
      const slowCount = ports.filter((n) => up(n) && (this._num(P(n, "link_speed")) || 0) > 0 && this._num(P(n, "link_speed")) < 1000).length;
      portsSec = Base._sec("mdi:ethernet", "Ports", `${upPorts.length}/${ports.length} connectés${slowCount ? ` · ${slowCount} à 100 M` : ""}`,
        `<div class="ports">${tiles}</div>${detail}${!sel ? `<div class="note">Touchez un port pour le détail.</div>` : ""}`);
    }

    // --- informations et actions
    let info = "";
    if (c.show_info !== false) {
      const rows = [
        ["Modèle", this._hass.devices?.[this._hass.entities?.[e("sensor", "switch_firmware")]?.device_id]?.model || null, e("sensor", "switch_name")],
        ["Adresse IP", DEAD.has(ip) ? null : ip, e("sensor", "ip_address")],
        ["Firmware", DEAD.has(fw) ? null : fw, e("sensor", "switch_firmware")],
        ["Lecture du switch", slow === null ? null : `${fmt(slow, slow < 10 ? 1 : 0)} s`, e("sensor", "response_time_seconds")],
      ].filter(([, v]) => v);
      const acts = c.show_actions !== false ? this._btn(e("button", "reboot_switch"), "mdi:restart", "Redémarrer", { cls: "stop" }) : "";
      info = Base._sec("mdi:information-outline", "Switch", "", rows.length || acts
        ? `<div class="box">${rows.map(([k, v, id]) => `<div class="kv" data-entity="${esc(id)}"><span>${k}</span><b>${esc(v)}</b></div>`).join("")}</div>${acts ? `<div class="acts" style="margin-top:8px">${acts}</div>` : ""}` : "");
    }

    this._paint(reachable ? "" : "alert", header, traffic + portsSec + info);
  }
}
SwitchNetgearCard.STYLE = `<style>
.ports { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
@container (min-width: 560px) { .ports { grid-template-columns: repeat(8, 1fr); } }
.port { position: relative; display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 8px 4px 10px; border-radius: 10px; cursor: pointer; overflow: hidden;
  border: 1px solid var(--med-line); background: var(--med-surface); color: var(--med-muted); min-width: 0; }
.port .pn { position: absolute; top: 3px; left: 6px; font-size: .62rem; opacity: .8; }
.port ha-icon { --mdc-icon-size: 18px; }
.port b { font-size: .72rem; color: var(--med-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.port small { font-size: .66rem; }
.port i { position: absolute; left: 0; bottom: 0; height: 3px; width: var(--a); background: var(--med-accent, var(--med-blue)); border-radius: 0 3px 3px 0; }
.port.g { border-color: color-mix(in srgb, var(--med-down) 55%, transparent); } .port.g ha-icon, .port.g small { color: var(--med-down); }
.port.m { border-color: color-mix(in srgb, var(--med-warn) 55%, transparent); } .port.m ha-icon, .port.m small { color: var(--med-warn); }
.port.off { opacity: .55; }
.port.cut { border-color: color-mix(in srgb, var(--t-red) 55%, transparent); } .port.cut ha-icon, .port.cut small { color: var(--t-red); }
.port.uplink b { color: var(--med-accent, var(--med-blue)); }
.port.sel { outline: 2px solid var(--med-accent, var(--med-blue)); outline-offset: -1px; }
.port:hover { border-color: var(--med-accent, var(--med-blue)); }
.pd, .box { margin-top: 8px; padding: 8px 12px; border-radius: 12px; border: 1px solid var(--med-line); }
.box { margin-top: 0; }
.pd .kv, .box .kv { cursor: pointer; }
.pd-h { display: flex; align-items: baseline; gap: 6px; font-size: .86rem; margin-bottom: 4px; }
.pd-h small { color: var(--med-muted); font-size: .72rem; }
.pd-acts { margin-top: 8px; }
</style>`;

const SW_LABELS = {
  title: "Titre (vide = nom du switch)",
  icon: "Icône de l'en-tête",
  icon_color: "Couleur de l'icône (ex. #1d93e3, vide = accent)",
  device: "Switch",
  names: "Noms des ports",
  uplink: "Port relié à la box (0 = aucun)",
  rate_max: "Pleine échelle des barres de débit",
  port_toggle: "Boutons pour couper ou rétablir un port (double appui, jamais le port de la box)",
  show_traffic: "Trafic total", show_ports: "Ports", show_info: "Informations du switch", show_actions: "Bouton Redémarrer",
  theme: "Thème", text_size: "Taille du texte (100 % = normal)",
};
const swSchema = (hass, config) => {
  const all = findSwitches(hass);
  const pfx = config.device && all[config.device] ? config.device : Object.keys(all).sort()[0];
  const ports = pfx ? [...all[pfx]].sort((a, b) => a - b) : [];
  ports.forEach((n) => { SW_LABELS[`p${n}`] = `Port ${n}`; });
  return [
    { name: "device", selector: { select: { mode: "dropdown", options: Object.keys(all).sort().map((p) => ({ value: p, label: hass.states[`sensor.${p}_switch_name`]?.state && !DEAD.has(hass.states[`sensor.${p}_switch_name`].state) ? `${hass.states[`sensor.${p}_switch_name`].state} (${p})` : p })) } } },
    { name: "title", selector: { text: {} } },
    { type: "grid", name: "", schema: [
      { name: "icon", selector: { icon: {} } },
      { name: "icon_color", selector: { text: {} } },
    ] },
    { name: "names", type: "expandable", title: "Noms des ports", icon: "mdi:rename", schema: [
      { type: "grid", name: "", schema: ports.map((n) => ({ name: `p${n}`, selector: { text: {} } })) },
    ] },
    { type: "grid", name: "", schema: [
      { name: "uplink", selector: { number: { min: 0, max: Math.max(8, ...ports), mode: "box" } } },
      { name: "rate_max", selector: { number: { min: 10, max: 10000, mode: "box", unit_of_measurement: "Mbit/s" } } },
    ] },
    { name: "port_toggle", selector: { boolean: {} } },
    { type: "grid", name: "", schema: ["show_traffic", "show_ports", "show_info", "show_actions"].map((name) => ({ name, selector: { boolean: {} } })) },
    THEME_SELECT,
    TEXT_SIZE,
  ];
};

/* ------------------------------------------------------------ CPL devolo */

const CPL_DEFAULTS = {
  title: "Courant porteur",
  icon: "mdi:power-socket-eu",
  icon_color: "",
  rate_max: 1200, // Mbit/s, pleine échelle des barres
  rate_warn: 250, // Mbit/s : en dessous, orange
  rate_alert: 100, // Mbit/s : en dessous, rouge
  show_links: true, show_adapters: true,
  theme: "v2",
};

/** Rôle d'une entité devolo, d'après son domaine et la fin de son identifiant (anglais ou français). */
const CPL_ROLES = [
  ["identify", "button", /identify|identifier|clignot/],
  ["pairing", "button", /pairing|appairage|appariement/],
  ["restart", "button", /restart|reboot|redemarr/],
  ["led", "switch", /_led|leds?$/],
  ["guest", "switch", /guest|invit/],
  ["update", "update", /./],
  ["tracker", "device_tracker", /./],
  ["plc_devices", "sensor", /connected_plc|plc_devices|appareils_cpl/],
  ["wifi_clients", "sensor", /wifi_clients|clients_wi_?fi|connected_wifi/],
];

/** Adaptateurs devolo d'après le registre des appareils (hass.devices / hass.entities). */
const findAdapters = (hass) => {
  const devices = hass?.devices || {}, entities = hass?.entities || {};
  const byDev = {};
  for (const ent of Object.values(entities)) {
    if (ent?.device_id && devices[ent.device_id]) (byDev[ent.device_id] = byDev[ent.device_id] || []).push(ent.entity_id);
  }
  const out = [];
  for (const [id, list] of Object.entries(byDev)) {
    const d = devices[id];
    const devolo = /devolo/i.test(d.manufacturer || "") || list.some((x) => /_plc_(down|up)link_phy_rate_/.test(x));
    if (!devolo) continue;
    // une entité morte (reliquat d'un ancien appairage) cède la place à la vivante de même rôle
    const roles = {};
    const alive = (x) => hass.states[x] && hass.states[x].state !== "unavailable";
    for (const eid of list.sort((a, b) => Number(alive(b)) - Number(alive(a)))) {
      const [domain, obj] = eid.split(".");
      const role = CPL_ROLES.find(([, dom, re]) => dom === domain && re.test(obj));
      if (role && !roles[role[0]] && hass.states[eid]) roles[role[0]] = eid;
    }
    const rates = list.filter((x) => /^sensor\..+_plc_(down|up)link_phy_rate_.+$/.test(x));
    out.push({ id, name: d.name_by_user || d.name || id, model: d.model || "", sw: d.sw_version || "", entities: list, roles, rates });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
};

/** Adaptateur désigné par la fin d'un capteur de débit (ex. « devolo_428 », « cpl_box ») : préfixe de ses entités. */
const matchAdapter = (adapters, tail, except) => {
  let best = null, score = 0;
  for (const a of adapters) {
    if (a.id === except) continue;
    const n = a.entities.filter((x) => { const o = x.split(".")[1]; return o === tail || o.startsWith(`${tail}_`); }).length + (slug(a.name) === tail ? 2 : 0);
    if (n > score) { best = a; score = n; }
  }
  return best;
};

class CplDevoloCard extends Base {
  static get DEFAULTS() { return CPL_DEFAULTS; }
  static getConfigElement() { return document.createElement("cpl-devolo-card-editor"); }
  static getStubConfig() { return {}; }

  _render() {
    if (!this._config || !this._hass || !this.shadowRoot) return;
    const c = this._config;
    const adapters = findAdapters(this._hass);
    const ids = adapters.flatMap((a) => [...Object.values(a.roles), ...a.rates]);
    if (!this._changed(ids, adapters.map((a) => `${a.id}:${a.name}`).join(","))) return;
    if (!adapters.length) {
      this._paint("", this._header("mdi:power-socket-eu", c.title, [], ""),
        `<div class="empty">Aucun adaptateur devolo trouvé<span>Ajoutez l'intégration devolo Home Network dans Paramètres › Appareils et services, puis rechargez la page.</span></div>`);
      return;
    }

    const online = (a) => {
      const t = this._st(a.roles.tracker);
      if (t) return t.state === "home";
      // sans suivi de présence : en ligne si un de ses capteurs répond
      return [...a.rates, a.roles.update, a.roles.led].some((x) => this._alive(x)) ? true : null;
    };
    const ups = adapters.filter((a) => a.roles.update && this._st(a.roles.update)?.state === "on");
    const nOn = adapters.filter((a) => online(a) === true).length;
    const nOff = adapters.filter((a) => online(a) === false).length;
    const leds = [
      `<span class="led ${nOff ? "bad" : "ok"}" data-entity="${esc(adapters[0].roles.tracker || adapters[0].rates[0] || "")}"><i></i>${nOff ? `${nOff} hors ligne` : `${nOn}/${adapters.length} en ligne`}</span>`,
      ups.length ? `<span class="led upd" data-entity="${esc(ups[0].roles.update)}"><i></i>Mise à jour</span>` : "",
    ].join("");
    const models = [...new Set(adapters.map((a) => a.model.replace(/\s+(LAN|WiFi).*$/i, "")).filter(Boolean))];
    const header = this._header("mdi:power-socket-eu", c.title || "Courant porteur", [
      `${models.length === 1 ? `devolo ${models[0]} · ` : ""}${adapters.length} adaptateur${adapters.length > 1 ? "s" : ""}`,
    ], leds);

    // --- liaisons : une ligne par paire d'adaptateurs, débits de réception et d'émission du point de vue de la source
    let links = "";
    if (c.show_links !== false) {
      const pairs = new Map();
      for (const a of adapters) {
        for (const id of a.rates) {
          const m = /_plc_(down|up)link_phy_rate_(.+)$/.exec(id);
          const b = matchAdapter(adapters, m[2], a.id);
          const key = [a.id, b ? b.id : m[2]].sort().join("|");
          const p = pairs.get(key) || pairs.set(key, { src: a, dst: b, tail: m[2] }).get(key);
          if (p.src !== a) continue; // l'autre sens est déjà affiché
          p[m[1]] = id;
        }
      }
      const max = Number(c.rate_max) || 1200, warn = Number(c.rate_warn) || 250, alert = Number(c.rate_alert) || 100;
      const lvl = (v) => (v === null ? "" : v < alert ? "b-alert" : v < warn ? "b-warn" : "b-ok");
      const bar = (id, icon, label) => {
        if (!id) return "";
        const v = this._alive(id) ? this._num(id) : null;
        return `<div class="lk-r" data-entity="${esc(id)}" title="${esc(label)}"><ha-icon icon="${icon}"></ha-icon><div class="bar ${lvl(v)}"><i style="width:${v === null ? 0 : Math.min(100, (v / max) * 100)}%"></i></div><b class="${v === null ? "" : v < alert ? "bad" : v < warn ? "warn" : ""}">${v === null ? "—" : fmt(v, 0)}</b><small>Mbit/s</small></div>`;
      };
      const rows = [...pairs.values()].map((p) => {
        const vals = [p.down, p.up].map((x) => (this._alive(x) ? this._num(x) : null)).filter((v) => v !== null);
        const worst = vals.length ? Math.min(...vals) : null;
        const q = worst === null ? ["Aucune mesure", ""] : worst < alert ? ["Liaison faible", "bad"] : worst < warn ? ["Liaison moyenne", "warn"] : ["Bonne liaison", "ok"];
        const dstName = p.dst ? p.dst.name : p.tail;
        return `<div class="lk"><div class="lk-h"><span><b>${esc(p.src.name)}</b><ha-icon icon="mdi:swap-horizontal"></ha-icon><b>${esc(dstName)}</b></span><small class="${q[1]}">${q[0]}</small></div>
          ${bar(p.down, "mdi:arrow-down", `${p.src.name} reçoit de ${dstName}`)}${bar(p.up, "mdi:arrow-up", `${p.src.name} envoie vers ${dstName}`)}</div>`;
      });
      links = Base._sec("mdi:transit-connection-variant", "Liaisons", rows.length ? `débit physique` : "",
        rows.length ? rows.join("") : `<div class="note">Aucun capteur de débit : activez « PLC downlink / uplink PHY rate » sur les adaptateurs (Paramètres › Appareils › devolo).</div>`);
    }

    // --- adaptateurs
    let list = "";
    if (c.show_adapters !== false) {
      const cards = adapters.map((a) => {
        const on = online(a);
        const upd = this._st(a.roles.update);
        const led = this._st(a.roles.led);
        const ver = upd?.attributes?.installed_version || a.sw || "";
        const wifi = this._alive(a.roles.wifi_clients) ? this._num(a.roles.wifi_clients) : null;
        const plc = this._alive(a.roles.plc_devices) ? this._num(a.roles.plc_devices) : null;
        const kvs = [
          ["Firmware", ver ? (upd?.state === "on" ? `${ver} → ${upd.attributes?.latest_version || "nouvelle"}` : ver) : null, upd?.state === "on" ? "warn" : "", a.roles.update],
          ["Mise à jour", upd ? (upd.state === "on" ? "Disponible" : upd.state === "off" ? "À jour" : null) : null, upd?.state === "on" ? "warn" : "ok", a.roles.update],
          ["Adaptateurs CPL vus", plc, "", a.roles.plc_devices],
          ["Clients Wi-Fi", wifi, "", a.roles.wifi_clients],
        ].filter(([, v]) => v !== null && v !== undefined);
        const acts = [
          led ? this._btn(a.roles.led, led.state === "on" ? "mdi:led-on" : "mdi:led-off", led.state === "on" ? "LED allumées : éteindre" : "LED éteintes : allumer", { confirm: false, iconOnly: true, cls: led.state === "on" ? "on" : "" }) : "",
          this._btn(a.roles.identify, "mdi:lightbulb-on-outline", "Identifier (la LED clignote)", { confirm: false, iconOnly: true }),
          this._btn(a.roles.pairing, "mdi:link-variant-plus", "Lancer l'appairage", { iconOnly: true }),
          upd?.state === "on" ? this._btn(a.roles.update, "mdi:package-up", "Installer la mise à jour", { iconOnly: true }) : "",
          this._btn(a.roles.restart, "mdi:restart", "Redémarrer", { cls: "stop", iconOnly: true }),
        ].filter(Boolean).join("");
        return `<div class="ad ${on === false ? "down" : ""}">
          <div class="ad-h" data-entity="${esc(a.roles.tracker || a.roles.update || a.rates[0] || "")}"><i class="dot ${on === true ? "on" : on === false ? "off" : ""}"></i><div class="ad-n"><b>${esc(a.name)}</b><small>${esc(a.model.replace(/^devolo\s*/i, ""))}${on === false ? " · hors ligne" : ""}</small></div></div>
          ${kvs.map(([k, v, cls, id]) => `<div class="kv" data-entity="${esc(id || "")}"><span>${k}</span><b class="${cls}">${esc(String(v))}</b></div>`).join("")}
          ${acts ? `<div class="acts ad-acts">${acts}</div>` : ""}</div>`;
      });
      list = Base._sec("mdi:power-plug-outline", "Adaptateurs", `${adapters.length}`, `<div class="ads">${cards.join("")}</div>`);
    }

    this._paint(nOff ? "alert" : "", header, links + list);
  }
}
CplDevoloCard.STYLE = `<style>
.lk { padding: 10px 12px; border-radius: 12px; border: 1px solid var(--med-line); background: var(--med-surface); }
.lk + .lk { margin-top: 8px; }
.lk-h { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: .82rem; margin-bottom: 4px; flex-wrap: wrap; }
.lk-h span { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.lk-h span ha-icon { --mdc-icon-size: 16px; color: var(--med-muted); }
.lk-h small { font-size: .74rem; font-weight: 600; color: var(--med-muted); }
.lk-r { display: grid; grid-template-columns: 18px 1fr auto auto; align-items: center; gap: 8px; cursor: pointer; }
.lk-r ha-icon { --mdc-icon-size: 16px; color: var(--med-muted); }
.lk-r .bar { margin: 4px 0; }
.lk-r b { font-size: 1rem; min-width: 3ch; text-align: right; }
.lk-r small { font-size: .7rem; color: var(--med-muted); }
.ads { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; }
.ad { padding: 10px 12px; border-radius: 12px; border: 1px solid var(--med-line); display: flex; flex-direction: column; gap: 2px; }
.ad.down { border-color: color-mix(in srgb, var(--t-red) 60%, transparent); }
.ad .kv { cursor: pointer; }
.ad-h { display: flex; align-items: center; gap: 10px; cursor: pointer; margin-bottom: 4px; }
.ad-n { display: grid; min-width: 0; } .ad-n b { font-size: .9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ad-n small { font-size: .72rem; color: var(--med-muted); }
.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--med-muted); flex: none; }
.dot.on { background: var(--med-down); box-shadow: 0 0 0 3px color-mix(in srgb, var(--med-down) 22%, transparent); }
.dot.off { background: var(--t-red); }
.ad-acts { margin-top: auto; padding-top: 8px; }
</style>`;

const CPL_LABELS = {
  title: "Titre", icon: "Icône de l'en-tête", icon_color: "Couleur de l'icône (ex. #1d93e3, vide = accent)",
  rate_max: "Pleine échelle des barres", rate_warn: "Orange en dessous de", rate_alert: "Rouge en dessous de",
  show_links: "Liaisons (débits entre adaptateurs)", show_adapters: "Adaptateurs (état, firmware, commandes)",
  theme: "Thème", text_size: "Taille du texte (100 % = normal)",
};
const cplSchema = () => [
  { name: "title", selector: { text: {} } },
  { type: "grid", name: "", schema: [
    { name: "icon", selector: { icon: {} } },
    { name: "icon_color", selector: { text: {} } },
  ] },
  { type: "grid", name: "", schema: ["rate_max", "rate_warn", "rate_alert"].map((name) => ({ name, selector: { number: { min: 10, max: 3000, mode: "box", unit_of_measurement: "Mbit/s" } } })) },
  { type: "grid", name: "", schema: ["show_links", "show_adapters"].map((name) => ({ name, selector: { boolean: {} } })) },
  THEME_SELECT,
  TEXT_SIZE,
];

/* ------------------------------------------------------------ enregistrement */

const define = (name, cls) => { if (!customElements.get(name)) customElements.define(name, cls); };
define("switch-netgear-card", SwitchNetgearCard);
define("switch-netgear-card-editor", makeEditor(swSchema, SW_LABELS, SW_DEFAULTS));
define("cpl-devolo-card", CplDevoloCard);
define("cpl-devolo-card-editor", makeEditor(cplSchema, CPL_LABELS, CPL_DEFAULTS));

window.customCards = window.customCards || [];
for (const card of [
  { type: "switch-netgear-card", name: "Switch Netgear", description: "Switch Netgear Plus : ports, vitesse de lien, débits, trafic, redémarrage." },
  { type: "cpl-devolo-card", name: "Courant porteur devolo", description: "Adaptateurs CPL devolo : débits entre adaptateurs, LED, identification, appairage, redémarrage." },
]) if (!window.customCards.some((x) => x.type === card.type)) window.customCards.push({ ...card, preview: true });

console.info(`%c RESEAU-CARDS %c ${VERSION} `, "color:#fff;background:#1d93e3;font-weight:700", "color:#1d93e3;background:#1a2434");
})();
