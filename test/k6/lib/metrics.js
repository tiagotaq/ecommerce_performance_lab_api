// Métricas customizadas para facilitar a visualização e compreensão dos resultados.

import { Counter, Trend, Rate, Gauge } from 'k6/metrics';

// Contadores de negócio
export const ordersCreated = new Counter('orders_created_total');
export const usersRegistered = new Counter('users_registered_total');
export const cartItemsAdded = new Counter('cart_items_added_total');

// Taxa de sucesso das regras de negócio (checks não-HTTP)
export const businessSuccess = new Rate('business_success_rate');

// Latência de fluxos de negócio específicos (ex.: checkout completo)
export const checkoutDuration = new Trend('checkout_duration_ms', true);

// Erros por endpoint, para identificar gargalos
export const endpointErrors = new Counter('endpoint_errors_total');

// Golden signals e indicadores de fluxo. As tags são de baixa cardinalidade
// (endpoint / operation), adequadas para séries temporais no Grafana.
export const endpointLatency = new Trend('endpoint_latency_ms', true);
export const endpointRequests = new Counter('endpoint_requests_total');
export const endpointSuccess = new Rate('endpoint_success_rate');
export const businessFailures = new Counter('business_failures_total');
export const checkoutSuccess = new Rate('checkout_success_rate');
export const cartItemsRequested = new Counter('cart_items_requested_total');
export const orderValue = new Trend('order_value');
export const productsReturned = new Trend('products_returned', true);
export const activeVUs = new Gauge('active_vus');

export function tagEndpoint(name) {
  return { endpoint: name };
}
