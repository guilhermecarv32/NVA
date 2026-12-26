# nva-fx: instruções para a LLM que desenvolve o jogo

Componentes visuais em JavaScript puro (Canvas 2D + CSS), sem dependências nem imagens.

## Instalar
1. Copie a pasta `nva-fx/` para `src/ui/nva-fx/`.
2. Na raiz do projeto: `git apply src/ui/nva-fx/integracao.patch`
   (liga o tema e o novo saque no treino e na partida).
3. Se o patch não aplicar porque o código mudou, faça as mesmas alterações à mão lendo o patch.
4. Teste: `npm run dev`. Demonstração isolada: `/src/ui/nva-fx/demo.html`.

## Arquivos
| Arquivo | O que faz |
|---|---|
| `theme.css` | Botões, barra de navegação, cartões, barras e grade de níveis, usando as classes atuais |
| `serve.js` | Saque completo: mira, close da bola, voo, resultado |
| `fx.js` | Faixa animada: `showBanner(container, { title, sub, win })` |
| `ball.js` | `drawBall3D(ctx, x, y, raio, giro, alpha)` |
| `athlete.js` | `drawPlayer(...)` articulado, com `POSES` e `mixPose` |
| `arena.js` | `createArena(w, h)`: torcida, placas, quadra em perspectiva e rede |

## playServe(container, options)
`container` precisa ter altura definida (mínimo ~420px).

Opções: `kit`, `oppKit` (`{shirt, trim}`), `number`, `speed`, `lives` (0 a 3, ou `null` para esconder),
`target` (`{x, z, r}` em metros; x de -4.5 a 4.5, rede em z=9, fundo adversário em z=18),
`labels` (ver `LABELS` em `serve.js`), `judge(shot) -> {title, sub, win}`.

Retorna `{fault, quality, power, land, outcome, won, onTarget}` ou `null` se o container sair da tela.

## Pendências conhecidas
- Os textos padrão estão só em português: passe `labels` usando `t()` para os outros idiomas.
- Ainda no visual antigo: recepção, levantamento, ataque, bloqueio, físico, posicionamento,
  animação dos pontos simulados, ilustração da tela inicial e ícones dos cartões.
- Para os próximos minigames, reutilize `createArena`, `drawPlayer`, `drawBall3D` e `showBanner`.
