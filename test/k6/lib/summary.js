// handleSummary compartilhado: gera relatório HTML self-contained dos checks
// e thresholds (k6-reporter) e mantém o resumo textual no stdout (k6-summary).
// Requer acesso à internet no momento da execução (imports remotos do k6).
// O destino pode ser sobrescrito via K6_SUMMARY_FILE (ex.: CI com 2 cenários).

import { textSummary } from 'https://jslib.k6.io/k6-summary/0.1.0/index.js';
import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/latest/dist/bundle.js';

const SUMMARY_FILE = __ENV.K6_SUMMARY_FILE || 'results/summary-report.html';

export function handleSummary(data) {
  return {
    [SUMMARY_FILE]: htmlReport(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}
