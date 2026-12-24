import { createCareer, applyMatchOutcome, nextFixture, declareDraft, confirmDraft, acceptOffer, checkSeasonEnd } from "../src/engine/career.js";
import { simMatchResult } from "../src/engine/match.js";

const save = createCareer({
  name: "Test",
  gender: "m",
  position: "OH",
  country: "BR",
  countryName: "Brasil",
});

if (save.league.schedule.length !== 14) {
  throw new Error(`HS schedule ${save.league.schedule.length}`);
}

let guard = 0;
while (nextFixture(save) && guard < 40) {
  const result = simMatchResult(save, 50, true);
  applyMatchOutcome(save, result);
  guard += 1;
}
checkSeasonEnd(save);
if (!save.offers.length && !save.draft) {
  throw new Error("HS season did not produce offers");
}

acceptOffer(save, save.offers[0]);
if (save.player.phase !== "college") throw new Error("college not started");
if (save.league.schedule.length !== 29) throw new Error(`college schedule ${save.league.schedule.length}`);

guard = 0;
while ((nextFixture(save) || save.league.stage === "playoffs") && guard < 80) {
  if (!nextFixture(save)) break;
  applyMatchOutcome(save, simMatchResult(save, 55, true));
  guard += 1;
}
checkSeasonEnd(save);

save.player.overall = 72;
save.player.attrs = { serve: 72, receive: 72, set: 72, attack: 72, block: 72, physical: 72, positioning: 72 };
declareDraft(save);
if (!save.draft?.drafted) throw new Error("draft failed");
confirmDraft(save);
if (save.player.phase !== "nva") throw new Error("nva not started");
if (save.league.schedule.length !== 82) throw new Error(`nva schedule ${save.league.schedule.length}`);

console.log("smoke ok", {
  phase: save.player.phase,
  team: save.player.teamId,
  pick: "drafted",
});
