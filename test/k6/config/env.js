// Configuração central do projeto de performance.
// Todos os valores podem ser sobrescritos via variáveis de ambiente.

export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const AUTH = {
  email: __ENV.AUTH_EMAIL || 'admin@ecommerce.local',
  password: __ENV.AUTH_PASSWORD || '123456',
};

export const LOAD = {
  // Modelo fechado: quantidade de usuários virtuais
  vus: Number(__ENV.VUS || 20),
  // Modelo aberto: throughput alvo (requisições/segundo)
  rate: Number(__ENV.RATE || 10),
};

export const SLO = {
  // Latência máxima esperada (ms) — SLO do desafio
  maxLatencyMs: Number(__ENV.SLO_MAX_LATENCY_MS || 400),
  maxErrorRate: Number(__ENV.SLO_MAX_ERROR_RATE || 0.01),
};

export const THRESHOLDS = {
  http_req_duration: [`p(95)<${SLO.maxLatencyMs}`, `avg<${SLO.maxLatencyMs}`],
  http_req_failed: [`rate<${SLO.maxErrorRate}`],
};
