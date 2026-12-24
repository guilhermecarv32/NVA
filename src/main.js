import { COUNTRIES, ITEMS, POSITIONS } from "./data/world.js";
import { countryName, getLang, setLang, t } from "./i18n.js";
import {
  acceptOffer,
  acceptRenew,
  answerProbe,
  applyMatchOutcome,
  buyItem,
  confirmDraft,
  createCareer,
  currentTeamName,
  declareDraft,
  effectiveAttrs,
  idleAdvance,
  isHome,
  nextFixture,
  opponentOf,
  refuseAllOffers,
  requestTrade,
  resolveEvent,
  restDay,
  runProgram,
  simInjuryGame,
  tradeDeadlineCheck,
  trainAttr,
  ensureTrainLevels,
  checkSeasonEnd,
} from "./engine/career.js";
import { simMatchResult } from "./engine/match.js";
import { ATTRS } from "./data/world.js";
import { playInteractiveMatch } from "./play.js";
import { api, getSession, loadSlots, pullSlots, saveSlots, setSession, syncSlots } from "./save.js";
import { randInt } from "./engine/util.js";

const app = document.getElementById("app");
const state = {
  screen: "boot",
  user: null,
  slots: [null, null, null],
  slot: 0,
  save: null,
  tab: "home",
  authMode: "login",
  pendingEmail: "",
  localCode: "",
  countryQuery: "",
  create: { name: "", gender: "m", position: "OH", country: "BR" },
};

function persist() {
  if (!state.user || !state.save) return;
  state.save.updatedAt = Date.now();
  state.slots[state.slot] = state.save;
  saveSlots(state.user.id, state.slots);
  syncSlots(state.user.id, state.slots);
}

function phaseLabel(phase) {
  return t(phase) || phase;
}

function relKeys(save) {
  const keys = ["family", "team", "staff", "fans"];
  if (save.player.phase === "college" || save.player.phase === "nva") keys.push("partner", "sponsors", "agent");
  return keys;
}

function render() {
  document.documentElement.lang = getLang() === "en" ? "en" : "pt-BR";
  if (state.screen === "boot") return renderBoot();
  if (state.screen === "auth") return renderAuth();
  if (state.screen === "slots") return renderSlots();
  if (state.screen === "create") return renderCreate();
  if (state.screen === "match") return;
  if (state.screen === "trainplay") return;
  renderCareer();
}

function renderBoot() {
  app.innerHTML = `<div class="auth"><div class="brand">NVA <span>Astro</span></div></div>`;
}

function renderAuth() {
  const mode = state.authMode;
  app.innerHTML = `
    <div class="auth stack">
      <div class="brand">National Volleyball <span>Astro</span></div>
      <div class="muted">${t("tag")}</div>
      <div class="card stack">
        ${mode === "confirm" ? `<strong>${t("confirmTitle")}</strong><div class="muted">${t("confirmHint")}</div>` : ""}
        ${mode === "recover" ? `<strong>${t("recoverTitle")}</strong>` : ""}
        ${mode !== "confirm" ? `<input id="email" type="email" placeholder="${t("email")}" value="${state.pendingEmail}" />` : ""}
        ${mode === "login" || mode === "register" ? `<input id="password" type="password" placeholder="${t("password")}" />` : ""}
        ${mode === "confirm" || mode === "recover" ? `<input id="code" placeholder="${t("code")}" />` : ""}
        ${mode === "recover" ? `<input id="password" type="password" placeholder="${t("newPass")}" />` : ""}
        ${state.localCode ? `<div class="muted">${t("localCode")}: ${state.localCode}</div>` : ""}
        <button class="btn primary" id="go">${mode === "login" ? t("login") : mode === "register" ? t("register") : mode === "confirm" ? t("confirm") : t("recoverSend")}</button>
        <button class="btn ghost" id="google">${t("google")}</button>
        <div class="row">
          <button class="btn ghost" id="swap">${mode === "login" ? t("register") : t("login")}</button>
          <button class="btn ghost" id="forgot">${t("forgot")}</button>
          <button class="btn ghost" id="lang">${getLang() === "pt" ? "EN" : "PT"}</button>
        </div>
        <div class="muted" id="err"></div>
      </div>
    </div>`;
  const err = (code) => {
    app.querySelector("#err").textContent = t(code) || code;
  };
  app.querySelector("#lang").onclick = () => {
    setLang(getLang() === "pt" ? "en" : "pt");
    render();
  };
  app.querySelector("#swap").onclick = () => {
    state.authMode = state.authMode === "login" ? "register" : "login";
    render();
  };
  app.querySelector("#forgot").onclick = () => {
    state.authMode = "recover";
    render();
  };
  app.querySelector("#google").onclick = async () => {
    try {
      const data = await api("/api/google", { method: "POST", body: JSON.stringify({ email: "google@nva.local", googleId: "local" }) });
      setSession(data);
      await enterGame(data.user);
    } catch (e) {
      err(e.code || "googleOff");
    }
  };
  app.querySelector("#go").onclick = async () => {
    const email = app.querySelector("#email")?.value || state.pendingEmail;
    const password = app.querySelector("#password")?.value || "";
    const code = app.querySelector("#code")?.value || "";
    try {
      if (mode === "register") {
        const data = await api("/api/register", { method: "POST", body: JSON.stringify({ email, password }) });
        state.pendingEmail = email;
        state.localCode = data.localCode || "";
        state.authMode = "confirm";
        render();
        return;
      }
      if (mode === "confirm") {
        await api("/api/confirm", { method: "POST", body: JSON.stringify({ email: state.pendingEmail, code }) });
        state.authMode = "login";
        state.localCode = "";
        render();
        return;
      }
      if (mode === "recover") {
        if (!state.localCode) {
          const data = await api("/api/recover", { method: "POST", body: JSON.stringify({ email }) });
          state.pendingEmail = email;
          state.localCode = data.localCode || "";
          render();
          return;
        }
        await api("/api/reset", { method: "POST", body: JSON.stringify({ email: state.pendingEmail, code, password }) });
        state.authMode = "login";
        state.localCode = "";
        render();
        return;
      }
      const data = await api("/api/login", { method: "POST", body: JSON.stringify({ email, password }) });
      setSession(data);
      await enterGame(data.user);
    } catch (e) {
      if (!navigator.onLine) err("needNet");
      else err(e.code || "invalid");
    }
  };
}

async function enterGame(user) {
  state.user = user;
  state.slots = await pullSlots(user.id);
  state.screen = "slots";
  render();
}

function renderSlots() {
  app.innerHTML = `
    <div class="shell stack">
      <div class="top">
        <div class="brand">NVA <span>Astro</span></div>
        <button class="btn ghost" id="out">${t("logout")}</button>
      </div>
      <div class="muted">${navigator.onLine ? t("online") : t("offline")}</div>
      ${state.slots
        .map((slot, i) => {
          if (!slot) {
            return `<div class="card slot"><div>${t("emptySlot")} ${i + 1}</div><button class="btn primary" data-new="${i}">${t("newCareer")}</button></div>`;
          }
          return `<div class="card slot"><div><strong>${slot.player.name}</strong><div class="muted">${phaseLabel(slot.player.phase)} · ${slot.player.overall}</div></div>
            <div class="row"><button class="btn primary" data-go="${i}">${t("continue")}</button><button class="btn danger" data-del="${i}">${t("delete")}</button></div></div>`;
        })
        .join("")}
    </div>`;
  app.querySelector("#out").onclick = async () => {
    try { await api("/api/logout", { method: "POST" }); } catch { /* local */ }
    setSession(null);
    state.user = null;
    state.screen = "auth";
    render();
  };
  app.querySelectorAll("[data-new]").forEach((btn) => {
    btn.onclick = () => {
      state.slot = Number(btn.dataset.new);
      state.screen = "create";
      render();
    };
  });
  app.querySelectorAll("[data-go]").forEach((btn) => {
    btn.onclick = () => {
      state.slot = Number(btn.dataset.go);
      state.save = state.slots[state.slot];
      state.screen = "career";
      state.tab = "home";
      render();
    };
  });
  app.querySelectorAll("[data-del]").forEach((btn) => {
    btn.onclick = () => {
      if (!confirm(t("confirmDelete"))) return;
      const i = Number(btn.dataset.del);
      state.slots[i] = null;
      saveSlots(state.user.id, state.slots);
      syncSlots(state.user.id, state.slots);
      render();
    };
  });
}

function renderCreate() {
  const q = state.countryQuery.toLowerCase();
  const countries = COUNTRIES.filter((c) => countryName(c).toLowerCase().includes(q) || c[0].toLowerCase().includes(q));
  app.innerHTML = `
    <div class="shell stack">
      <div class="brand">${t("newCareer")}</div>
      <div class="card stack">
        <input id="name" placeholder="${t("name")}" value="${state.create.name}" />
        <div class="pills">
          <button class="chip ${state.create.gender === "m" ? "on" : ""}" data-g="m">${t("male")}</button>
          <button class="chip ${state.create.gender === "f" ? "on" : ""}" data-g="f">${t("female")}</button>
        </div>
        <div class="pills">
          ${POSITIONS.map((p) => `<button class="chip ${state.create.position === p ? "on" : ""}" data-p="${p}">${t(p)}</button>`).join("")}
        </div>
        <input id="cq" placeholder="${t("selectCountry")}" value="${state.countryQuery}" />
        <select id="country" size="6">
          ${countries.map((c) => `<option value="${c[0]}" ${state.create.country === c[0] ? "selected" : ""}>${countryName(c)}</option>`).join("")}
        </select>
        <button class="btn primary" id="start">${t("start")}</button>
        <button class="btn ghost" id="back">${t("back")}</button>
      </div>
    </div>`;
  app.querySelector("#name").oninput = (e) => { state.create.name = e.target.value; };
  app.querySelector("#cq").oninput = (e) => { state.countryQuery = e.target.value; render(); };
  app.querySelector("#country").onchange = (e) => { state.create.country = e.target.value; };
  app.querySelectorAll("[data-g]").forEach((b) => { b.onclick = () => { state.create.gender = b.dataset.g; render(); }; });
  app.querySelectorAll("[data-p]").forEach((b) => { b.onclick = () => { state.create.position = b.dataset.p; render(); }; });
  app.querySelector("#back").onclick = () => { state.screen = "slots"; render(); };
  app.querySelector("#start").onclick = () => {
    const name = state.create.name.trim();
    if (!name) return;
    const country = COUNTRIES.find((c) => c[0] === state.create.country) || COUNTRIES.find((c) => c[0] === "BR");
    state.save = createCareer({
      name,
      gender: state.create.gender,
      position: state.create.position,
      country: country[0],
      countryName: countryName(country),
    });
    persist();
    state.screen = "career";
    state.tab = "home";
    render();
  };
}

function nav() {
  return `<nav class="nav">
    ${["home", "table", "train", "life", "shop"].map((tab) => `<button class="${state.tab === tab ? "on" : ""}" data-tab="${tab}">${t(tab)}</button>`).join("")}
  </nav>`;
}

function header(save) {
  return `<div class="top">
    <div>
      <div class="brand">${save.player.name}</div>
      <div class="muted">${phaseLabel(save.player.phase)} · ${currentTeamName(save)} · ${t("age")} ${save.player.age}</div>
    </div>
    <div class="row">
      <button class="btn ghost" id="lang">${getLang() === "pt" ? "EN" : "PT"}</button>
      <button class="btn ghost" id="slots">${t("slots")}</button>
    </div>
  </div>`;
}

function renderCareer() {
  const save = state.save;
  ensureTrainLevels(save);
  checkSeasonEnd(save);
  tradeDeadlineCheck(save);
  persist();
  if (save.player.phase === "retired") return renderRetired();
  if (save.draft) return renderDraft();
  if (save.offers?.length) return renderOffers();
  if (save.renewOffer) return renderRenew();
  if (save.probes?.length) return renderProbes();

  let body = "";
  if (state.tab === "home") body = homeTab(save);
  if (state.tab === "table") body = tableTab(save);
  if (state.tab === "train") body = trainTab(save);
  if (state.tab === "life") body = lifeTab(save);
  if (state.tab === "shop") body = shopTab(save);

  app.innerHTML = `<div class="shell">${header(save)}${body}${nav()}</div>`;
  bindCareer();
}

function homeTab(save) {
  const fixture = nextFixture(save);
  const opp = opponentOf(save, fixture);
  const injured = save.player.injury > 0;
  return `
    <div class="stack">
      <div class="card">
        <div class="muted">${t("overall")}</div>
        <div class="hero-num">${save.player.overall}</div>
        <div class="row">
          <div>${t("energy")} ${save.player.energy}</div>
          <div>${t("money")} ${save.player.money}</div>
        </div>
        <div class="meter" style="margin-top:8px"><i style="width:${save.player.energy}%"></i></div>
      </div>
      ${save.player.warningTrade ? `<div class="card">${t("warningTrade")}</div>` : ""}
      ${save.event ? eventCard(save) : ""}
      ${save.player.phase === "idle" ? idleCard(save) : ""}
      ${fixture ? `<div class="card stack">
        <div class="muted">${save.national?.active ? t(save.national.kind) : save.league.stage === "playoffs" ? t("playoffs") : t("playMatch")}</div>
        <strong>${opp?.name || opp?.city || ""} ${opp?.name && opp?.city ? opp.name : ""}</strong>
        <div class="pills">
          ${["hard", "mid", "easy"].map((e) => `<button class="chip ${save.player.effort === e ? "on" : ""}" data-effort="${e}">${t(e)}</button>`).join("")}
        </div>
        ${save.player.position !== "L" && save.player.position !== "MB" ? `<div class="pills">
          ${[["attack", "attackF"], ["defense", "defenseF"], ["balance", "balanceF"]].map(([id, label]) => `<button class="chip ${save.player.focus === id ? "on" : ""}" data-focus="${id}">${t(label)}</button>`).join("")}
        </div>` : ""}
        ${injured ? `<div>${t("injury")} · ${save.player.injury} ${t("games")}</div>
          <button class="btn" id="sim1">${t("sim")}</button>
          <button class="btn" id="siminj">${t("simAll")}</button>` : `<button class="btn primary" id="play">${t("play")}</button>
          <button class="btn" id="sim">${t("sim")}</button>`}
      </div>` : `<div class="card">${t("next")}</div>`}
      ${canDeclare(save) ? `<div class="card stack"><div class="muted">${t("draftHint")}</div><button class="btn" id="declare">${t("declare")}</button></div>` : ""}
      ${save.player.phase === "nva" ? `<button class="btn ghost" id="trade">${t("tradeAsk")}</button>` : ""}
      ${save.player.age >= 32 ? `<button class="btn ghost" id="retire">${t("retire")}</button>` : ""}
    </div>`;
}

function canDeclare(save) {
  if (save.player.phase === "hs") return true;
  if (save.player.phase === "college" && save.player.collegeYear < 3) return true;
  if (save.player.phase === "idle" && save.player.overall >= 50) return true;
  return false;
}

function idleCard(save) {
  return `<div class="card stack">
    <strong>${t("sitSeason")}</strong>
    <button class="btn" id="idle">${save.idleMid ? t("next") : t("midOffers")}</button>
  </div>`;
}

function eventCard(save) {
  return `<div class="card stack">
    <strong>${t("event")}</strong>
    <div class="muted">${t(save.event.rel)}</div>
    <div class="row">
      <button class="btn primary" id="evyes">${t("yes")}</button>
      <button class="btn" id="evno">${t("no")}</button>
    </div>
  </div>`;
}

function tableTab(save) {
  const rows = (save.league.table || []).slice().sort((a, b) => b.w - a.w || a.l - b.l);
  return `<div class="card"><table class="table"><thead><tr><th></th><th>W</th><th>L</th></tr></thead><tbody>
    ${rows.map((r) => `<tr class="${r.id === save.player.teamId ? "me" : ""}"><td>${r.name}</td><td>${r.w}</td><td>${r.l}</td></tr>`).join("")}
  </tbody></table></div>`;
}

function trainTab(save) {
  const attrs = effectiveAttrs(save);
  ensureTrainLevels(save);
  return `<div class="stack">
    ${ATTRS.map((a) => `<button class="card slot" data-train="${a}"><span>${t(a)} · ${t("level")} ${save.player.trainLevel[a]}/30</span><strong>${Math.round(attrs[a])}</strong></button>`).join("")}
  </div>`;
}

function lifeTab(save) {
  return `<div class="stack">
    <div class="card stack">
      ${relKeys(save).map((k) => `<div class="rel"><span>${t(k)}</span><div class="meter"><i style="width:${save.player.relationships[k]}%"></i></div><span>${save.player.relationships[k]}</span></div>`).join("")}
    </div>
    <div class="card stack">
      <div class="muted">${t("program")}</div>
      <div class="pills">${relKeys(save).map((k) => `<button class="chip" data-prog="${k}">${t(k)}</button>`).join("")}</div>
    </div>
    <button class="btn" id="rest">${t("rest")}</button>
    ${save.player.phase === "college" || save.player.phase === "nva" ? `<button class="btn ghost" id="partner">${save.player.partnerOn ? t("partner") : t("partner")}</button>` : ""}
  </div>`;
}

function shopTab(save) {
  return `<div class="stack">${ITEMS.map((item) => {
    const owned = save.player.items[item.type] === item.id;
    const name = getLang() === "en" ? item.nameEn : item.namePt;
    return `<div class="card slot"><div><strong>${name}</strong><div class="muted">${item.price}</div></div>
      <button class="btn" data-buy="${item.id}" ${owned && !item.consume ? "disabled" : ""}>${owned && !item.consume ? t("owned") : t("buy")}</button></div>`;
  }).join("")}</div>`;
}

function renderOffers() {
  const save = state.save;
  app.innerHTML = `<div class="shell stack">
    ${header(save)}
    <div class="muted">${t("chooseOffer")}</div>
    ${save.offers.map((o, i) => `<div class="card stack">
      <strong>${o.name}</strong>
      <div class="muted">${t("minutes")} ${o.minutes} · ${o.pay} · ${o.prestige}</div>
      <button class="btn primary" data-off="${i}">${t("accept")}</button>
    </div>`).join("")}
    <button class="btn" id="noall">${t("refuseAll")}</button>
  </div>`;
  app.querySelector("#slots").onclick = () => { state.screen = "slots"; render(); };
  app.querySelectorAll("[data-off]").forEach((b) => {
    b.onclick = () => { acceptOffer(save, save.offers[Number(b.dataset.off)]); persist(); render(); };
  });
  app.querySelector("#noall").onclick = () => { refuseAllOffers(save); persist(); render(); };
}

function renderProbes() {
  const save = state.save;
  const p = save.probes[0];
  app.innerHTML = `<div class="shell stack">${header(save)}
    <div class="card stack"><strong>${p.name}</strong>
      <div class="row"><button class="btn primary" id="yes">${t("accept")}</button><button class="btn" id="no">${t("refuse")}</button></div>
    </div></div>`;
  app.querySelector("#slots").onclick = () => { state.screen = "slots"; render(); };
  app.querySelector("#yes").onclick = () => { answerProbe(save, p.id, true); persist(); render(); };
  app.querySelector("#no").onclick = () => { answerProbe(save, p.id, false); persist(); render(); };
}

function renderDraft() {
  const d = state.save.draft;
  app.innerHTML = `<div class="shell stack">${header(state.save)}
    <div class="card stack">
      <div class="muted">${t("draftResult")}</div>
      <div class="hero-num">${d.drafted ? d.pick : "—"}</div>
      <div>${d.drafted ? d.team : t("undrafted")}</div>
      <button class="btn primary" id="ok">${t("continue")}</button>
    </div></div>`;
  app.querySelector("#ok").onclick = () => { confirmDraft(state.save); persist(); render(); };
}

function renderRenew() {
  const o = state.save.renewOffer;
  app.innerHTML = `<div class="shell stack">${header(state.save)}
    <div class="card stack">
      <div>${t("contract")} · ${o.salary} · ${o.years} ${t("years")}</div>
      <button class="btn primary" id="stay">${t("renew")}</button>
      <button class="btn" id="more">${t("askMore")}</button>
    </div></div>`;
  app.querySelector("#stay").onclick = () => { acceptRenew(state.save, o.salary, o.years); persist(); render(); };
  app.querySelector("#more").onclick = () => {
    const roll = randInt(0, 100) + state.save.player.relationships.agent / 4;
    const salary = roll > 55 ? Math.round(o.salary * 1.18) : Math.round(o.salary * 0.96);
    acceptRenew(state.save, salary, o.years);
    persist();
    render();
  };
}

function renderRetired() {
  const p = state.save.player;
  app.innerHTML = `<div class="shell stack">${header(state.save)}
    <div class="card"><div class="muted">${t("careerEnd")}</div><div class="hero-num">${p.titles}</div><div>${t("titles")}</div></div>
  </div>`;
  app.querySelector("#slots").onclick = () => { state.screen = "slots"; render(); };
}

function bindCareer() {
  const save = state.save;
  app.querySelector("#slots").onclick = () => { state.screen = "slots"; render(); };
  app.querySelector("#lang")?.addEventListener("click", () => {
    setLang(getLang() === "pt" ? "en" : "pt");
    render();
  });
  app.querySelectorAll("[data-tab]").forEach((b) => { b.onclick = () => { state.tab = b.dataset.tab; render(); }; });
  app.querySelectorAll("[data-effort]").forEach((b) => { b.onclick = () => { save.player.effort = b.dataset.effort; persist(); render(); }; });
  app.querySelectorAll("[data-focus]").forEach((b) => { b.onclick = () => { save.player.focus = b.dataset.focus; persist(); render(); }; });
  app.querySelector("#play")?.addEventListener("click", () => startMatch(false));
  app.querySelector("#sim")?.addEventListener("click", () => startMatch(true));
  app.querySelector("#sim1")?.addEventListener("click", () => { simInjuryGame(save); persist(); render(); });
  app.querySelector("#siminj")?.addEventListener("click", () => {
    while (save.player.injury > 0 && nextFixture(save)) simInjuryGame(save);
    persist();
    render();
  });
  app.querySelector("#declare")?.addEventListener("click", () => { declareDraft(save); persist(); render(); });
  app.querySelector("#trade")?.addEventListener("click", () => { requestTrade(save); persist(); render(); });
  app.querySelector("#retire")?.addEventListener("click", () => { save.player.phase = "retired"; persist(); render(); });
  app.querySelector("#idle")?.addEventListener("click", () => { idleAdvance(save); persist(); render(); });
  app.querySelector("#evyes")?.addEventListener("click", () => { resolveEvent(save, true); persist(); render(); });
  app.querySelector("#evno")?.addEventListener("click", () => { resolveEvent(save, false); persist(); render(); });
  app.querySelector("#rest")?.addEventListener("click", () => { restDay(save); persist(); render(); });
  app.querySelector("#partner")?.addEventListener("click", () => {
    save.player.partnerOn = !save.player.partnerOn;
    save.player.relationships.partner = save.player.partnerOn ? 45 : 0;
    persist();
    render();
  });
  app.querySelectorAll("[data-train]").forEach((b) => { b.onclick = () => startTrain(b.dataset.train); });
  app.querySelectorAll("[data-prog]").forEach((b) => { b.onclick = () => { runProgram(save, b.dataset.prog); persist(); render(); }; });
  app.querySelectorAll("[data-buy]").forEach((b) => { b.onclick = () => { buyItem(save, b.dataset.buy); persist(); render(); }; });
}

async function startMatch(sim) {
  const save = state.save;
  const fixture = nextFixture(save);
  const opp = opponentOf(save, fixture) || { name: "OPP", strength: 55 };
  if (sim) {
    const result = simMatchResult(save, opp.strength || 55, isHome(save, fixture) || fixture?.home === "nat");
    applyMatchOutcome(save, result);
    save.lastMatch = result;
    persist();
    render();
    return;
  }
  state.screen = "match";
  app.innerHTML = `<div class="shell" id="matchroot"></div>`;
  let benchSkip = false;
  const result = await playInteractiveMatch(app.querySelector("#matchroot"), save, opp, isHome(save, fixture) || fixture?.home === "nat", () => {
    benchSkip = true;
  });
  if (benchSkip) {
    /* bench sim still uses the interactive result already rolling */
  }
  applyMatchOutcome(save, result);
  save.lastMatch = result;
  persist();
  state.screen = "career";
  render();
}

async function startTrain(attr) {
  const save = state.save;
  if (save.player.energy < 12 || (save.player.phase === "idle" && save.trainedIdle)) {
    return;
  }
  ensureTrainLevels(save);
  state.screen = "trainplay";
  app.innerHTML = `<div class="shell stack"><div class="muted">${t(attr)}</div><div id="stage"></div></div>`;
  const stage = app.querySelector("#stage");
  const { playTraining } = await import("./train.js");
  const result = await playTraining(stage, attr, save.player.trainLevel[attr]);
  trainAttr(save, attr, result.hits);
  persist();
  state.screen = "career";
  state.tab = "train";
  render();
}

async function boot() {
  setLang(getLang());
  const session = getSession();
  if (!session?.token) {
    state.screen = "auth";
    render();
    return;
  }
  try {
    if (navigator.onLine) {
      const me = await api("/api/me");
      await enterGame(me.user);
      return;
    }
  } catch {
    /* stay local */
  }
  if (session.user) {
    await enterGame(session.user);
    return;
  }
  state.screen = "auth";
  render();
}

boot();
window.addEventListener("online", () => {
  if (state.user) syncSlots(state.user.id, state.slots);
});
