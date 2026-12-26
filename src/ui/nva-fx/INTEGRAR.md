# nva-fx v3: instruções para a LLM que desenvolve o jogo

Este pacote já vem integrado. Os caminhos do zip são os do projeto.

## Instalar
1. Na raiz do projeto, extraia o zip **sobrescrevendo** os arquivos.
2. Apague a pasta duplicada `nva-fx/` da raiz e `src/ui/nva-fx/integracao.patch`.
3. `npm run build` e `node scripts/smoke.mjs`, depois faça o commit.

Base: commit `bf9296a`. Se `main.js`, `play.js` ou `train.js` mudaram depois dele, não os
sobrescreva: copie só `src/ui/` e refaça as alterações dos três comparando os arquivos.

## O que mudou
- `src/train.js`: todos os treinos usam `playMomentFx` (os minigames antigos saíram).
- `src/play.js`: lances e pontos simulados usam `playMomentFx` e `createCourtView`.
- `src/main.js`: cabeçalho novo, lista de habilidades e letreiro do próximo jogo.
- `src/ui/art.js`, `src/ui/icons.js`: ilustrações e ícones novos, mesmas funções.
- `src/ui/courtDraw.js` deixou de ser usado e pode ser apagado.

## API
- `playMomentFx(container, kind, {level, lives, kit, oppKit, speed, score, judge})`
  kind: serve, receive, set, attack, block, physical, positioning.
  Retorna `{fault, quality, won, outcome, land}` ou `null` se a tela for fechada.
- `createCourtView(canvas, {kit, oppKit})` → `draw()`, `rally(homePoint, speed)`.
- Textos dos lances novos (pt/en): `src/ui/nva-fx/labels.js`.
