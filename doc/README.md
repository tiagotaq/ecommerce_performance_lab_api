# Evidências — Inconsistências de Performance Identificadas nos Testes

> Documento de evidências complementar à seção **"Bonus (endpoints com lentidão/erros acima do esperado)"** do [`README.md`](../README.md).
> Objetivo: demonstrar de forma prática, para o time de desenvolvimento, os 4 endpoints que apresentaram comportamento degradado durante os testes de carga com k6.

**Data da execução:** 07/12/2026 · **API:** `http://localhost:3000` · **Ferramenta:** k6 v2.4.0

---

## Sumário

| # | Endpoint | Problema | Evidência principal |
|---|----------|----------|---------------------|
| 1 | `POST /orders` | ~83% das requests falham com **HTTP 503** acima de ~10 req/s | [Métricas](#1-post-orders--erros-503-sob-carga) |
| 2 | `GET /orders` | ~71% das requests falham com **HTTP 503** conforme a taxa sobe | [Métricas](#2-get-orders--erros-503-graduais) |
| 3 | `GET /products` | Latência artificial de até **2,5 s** acima de ~60–100 req/s (SLO: 400 ms) | [Métricas](#3-get-products--latência-artificial) |
| 4 | `GET /search/products` | Latência fixa de **~2 s** acima de ~60 req/s (SLO: 400 ms) | [Métricas](#4-get-searchproducts--latência-abrupta) |

---

## Como as evidências foram geradas

Os testes k6 do projeto (`test/k6/scenarios/`) exercitam esses endpoints sob carga. Para isolar cada comportamento, foram executadas **rajadas dedicadas** com o k6 (15–40 VUs por ~12–15s), gerando as métricas abaixo. Os logs completos de cada execução estão em [`evidencias/`](evidencias/):

| Arquivo | Endpoint testado | Req/s observado |
|---|---|---|
| [`evidencias/k6-orders-post.txt`](evidencias/k6-orders-post.txt) | `POST /orders` | ~310 req/s |
| [`evidencias/k6-orders-get.txt`](evidencias/k6-orders-get.txt) | `GET /orders` | ~750 req/s |
| [`evidencias/k6-products-get.txt`](evidencias/k6-products-get.txt) | `GET /products` | ~51 req/s |
| [`evidencias/k6-search-get.txt`](evidencias/k6-search-get.txt) | `GET /search/products` | ~47 req/s |

Relatórios HTML completos da execução do cenário de modelo fechado (que reproduz o problema 1 em condições reais de teste):

- [`evidencias/summary-report.html`](evidencias/summary-report.html) — resumo de checks/thresholds (checks de `POST /orders` falhando)
- [`evidencias/dashboard-report.html`](evidencias/dashboard-report.html) — dashboard com gráficos temporais
- *(Os originais são gerados em `results/` a cada execução — pasta ignorada pelo git; as cópias em `doc/evidencias/` acompanham o repositório.)*

---

## 1. `POST /orders` — erros 503 sob carga

### Localização no código

O endpoint aplica o perfil `abrupt-errors` antes de processar o pedido:

`src/app.js:51`

```js
app.post('/orders',auth,async(req,res,next)=>{try{await applyProfile('abrupt-errors');
  const cart=db.carts.get(req.user.id)||[]; ...
```

A regra está em `src/utils/performance.js`:

```js
if (profile === 'abrupt-errors') { delay = 50; errorChance = rate <= 10 ? 0 : .90; }
...
if (Math.random() < errorChance) { const error = new Error('Falha temporária ao processar a solicitação'); error.status = 503; throw error; }
```

Ou seja: quando a API recebe **mais de ~10 req/s**, 90% das chamadas a `POST /orders` retornam **503**.

### Request realizada

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"cliente7@ecommerce.local","password":"123456"}' | jq -r .token)

curl -X POST http://localhost:3000/cart/items \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"productId":10,"quantity":1}'

# Sob rajada (>10 req/s agregados), ~90% destas chamadas retornam 503:
curl -X POST http://localhost:3000/orders -H "Authorization: Bearer $TOKEN"
# → {"error":"Falha temporária ao processar a solicitação"}  (HTTP 503)
```

### Métricas observadas (k6 — rajada ~310 req/s)

Fonte: [`evidencias/k6-orders-post.txt`](evidencias/k6-orders-post.txt)

| Métrica | Valor | Esperado (SLO) |
|---|---:|---:|
| `http_req_failed` | **82,77%** (149/180) | < 1% |
| `checks_failed` (status 201) | **99,33%** (149/150 iterações) | 0% |
| `http_req_duration` p95 | 51,98 ms | < 400 ms ✅ (latência ok — o problema é o erro) |

No cenário real do projeto (`closed-model.js`, 20 VUs, ~15 req/s), o mesmo comportamento aparece: **153 falhas** registradas em `endpoint_errors_total{endpoint:POST /orders}` — visível no [`summary-report.html`](evidencias/summary-report.html).

![Resumo do teste de carga — checks de POST /orders falhando](evidencias/summary-report.png)

---

## 2. `GET /orders` — erros 503 graduais

### Localização no código

`src/app.js:52`

```js
app.get('/orders',auth,async(req,res,next)=>{try{await applyProfile('gradual-errors');
  let items=db.orders.filter(o=>o.userId===req.user.id); ...
```

Regra em `src/utils/performance.js`:

```js
if (profile === 'gradual-errors') { delay = 50; errorChance = rate <= 30 ? 0 : rate <= 60 ? .15 : rate <= 100 ? .30 : .80; }
```

A taxa de erro **sobe conforme o throughput**: 0% até 30 req/s → 15% (30–60) → 30% (60–100) → **80% acima de 100 req/s**.

### Request realizada

```bash
curl http://localhost:3000/orders -H "Authorization: Bearer $TOKEN"
# Sob carga >30 req/s, parte das respostas retorna:
# → {"error":"Falha temporária ao processar a solicitação"}  (HTTP 503)
```

### Métricas observadas (k6 — rajada ~750 req/s)

Fonte: [`evidencias/k6-orders-get.txt`](evidencias/k6-orders-get.txt)

| Métrica | Valor | Esperado (SLO) |
|---|---:|---:|
| `http_req_failed` | **70,68%** (311/440) | < 1% |
| `checks_failed` (status 200) | **77,75%** (311/400) | 0% |
| `http_req_duration` p95 | 53,54 ms | < 400 ms ✅ |

---

## 3. `GET /products` — latência artificial

### Localização no código

`src/app.js:39`

```js
app.get('/products',async(req,res,next)=>{try{await applyProfile('gradual-latency');
  res.json(pageResult(filterProducts(req.query),req.query));}catch(e){next(e);}});
```

Regra em `src/utils/performance.js`:

```js
if (profile === 'gradual-latency') delay = rate <= 30 ? 50 : rate <= 60 ? 200 : rate <= 100 ? 800 : 2500;
```

O endpoint **aguarda artificialmente** 50 ms → 200 ms → 800 ms → **2.500 ms** conforme a taxa de requisições da API aumenta.

### Request realizada

```bash
curl 'http://localhost:3000/products?limit=20'
# Sob carga >100 req/s, cada resposta demora ~2,5 s antes de responder.
```

### Métricas observadas (k6 — ~51 req/s direcionados, mas janela global >100 req/s)

Fonte: [`evidencias/k6-products-get.txt`](evidencias/k6-products-get.txt)

| Métrica | Valor | Esperado (SLO) |
|---|---:|---:|
| `http_req_duration` **p95** | **2.500 ms** | < 400 ms ❌ |
| `http_req_duration` avg | 729,29 ms | < 400 ms ❌ |
| `http_req_failed` | 0,00% | < 1% ✅ (não há erro — só lentidão) |

> Observação: mesmo sem nenhuma falha, o endpoint **estoura o SLO de latência** sob carga moderada — o tempo de resposta é artificialmente inflado pelo `wait(delay)` do perfil.

---

## 4. `GET /search/products` — latência abrupta

### Localização no código

`src/app.js:45`

```js
app.get('/search/products',async(req,res,next)=>{try{await applyProfile('abrupt-latency');
  res.json(pageResult(filterProducts(req.query),req.query));}catch(e){next(e);}});
```

Regra em `src/utils/performance.js`:

```js
if (profile === 'abrupt-latency') delay = rate <= 60 ? 50 : 2000;
```

Acima de **60 req/s**, a resposta passa a demorar **2 segundos fixos**.

### Request realizada

```bash
curl 'http://localhost:3000/search/products?q=notebook&limit=10'
# Sob carga >60 req/s, cada resposta demora ~2 s.
```

### Métricas observadas (k6 — ~47 req/s direcionados)

Fonte: [`evidencias/k6-search-get.txt`](evidencias/k6-search-get.txt)

| Métrica | Valor | Esperado (SLO) |
|---|---:|---:|
| `http_req_duration` **p95** | **2.030 ms** | < 400 ms ❌ |
| `http_req_duration` avg | 849,85 ms | < 400 ms ❌ |
| `http_req_duration` max | 2.030 ms | — |
| `http_req_failed` | 0,00% | < 1% ✅ |

---

## Evidências visuais (prints dos relatórios)

Execução completa do cenário `closed-model.js` (20 VUs, rampup/rampdown) — reproduz o problema 1 em condições reais:

![Dashboard temporal do k6 — métricas durante o teste de carga](evidencias/dashboard-report.png)

*Dashboard interativo (auto-contido): [`evidencias/dashboard-report.html`](evidencias/dashboard-report.html)` · [`evidencias/summary-report.html`](evidencias/summary-report.html)`*

> Os HTMLs em `evidencias/` são cópias self-contained dos relatórios gerados em `results/` (pasta ignorada pelo `.gitignore`). Para regenerar: `npm run k6:closed` com a API no ar (`npm start`).

## Conclusão para o dev

Os 4 comportamentos são **injetados** por `applyProfile()` em `src/utils/performance.js`, que decide delay/erro com base na taxa de requisições medida por `src/services/requestRateMonitor.js` (janela de 1 segundo). Para reproduzir localmente, basta gerar carga acima dos limiares indicados — os scripts de evidência usados estão em [`evidencias/scripts/`](evidencias/scripts/) (rajadas dedicadas por endpoint) e os equivalentes permanentes do projeto são os cenários em `test/k6/scenarios/`.
