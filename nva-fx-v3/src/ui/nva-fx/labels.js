import { getLang } from "../../i18n.js";

const PT = {
  vidas: "Vidas", dist: "m",
  serve: "Saque", receive: "Recepção", set: "Levantamento", attack: "Ataque", block: "Bloqueio", physical: "Físico", positioning: "Posicionamento",
  aimAttack: "Arraste para trás e solte: mire o ataque", aimSet: "Arraste para trás e solte: mire o atacante", aimSetTarget: "Levante para o atacante marcado",
  hitAttack: "Toque na bola para cortar", hitSet: "Toque embaixo da bola para levantar", hitReceive: "Toque na bola para defender",
  move: "Toque onde a bola vai cair", blockMove: "Toque na rede para se posicionar", blockJump: "Toque para saltar!",
  run: "Toque nas bolas!", read: "Veja para onde ele mira", guess: "Toque onde a bola vai cair",
  point: "PONTO!", inPlay: "DEFENDERAM", out: "FORA!", net: "NA REDE!", miss: "ERROU!", blocked: "BLOQUEADO!",
  perfect: "PERFEITO!", setOk: "BOA!", noOne: "SEM ATACANTE", dig: "DEFESA!", dropped: "CAIU!", stuff: "BLOQUEIO!", passed: "PASSOU!",
  done: "MUITO BEM!", slow: "DEVAGAR!", read_ok: "LEU A JOGADA!", read_bad: "ENGANADO!",
};
const EN = {
  vidas: "Lives", dist: "m",
  serve: "Serve", receive: "Receive", set: "Set", attack: "Attack", block: "Block", physical: "Physical", positioning: "Positioning",
  aimAttack: "Drag back and release to aim the spike", aimSet: "Drag back and release: pick a hitter", aimSetTarget: "Set the marked hitter",
  hitAttack: "Tap the ball to spike", hitSet: "Tap under the ball to set", hitReceive: "Tap the ball to dig",
  move: "Tap where the ball will land", blockMove: "Tap the net to get in position", blockJump: "Tap to jump!",
  run: "Tap the balls!", read: "Watch where he aims", guess: "Tap where the ball will land",
  point: "POINT!", inPlay: "DUG UP", out: "OUT!", net: "NET!", miss: "MISS!", blocked: "BLOCKED!",
  perfect: "PERFECT!", setOk: "NICE!", noOne: "NO HITTER", dig: "DIG!", dropped: "DROPPED!", stuff: "STUFFED!", passed: "BEATEN!",
  done: "WELL DONE!", slow: "TOO SLOW!", read_ok: "GOOD READ!", read_bad: "FOOLED!",
};

export const labels = () => (getLang() === "en" ? EN : PT);
