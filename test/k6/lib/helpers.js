// Helpers de requisição: encapsulam chamadas à API com checks e métricas.
// Cada chamada recebe a tag `endpoint` para permitir thresholds por rota.

import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, SLO } from '../config/env.js';
import {
  endpointErrors, endpointLatency, endpointRequests, endpointSuccess,
  businessSuccess, businessFailures, cartItemsRequested, productsReturned,
} from './metrics.js';

function thinkTime() {
  // Think time entre ações do usuário (simula leitura/navegação)
  sleep(Math.random() * 1.5 + 0.5);
}

function params(endpoint, extra = {}) {
  return { ...extra, tags: { endpoint } };
}

function authParams(endpoint, token, extra = {}) {
  return {
    ...extra,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    tags: { endpoint },
  };
}

function track(name, res, expectedStatuses, extraChecks = {}) {
  const expected = Array.isArray(expectedStatuses) ? expectedStatuses : [expectedStatuses];
  const checks = {
    [`${name} status esperado`]: (r) => expected.includes(r.status),
    [`${name} latência < SLO (${SLO.maxLatencyMs}ms)`]: (r) => r.timings.duration < SLO.maxLatencyMs,
    ...extraChecks,
  };
  const ok = check(res, checks);
  const tags = { endpoint: name };
  endpointRequests.add(1, tags);
  endpointLatency.add(res.timings.duration, tags);
  endpointSuccess.add(ok, tags);
  businessSuccess.add(ok);
  if (!ok) {
    endpointErrors.add(1, tags);
    businessFailures.add(1, tags);
  }
  return res;
}

export function getStatus() {
  const res = http.get(`${BASE_URL}/status`, params('GET /status'));
  return track('GET /status', res, 200);
}

export function getCategories() {
  const res = http.get(`${BASE_URL}/categories`, params('GET /categories'));
  return track('GET /categories', res, 200, {
    'categories retornou itens': (r) => r.json('items') && r.json('items').length > 0,
  });
}

export function getProducts(query = {}) {
  const qs = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  const res = http.get(`${BASE_URL}/products${qs ? `?${qs}` : ''}`, params('GET /products'));
  track('GET /products', res, 200, {
    'products paginado': (r) => r.json('items') !== undefined,
  });
  const count = res.json('items')?.length;
  if (Number.isFinite(count)) productsReturned.add(count, { endpoint: 'GET /products' });
  return res;
}

export function getProduct(id) {
  const res = http.get(`${BASE_URL}/products/${id}`, params('GET /products/:id'));
  return track('GET /products/:id', res, [200, 404]);
}

export function getProductStock(id) {
  const res = http.get(`${BASE_URL}/products/${id}/stock`, params('GET /products/:id/stock'));
  return track('GET /products/:id/stock', res, [200, 404]);
}

export function searchProducts(query = {}) {
  const qs = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  const res = http.get(`${BASE_URL}/search/products${qs ? `?${qs}` : ''}`, params('GET /search/products'));
  track('GET /search/products', res, 200, {
    'search retornou items': (r) => r.json('items') !== undefined,
  });
  const count = res.json('items')?.length;
  if (Number.isFinite(count)) productsReturned.add(count, { endpoint: 'GET /search/products' });
  return res;
}

export function getCart(token) {
  const res = http.get(`${BASE_URL}/cart`, authParams('GET /cart', token));
  return track('GET /cart', res, 200);
}

export function addCartItem(token, productId, quantity = 1) {
  cartItemsRequested.add(quantity, { operation: 'add' });
  const res = http.post(
    `${BASE_URL}/cart/items`,
    JSON.stringify({ productId, quantity }),
    authParams('POST /cart/items', token)
  );
  return track('POST /cart/items', res, [201, 409]);
}

export function createOrder(token) {
  const start = Date.now();
  const res = http.post(`${BASE_URL}/orders`, null, authParams('POST /orders', token));
  const duration = Date.now() - start;
  return { res: track('POST /orders', res, [201, 400, 409]), duration };
}

export function getOrders(token) {
  const res = http.get(`${BASE_URL}/orders`, authParams('GET /orders', token));
  return track('GET /orders', res, 200);
}

export function pause() {
  thinkTime();
}
