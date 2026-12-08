# Calibragem do avaliador de jogadas

Ferramentas de linha de comando (Node, sem dependências) para ajustar as constantes de `EVAL_CFG`
(`js/ai/evaluator.js`) sem abrir o navegador.

1. `node collect.js <semente> <segundos>` joga partidas simuladas e grava `data_<semente>.json` com, para cada
   jogada candidata, os números da busca rasa (a do jogo) e da busca funda (profundidade +2, referência).
2. `node analyze.js` mostra o acordo entre as notas da busca rasa e as da funda, a distribuição das notas e a
   matriz de confusão. Com `node analyze.js grid` procura combinações melhores das constantes.
3. `node holdout.js` calibra numa metade dos dados e confere na outra, para não ajustar demais.
4. `node validate.js` confere que a reclassificação offline (`classify.js`) dá o mesmo resultado do código real.

Ajuste `analyze.js` e `holdout.js` se usar outros nomes de arquivo de dados (hoje: `data_101.json` e `data_202.json`).
Os dados não vêm no pacote: gere com o passo 1.

## Resultado da calibragem de dezembro/2026 (c05)

Com ~1400 posições (≈ 21 mil jogadas candidatas), o acordo entre a nota do jogo e a da busca funda era de 75,2%.
O principal desencontro era a fronteira entre "Decente" e "Imprecisão": o limite 0,25 marcava imprecisão demais.
Subir `impreciseLoss` para 0,30 levou o acordo a 81,4% e a precisão de Erro+Imprecisão de 72,9% para 87,6%
(confirmado nas duas metades dos dados, 75% → 82% em cada uma). Os demais limites (`errorLoss`, `greatGain`,
`brilliantGap`) não se mostraram estáveis entre as metades e ficaram como estavam. O Bigold só usa `errorLoss`,
então o comportamento dele não mudou.
