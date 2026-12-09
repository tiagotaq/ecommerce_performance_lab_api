// Cenário — Modelo Aberto (open model): carga baseada em throughput.
// O k6 dispara iterações a uma taxa fixa (arrival rate), independente de
// quantos VUs estão ativos — mede a capacidade da API em RPS.
//
// Execução: k6 run test/k6/scenarios/open-model.js
// Override:  RATE=15 k6 run test/k6/scenarios/open-model.js

import { sleep } from 'k6';
import { BASE_URL, LOAD, SLO } from '../config/env.js';
import { getToken } from '../lib/auth.js';
import { getProducts, getProduct, searchProducts, pause } from '../lib/helpers.js';
import { pickProduct } from '../lib/data.js';
import { check } from 'k6';
import http from 'k6/http';
import { activeVUs } from '../lib/metrics.js';
import { handleSummary } from '../lib/summary.js';

const RATE = LOAD.rate;

export const options = {
  scenarios: {
    open_model: {
      executor: 'constant-arrival-rate',
      rate: RATE,
      timeUnit: '1s',
      duration: '2m',
      preAllocatedVUs: Math.ceil(RATE * 3),
      maxVUs: Math.ceil(RATE * 6),
    },
  },
  thresholds: {
    http_req_duration: [`p(95)<${SLO.maxLatencyMs}`, `avg<${SLO.maxLatencyMs}`],
    http_req_failed: [`rate<${SLO.maxErrorRate}`],
    endpoint_success_rate: ['rate>0.95'],
    'endpoint_latency_ms{endpoint:GET /products}': [`p(95)<${SLO.maxLatencyMs}`],
    'endpoint_latency_ms{endpoint:GET /search/products}': [`p(95)<${SLO.maxLatencyMs}`],
    'http_req_duration{endpoint:GET /products}': [`p(95)<${SLO.maxLatencyMs}`],
    'http_req_duration{endpoint:GET /search/products}': [`p(95)<${SLO.maxLatencyMs}`],
    business_success_rate: ['rate>0.95'],
  },
};

// setup(): valida disponibilidade e registra usuário de apoio.
export function setup() {
  const res = http.get(`${BASE_URL}/status`);
  check(res, { 'API disponível': (r) => r.status === 200 });
  return { rate: RATE, startTime: new Date().toISOString() };
}

export default function () {
  activeVUs.add(__VU);
  const token = getToken();
  if (!token) {
    sleep(1);
    return;
  }

  // Fluxo leve de leitura (modelo aberto foca em throughput de consulta)
  getProducts({ limit: 10, page: 1 + Math.floor(Math.random() * 5) });
  pause();

  const product = pickProduct();
  getProduct(product.id);
  pause();

  searchProducts({ q: 'Notebook', category: 'Computers', limit: 10 });
  pause();
}

export { handleSummary };
