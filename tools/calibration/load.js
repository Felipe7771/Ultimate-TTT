// Carrega o motor (regras + avaliador + bot) no Node, sem DOM.
const fs = require('fs');
const root = require('path').join(__dirname, '..', '..', 'js') + '/';
const files = ['core/constants.js', 'core/rules.js', 'ai/evaluator.js', 'ai/reasons.js', 'ai/bot-engine.js'];
let src = files.map((f) => fs.readFileSync(root + f, 'utf8')).join('\n;\n');
src = 'const t = (k) => k;\n' + src + `
;return { emptyGameState, applyMove, cloneGameState, evalLegalMoves, evalCandidates, classifyCandidate, advantageValue, mateIn, MATE_CFG,
  EVAL_CFG, evalPlay, matchOutcome, leadsToGuaranteedVictory, positionValue, moveName, exportSnapshot, importSnapshot, evaluateMove, blockedOpponentThreat, evalOther,
  explainMove, explainWhy, isOpponentMistake, whyReasons, quadrantProfile, quadrantLeader, WHY_CFG, quadrantName };`;
module.exports = new Function(src)();
