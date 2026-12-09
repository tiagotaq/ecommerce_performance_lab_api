// Cenário — Modelo Fechado (closed model): carga baseada em quantidade de VUs.
// O k6 controla o número de usuários virtuais ativos; cada VU executa iterações
// completas do fluxo de e-commerce com think time entre as ações.
//
// Execução: k6 run test/k6/scenarios/closed-model.js
// Override:  VUS=10 k6 run test/k6/scenarios/closed-model.js

import { sleep } from 'k6';
import { LOAD, SLO } from '../config/env.js';

import { registerUser, getToken } from '../lib/auth.js';
import {
  getStatus, getCategories, getProducts, getProduct, getProductStock,
  searchProducts, getCart, addCartItem, createOrder, getOrders, pause,
} from '../lib/helpers.js';
import { pickProduct } from '../lib/data.js';
import {
  ordersCreated, cartItemsAdded, checkoutDuration, checkoutSuccess,
  orderValue, activeVUs,
} from '../lib/metrics.js';
import { handleSummary } from '../lib/summary.js';

export const options = {
  scenarios: {
    closed_model: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '20s', target: Math.ceil(LOAD.vus / 2) },   // ramp-up 1
        { duration: '20s', target: LOAD.vus },                  // ramp-up 2 (patamar)
        { duration: '40s', target: LOAD.vus },                  // platô
        { duration: '20s', target: 0 },                         // ramp-down
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    http_req_duration: [`p(95)<${SLO.maxLatencyMs}`, `avg<${SLO.maxLatencyMs}`],
    http_req_failed: [`rate<${SLO.maxErrorRate}`],
    endpoint_success_rate: ['rate>0.95'],
    'endpoint_latency_ms{endpoint:POST /orders}': [`p(95)<${SLO.maxLatencyMs}`],
    'endpoint_latency_ms{endpoint:GET /products}': [`p(95)<${SLO.maxLatencyMs}`],
    checkout_success_rate: ['rate>0.95'],
    'http_req_duration{endpoint:POST /orders}': [`p(95)<${SLO.maxLatencyMs}`],
    'http_req_duration{endpoint:GET /products}': [`p(95)<${SLO.maxLatencyMs}`],
    business_success_rate: ['rate>0.95'],
    checkout_duration_ms: [`p(95)<${SLO.maxLatencyMs * 5}`], // checkout agrega várias chamadas
  },
};

// setup(): executa 1x antes dos VUs — valida a API, registra usuário de teste
// com dados dinâmicos e pré-carrega dados de referência.
export function setup() {
  const status = getStatus();
  if (status.status !== 200) throw new Error('API indisponível no setup');

  const user = registerUser(); // dados dinâmicos via faker
  const categories = getCategories();
  return {
    setupUser: user,
    categoryCount: categories.json('items')?.length || 0,
    timestamp: new Date().toISOString(),
  };
}

export default function (data) {
  activeVUs.add(__VU);
  // Autenticação: token obtido 1x por VU e reaproveitado (renovado antes de expirar)
  const token = getToken(); // usa usuário aleatório da massa de dados (data-driven)
  if (!token) {
    sleep(1);
    return;
  }

  // Fluxo de navegação/compras do e-commerce
  getProducts({ limit: 20 });
  pause();

  const product = pickProduct(); // massa de dados externa (SharedArray)
  getProduct(product.id);
  getProductStock(product.id);
  pause();

  searchProducts({ q: 'Notebook', limit: 10 });
  pause();

  getCart(token);
  const add = addCartItem(token, product.id, 1);
  if (add.status === 201) {
    cartItemsAdded.add(1);
  }
  pause();

  // Checkout: mede o fluxo completo de criação de pedido
  const { res: orderRes, duration } = createOrder(token);
  checkoutDuration.add(duration);
  const orderOk = orderRes.status === 201;
  checkoutSuccess.add(orderOk);
  if (orderOk) {
    ordersCreated.add(1);
    const total = orderRes.json('total');
    if (Number.isFinite(total)) orderValue.add(total);
  }
  pause();

  getOrders(token);
  pause();
}

export function teardown(data) {
  console.log(`Execução finalizada em ${data.timestamp}`);
}

export { handleSummary };
