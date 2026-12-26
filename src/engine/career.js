import { ATTRS, COLLEGES, ITEMS, NVA_TEAMS, teamLabel } from "../data/world.js";
import { computeOverall, draftBand, refreshPlayer } from "./overall.js";
import {
  applyResult,
  collegeSchedule,
  conferenceSeeds,
  emptyTable,
  generateHsLeague,
  nvaSchedule,
  playIn,
  roundRobin,
  simOtherGames,
  sortTable,
} from "./season.js";
import { clamp, pick, randInt, shuffle } from "./util.js";

export function createCareer({ name, gender, position, country, countryName, number }) {
  const attrs = {};
  for (const key of ATTRS) attrs[key] = 45;
  const teams = generateHsLeague(country, countryName);
  const player = {
    name,
    gender,
    position,
    country,
    countryName,
    number: Math.max(1, Math.min(99, Number(number) || 7)),
    tutorialDone: false,
    matchSpeed: 1,
    kits: { mine: "home", opp: "away" },
    age: 17,
    attrs,
    overall: 45,
    energy: 100,
    money: 120,
    phase: "hs",
    teamId: "hs0",
    collegeYear: 0,
    nvaYear: 0,
    injury: 0,
    titles: 0,
    relationships: {
      family: 62,
      team: 55,
      staff: 55,
      fans: 40,
      partner: 0,
      sponsors: 0,
      agent: 0,
    },
    partnerOn: false,
    items: { home: "home1", shoe: "shoe0", acc: "acc0" },
    shoeWear: 0,
    accWear: 0,
    contract: { salary: 0, years: 1, kind: "allowance" },
    warningTrade: false,
    focus: position === "L" ? "defense" : position === "MB" ? "attack" : "balance",
    effort: "mid",
    seasonRating: 50,
    trainLevel: { serve: 1, receive: 1, set: 1, attack: 1, block: 1, physical: 1, positioning: 1 },
    trainStars: {
      serve: Array(31).fill(0),
      receive: Array(31).fill(0),
      set: Array(31).fill(0),
      attack: Array(31).fill(0),
      block: Array(31).fill(0),
      physical: Array(31).fill(0),
      positioning: Array(31).fill(0),
    },
  };
  refreshPlayer(player);
  const fullSchedule = roundRobin(teams.map((t) => t.id), true);
  const schedule = fullSchedule.filter((g) => g.home === "hs0" || g.away === "hs0");
  return {
    updatedAt: Date.now(),
    player,
    week: 0,
    calendarYear: 1,
    seasonLock: false,
    league: {
      kind: "hs",
      teams,
      table: emptyTable(teams),
      schedule,
      fullSchedule,
      index: 0,
      stage: "regular",
      playoff: null,
    },
    offers: [],
    probes: [],
    event: null,
    lastMatch: null,
    draft: null,
    message: "",
    trainedIdle: false,
    idleMid: false,
    national: null,
    freeAgent: false,
    history: [],
  };
}

export function currentTeams(save) {
  if (save.player.phase === "nva") return NVA_TEAMS.map((t) => ({ ...t, strength: 58 + (t.id.charCodeAt(0) % 18) }));
  if (save.player.phase === "college") return COLLEGES.map((t) => ({ ...t, strength: 50 + (t.id.charCodeAt(1) % 16) }));
  return save.league.teams;
}

export function currentTeamName(save) {
  const team = currentTeams(save).find((t) => t.id === save.player.teamId);
  return team ? teamLabel(team) || team.name : "—";
}

export function nextFixture(save) {
  if (save.player.phase === "idle" || save.player.phase === "retired") return null;
  if (save.national && save.national.active) {
    const g = save.national.games[save.national.index];
    return g ? { ...g, national: true } : null;
  }
  if (save.league.stage === "regular") return save.league.schedule[save.league.index] || null;
  if (save.league.playoff) return save.league.playoff.current;
  return null;
}

export function opponentOf(save, fixture) {
  if (!fixture) return null;
  const id = fixture.home === save.player.teamId ? fixture.away : fixture.home;
  if (fixture.national) return { id, name: fixture.awayName || fixture.homeName || id };
  return currentTeams(save).find((t) => t.id === id);
}

export function isHome(save, fixture) {
  return fixture && fixture.home === save.player.teamId;
}

function payPlayer(save) {
  const p = save.player;
  if (p.contract.kind === "allowance") p.money += 18;
  else p.money += Math.round(p.contract.salary / 14);
  if (p.relationships.sponsors > 20) p.money += Math.round(p.relationships.sponsors / 4);
}

function recoverEnergy(save, amount) {
  const home = ITEMS.find((i) => i.id === save.player.items.home);
  const car = ITEMS.find((i) => i.id === save.player.items.car);
  const bonus = (home?.bonus.energy || 0) + (car?.bonus.energy || 0) + Math.round(save.player.relationships.family / 20);
  save.player.energy = clamp(save.player.energy + amount + bonus, 0, 100);
}

function wearGear(save) {
  const shoe = ITEMS.find((i) => i.id === save.player.items.shoe);
  const acc = ITEMS.find((i) => i.id === save.player.items.acc);
  if (shoe) {
    save.player.shoeWear += 1;
    if (save.player.shoeWear >= shoe.durability) {
      delete save.player.items.shoe;
      save.player.shoeWear = 0;
    }
  }
  if (acc) {
    save.player.accWear += 1;
    if (save.player.accWear >= acc.durability) {
      delete save.player.items.acc;
      save.player.accWear = 0;
    }
  }
}

export function gearBonus(save) {
  const bonus = {};
  for (const id of Object.values(save.player.items)) {
    const item = ITEMS.find((i) => i.id === id);
    if (!item) continue;
    for (const [k, v] of Object.entries(item.bonus || {})) {
      if (ATTRS.includes(k)) bonus[k] = (bonus[k] || 0) + v;
    }
  }
  return bonus;
}

export function effectiveAttrs(save) {
  const attrs = { ...save.player.attrs };
  const bonus = gearBonus(save);
  for (const [k, v] of Object.entries(bonus)) attrs[k] += v;
  return attrs;
}

function bumpRel(save, key, delta) {
  if (key === "partner" && save.player.phase !== "college" && save.player.phase !== "nva") return;
  save.player.relationships[key] = clamp((save.player.relationships[key] || 0) + delta, 0, 100);
}

function maybeEvent(save) {
  if (save.event || Math.random() > 0.18) return;
  if (Math.random() < 0.4) {
    save.event = { type: "choice", a: "family", b: "team", cost: 8, scene: randInt(0, 1) };
    return;
  }
  const pool = [
    { type: "binary", id: "family", rel: "family", cost: 8, good: 8, bad: -6 },
    { type: "binary", id: "team", rel: "team", cost: 8, good: 7, bad: -5 },
    { type: "binary", id: "staff", rel: "staff", cost: 6, good: 6, bad: -7 },
    { type: "binary", id: "fans", rel: "fans", cost: 7, good: 6, bad: -4 },
  ];
  if (save.player.phase === "college" || save.player.phase === "nva") {
    pool.push({ type: "binary", id: "partner", rel: "partner", cost: 8, good: 8, bad: -6 });
    pool.push({ type: "binary", id: "agent", rel: "agent", cost: 5, good: 5, bad: -4 });
  }
  save.event = { ...pick(pool), scene: randInt(0, 1) };
}

export function resolveEvent(save, accept) {
  if (!save.event) return;
  const ev = save.event;
  if (ev.type === "choice") {
    save.event = null;
    return;
  }
  if (accept) {
    save.player.energy = clamp(save.player.energy - ev.cost, 0, 100);
    bumpRel(save, ev.rel, ev.good);
  } else bumpRel(save, ev.rel, ev.bad);
  save.event = null;
}

export function resolveChoice(save, rel) {
  const ev = save.event;
  if (!ev || ev.type !== "choice") return;
  const other = rel === ev.a ? ev.b : ev.a;
  save.player.energy = clamp(save.player.energy - ev.cost, 0, 100);
  bumpRel(save, rel, 8);
  bumpRel(save, other, -3);
  save.event = null;
}

export function restDay(save) {
  recoverEnergy(save, 16);
  bumpRel(save, "family", 2);
}

export function buyItem(save, itemId) {
  const item = ITEMS.find((i) => i.id === itemId);
  if (!item || save.player.money < item.price) return false;
  save.player.money -= item.price;
  if (item.consume) {
    save.player.energy = clamp(save.player.energy + (item.bonus.energy || 0), 0, 100);
    return true;
  }
  save.player.items[item.type] = item.id;
  save.player.owned = save.player.owned || {};
  save.player.owned[item.id] = true;
  if (item.type === "shoe") save.player.shoeWear = 0;
  if (item.type === "acc") save.player.accWear = 0;
  if (item.bonus.family) bumpRel(save, "family", item.bonus.family);
  if (item.bonus.fans) bumpRel(save, "fans", item.bonus.fans);
  if (item.bonus.partner) bumpRel(save, "partner", item.bonus.partner);
  return true;
}

export function equipItem(save, itemId) {
  const item = ITEMS.find((i) => i.id === itemId);
  if (!item) return false;
  if (item.price > 0 && !(save.player.owned && save.player.owned[item.id]) && save.player.items[item.type] !== item.id) {
    return false;
  }
  save.player.items[item.type] = item.id;
  return true;
}

export function ownsItem(save, item) {
  if (!item) return false;
  if (item.price === 0) return true;
  return Boolean(save.player.owned?.[item.id] || save.player.items[item.type] === item.id);
}

export function runProgram(save, rel) {
  if (rel === "partner" && save.player.phase !== "college" && save.player.phase !== "nva") return false;
  if (save.player.energy < 14) return false;
  save.player.energy -= 14;
  bumpRel(save, rel, 8);
  return true;
}

export function ensureTrainLevels(save) {
  if (!save.player.trainLevel) {
    save.player.trainLevel = { serve: 1, receive: 1, set: 1, attack: 1, block: 1, physical: 1, positioning: 1 };
  }
  if (!save.player.trainStars) save.player.trainStars = {};
  for (const key of ATTRS) {
    save.player.trainLevel[key] = Math.max(1, Math.min(30, save.player.trainLevel[key] || 1));
    if (!Array.isArray(save.player.trainStars[key])) save.player.trainStars[key] = Array(31).fill(0);
  }
  if (!save.player.number) save.player.number = 7;
  if (!save.player.items.shoe) save.player.items.shoe = "shoe0";
  if (!save.player.items.acc) save.player.items.acc = "acc0";
  if (save.player.tutorialDone == null) save.player.tutorialDone = true;
}

export function levelUnlocked(save, attr, level) {
  if (level <= 1) return true;
  return (save.player.trainStars?.[attr]?.[level - 1] || 0) >= 1;
}

export function trainAttr(save, attr, hits, level, opts = {}) {
  const cost = 12;
  if (!opts.free && save.player.energy < cost) return false;
  if (!opts.free && save.player.phase === "idle" && save.trainedIdle) return false;
  ensureTrainLevels(save);
  const chosen = Math.max(1, Math.min(30, level || 1));
  if (!levelUnlocked(save, attr, chosen)) return false;
  if (!opts.free) save.player.energy -= cost;
  let gain = 0;
  if (hits >= 3) gain = 2;
  else if (hits === 2) gain = 1;
  else if (hits === 1 && chosen <= 12) gain = 1;
  save.player.attrs[attr] += gain;
  save.player.trainStars[attr][chosen] = Math.max(save.player.trainStars[attr][chosen] || 0, hits);
  if (hits >= 1) save.player.trainLevel[attr] = Math.max(save.player.trainLevel[attr], Math.min(30, chosen + 1));
  refreshPlayer(save.player);
  if (!opts.free && save.player.phase === "idle") save.trainedIdle = true;
  bumpRel(save, "staff", 1);
  return { gain, hits, level: chosen, stars: save.player.trainStars[attr][chosen] };
}

export function rankingSpot(save) {
  return Math.max(1, Math.round(540 - save.player.overall * 5.1 - save.player.seasonRating * 0.4));
}

export function effortCost(effort) {
  if (effort === "hard") return 16;
  if (effort === "easy") return 7;
  return 11;
}

export function applyMatchOutcome(save, result) {
  const p = save.player;
  const fixture = nextFixture(save);
  p.energy = clamp(p.energy - effortCost(p.effort), 0, 100);
  payPlayer(save);
  wearGear(save);
  recoverEnergy(save, 4);
  p.seasonRating = clamp(Math.round(p.seasonRating * 0.8 + result.rating * 0.2), 1, 99);
  if (result.win) {
    bumpRel(save, "team", 2);
    bumpRel(save, "fans", 2);
    bumpRel(save, "staff", p.effort === "easy" ? -2 : 2);
  } else {
    bumpRel(save, "staff", p.effort === "easy" ? -3 : -1);
    bumpRel(save, "fans", -1);
  }
  if (result.rating >= 70) {
    const keys = ATTRS;
    p.attrs[pick(keys)] += 1;
  }
  refreshPlayer(p);
  if (Math.random() < 0.06) p.injury = randInt(1, 10);

  if (fixture?.national) {
    const g = save.national.games[save.national.index];
    g.win = result.win;
    save.national.index += 1;
    if (save.national.index >= save.national.games.length) {
      if (save.national.games.filter((x) => x.win).length >= 2) p.titles += 1;
      save.national.active = false;
      save.national.finished = true;
    }
    maybeTradeWarning(save);
    maybeEvent(save);
    return;
  }

  const homeWin = fixture.home === p.teamId ? result.win : !result.win;
  applyResult(save.league.table, fixture.home, fixture.away, homeWin);
  if (save.league.fullSchedule) {
    if (!save.league.cpuGames) {
      save.league.cpuGames = save.league.fullSchedule.filter((g) => g.home !== p.teamId && g.away !== p.teamId);
      save.league.cpuIndex = 0;
    }
    for (let i = 0; i < 3 && save.league.cpuIndex < save.league.cpuGames.length; i += 1) {
      const game = save.league.cpuGames[save.league.cpuIndex];
      save.league.cpuIndex += 1;
      const home = currentTeams(save).find((t) => t.id === game.home);
      const away = currentTeams(save).find((t) => t.id === game.away);
      const hs = home?.strength || 50;
      const as = away?.strength || 50;
      applyResult(save.league.table, game.home, game.away, Math.random() < hs / (hs + as));
    }
  } else {
    simOtherGames(save.league.table, currentTeams(save), p.teamId);
    simOtherGames(save.league.table, currentTeams(save), p.teamId);
  }

  if (save.league.stage === "regular") {
    save.league.index += 1;
    if (save.league.index >= save.league.schedule.length) startPlayoffs(save);
  } else if (save.league.playoff) {
    advancePlayoff(save, result.win);
  }

  if (p.phase === "hs" && save.league.index > 3 && save.league.index % 4 === 0) pushProbe(save);
  maybeTradeWarning(save);
  maybeEvent(save);
  checkSeasonEnd(save);
}

function maybeTradeWarning(save) {
  const p = save.player;
  if (p.phase !== "nva") return;
  p.warningTrade = p.seasonRating < 48 && p.relationships.staff < 40;
  if (p.warningTrade && Math.random() < 0.25) forceTrade(save);
}

export function forceTrade(save) {
  const others = NVA_TEAMS.filter((t) => t.id !== save.player.teamId);
  const next = pick(others);
  save.player.teamId = next.id;
  save.player.warningTrade = false;
  bumpRel(save, "staff", 8);
  save.message = teamLabel(next);
  startNvaSeason(save, true);
}

export function requestTrade(save) {
  if (save.player.phase !== "nva") return;
  forceTrade(save);
}

function startPlayoffs(save) {
  const kind = save.league.kind;
  if (kind === "hs") {
    const seeds = sortTable(save.league.table);
    save.league.stage = "playoffs";
    save.league.playoff = {
      round: "semi",
      seeds,
      current: seeds[0].id === save.player.teamId || seeds[3].id === save.player.teamId
        ? { home: seeds[0].id, away: seeds[3].id, bestOf: 1 }
        : seeds[1].id === save.player.teamId || seeds[2].id === save.player.teamId
          ? { home: seeds[1].id, away: seeds[2].id, bestOf: 1 }
          : null,
      waiting: true,
    };
    if (!playerInGame(save, save.league.playoff.current)) simHsPlayoffToPlayer(save);
    return;
  }

  const east = conferenceSeeds(save.league.table, "E");
  const west = conferenceSeeds(save.league.table, "W");
  save.league.stage = "playin";
  save.league.playoff = {
    east,
    west,
    east8: playIn(east),
    west8: playIn(west),
    round: "qf",
    series: null,
    current: null,
  };
  save.league.stage = "playoffs";
  beginBracket(save);
}

function playerInGame(save, game) {
  return game && (game.home === save.player.teamId || game.away === save.player.teamId);
}

function simHsPlayoffToPlayer(save) {
  const seeds = save.league.playoff.seeds;
  const playerId = save.player.teamId;
  const rank = seeds.findIndex((s) => s.id === playerId);
  if (rank > 3) {
    save.league.playoff.current = null;
    save.league.stage = "done";
    return;
  }
  if (rank === 0 || rank === 3) save.league.playoff.current = { home: seeds[0].id, away: seeds[3].id, bestOf: 1 };
  else save.league.playoff.current = { home: seeds[1].id, away: seeds[2].id, bestOf: 1 };
}

function beginBracket(save) {
  const conf = save.league.playoff.east8.some((t) => t.id === save.player.teamId)
    ? save.league.playoff.east8
    : save.league.playoff.west8.some((t) => t.id === save.player.teamId)
      ? save.league.playoff.west8
      : null;
  if (!conf) {
    save.league.playoff.current = null;
    save.league.stage = "done";
    return;
  }
  const idx = conf.findIndex((t) => t.id === save.player.teamId);
  const opp = conf[7 - idx];
  const bestOf = save.league.kind === "nva" ? 7 : 1;
  save.league.playoff.series = { w: 0, l: 0, need: Math.ceil(bestOf / 2), opp: opp.id };
  save.league.playoff.current = {
    home: save.player.teamId,
    away: opp.id,
    bestOf,
  };
}

function advancePlayoff(save, win) {
  const po = save.league.playoff;
  if (save.league.kind === "hs") {
    if (!win) {
      save.league.stage = "done";
      po.current = null;
      return;
    }
    if (po.round === "semi") {
      po.round = "final";
      const rank = po.seeds.findIndex((s) => s.id === save.player.teamId);
      const otherA = rank === 0 || rank === 3 ? po.seeds[1] : po.seeds[0];
      const otherB = rank === 0 || rank === 3 ? po.seeds[2] : po.seeds[3];
      const otherWinner = Math.random() > 0.5 ? otherA : otherB;
      po.current = { home: save.player.teamId, away: otherWinner.id, bestOf: 1 };
      return;
    }
    save.player.titles += 1;
    save.league.stage = "done";
    po.current = null;
    return;
  }

  if (win) po.series.w += 1;
  else po.series.l += 1;
  if (po.series.w >= po.series.need) {
    if (po.round === "qf") po.round = "sf";
    else if (po.round === "sf") po.round = "cf";
    else if (po.round === "cf") po.round = "final";
    else {
      save.player.titles += 1;
      save.league.stage = "done";
      po.current = null;
      return;
    }
    const nextOpp = pick(currentTeams(save).filter((t) => t.id !== save.player.teamId));
    po.series = { w: 0, l: 0, need: po.current.bestOf === 7 ? 4 : 1, opp: nextOpp.id };
    po.current = { home: save.player.teamId, away: nextOpp.id, bestOf: save.league.kind === "nva" ? 7 : 1 };
    return;
  }
  if (po.series.l >= po.series.need) {
    save.league.stage = "done";
    po.current = null;
    return;
  }
  po.current = {
    home: po.series.w + po.series.l % 2 === 0 ? save.player.teamId : po.series.opp,
    away: po.series.w + po.series.l % 2 === 0 ? po.series.opp : save.player.teamId,
    bestOf: save.league.kind === "nva" ? 7 : 1,
  };
}

function pushProbe(save) {
  const college = pick(COLLEGES);
  if (save.probes.some((p) => p.id === college.id)) return;
  save.probes.push({
    id: college.id,
    name: college.name,
    minutes: randInt(40, 90),
    pay: randInt(40, 90),
    prestige: randInt(40, 90),
    scene: randInt(0, 1),
  });
}

export function answerProbe(save, id, accept) {
  const probe = save.probes.find((p) => p.id === id);
  save.probes = save.probes.filter((p) => p.id !== id);
  if (accept && probe) save.lockedCollege = probe;
}

function makeOffers(save, kind) {
  const pool = kind === "college" ? shuffle(COLLEGES).slice(0, 3) : shuffle(NVA_TEAMS).slice(0, 3);
  return pool.map((t) => ({
    id: t.id,
    name: teamLabel(t) || t.name,
    minutes: randInt(35, 92),
    pay: kind === "college" ? randInt(35, 95) : randInt(400, 1800) + save.player.relationships.agent * 4,
    prestige: randInt(40, 95),
    years: kind === "nva" ? randInt(1, 4) : 1,
  }));
}

export function checkSeasonEnd(save) {
  if (!save || save.player.phase === "idle" || save.player.phase === "retired") return;
  if (save.offers?.length || save.draft || save.renewOffer || save.seasonLock) return;
  if (save.national?.active) return;
  if (nextFixture(save)) return;
  if (save.league.stage === "regular" && save.league.index < (save.league.schedule?.length || 0)) return;
  if (save.league.stage === "playoffs" && save.league.playoff?.current) return;
  finishSeason(save);
}

export function finishSeason(save) {
  const p = save.player;
  if (save.seasonLock) return;
  if (p.age >= 40) {
    p.phase = "retired";
    return;
  }
  maybeNational(save);
  if (save.national?.active) return;

  save.seasonLock = true;
  p.age += 1;
  save.calendarYear += 1;
  p.energy = 100;
  p.injury = 0;
  p.seasonRating = 50;

  if (p.phase === "hs") {
    save.offers = makeOffers(save, "college");
    if (save.lockedCollege) {
      const exists = save.offers.find((o) => o.id === save.lockedCollege.id);
      if (!exists) save.offers[0] = save.lockedCollege;
    }
    return;
  }

  if (p.phase === "college") {
    p.collegeYear += 1;
    if (p.collegeYear >= 3) {
      enterDraft(save);
      return;
    }
    startCollegeSeason(save);
    return;
  }

  if (p.phase === "nva") {
    p.nvaYear += 1;
    p.contract.years -= 1;
    if (p.contract.years <= 0) {
      save.freeAgent = true;
      save.offers = makeOffers(save, "nva");
      return;
    }
    save.renewOffer = {
      salary: Math.round(p.contract.salary * 1.08),
      years: randInt(1, 3),
    };
    startNvaSeason(save);
    return;
  }

  if (p.phase === "idle") {
    for (const key of ATTRS) p.attrs[key] += 0.4;
    refreshPlayer(p);
    save.offers = p.collegeYear > 0 || save.wasCollege ? makeOffers(save, "college") : makeOffers(save, "college");
    if (p.overall >= 50 && p.age >= 18) save.canDeclare = true;
    save.trainedIdle = false;
    save.idleMid = false;
  }
}

function maybeNational(save) {
  const p = save.player;
  if (p.phase !== "nva") return;
  if (save.national?.finished && save.national.year === save.calendarYear) return;
  const ovrOk = p.overall >= 62 && p.seasonRating >= 52;
  if (!ovrOk) return;
  if (save.calendarYear % 4 === 0) {
    save.national = makeNational("olympics", save.calendarYear);
  } else if (save.calendarYear % 2 === 0) {
    save.national = makeNational("vnl", save.calendarYear);
  }
}

let nationalYear = 1;

function saveYearSafe() {
  return nationalYear;
}

function makeNational(kind, year) {
  const foes = shuffle(["USA", "ITA", "BRA", "JPN", "POL", "FRA"]).slice(0, 3);
  return {
    kind,
    year,
    active: true,
    finished: false,
    index: 0,
    games: foes.map((name, i) => ({
      home: i % 2 === 0 ? "nat" : name,
      away: i % 2 === 0 ? name : "nat",
      homeName: i % 2 === 0 ? "NAT" : name,
      awayName: i % 2 === 0 ? name : "NAT",
    })),
  };
}

export function startCollegeSeason(save, teamId = save.player.teamId) {
  save.player.phase = "college";
  save.player.teamId = teamId;
  save.player.relationships.partner = save.player.relationships.partner || 30;
  save.player.relationships.agent = Math.max(save.player.relationships.agent, 35);
  save.player.relationships.sponsors = Math.max(save.player.relationships.sponsors, 20);
  const offerPay = save.player.contract.salary || 50;
  save.player.contract = { salary: offerPay, years: 1, kind: "scholarship" };
  const teams = COLLEGES.map((t) => ({ ...t, strength: 50 + (t.id.charCodeAt(1) % 16) }));
  save.league = {
    kind: "college",
    teams,
    table: emptyTable(teams),
    schedule: collegeSchedule(teamId),
    index: 0,
    stage: "regular",
    playoff: null,
  };
  save.offers = [];
  save.seasonLock = false;
}

export function startNvaSeason(save, keepTeam = false) {
  save.player.phase = "nva";
  if (!keepTeam && save.draft?.teamId) save.player.teamId = save.draft.teamId;
  save.player.relationships.agent = Math.max(save.player.relationships.agent, 45);
  save.player.relationships.sponsors = Math.max(save.player.relationships.sponsors, 30);
  if (!save.player.contract.salary) {
    save.player.contract = { salary: 600 + save.player.overall * 8, years: 2, kind: "salary" };
  } else save.player.contract.kind = "salary";
  const teams = NVA_TEAMS.map((t) => ({ ...t, strength: 58 + (t.id.charCodeAt(0) % 18) }));
  save.league = {
    kind: "nva",
    teams,
    table: emptyTable(teams),
    schedule: nvaSchedule(save.player.teamId),
    index: 0,
    stage: "regular",
    playoff: null,
  };
  save.offers = [];
  save.freeAgent = false;
  save.seasonLock = false;
}

export function startIdleSeason(save) {
  save.player.phase = "idle";
  save.wasCollege = save.player.collegeYear > 0 || save.league.kind === "college";
  save.league = { kind: "idle", teams: [], table: [], schedule: [], index: 0, stage: "idle", playoff: null };
  save.trainedIdle = false;
  save.idleMid = false;
  save.offers = [];
  save.seasonLock = false;
}

export function acceptOffer(save, offer) {
  save.offers = [];
  if (save.player.phase === "hs" || save.player.phase === "idle") {
    save.player.collegeYear = 0;
    save.player.contract = { salary: offer.pay, years: 1, kind: "scholarship" };
    startCollegeSeason(save, offer.id);
    return;
  }
  if (save.freeAgent || save.player.phase === "nva") {
    save.player.contract = { salary: offer.pay, years: offer.years, kind: "salary" };
    save.player.teamId = offer.id;
    startNvaSeason(save, true);
  }
}

export function refuseAllOffers(save) {
  save.offers = [];
  if (save.freeAgent) {
    save.freeAgent = "waiting";
    return;
  }
  if (save.player.phase === "hs" || save.player.phase === "idle") startIdleSeason(save);
}

export function idleAdvance(save) {
  if (save.player.phase !== "idle") return;
  if (!save.idleMid) {
    save.idleMid = true;
    save.offers = makeOffers(save, "college");
    save.trainedIdle = false;
    return;
  }
  finishSeason(save);
}

export function declareDraft(save) {
  enterDraft(save);
}

export function enterDraft(save) {
  const band = draftBand(save.player.overall);
  if (!band.drafted) {
    save.draft = { drafted: false };
    startIdleSeason(save);
    save.player.age += 0;
    return;
  }
  const pickNo = band.pick || randInt(band.min, band.max);
  const order = shuffle(NVA_TEAMS);
  const team = order[(pickNo - 1) % order.length];
  save.draft = { drafted: true, pick: pickNo, teamId: team.id, team: teamLabel(team) };
}

export function confirmDraft(save) {
  if (!save.draft?.drafted) {
    save.draft = null;
    startIdleSeason(save);
    return;
  }
  save.player.teamId = save.draft.teamId;
  save.player.contract = { salary: 500 + (31 - save.draft.pick) * 40, years: 2, kind: "salary" };
  save.draft = null;
  startNvaSeason(save, true);
}

export function acceptRenew(save, salary, years) {
  save.player.contract = { salary, years, kind: "salary" };
  save.renewOffer = null;
}

export function simInjuryGame(save) {
  if (save.player.injury <= 0) return;
  const fixture = nextFixture(save);
  if (!fixture) {
    save.player.injury = 0;
    return;
  }
  const win = Math.random() > 0.48;
  applyMatchOutcome(save, { win, rating: 46 });
  save.player.injury = Math.max(0, save.player.injury - 1);
}

export function tradeDeadlineCheck(save) {
  if (save.freeAgent === "waiting" && save.league.index >= Math.floor((save.league.schedule.length || 20) / 2)) {
    save.offers = makeOffers(save, "nva");
    save.freeAgent = "deadline";
  }
}

export { computeOverall };
