import { COLLEGES, NVA_TEAMS, teamLabel } from "../data/world.js";
import { pick, randInt, shuffle } from "./util.js";

const HS_PREFIX = {
  BR: ["Colégio", "Instituto", "CEV", "Núcleo"],
  US: ["High", "Academy", "Prep", "Central"],
  default: ["Academy", "Club", "School", "United"],
};

export function generateHsLeague(countryCode, countryName) {
  const prefixes = HS_PREFIX[countryCode] || HS_PREFIX.default;
  const teams = [];
  for (let i = 0; i < 8; i += 1) {
    teams.push({
      id: `hs${i}`,
      name: `${pick(prefixes)} ${countryName.split(" ")[0]} ${i + 1}`,
      strength: randInt(38, 58),
    });
  }
  teams[0].player = true;
  teams[0].name = `${countryName} HS`;
  return teams;
}

export function roundRobin(ids, twice) {
  const games = [];
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      games.push({ home: ids[i], away: ids[j] });
      if (twice) games.push({ home: ids[j], away: ids[i] });
    }
  }
  return shuffle(games);
}

export function nvaSchedule(playerTeamId) {
  const ids = NVA_TEAMS.map((t) => t.id);
  const games = [];
  for (const other of ids) {
    if (other === playerTeamId) continue;
    games.push({ home: playerTeamId, away: other });
    games.push({ home: other, away: playerTeamId });
  }
  const extras = shuffle(ids.filter((id) => id !== playerTeamId)).slice(0, 24);
  extras.forEach((other, i) => {
    games.push(i % 2 === 0 ? { home: playerTeamId, away: other } : { home: other, away: playerTeamId });
  });
  return shuffle(games).slice(0, 82);
}

export function collegeSchedule(playerTeamId) {
  return shuffle(
    COLLEGES.filter((t) => t.id !== playerTeamId).map((t) =>
      Math.random() > 0.5 ? { home: playerTeamId, away: t.id } : { home: t.id, away: playerTeamId }
    )
  );
}

export function emptyTable(teams) {
  return teams.map((t) => ({
    id: t.id,
    name: teamLabel(t) || t.name,
    w: 0,
    l: 0,
    conf: t.conf,
  }));
}

export function applyResult(table, home, away, homeWin) {
  const h = table.find((r) => r.id === home);
  const a = table.find((r) => r.id === away);
  if (!h || !a) return;
  if (homeWin) {
    h.w += 1;
    a.l += 1;
  } else {
    a.w += 1;
    h.l += 1;
  }
}

export function sortTable(table) {
  return table.slice().sort((a, b) => b.w - a.w || a.l - b.l || a.name.localeCompare(b.name));
}

export function simOtherGames(table, teams, playerTeamId) {
  const ids = teams.map((t) => t.id).filter((id) => id !== playerTeamId);
  if (ids.length < 2) return;
  const a = pick(ids);
  let b = pick(ids);
  if (a === b) b = ids.find((id) => id !== a);
  const ta = teams.find((t) => t.id === a);
  const tb = teams.find((t) => t.id === b);
  const sa = ta.strength || 60;
  const sb = tb.strength || 60;
  applyResult(table, a, b, Math.random() < sa / (sa + sb));
}

export function conferenceSeeds(table, conf) {
  return sortTable(table.filter((r) => r.conf === conf));
}

export function playIn(seeds) {
  const s7 = seeds[6];
  const s8 = seeds[7];
  const s9 = seeds[8];
  const s10 = seeds[9];
  const seven = Math.random() > 0.45 ? s7 : s8;
  const midLoser = seven === s7 ? s8 : s7;
  const nine = Math.random() > 0.45 ? s9 : s10;
  const eight = Math.random() > 0.48 ? midLoser : nine;
  return [...seeds.slice(0, 6), seven, eight];
}

export function hsTeamsFromSave(save) {
  return save.league.teams;
}
