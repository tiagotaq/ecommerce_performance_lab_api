// Reaproveitamento de token de autenticação.
// O token é obtido uma vez (via setup/login) e reaproveitado por todas as
// requisições do VU. Antes de expirar (margem de segurança), é renovado
// automaticamente — evitando falhas 401 no meio do teste.

import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL } from '../config/env.js';
import { pickUser } from './data.js';
import { uniqueEmail, randomName, uniquePassword } from './faker.js';
import { usersRegistered, businessSuccess, businessFailures } from './metrics.js';

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // expiresIn: '8h' da API
const RENEW_MARGIN_MS = 5 * 60 * 1000;   // renova 5min antes de expirar

// Cache por VU: { token, issuedAt }
let authState = { token: null, issuedAt: 0 };

export function login(email, password) {
  const res = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email, password }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  const ok = check(res, {
    'login status 200': (r) => r.status === 200,
    'login retornou token': (r) => !!r.json('token'),
  });
  businessSuccess.add(ok);
  if (!ok) {
    businessFailures.add(1, { operation: 'login' });
    return null;
  }
  return res.json('token');
}

function needsRenewal() {
  if (!authState.token) return true;
  return Date.now() - authState.issuedAt > TOKEN_TTL_MS - RENEW_MARGIN_MS;
}

// Retorna um token válido para o VU atual, renovando se necessário.
// Se nenhum usuário for informado, usa um usuário da massa de dados (data-driven).
export function getToken(email, password) {
  if (!needsRenewal() && authState.token) return authState.token;

  const creds = email
    ? { email, password }
    : pickUser();

  const token = login(creds.email, creds.password);
  if (token) {
    authState = { token, issuedAt: Date.now() };
  }
  return token;
}

export function authHeaders(token) {
  return {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  };
}

// Registra um usuário novo com dados dinâmicos (faker) — usado no setup.
export function registerUser() {
  const payload = {
    name: randomName(),
    email: uniqueEmail('setup'),
    password: uniquePassword(),
  };
  const res = http.post(
    `${BASE_URL}/auth/register`,
    JSON.stringify(payload),
    { headers: { 'Content-Type': 'application/json' } }
  );
  const ok = check(res, {
    'register status 201': (r) => r.status === 201,
  });
  businessSuccess.add(ok);
  if (!ok) {
    businessFailures.add(1, { operation: 'register' });
    return null;
  }
  usersRegistered.add(1);
  return { ...payload, user: res.json('user') };
}
