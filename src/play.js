import { t } from "./i18n.js";
import { currentTeamName } from "./engine/career.js";
import { matchDifficulty, momentCount, pickMomentKind, willStartOnCourt } from "./engine/match.js";
import { clamp } from "./engine/util.js";
import { teamKits } from "./ui/kits.js";
import { playMomentFx } from "./ui/nva-fx/index.js";

const SPEEDS = [
  { rate: 1, label: ">" },
  { rate: 3, label: ">>" },
  { rate: 5, label: ">>>" },
];

function speedOf(save) {
  const saved = save.player.matchSpeed || 1;
  if (saved >= 4) return 5;
  if (saved >= 1.4) return 3;
  return 1;
}

function wait(ms, save) {
  return new Promise((r) => setTimeout(r, ms / speedOf(save)));
}

function kitsFor(save, opp, home) {
  const mine = teamKits(save.player.teamId);
  const theirs = teamKits(opp.id || "opp");
  const mineKit = mine[save.player.kits?.mine || (home ? "home" : "away")];
  const oppKit = theirs[save.player.kits?.opp || (home ? "away" : "home")];
  return { mineKit, oppKit, homeSide: Boolean(home) };
}

export async function playMoment(root, save, kits, _decide, score) {
  const kind = pickMomentKind(save);
  root.innerHTML = `<div style="position:relative;height:100dvh"></div>`;
  const r = await playMomentFx(root.firstElementChild, kind, {
    kit: kits.mineKit,
    oppKit: kits.oppKit,
    lives: null,
    score,
    level: clamp((save.player.overall - 30) / 90, 0, 0.6),
    judge: (shot) => {
      const defended = !shot.fault && (kind === "serve" ? !shot.ace : kind === "attack" && shot.outcome === "inPlay");
      const won = !shot.fault && (kind === "serve" ? Boolean(shot.ace) : kind === "attack" ? shot.outcome === "point" : Boolean(shot.win));
      const why = shot.fault === "net" ? t("faultNet") : shot.fault === "out" ? t("faultOut") : shot.fault ? t("missBall") : defended ? t("lineDefend") : t(kind);
      return { title: won ? t("pointWon") : defended ? t("pointDefend") : t("pointLost"), sub: why, win: won };
    },
  });
  if (!r) return { kind, quality: 0, missed: true, won: false, shot: { fault: "out" } };
  const assist = kind === "set" && !r.fault && r.quality > 0.45;
  return { kind, quality: r.quality, assist, missed: Boolean(r.fault), won: r.won, shot: { fault: r.fault === "miss" ? "out" : r.fault } };
}

function lineFor(save, opp, homeTurn) {
  const name = save.player.name;
  const oppName = opp.city ? `${opp.city} ${opp.name}` : opp.name;
  const pool = homeTurn
    ? ["lineWatch", "lineBuild", "lineRally", "lineHomeServe", "lineHomeDig", "lineHomeSet", "lineHomeBlock", "lineHomeTip", "lineHomePipe", "lineHomeCover"]
    : ["lineOppServe", "lineOppDef", "lineAlive", "lineOppAttack", "lineOppBlock", "lineOppAce", "lineOppSave", "lineOppError", "lineOppLong", "lineOppQuick"];
  const key = pool[Math.floor(Math.random() * pool.length)];
  const text = t(key).replace("{name}", name).replace("{opp}", oppName);
  return { text, mine: homeTurn };
}

async function playRally(save) {
  await wait(280, save);
}

export async function playInteractiveMatch(root, save, opp, home, onBenchSim, onLeave, onPersist) {
  const kits = kitsFor(save, opp, home);
  const mineName = currentTeamName(save);
  const oppName = opp.city ? `${opp.city} ${opp.name}` : opp.name;
  let setsFor = 0;
  let setsAgainst = 0;
  let ratingSum = 0;
  let ratingN = 0;
  let onCourt = willStartOnCourt(save);
  let entered = onCourt;
  let left = false;
  let skipBench = false;
  let leftMatch = false;
  let pointNo = 0;
  let mounted = false;
  let call = "";
  const feed = [];

  const paint = (setNo, a, b) => {
    const canFocus = save.player.position !== "L" && save.player.position !== "MB";
    if (!mounted) {
      root.innerHTML = `
      <div class="match-app">
        <div class="scorebar">
          <button class="btn ghost" id="leave">${t("back")}</button>
          <div class="score-mid">
            <strong id="scA">${a}</strong>
            <span id="scSet">${t("setN")} ${setNo} · ${setsFor}–${setsAgainst}</span>
            <strong id="scB">${b}</strong>
          </div>
          <div class="row speed">
            ${SPEEDS.map((s) => `<button class="btn ${speedOf(save) === s.rate ? "on" : ""}" data-spd="${s.rate}" aria-label="${t("speed")} ${s.label}">${s.label}</button>`).join("")}
          </div>
        </div>
        <div class="energy-strip"><i style="width:${save.player.energy}%"></i><span>${t("energy")} ${save.player.energy}</span></div>
        <div class="match-names"><span>${mineName}</span><span id="courtState">${onCourt ? t("court") : t("bench")}</span><span>${oppName}</span></div>
        <div class="feed" id="feed">${feed.slice(-7).map((x) => `<p class="${x.mine ? "mine" : "opp"}"><b>${x.n}</b>${x.text}</p>`).join("")}</div>
        ${!onCourt ? `<button class="btn" id="simbench">${t("simBench")}</button>` : ""}
        <div class="match-dock">
          <div class="icon-row" id="effortRow">
            ${[["hard", "▲"], ["mid", "●"], ["easy", "▼"]].map(([e, glyph]) => `<button class="icon-pick ${save.player.effort === e ? "on" : ""}" data-effort="${e}" aria-label="${t(e)}"><b>${glyph}</b><span>${t(e)}</span></button>`).join("")}
          </div>
          ${canFocus ? `<div class="icon-row" id="focusRow">
            ${[["attack", "✦"], ["defense", "▣"], ["balance", "◎"]].map(([id, glyph]) => `<button class="icon-pick ${save.player.focus === id ? "on" : ""}" data-focus="${id}" aria-label="${t(id === "attack" ? "attackF" : id === "defense" ? "defenseF" : "balanceF")}"><b>${glyph}</b><span>${t(id === "attack" ? "attackF" : id === "defense" ? "defenseF" : "balanceF")}</span></button>`).join("")}</div>` : ""}
        </div>
      </div>`;
      mounted = true;
      root.querySelectorAll("[data-spd]").forEach((btn) => {
        btn.onclick = () => {
          save.player.matchSpeed = Number(btn.dataset.spd);
          root.querySelectorAll("[data-spd]").forEach((el) => el.classList.toggle("on", Number(el.dataset.spd) === save.player.matchSpeed));
        };
      });
      root.querySelectorAll("[data-effort]").forEach((btn) => {
        btn.onclick = () => {
          save.player.effort = btn.dataset.effort;
          onPersist?.();
          root.querySelectorAll("[data-effort]").forEach((el) => el.classList.toggle("on", el.dataset.effort === save.player.effort));
        };
      });
      root.querySelectorAll("[data-focus]").forEach((btn) => {
        btn.onclick = () => {
          save.player.focus = btn.dataset.focus;
          onPersist?.();
          root.querySelectorAll("[data-focus]").forEach((el) => el.classList.toggle("on", el.dataset.focus === save.player.focus));
        };
      });
      const leave = root.querySelector("#leave");
      if (leave) leave.onclick = () => { leftMatch = true; onLeave?.(); };
    }
    const scA = root.querySelector("#scA");
    if (scA) scA.textContent = String(a);
    const scB = root.querySelector("#scB");
    if (scB) scB.textContent = String(b);
    const scSet = root.querySelector("#scSet");
    if (scSet) scSet.textContent = `${t("setN")} ${setNo} · ${setsFor}–${setsAgainst}`;
    const courtState = root.querySelector("#courtState");
    if (courtState) courtState.textContent = onCourt ? t("court") : t("bench");
    const feedEl = root.querySelector("#feed");
    if (feedEl) feedEl.innerHTML = feed.slice(-7).map((x) => `<p class="${x.mine ? "mine" : "opp"}"><b>${x.n}</b>${x.text}</p>`).join("");
    const bench = root.querySelector("#simbench");
    if (bench) bench.onclick = () => { skipBench = true; onBenchSim?.(); };
  };

  const openMoment = () => {
    mounted = false;
    root.innerHTML = `<div class="match-app moment-mode" id="momentroot"></div>`;
    return root.querySelector("#momentroot");
  };

  for (let set = 1; set <= 5; set += 1) {
    if (setsFor === 3 || setsAgainst === 3) break;
    const target = set === 5 ? 15 : 25;
    let a = 0;
    let b = 0;
    onCourt = set === 1 ? onCourt : willStartOnCourt(save);
    entered = onCourt;
    left = false;
    let momentsLeft = momentCount(save, onCourt);
    const oppStr = opp.strength || 55;
    const diff = matchDifficulty(save);

    while (!((a >= target || b >= target) && Math.abs(a - b) >= 2)) {
      if (leftMatch) return null;
      paint(set, a, b);
      if (!onCourt) {
        pointNo += 1;
        const line = lineFor(save, opp, false);
        call = line.text;
        feed.push({ ...line, n: pointNo });
        paint(set, a, b);
        if (!skipBench) await playRally(save);
        if (leftMatch) return null;
        if (!skipBench && Math.random() < 0.08 && !entered) {
          onCourt = true;
          entered = true;
          momentsLeft = momentCount(save, true);
          mounted = false;
        }
        if (skipBench) {
          while (!((a >= target || b >= target) && Math.abs(a - b) >= 2)) {
            const p = clamp(0.46 + (save.player.overall - oppStr) / 180 + diff - 0.01, 0.28, 0.72);
            if (Math.random() < p) a += 1;
            else b += 1;
          }
          skipBench = false;
          break;
        }
        const benchPoint = clamp(0.46 + (save.player.overall - oppStr) / 180 + diff - 0.01, 0.28, 0.72);
        if (Math.random() < benchPoint) a += 1;
        else b += 1;
        continue;
      } else if (momentsLeft > 0 && Math.random() < 0.28) {
        pointNo += 1;
        call = `${t("chanceFor")} ${save.player.name}!`;
        feed.push({ text: call, mine: true, n: pointNo });
        paint(set, a, b);
        await wait(900, save);
        if (leftMatch) return null;
        const stage = openMoment();
        const score = { home: mineName, away: oppName, homePoints: a, awayPoints: b, set };
        const moment = await playMoment(stage, save, kits, null, score);
        if (leftMatch) return null;
        momentsLeft -= 1;
        ratingSum += moment.quality * 100;
        ratingN += 1;
        if (moment.won) a += 1;
        else b += 1;
        if (moment.missed) call = moment.shot.fault === "net" ? t("faultNet") : moment.shot.fault === "out" ? t("faultOut") : t("missBall");
        else call = moment.won ? t("lineWin").replace("{name}", save.player.name) : t("lineLose");
        feed.push({ text: call, mine: moment.won, n: pointNo });
        if (save.player.effort === "easy" && Math.random() < 0.12 && !left) {
          onCourt = false;
          left = true;
        }
        continue;
      }

      pointNo += 1;
      const p = clamp(0.46 + (save.player.overall - oppStr) / 180 + diff + (onCourt ? 0.03 : -0.01), 0.28, 0.72);
      const homePoint = Math.random() < p;
      if (homePoint) a += 1;
      else b += 1;
      if (Math.random() < 0.45) {
        const line = lineFor(save, opp, homePoint);
        call = line.text;
        feed.push({ ...line, n: pointNo });
        paint(set, a, b);
        await playRally(save);
      } else {
        paint(set, a, b);
        await wait(160, save);
      }
      if (leftMatch) return null;

      if (onCourt && momentsLeft === 0 && Math.random() < 0.04 && !left && a + b > 8) {
        onCourt = false;
        left = true;
        mounted = false;
      }
    }
    if (a > b) setsFor += 1;
    else setsAgainst += 1;
  }

  const win = setsFor > setsAgainst;
  const rating = ratingN ? Math.round(ratingSum / ratingN) : Math.round(save.player.overall * 0.7);
  return { win, rating, setsFor, setsAgainst };
}
