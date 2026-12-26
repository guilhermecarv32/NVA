import "./ui/nva-fx/theme.css";
import { ATTRS, COUNTRIES, ITEMS, POSITIONS } from "./data/world.js";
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
  ensureTrainLevels,
  equipItem,
  idleAdvance,
  isHome,
  levelUnlocked,
  nextFixture,
  opponentOf,
  ownsItem,
  rankingSpot,
  refuseAllOffers,
  requestTrade,
  resolveChoice,
  resolveEvent,
  runProgram,
  simInjuryGame,
  tradeDeadlineCheck,
  trainAttr,
  checkSeasonEnd,
} from "./engine/career.js";
import { simMatchResult } from "./engine/match.js";
import { playInteractiveMatch } from "./play.js";
import { api, getSession, pullSlots, saveSlots, setSession, syncSlots } from "./save.js";
import { randInt } from "./engine/util.js";
import { googleLogo, icon } from "./ui/icons.js";
import { flagImg, langMeta } from "./ui/flags.js";
import { actionArt, attrArt, heroArt, itemArt, tryoutArt } from "./ui/art.js";
import { teamKits } from "./ui/kits.js";

const app = document.getElementById("app");
const TUTORIAL = ["serve", "receive", "set", "attack", "block", "physical", "positioning"];
const state = {
  screen: "boot",
  user: null,
  slots: [null, null, null],
  slot: 0,
  save: null,
  tab: "home",
  page: null,
  authMode: "login",
  pendingEmail: "",
  localCode: "",
  countryQuery: "",
  showPass: false,
  langOpen: false,
  trainAttr: "serve",
  lifeRel: "family",
  shopCat: "shoe",
  gearPick: null,
  tutorialStep: 0,
  tutorialReady: false,
  tutorialIntro: true,
  tutorialResult: "",
  draftPass: "",
  playGen: 0,
  tradeAsk: false,
  createError: "",
  shopError: "",
  create: { name: "", gender: "m", position: "OH", country: "BR", number: 7 },
};

function persist() {
  if (!state.user || !state.save) return;
  state.save.updatedAt = Date.now();
  state.slots[state.slot] = state.save;
  saveSlots(state.user.id, state.slots);
  syncSlots(state.user.id, state.slots);
}

function itemName(item) {
  return getLang() === "en" ? item.nameEn : item.namePt;
}

function bonusText(item) {
  const bits = Object.entries(item.bonus || {})
    .filter(([k]) => ATTRS.includes(k) || k === "energy")
    .map(([k, v]) => `+${v} ${t(k) || k}`);
  return bits.length ? bits.join(" · ") : t("noBonus");
}

function langPicker() {
  const cur = langMeta(getLang());
  return `<div class="lang-pop">
    <button class="lang-btn" id="langbtn">${flagImg(cur.flag)} ${cur.name}</button>
    <div class="lang-menu ${state.langOpen ? "open" : ""}" id="langmenu">
      <button data-lang="pt">${flagImg("br")} Português-BR</button>
      <button data-lang="en">${flagImg("us")} English</button>
    </div>
  </div>`;
}

function bindLang() {
  app.querySelector("#langbtn")?.addEventListener("click", () => {
    state.langOpen = !state.langOpen;
    render();
  });
  app.querySelectorAll("[data-lang]").forEach((b) => {
    b.onclick = () => {
      setLang(b.dataset.lang);
      state.langOpen = false;
      render();
    };
  });
}

function backBtn(toHome = true) {
  return `<button class="btn ghost" id="back">${icon("back")} ${t("back")}</button>`;
}

function bindBack(fn) {
  app.querySelector("#back")?.addEventListener("click", fn);
}

function nav() {
  const tabs = [
    ["home", "home"],
    ["table", "table"],
    ["train", "train"],
    ["life", "life"],
    ["shop", "shop"],
  ];
  return `<nav class="nav">${tabs.map(([tab, ic]) => `<button class="${state.tab === tab && !state.page ? "on" : ""}" data-tab="${tab}">${icon(ic)} ${t(tab)}</button>`).join("")}</nav>`;
}

function modal(html) {
  return `<div class="modal-back"><div class="card modal stack">${html}</div></div>`;
}

function fill(key, vars = {}) {
  return Object.entries(vars).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), t(key));
}

function story(key, vars) {
  return `<p class="story">${fill(key, vars)}</p>`;
}

function teamName(save) {
  return currentTeamName(save);
}

function render() {
  document.documentElement.lang = getLang() === "en" ? "en" : "pt-BR";
  if (state.screen === "boot") return renderBoot();
  if (state.screen === "auth") return renderAuth();
  if (state.screen === "slots") return renderSlots();
  if (state.screen === "create") return renderCreate();
  if (state.screen === "nation") return renderNation();
  if (state.screen === "tutorial") return renderTutorial();
  if (state.screen === "picked") return renderPicked();
  if (state.screen === "match") return;
  if (state.screen === "trainplay") return;
  renderCareer();
}

function renderBoot() {
  app.innerHTML = `<div class="auth"><div class="brand">NVA <span>Astro</span></div></div>`;
}

function passField(id, placeholder) {
  return `<div class="pass-wrap">
    <input id="${id}" type="${state.showPass ? "text" : "password"}" placeholder="${placeholder}" />
    <button type="button" id="eye" aria-label="${state.showPass ? t("hidePass") : t("showPass")}">${icon(state.showPass ? "eyeOff" : "eye")}</button>
  </div>`;
}

function renderAuth() {
  const mode = state.authMode;
  app.innerHTML = `
    <div class="auth stack">
      <div class="top"><div></div>${langPicker()}</div>
      <div class="brand">National Volleyball <span>Astro</span></div>
      <div class="muted">${t("tag")}</div>
      ${heroArt()}
      <div class="card stack">
        ${mode === "confirm" ? `<strong>${t("confirmTitle")}</strong><div class="muted">${t("confirmHint")}</div>` : ""}
        ${mode === "recover" ? `<strong>${t("recoverTitle")}</strong>` : ""}
        ${mode !== "confirm" ? `<div class="field"><label>${t("email")}</label><input id="email" type="email" placeholder="${t("email")}" value="${state.pendingEmail}" /></div>` : ""}
        ${mode === "login" || mode === "register" ? `<div class="field"><label>${t("password")}</label>${passField("password", t("password"))}</div>` : ""}
        ${mode === "confirm" || mode === "recover" ? `<div class="field"><label>${t("code")}</label><input id="code" placeholder="${t("code")}" /></div>` : ""}
        ${mode === "recover" && state.localCode ? `<div class="field"><label>${t("newPass")}</label>${passField("password", t("newPass"))}</div>` : ""}
        ${state.localCode ? `<div class="muted">${t("testMail")}<br>${t("localCode")}: ${state.localCode}</div>` : ""}
        <button class="btn primary wide" id="go">${mode === "login" ? t("login") : mode === "register" ? t("register") : mode === "confirm" ? t("confirm") : state.localCode ? t("recoverTitle") : t("recoverSend")}</button>
        ${mode === "login" || mode === "register" ? `<button class="btn ghost wide" id="google">${googleLogo()} ${t("google")}</button>` : ""}
        <div class="auth-links">
          ${mode === "login" ? `<button class="linkish" id="swap">${t("newHere")}</button><button class="linkish" id="forgot">${t("forgotLong")}</button>` : ""}
          ${mode !== "login" ? `<button class="linkish" id="swap">${t("haveAccount")}</button>` : ""}
        </div>
        <div class="err" id="err"></div>
      </div>
    </div>`;
  bindLang();
  const err = (code) => { app.querySelector("#err").textContent = t(code) || t("invalid"); };
  const passInput = app.querySelector("#password");
  if (passInput && state.draftPass) passInput.value = state.draftPass;
  app.querySelector("#eye")?.addEventListener("click", () => {
    state.pendingEmail = app.querySelector("#email")?.value || state.pendingEmail;
    state.draftPass = app.querySelector("#password")?.value || "";
    state.showPass = !state.showPass;
    render();
  });
  app.querySelector("#email")?.addEventListener("input", (e) => { state.pendingEmail = e.target.value; });
  app.querySelector("#password")?.addEventListener("input", (e) => { state.draftPass = e.target.value; });
  app.querySelector("#swap")?.addEventListener("click", () => {
    state.authMode = mode === "login" ? "register" : "login";
    state.localCode = "";
    render();
  });
  app.querySelector("#forgot")?.addEventListener("click", () => {
    state.authMode = "recover";
    state.localCode = "";
    render();
  });
  app.querySelector("#google")?.addEventListener("click", async () => {
    try {
      const data = await api("/api/google", { method: "POST", body: JSON.stringify({ email: "google@nva.local", googleId: "local" }) });
      setSession(data);
      await enterGame(data.user);
    } catch (e) {
      err(e.code || "googleOff");
    }
  });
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
          state.localCode = data.localCode || "------";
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
      state.draftPass = "";
      await enterGame(data.user);
    } catch (e) {
      err(!navigator.onLine ? "needNet" : e.code || "invalid");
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
        <div class="row">${langPicker()}<button class="btn ghost" id="out">${icon("logout")} ${t("logout")}</button></div>
      </div>
      ${heroArt()}
      <div class="muted">${navigator.onLine ? t("online") : t("offline")}</div>
      ${state.slots.map((slot, i) => {
        if (!slot) return `<div class="card slot"><div>${t("emptySlot")} ${i + 1}</div><button class="btn primary" data-new="${i}">${icon("plus")} ${t("newCareer")}</button></div>`;
        return `<div class="card slot"><div><strong>${slot.player.name}</strong><div class="muted">${t(slot.player.phase)} · ${slot.player.overall}</div></div>
          <div class="row"><button class="btn primary" data-go="${i}">${t("continue")}</button><button class="btn danger" data-del="${i}">${t("delete")}</button></div></div>`;
      }).join("")}
    </div>`;
  bindLang();
  app.querySelector("#out").onclick = async () => {
    try { await api("/api/logout", { method: "POST" }); } catch { /* local */ }
    setSession(null);
    state.user = null;
    state.screen = "auth";
    render();
  };
  app.querySelectorAll("[data-new]").forEach((btn) => {
    btn.onclick = () => { state.slot = Number(btn.dataset.new); state.screen = "create"; render(); };
  });
  app.querySelectorAll("[data-go]").forEach((btn) => {
    btn.onclick = () => {
      state.slot = Number(btn.dataset.go);
      state.save = state.slots[state.slot];
      ensureTrainLevels(state.save);
      if (!state.save.player.tutorialDone) {
        state.screen = "tutorial";
        state.tutorialStep = 0;
        state.tutorialIntro = true;
        state.tutorialReady = false;
        state.tutorialResult = "";
      } else {
        state.screen = "career";
        state.tab = "home";
      }
      render();
    };
  });
  app.querySelectorAll("[data-del]").forEach((btn) => {
    btn.onclick = () => {
      if (!confirm(t("confirmDelete"))) return;
      state.slots[Number(btn.dataset.del)] = null;
      saveSlots(state.user.id, state.slots);
      syncSlots(state.user.id, state.slots);
      render();
    };
  });
}

function selectedCountry() {
  return COUNTRIES.find((c) => c[0] === state.create.country) || COUNTRIES.find((c) => c[0] === "BR");
}

function renderCreate() {
  const country = selectedCountry();
  app.innerHTML = `
    <div class="shell stack">
      <div class="page-head">${backBtn()}<div class="brand">${t("newCareer")}</div>${langPicker()}</div>
      <div class="card stack">
        <div class="field"><label>${t("name")}</label><input id="name" value="${state.create.name}" /></div>
        <div class="pick-grid">
          <button class="pick ${state.create.gender === "m" ? "on" : ""}" data-g="m">${t("male")}</button>
          <button class="pick ${state.create.gender === "f" ? "on" : ""}" data-g="f">${t("female")}</button>
        </div>
        <div class="pick-grid pos">
          ${POSITIONS.map((p) => `<button class="pick ${state.create.position === p ? "on" : ""}" data-p="${p}">${t(p)}</button>`).join("")}
        </div>
        <div class="field"><label>${t("jersey")}</label><input id="number" type="number" min="1" max="99" value="${state.create.number}" /></div>
        <div class="field"><label>${t("nationality")}</label>
          <button class="nation-field" id="nation">${flagImg(country[0])} <span>${countryName(country)}</span></button>
        </div>
        <div class="err">${state.createError}</div>
        <button class="btn primary wide" id="start">${t("start")}</button>
      </div>
    </div>`;
  bindLang();
  bindBack(() => { state.screen = "slots"; render(); });
  app.querySelector("#name").oninput = (e) => { state.create.name = e.target.value; };
  app.querySelector("#number").oninput = (e) => { state.create.number = e.target.value; };
  app.querySelector("#nation").onclick = () => { state.screen = "nation"; render(); };
  app.querySelectorAll("[data-g]").forEach((b) => { b.onclick = () => { state.create.gender = b.dataset.g; render(); }; });
  app.querySelectorAll("[data-p]").forEach((b) => { b.onclick = () => { state.create.position = b.dataset.p; render(); }; });
  app.querySelector("#start").onclick = () => {
    const name = state.create.name.trim();
    if (!name) { state.createError = t("needName"); render(); return; }
    const c = selectedCountry();
    state.save = createCareer({
      name,
      gender: state.create.gender,
      position: state.create.position,
      country: c[0],
      countryName: countryName(c),
      number: state.create.number,
    });
    persist();
    state.tutorialStep = 0;
    state.tutorialIntro = true;
    state.tutorialReady = false;
    state.tutorialResult = "";
    state.screen = "tutorial";
    render();
  };
}

function renderNation() {
  const q = state.countryQuery.toLowerCase();
  const countries = COUNTRIES.filter((c) => countryName(c).toLowerCase().includes(q) || c[0].toLowerCase().includes(q));
  app.innerHTML = `
    <div class="shell stack">
      <div class="page-head">${backBtn()}<div class="brand">${t("nationality")}</div></div>
      <input id="cq" placeholder="${t("selectCountry")}" value="${state.countryQuery}" />
      <div class="country-list">
        ${countries.map((c) => `<button class="btn ghost" data-c="${c[0]}">${flagImg(c[0])} ${countryName(c)}</button>`).join("")}
      </div>
    </div>`;
  bindBack(() => { state.screen = "create"; render(); });
  app.querySelector("#cq").oninput = (e) => {
    state.countryQuery = e.target.value;
    const pos = e.target.selectionStart;
    renderNation();
    const again = app.querySelector("#cq");
    again.focus();
    again.setSelectionRange(pos, pos);
  };
  app.querySelectorAll("[data-c]").forEach((b) => {
    b.onclick = () => {
      state.create.country = b.dataset.c;
      state.screen = "create";
      render();
    };
  });
}

async function renderTutorial() {
  if (state.tutorialIntro) {
    app.innerHTML = `<div class="shell stack">
      <div class="brand">${t("tryoutTitle")}</div>
      ${tryoutArt()}
      <div class="card stack">
        <div>${t("tryoutIntro")}</div>
        <button class="btn primary" id="gotry">${t("follow")}</button>
      </div>
    </div>`;
    app.querySelector("#gotry").onclick = () => {
      state.tutorialIntro = false;
      renderTutorial();
    };
    return;
  }
  const attr = TUTORIAL[state.tutorialStep];
  app.innerHTML = `<div class="shell stack">
    <div class="brand">${t("tryoutTitle")}</div>
    <div class="card stack">
      <div class="row">${attrArt(attr)}<strong>${t(attr)}</strong></div>
      <div class="muted">${t(`tutorial${attr[0].toUpperCase()}${attr.slice(1)}`)}</div>
      ${state.tutorialResult ? `<div>${state.tutorialResult}</div>` : ""}
      ${state.tutorialReady ? "" : `<button class="btn primary" id="gotry">${t("follow")}</button>`}
    </div>
    <div id="stage"></div>
  </div>`;
  if (state.tutorialResult) {
    app.querySelector("#gotry").onclick = () => {
      state.tutorialResult = "";
      state.tutorialReady = false;
      if (state.tutorialStep < TUTORIAL.length - 1) {
        state.tutorialStep += 1;
        renderTutorial();
        return;
      }
      state.save.player.tutorialDone = true;
      persist();
      state.screen = "picked";
      render();
    };
    return;
  }
  if (!state.tutorialReady) {
    app.querySelector("#gotry").onclick = () => {
      state.tutorialReady = true;
      renderTutorial();
    };
    return;
  }
  const { playTraining } = await import("./train.js");
  const result = await playTraining(app.querySelector("#stage"), attr, 1);
  trainAttr(state.save, attr, result.hits, 1, { free: true });
  persist();
  state.tutorialReady = false;
  state.tutorialResult = `${t("hits")}: ${result.hits}/3`;
  renderTutorial();
}

function renderPicked() {
  app.innerHTML = `<div class="shell stack">
    ${tryoutArt()}
    <div class="card stack">
      <div>${t("tryoutDone")}</div>
      <button class="btn primary wide" id="follow">${t("follow")}</button>
    </div>
  </div>`;
  app.querySelector("#follow").onclick = () => {
    state.screen = "career";
    state.tab = "home";
    render();
  };
}

function header(save) {
  const tab = state.page ? "star" : state.tab === "home" ? "home" : state.tab;
  return `<div class="fx-head">
    <div class="fx-bar">
      <div class="fx-badge">${icon(tab)}</div>
      <div class="fx-money"><i></i>${save.player.money}</div>
      ${langPicker()}<button class="btn" id="slots">${t("slots")}</button>
    </div>
    <div class="fx-name"><span>${save.player.name} #${save.player.number || 7}</span><span>${t(save.player.phase)} · ${save.player.age}</span></div>
    <div class="fx-stats">
      <div class="fx-stat star"><b>★</b><div class="energy-strip"><i style="width:${save.player.overall}%"></i><span>&nbsp;&nbsp;${t("overall")} ${save.player.overall}</span></div></div>
      <div class="fx-stat heart"><b>♥</b><div class="energy-strip"><i style="width:${save.player.energy}%"></i><span>&nbsp;&nbsp;${t("energy")} ${save.player.energy}</span></div></div>
    </div>
  </div>`;
}

function ticker(save) {
  const opp = opponentOf(save, nextFixture(save));
  if (!opp) return "";
  const name = opp.city ? `${opp.city} ${opp.name}` : opp.name;
  return `<div class="fx-ticker"><span>${t("nextMatch")}: ${currentTeamName(save)} ${t("vs")} ${name}</span></div>`;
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
  if (state.tradeAsk) return renderTradeAsk();
  if (state.page === "rank") return renderRank();
  if (state.page === "trainAttr") return renderTrainLevels();
  if (state.page === "lifeRel") return renderLifeRel();
  if (state.page === "matchPrep") return renderMatchPrep(false);
  if (state.page === "simPrep") return renderMatchPrep(true);
  if (state.page === "gear") return renderGearPick();

  let body = "";
  if (state.tab === "home") body = homeTab(save);
  if (state.tab === "table") body = tableTab(save);
  if (state.tab === "train") body = trainTab(save);
  if (state.tab === "life") body = lifeTab(save);
  if (state.tab === "shop") body = shopTab(save);

  const eventHtml = save.event ? eventModal(save) : "";
  app.innerHTML = `<div class="shell">${header(save)}${body}${ticker(save)}${nav()}</div>${eventHtml}`;
  bindCareer();
}

function homeTab(save) {
  const fixture = nextFixture(save);
  const opp = opponentOf(save, fixture);
  const injured = save.player.injury > 0;
  const oppName = opp ? (opp.city ? `${opp.city} ${opp.name}` : opp.name) : "—";
  return `<div class="stack">
    ${heroArt()}
    ${save.player.warningTrade ? `<div class="card stack">${story("storyTrade", { name: save.player.name, team: teamName(save) })}</div>` : ""}
    ${save.player.phase === "idle" ? `<div class="card stack"><strong>${t("sitSeason")}</strong>${story(save.idleMid ? "storyIdleMid" : "storyIdle", { name: save.player.name })}<button class="btn" id="idle">${save.idleMid ? t("next") : t("midOffers")}</button></div>` : ""}
    ${fixture ? `<div class="card stack match-card broadcast">
      <div class="muted">${t("nextMatch")}</div>
      <div class="versus">
        <div><i class="kit-orb" style="background:${teamKits(save.player.teamId).home.shirt}"></i><strong>${currentTeamName(save)}</strong></div>
        <span>${t("vs")}</span>
        <div><i class="kit-orb" style="background:${teamKits(opp?.id || "opp").away.shirt}"></i><strong>${oppName}</strong></div>
      </div>
      ${injured ? `<div>${t("injury")} · ${save.player.injury} ${t("games")}</div>
        <div class="tile-grid">
          <button class="tile" id="sim1">${actionArt("sim")}<span>${t("sim")}</span></button>
          <button class="tile" id="siminj">${actionArt("sim")}<span>${t("simAll")}</span></button>
        </div>` : `<div class="tile-grid">
          <button class="tile primary" id="play">${actionArt("play")}<span>${t("play")}</span></button>
          <button class="tile" id="sim">${actionArt("sim")}<span>${t("sim")}</span></button>
        </div>`}
    </div>` : `<div class="card">${t("next")}</div>`}
    ${canDeclare(save) ? `<div class="card slot"><div><div class="muted">${t("rankTitle")}</div><strong>#${rankingSpot(save)}</strong></div><button class="btn" id="rank">${t("seeDetails")}</button></div>` : ""}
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

function eventModal(save) {
  const ev = save.event;
  const scene = ev.scene ? 1 : 0;
  const vars = { name: save.player.name, team: teamName(save) };
  if (ev.type === "choice") {
    return modal(`<strong>${t("event")}</strong>${story(`eventChoice${scene}`, vars)}
      <button class="btn primary" id="chA">${t("eventPickFamily")}</button>
      <button class="btn" id="chB">${t("eventPickTeam")}</button>`);
  }
  const id = ev.id[0].toUpperCase() + ev.id.slice(1);
  return modal(`<strong>${t("event")}</strong>${story(`event${id}${scene}`, vars)}
    <button class="btn primary" id="evyes">${t("accept")}</button>
    <button class="btn" id="evno">${t("refuse")}</button>`);
}

function tableTab(save) {
  const rows = (save.league.table || []).slice().sort((a, b) => b.w - a.w || a.l - b.l);
  return `<div class="card"><table class="table"><thead><tr><th></th><th>W</th><th>L</th></tr></thead><tbody>
    ${rows.map((r) => `<tr class="${r.id === save.player.teamId ? "me" : ""}"><td>${r.name}</td><td>${r.w}</td><td>${r.l}</td></tr>`).join("")}
  </tbody></table></div>`;
}

function trainTab(save) {
  return `<div class="fx-skills">${ATTRS.map((a) => `<button class="tile fx-skill" data-train="${a}">${attrArt(a)}
    <div><span>${t(a)}<strong>${save.player.attrs[a]}</strong></span><div class="meter"><i style="width:${save.player.attrs[a]}%"></i></div></div><em>➜</em>
  </button>`).join("")}</div>`;
}

function lifeKeys() {
  return ["family", "team", "staff", "fans", "partner", "sponsors", "agent"];
}

function lifeTab(save) {
  return `<div class="stack">${lifeKeys().map((k) => `<button class="card rel-row life-card" data-rel="${k}">
    ${actionArt(k)}<div class="life-meta"><span>${t(k)}</span><div class="meter"><i style="width:${save.player.relationships[k] || 0}%"></i></div></div><span>${save.player.relationships[k] || 0}</span>
  </button>`).join("")}</div>`;
}

function shopTab(save) {
  const cats = ["shoe", "acc", "kit", "home", "car", "rec"];
  return `<div class="stack">
    <div class="card slot"><strong>${t("money")}</strong><span>${save.player.money}</span></div>
    ${state.shopError ? `<div class="err">${state.shopError}</div>` : ""}
    <div class="tile-grid shop-cats">${cats.map((c) => `<button class="tile ${state.shopCat === c ? "on" : ""}" data-cat="${c}">${itemArt(c)}<span>${t(c === "home" ? "shopHome" : c)}</span></button>`).join("")}</div>
    ${ITEMS.filter((i) => i.type === state.shopCat).map((item) => {
      const owned = ownsItem(save, item);
      const equipped = save.player.items[item.type] === item.id;
      return `<div class="card item-row">
        <div class="row">${itemArt(item)}<div><strong>${itemName(item)}</strong><div class="muted">${item.price} · ${bonusText(item)}</div></div></div>
        <button class="btn" data-buy="${item.id}" ${owned && !item.consume ? "disabled" : ""}>${equipped ? t("equipped") : owned && !item.consume ? t("owned") : t("buy")}</button>
      </div>`;
    }).join("")}
  </div>`;
}

function pageShell(title, body) {
  app.innerHTML = `<div class="shell stack"><div class="page-head">${backBtn()}<div class="brand">${title}</div></div>${body}${nav()}</div>`;
  bindBack(() => { state.page = null; render(); });
  bindCareer(false);
}

function renderRank() {
  pageShell(t("rankTitle"), `<div class="card stack">
    ${story("storyRank", { name: state.save.player.name, rank: rankingSpot(state.save) })}
    <div class="hero-num">#${rankingSpot(state.save)}</div>
    <div class="muted">${t("draftHint")}</div>
    <button class="btn primary" id="declare">${t("declare")}</button>
  </div>`);
  app.querySelector("#declare").onclick = () => { declareDraft(state.save); persist(); state.page = null; render(); };
}

function renderTrainLevels() {
  const attr = state.trainAttr;
  const save = state.save;
  pageShell(t(attr), `${save.player.energy < 12 ? `<div class="err">${t("needEnergy")}</div>` : ""}<div class="level-grid">${Array.from({ length: 30 }, (_, i) => {
    const level = i + 1;
    const open = levelUnlocked(save, attr, level);
    const stars = save.player.trainStars[attr][level] || 0;
    return `<button class="level-tile ${open ? "" : "locked"}" data-lv="${level}" ${open ? "" : "disabled"}>
      <span>${t("level")} ${level}</span>
      <span class="stars">${open ? "★".repeat(stars) + "☆".repeat(3 - stars) : t("locked")}</span>
    </button>`;
  }).join("")}</div>`);
  app.querySelectorAll("[data-lv]").forEach((b) => {
    b.onclick = () => startTrain(attr, Number(b.dataset.lv));
  });
}

function renderLifeRel() {
  const rel = state.lifeRel;
  const level = state.save.player.relationships[rel] || 0;
  pageShell(t(rel), `<div class="card stack">
    <div class="hero-num">${level}</div>
    <div class="meter"><i style="width:${level}%"></i></div>
    <div class="muted">${t(`rel${rel[0].toUpperCase()}${rel.slice(1)}`)}</div>
    <div class="muted">${t("energy")} ${state.save.player.energy}</div>
    <button class="btn primary" id="prog">${t("spendTime")}</button>
    <div class="err" id="lifeerr"></div>
  </div>`);
  app.querySelector("#prog").onclick = () => {
    const save = state.save;
    if (rel === "partner" && save.player.phase !== "college" && save.player.phase !== "nva") {
      app.querySelector("#lifeerr").textContent = t("noPartnerYet");
      return;
    }
    if (!runProgram(save, rel)) app.querySelector("#lifeerr").textContent = t("needEnergy");
    else { persist(); render(); }
  };
}

function kitButtons(save, opp, home) {
  const mine = teamKits(save.player.teamId);
  const theirs = teamKits(opp.id || "opp");
  return `<div class="stack">
    <div class="muted">${t("myTeam")} · ${t("homeKit")} / ${t("awayKit")}</div>
    <div class="row">
      <button class="pick ${save.player.kits.mine === "home" ? "on" : ""}" data-mk="home"><i class="kit-dot" style="background:${mine.home.shirt}"></i> ${t("homeKit")}</button>
      <button class="pick ${save.player.kits.mine === "away" ? "on" : ""}" data-mk="away"><i class="kit-dot" style="background:${mine.away.shirt}"></i> ${t("awayKit")}</button>
    </div>
    <div class="muted">${t("oppTeam")} · ${t("homeKit")} / ${t("awayKit")}</div>
    <div class="row">
      <button class="pick ${save.player.kits.opp === "home" ? "on" : ""}" data-ok="home"><i class="kit-dot" style="background:${theirs.home.shirt}"></i> ${t("homeKit")}</button>
      <button class="pick ${save.player.kits.opp === "away" ? "on" : ""}" data-ok="away"><i class="kit-dot" style="background:${theirs.away.shirt}"></i> ${t("awayKit")}</button>
    </div>
  </div>`;
}

function renderMatchPrep(sim) {
  const save = state.save;
  const fixture = nextFixture(save);
  const opp = opponentOf(save, fixture) || { id: "opp", name: "OPP" };
  if (!save.player.kits) save.player.kits = { mine: "home", opp: "away" };
  const shoe = ITEMS.find((i) => i.id === (save.player.items.shoe || "shoe0"));
  const acc = ITEMS.find((i) => i.id === (save.player.items.acc || "acc0"));
  const mineKits = teamKits(save.player.teamId);
  const oppKits = teamKits(opp.id || "opp");
  const mineKit = mineKits[save.player.kits.mine];
  const oppKit = oppKits[save.player.kits.opp];
  pageShell(t("matchPrep"), `<div class="card stack broadcast">
    <div class="energy-strip"><i style="width:${save.player.energy}%"></i><span>${t("energy")} ${save.player.energy}</span></div>
    <div class="versus">
      <div><i class="kit-orb big" style="background:${mineKit.shirt};border-color:${mineKit.trim}"></i><strong>${currentTeamName(save)}</strong></div>
      <span>${t("vs")}</span>
      <div><i class="kit-orb big" style="background:${oppKit.shirt};border-color:${oppKit.trim}"></i><strong>${opp.city ? `${opp.city} ${opp.name}` : opp.name}</strong></div>
    </div>
    ${kitButtons(save, opp, isHome(save, fixture))}
    <div class="tile-grid three">${["hard", "mid", "easy"].map((e) => `<button class="tile ${save.player.effort === e ? "on" : ""}" data-effort="${e}">${actionArt(e)}<span>${t(e)}</span></button>`).join("")}</div>
    ${save.player.position !== "L" && save.player.position !== "MB" ? `<div class="tile-grid three">${[["attack", "attackF"], ["defense", "defenseF"], ["balance", "balanceF"]].map(([id, label]) => `<button class="tile ${save.player.focus === id ? "on" : ""}" data-focus="${id}">${actionArt(label)}<span>${t(label)}</span></button>`).join("")}</div>` : ""}
    <button class="card slot" id="pickshoe"><div class="row">${itemArt(shoe)}<span>${itemName(shoe)}</span></div><span>${bonusText(shoe)}</span></button>
    <button class="card slot" id="pickacc"><div class="row">${itemArt(acc)}<span>${itemName(acc)}</span></div><span>${bonusText(acc)}</span></button>
    <button class="btn primary" id="gomatch">${sim ? t("sim") : t("startMatch")}</button>
  </div>`);
  app.querySelectorAll("[data-mk]").forEach((b) => { b.onclick = () => { save.player.kits.mine = b.dataset.mk; persist(); render(); }; });
  app.querySelectorAll("[data-ok]").forEach((b) => { b.onclick = () => { save.player.kits.opp = b.dataset.ok; persist(); render(); }; });
  app.querySelectorAll("[data-effort]").forEach((b) => { b.onclick = () => { save.player.effort = b.dataset.effort; persist(); render(); }; });
  app.querySelectorAll("[data-focus]").forEach((b) => { b.onclick = () => { save.player.focus = b.dataset.focus; persist(); render(); }; });
  app.querySelector("#pickshoe").onclick = () => { state.gearPick = "shoe"; state.page = "gear"; render(); };
  app.querySelector("#pickacc").onclick = () => { state.gearPick = "acc"; state.page = "gear"; render(); };
  app.querySelector("#gomatch").onclick = () => startMatch(sim);
}

function renderGearPick() {
  const save = state.save;
  const type = state.gearPick;
  pageShell(t(type), `<div class="card slot"><strong>${t("money")}</strong><span>${save.player.money}</span></div>
    ${state.shopError ? `<div class="err">${state.shopError}</div>` : ""}
    ${ITEMS.filter((i) => i.type === type).map((item) => {
      const owned = ownsItem(save, item);
      return `<button class="card item-row" data-eq="${item.id}">
        <div class="row">${itemArt(item)}<div><strong>${itemName(item)}</strong><div class="muted">${bonusText(item)}</div></div></div>
        <span>${save.player.items[type] === item.id ? t("equipped") : owned ? t("owned") : item.price}</span>
      </button>`;
    }).join("")}`);
  app.querySelector("#back").onclick = () => { state.page = state._prepBack || "matchPrep"; render(); };
  app.querySelectorAll("[data-eq]").forEach((b) => {
    b.onclick = () => {
      const item = ITEMS.find((i) => i.id === b.dataset.eq);
      if (!ownsItem(save, item) && !buyItem(save, item.id)) {
        state.shopError = t("needMoney");
        render();
        return;
      }
      state.shopError = "";
      equipItem(save, item.id);
      persist();
      render();
    };
  });
}

function offerIntro(save) {
  if (save.freeAgent === "deadline") return "storyOffersDeadline";
  if (save.freeAgent) return "storyOffersFree";
  if (save.player.phase === "idle") return "storyOffersIdle";
  return "storyOffersHs";
}

function renderOffers() {
  const save = state.save;
  const nva = Boolean(save.freeAgent) || save.player.phase === "nva";
  app.innerHTML = `<div class="shell stack"><div class="page-head">${backBtn()}<div class="brand">${t("offers")}</div></div>
    <div class="card">${story(offerIntro(save), { name: save.player.name })}</div>
    ${save.offers.map((o, i) => `<div class="card stack"><strong>${o.name}</strong>
      ${story(nva ? "storyOfferNva" : "storyOfferCollege", { team: o.name, name: save.player.name, minutes: o.minutes, pay: o.pay, years: o.years || 1 })}
      <div class="muted">${t("minutes")} ${o.minutes} · ${o.pay}</div>
      <button class="btn primary" data-off="${i}">${t("accept")}</button></div>`).join("")}
    <button class="btn" id="noall">${t("refuseAll")}</button></div>`;
  bindBack(() => { state.screen = "career"; state.page = null; state.tab = "home"; render(); });
  app.querySelectorAll("[data-off]").forEach((b) => { b.onclick = () => { acceptOffer(save, save.offers[Number(b.dataset.off)]); persist(); render(); }; });
  app.querySelector("#noall").onclick = () => { refuseAllOffers(save); persist(); render(); };
}

function renderProbes() {
  const p = state.save.probes[0];
  const scene = p.scene ? 1 : 0;
  app.innerHTML = `<div class="shell stack"><div class="page-head">${backBtn()}<strong>${p.name}</strong></div>
    <div class="card stack">${story(`storyProbe${scene}`, { name: state.save.player.name, college: p.name })}
      <button class="btn primary" id="yes">${t("accept")}</button><button class="btn" id="no">${t("refuse")}</button></div></div>`;
  bindBack(() => { state.save.probes.shift(); persist(); render(); });
  app.querySelector("#yes").onclick = () => { answerProbe(state.save, p.id, true); persist(); render(); };
  app.querySelector("#no").onclick = () => { answerProbe(state.save, p.id, false); persist(); render(); };
}

function renderDraft() {
  const d = state.save.draft;
  app.innerHTML = `<div class="shell stack"><div class="card stack">
    <div class="muted">${t("draftResult")}</div>
    ${story(d.drafted ? "storyDraftYes" : "storyDraftNo", { name: state.save.player.name, team: d.team || "", pick: d.pick || "" })}
    <div class="hero-num">${d.drafted ? d.pick : "—"}</div>
    <div>${d.drafted ? d.team : t("undrafted")}</div>
    <button class="btn primary" id="ok">${t("follow")}</button>
  </div></div>`;
  app.querySelector("#ok").onclick = () => { confirmDraft(state.save); persist(); render(); };
}

function renderTradeAsk() {
  const save = state.save;
  app.innerHTML = `<div class="shell stack"><div class="page-head">${backBtn()}<div class="brand">${t("tradeAsk")}</div></div>
    <div class="card stack">${story("storyTradeAsk", { name: save.player.name, team: teamName(save) })}
      <button class="btn primary" id="tradeyes">${t("tradeAsk")}</button>
      <button class="btn" id="tradeno">${t("refuse")}</button>
    </div></div>`;
  bindBack(() => { state.tradeAsk = false; render(); });
  app.querySelector("#tradeyes").onclick = () => { state.tradeAsk = false; requestTrade(save); persist(); render(); };
  app.querySelector("#tradeno").onclick = () => { state.tradeAsk = false; render(); };
}

function renderRenew() {
  const o = state.save.renewOffer;
  app.innerHTML = `<div class="shell stack"><div class="card stack">
    ${story("storyRenew", { name: state.save.player.name, team: teamName(state.save), salary: o.salary, years: o.years })}
    <div>${t("contract")} · ${o.salary} · ${o.years} ${t("years")}</div>
    <button class="btn primary" id="stay">${t("renew")}</button>
    <button class="btn" id="more">${t("askMore")}</button>
  </div></div>`;
  app.querySelector("#stay").onclick = () => { acceptRenew(state.save, o.salary, o.years); persist(); render(); };
  app.querySelector("#more").onclick = () => {
    const roll = randInt(0, 100) + state.save.player.relationships.agent / 4;
    acceptRenew(state.save, roll > 55 ? Math.round(o.salary * 1.18) : Math.round(o.salary * 0.96), o.years);
    persist();
    render();
  };
}

function renderRetired() {
  app.innerHTML = `<div class="shell stack">${header(state.save)}
    <div class="card"><div class="muted">${t("careerEnd")}</div><div class="hero-num">${state.save.player.titles}</div></div></div>`;
  bindLang();
  app.querySelector("#slots").onclick = () => { state.screen = "slots"; render(); };
}

function bindCareer(withNav = true) {
  const save = state.save;
  bindLang();
  app.querySelector("#slots")?.addEventListener("click", () => { state.screen = "slots"; state.page = null; render(); });
  if (withNav) app.querySelectorAll("[data-tab]").forEach((b) => { b.onclick = () => { state.tab = b.dataset.tab; state.page = null; render(); }; });
  else app.querySelectorAll("[data-tab]").forEach((b) => { b.onclick = () => { state.tab = b.dataset.tab; state.page = null; render(); }; });
  app.querySelector("#play")?.addEventListener("click", () => { state._prepBack = "matchPrep"; state.page = "matchPrep"; render(); });
  app.querySelector("#sim")?.addEventListener("click", () => { state._prepBack = "simPrep"; state.page = "simPrep"; render(); });
  app.querySelector("#sim1")?.addEventListener("click", () => { simInjuryGame(save); persist(); render(); });
  app.querySelector("#siminj")?.addEventListener("click", () => {
    while (save.player.injury > 0 && nextFixture(save)) simInjuryGame(save);
    persist();
    render();
  });
  app.querySelector("#rank")?.addEventListener("click", () => { state.page = "rank"; render(); });
  app.querySelector("#trade")?.addEventListener("click", () => { state.tradeAsk = true; render(); });
  app.querySelector("#retire")?.addEventListener("click", () => { save.player.phase = "retired"; persist(); render(); });
  app.querySelector("#idle")?.addEventListener("click", () => { idleAdvance(save); persist(); render(); });
  app.querySelector("#evyes")?.addEventListener("click", () => { resolveEvent(save, true); persist(); render(); });
  app.querySelector("#evno")?.addEventListener("click", () => { resolveEvent(save, false); persist(); render(); });
  app.querySelector("#chA")?.addEventListener("click", () => { resolveChoice(save, "family"); persist(); render(); });
  app.querySelector("#chB")?.addEventListener("click", () => { resolveChoice(save, "team"); persist(); render(); });
  app.querySelectorAll("[data-train]").forEach((b) => { b.onclick = () => { state.trainAttr = b.dataset.train; state.page = "trainAttr"; render(); }; });
  app.querySelectorAll("[data-rel]").forEach((b) => { b.onclick = () => { state.lifeRel = b.dataset.rel; state.page = "lifeRel"; render(); }; });
  app.querySelectorAll("[data-cat]").forEach((b) => { b.onclick = () => { state.shopCat = b.dataset.cat; render(); }; });
  app.querySelectorAll("[data-buy]").forEach((b) => { b.onclick = () => {
    state.shopError = buyItem(save, b.dataset.buy) ? "" : t("needMoney");
    persist();
    render();
  }; });
}

async function startMatch(sim) {
  const save = state.save;
  const fixture = nextFixture(save);
  const opp = opponentOf(save, fixture) || { name: "OPP", strength: 55 };
  if (sim) {
    applyMatchOutcome(save, simMatchResult(save, opp.strength || 55, isHome(save, fixture) || fixture?.home === "nat"));
    persist();
    state.page = null;
    render();
    return;
  }
  state.screen = "match";
  state.playGen += 1;
  const gen = state.playGen;
  app.innerHTML = `<div class="match-shell" id="matchroot"></div>`;
  const result = await playInteractiveMatch(
    app.querySelector("#matchroot"),
    save,
    opp,
    isHome(save, fixture) || fixture?.home === "nat",
    null,
    () => { state.playGen += 1; },
    persist,
  );
  if (state.playGen !== gen || !result) {
    state.screen = "career";
    state.page = "matchPrep";
    render();
    return;
  }
  applyMatchOutcome(save, result);
  persist();
  state.screen = "career";
  state.page = null;
  render();
}

async function startTrain(attr, level) {
  const save = state.save;
  if (save.player.energy < 12) {
    state.page = "trainAttr";
    render();
    return;
  }
  state.screen = "trainplay";
  state.playGen += 1;
  const gen = state.playGen;
  app.innerHTML = `<div class="shell stack"><div class="page-head">${backBtn()}<div>${t(attr)} · ${t("level")} ${level}</div></div><div id="stage"></div><div class="err" id="trainerr"></div></div>`;
  app.querySelector("#back").onclick = () => { state.playGen += 1; state.screen = "career"; state.page = "trainAttr"; render(); };
  const { playTraining } = await import("./train.js");
  const result = await playTraining(app.querySelector("#stage"), attr, level);
  if (state.playGen !== gen) return;
  trainAttr(save, attr, result.hits, level);
  persist();
  state.screen = "career";
  state.page = "trainAttr";
  render();
}

async function boot() {
  setLang(getLang());
  const session = getSession();
  if (!session?.token) { state.screen = "auth"; render(); return; }
  try {
    if (navigator.onLine) {
      const me = await api("/api/me");
      await enterGame(me.user);
      return;
    }
  } catch { /* local */ }
  if (session.user) { await enterGame(session.user); return; }
  state.screen = "auth";
  render();
}

boot();
window.addEventListener("online", () => {
  if (state.user) syncSlots(state.user.id, state.slots);
});
