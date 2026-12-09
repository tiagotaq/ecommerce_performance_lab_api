# APP: E-commerce Performance Lab API

API REST local para aulas de testes de performance com k6 e JMeter. A aplicação usa Node.js, Express e armazenamento exclusivamente em memória; não depende de banco de dados nem de serviços externos. Os dados iniciais são criados novamente a cada inicialização.

## Requisitos e instalação

- Node.js 18 ou superior e npm.

Na pasta do projeto:

```bash
npm install
npm start
```

O serviço inicia em `http://localhost:3000`. Para desenvolvimento com reinício automático: `npm run dev`.

## Usuário de demonstração e autenticação

Credenciais: `admin@ecommerce.local` / `123456`.

```bash
curl -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d '{"email":"admin@ecommerce.local","password":"123456"}'
```

A resposta inclui `token` e `user`. Envie o token nas rotas protegidas usando `Authorization: Bearer <token>`. Também é possível criar uma conta com `POST /auth/register`.

## Endpoints

| Método | Rota | Acesso |
|---|---|---|
| GET | `/status` | Público |
| POST | `/auth/register` | Público |
| POST | `/auth/login` | Público |
| GET | `/auth/me` | JWT |
| GET, POST | `/categories` | POST exige JWT |
| GET | `/categories/:id` | Público |
| GET, POST | `/products` | POST exige JWT |
| GET, PATCH, DELETE | `/products/:id` | PATCH/DELETE exigem JWT |
| GET | `/products/:id/stock` | Público |
| GET | `/search/products` | Público |
| GET, DELETE | `/cart` | JWT |
| POST | `/cart/items` | JWT |
| PATCH, DELETE | `/cart/items/:productId` | JWT |
| GET, POST | `/orders` | JWT |
| GET | `/orders/:id` | JWT |
| PATCH | `/orders/:id/status` | JWT |
| GET, PATCH | `/users/me` | JWT |

As listas de produtos aceitam `category`, `minPrice`, `maxPrice`, `search`, `page` e `limit`. A busca aceita `q`, `category`, `minPrice`, `maxPrice`, `page` e `limit`. `GET /orders` aceita filtro `status`.

## Exemplos

```bash
curl 'http://localhost:3000/products?category=Computers&minPrice=500&maxPrice=5000&page=1&limit=10'
curl 'http://localhost:3000/search/products?q=notebook&category=Computers&minPrice=1000&maxPrice=5000'
curl http://localhost:3000/status
curl http://localhost:3000/cart -H 'Authorization: Bearer SEU_TOKEN'
curl -X POST http://localhost:3000/cart/items -H 'Authorization: Bearer SEU_TOKEN' -H 'Content-Type: application/json' -d '{"productId":10,"quantity":2}'
curl -X POST http://localhost:3000/orders -H 'Authorization: Bearer SEU_TOKEN'
```

Exemplo de resposta paginada: `{"items":[{"id":1,"name":"Notebook Pro 15 1","categoryId":1,"price":49.9,"stock":20,"createdAt":"..."}],"page":1,"limit":10,"total":100,"totalPages":10}`. Um pedido contém `id`, `userId`, `items`, `total`, `status` e `createdAt`.

## Swagger / OpenAPI

Abra [http://localhost:3000/api-docs](http://localhost:3000/api-docs). A especificação JSON fica em `/api-docs/openapi.json`. No Swagger UI, use **Authorize** e informe o JWT para explorar rotas protegidas.

## Testes automatizados

```bash
npm test
```

Os testes usam Jest e Supertest e executam localmente sem serviços externos.

---

# Testes de Performance com K6

Projeto de testes de carga em `test/k6/`, executado com [k6](https://k6.io) contra a API local.

## Stack e versões

| Componente | Versão | Uso |
|---|---|---|
| k6 | v2.4.0 | Ferramenta de testes de carga (Go/JS) |
| Node.js | ≥ 18 (desenvolvido em v24.16.0) | API REST (`src/`) e scripts npm |
| Express | ^4.21.2 | Framework da API |
| Jest | ^29.7.0 + Supertest ^7.0.0 | Testes funcionais (`test/api/`) |
| jest-html-reporter | ^4.4.3 | Relatório HTML dos testes Jest (`results/api-report.html`) |
| k6-reporter | v3.x (import remoto) | Relatório HTML do k6 (`handleSummary`) |
| k6-summary | 0.1.0 (import remoto) | Resumo textual no console |
| cross-env | ^10.1.0 | Variáveis de ambiente multiplataforma nos scripts npm |
| GitHub Actions | `tests.yml` | CI: push/PR em `main` + execução manual por suíte |

## Estrutura

```
test/
├── api/api.test.js              # Testes funcionais (Jest/Supertest) — npm test
└── k6/
    ├── config/env.js            # Variáveis de ambiente e thresholds
    ├── data/                    # Massa de dados (Data Driven)
    │   ├── users.json
    │   └── products.json
    ├── lib/
    │   ├── auth.js              # Login, reuso e renovação de token
    │   ├── data.js              # SharedArray (leitura da massa)
    │   ├── faker.js             # Geração dinâmica de dados
    │   ├── helpers.js           # Wrappers de request com checks/métricas
    │   ├── metrics.js           # Métricas customizadas
    │   └── summary.js           # handleSummary → relatório HTML
    └── scenarios/
        ├── closed-model.js      # Modelo fechado (VUs) — rampup/rampdown
        └── open-model.js        # Modelo aberto (throughput/RPS)
```

## Como executar

Pré-requisito: API rodando (`npm start`) e k6 instalado.

```bash
# Modelo fechado — carga por quantidade de usuários virtuais (20 VUs, ~100s)
k6 run test/k6/scenarios/closed-model.js
# ou: npm run k6:closed

# Modelo aberto — carga por throughput (10 iterações/s, 2min)
k6 run test/k6/scenarios/open-model.js
# ou: npm run k6:open

# Personalizar via variáveis de ambiente
VUS=10 RATE=5 k6 run test/k6/scenarios/closed-model.js
BASE_URL=http://localhost:3000 AUTH_EMAIL=admin@ecommerce.local k6 run test/k6/scenarios/open-model.js
```

## Relatórios HTML (results/)

Toda execução via `npm run k6:*` gera automaticamente dois relatórios **self-contained** (abra direto no navegador, sem servidor nem login) na pasta `results/` — que fica no `.gitignore`:

| Arquivo | Origem | Conteúdo |
|---|---|---|
| `results/dashboard-report.html` | Dashboard nativo do k6 (`K6_WEB_DASHBOARD*`) | Gráficos temporais de todas as métricas |
| `results/summary-report.html` | `handleSummary` em `test/k6/lib/summary.js` (k6-reporter) | Resumo de checks e thresholds; o console continua exibindo o `textSummary` padrão |

Os scripts `npm run k6:*` usam `cross-env` (multiplataforma) com `K6_WEB_DASHBOARD=true`, `K6_WEB_DASHBOARD_EXPORT=results/dashboard-report.html` e `K6_WEB_DASHBOARD_PERIOD=2s`. Para CI, use `npm run k6:closed:ci` / `npm run k6:open:ci` — idênticos, mas com `K6_WEB_DASHBOARD_PORT=-1` (porta aleatória, não bloqueia). Para rodar o k6 manualmente sem dashboard, use `k6 run ...` direto — o `summary-report.html` ainda será gerado.

> **Atenção:** os imports de `test/k6/lib/summary.js` (`k6-reporter` e `k6-summary`) são remotos (jsdelivr/GitHub) — é necessário acesso à internet no momento da execução do `k6 run` para gerar o `summary-report.html`. Sem internet, remova temporariamente o `export { handleSummary }` dos cenários ou comente o módulo.

> Execute o k6 a partir da raiz do projeto — os arquivos de massa usam caminhos relativos.

## CI/CD — GitHub Actions (`.github/workflows/tests.yml`)

O workflow executa as suítes em push/PR para `main` e também manualmente via **Actions → Testes → Run workflow**, escolhendo a suíte:

- **`api`** — testes Jest (`npm test`): console detalhado + `results/api-report.html` (jest-html-reporter), `results/jest-results.json` e tabela de resultados no resumo do GitHub. **Não bloqueia a esteira** (`continue-on-error`): a API injeta falhas 503 por taxa de requisições de forma proposital, então o resultado (sucesso ou falha esperada) fica registrado nos logs, no resumo e nos artifacts sem reprovar o pipeline. ( validação proposital para fins de exemplos didáticos de performance e tolerância a falhas )
- **`performance`** — sobe a API, roda os dois cenários k6 (modelo fechado e aberto) e gera `results/dashboard-report-{closed,open}.html` + `results/summary-report-{closed,open}.html`.

Em push/PR, **ambos os jobs rodam**. Em execução manual, apenas a suíte escolhida roda.

**Resultados visuais:**
- *Console do painel do GitHub:* cada job grava um resumo em `GITHUB_STEP_SUMMARY` (tabela de checks/resultados por suíte e cenário).
- *Artifacts:* `api-test-results` (relatório HTML do Jest + JSON) e `k6-html-results` (HTMLs self-contained do k6 + JSONs de sumário) — baixe na página do workflow em **Artifacts** e abra os `.html` direto no navegador.

Detalhes de implementação: `K6_SUMMARY_FILE` permite nomear o relatório HTML por cenário (evita sobrescrita quando dois k6 rodam no mesmo job); `K6_WEB_DASHBOARD_PORT=-1` é usado em CI para não bloquear porta; os steps k6 usam `continue-on-error` e um step final de veredito reprova o job se algum cenário cruzar thresholds (ex.: `POST /orders` com 503 sob carga — achado documentado abaixo).

## Onde cada conceito foi aplicado

| Conceito | Onde está no código |
|---|---|
| **Rampup e Rampdown (stages)** | `test/k6/scenarios/closed-model.js` → `options.scenarios.closed_model.stages` (rampa 0→10→20 VUs, platô de 40s e ramp-down para 0). |
| **Think Time (sleep)** | `test/k6/lib/helpers.js` → função `pause()`/`thinkTime()` (sleep aleatório de 0,5–2s) chamada entre cada ação do fluxo nos dois cenários. |
| **Checks** | `test/k6/lib/helpers.js` → função `track()` aplica `check()` em toda requisição (status esperado + latência < SLO) e `test/k6/lib/auth.js` valida login/register. |
| **Thresholds** | `test/k6/scenarios/closed-model.js` e `open-model.js` → `options.thresholds` (p95 e avg < 400 ms, taxa de erro < 1%, thresholds por endpoint via tags). |
| **Geração dinâmica de dados** | `test/k6/lib/faker.js` → `uniqueEmail()`, `randomName()`, `uniquePassword()` geram e-mail/nome únicos por VU+iteração+timestamp; usados em `registerUser()` no `setup()` e em produtos. |
| **Reaproveitamento de dados (token)** | `test/k6/lib/auth.js` → `getToken()` cacheia o JWT por VU e o reutiliza em todas as requests autenticadas; `needsRenewal()` renova o token 5 min antes da expiração (8h) para não quebrar requests. |
| **Variáveis de ambiente** | `test/k6/config/env.js` → `BASE_URL`, `AUTH_EMAIL`, `AUTH_PASSWORD`, `VUS`, `RATE`, `SLO_MAX_LATENCY_MS`, lidos de `__ENV` com defaults. |
| **Data Driven (SharedArray)** | `test/k6/lib/data.js` → `SharedArray` carrega `data/users.json` e `data/products.json` uma única vez e compartilha entre os VUs; `pickUser()`/`pickProduct()` sorteiam registros por iteração. |
| **Função setup** | `setup()` em ambos os cenários → valida `/status`, registra um usuário com dados faker (`registerUser()`) e pré-carrega categorias antes dos VUs iniciarem. |
| **Métricas customizadas** | `test/k6/lib/metrics.js` → contadores de negócio, `endpoint_requests_total`, `endpoint_errors_total`, `endpoint_latency_ms` (Trend), `endpoint_success_rate`, `business_failures_total`, `checkout_success_rate`, `order_value`, `products_returned` e `active_vus`. As tags `endpoint` e `operation` usam valores controlados para evitar alta cardinalidade. |
| **Modelo fechado** | `test/k6/scenarios/closed-model.js` → executor `ramping-vus` com stages; cada VU itera o fluxo completo (browse → carrinho → pedido) com think time. |
| **Modelo aberto** | `test/k6/scenarios/open-model.js` → executor `constant-arrival-rate` com `rate`/`timeUnit`/`preAllocatedVUs`, gerando iterações por throughput independente de VUs ativos. |
| **Modularização** | Separação em `config/`, `lib/` (auth, data, faker, helpers, metrics) e `scenarios/` — os cenários reutilizam as mesmas libs; helpers padronizam checks, tags de endpoint e think time. |

## SLO

Latência esperada: **p95 e média < 400 ms** (`http_req_duration`), com taxa de erro < 1%. Os thresholds por endpoint (`GET /products`, `POST /orders`, `GET /search/products`) aparecem nas métricas do resumo do k6.



>.
> ⚠️ **IMPORTANTE 
> Evidências das inconsistências:** os endpoints com lentidão/erros identificados nos testes (seção "Bonus" abaixo) possuem **evidências práticas** na pasta [`doc/`](doc/README.md) — prints, relatórios HTML, trechos do código-fonte, requests de reprodução e métricas reais coletadas. Consulte [`doc/README.md`](doc/README.md) para a análise detalhada destinada ao time de desenvolvimento.
>.  


## Bonus (endpoints com lentidão/erros acima do esperado)

1. **`POST /orders` — erros 503 sob carga**: aplica o perfil `abrupt-errors` — acima de ~10 req/s, **90% das requisições falham** com erro 503 "Falha temporária ao processar a solicitação". No modelo aberto com `RATE>10`, `http_req_failed` e `endpoint_errors_total{endpoint:POST /orders}` disparam.
2. **`GET /orders` — erros graduais**: perfil `gradual-errors` — a partir de ~30 req/s começa a retornar 503 (15%), subindo para 30% (>60 req/s) e 80% (>100 req/s).
3. **`GET /products` — latência artificial**: perfil `gradual-latency` — acima de 60 req/s a resposta demora 800 ms e acima de 100 req/s **2,5 s**, estourando o SLO de 400 ms mesmo com a API saudável.
4. **`GET /search/products` — latência abrupta**: perfil `abrupt-latency` — acima de 60 req/s a resposta passa a demorar **2 s** fixos. Validado com rajada de ~45–60 req/s: `http_req_duration` p95 ≈ **2,03 s** (SLO é 400 ms).

## Resultados observados (execução local)

- **Modelo fechado** (`VUS=20`, ~15 req/s): latência dentro do SLO (p95 ≈ 55 ms), porém `POST /orders` falhou em ~80% das chamadas com 503 — confirmando o perfil `abrupt-errors` (>10 req/s → 90% de erro). Threshold `http_req_failed` **reprovado**, conforme esperado.
- **Modelo aberto** (`RATE=10`, ~28 req/s): 100% de checks OK, p95 ≈ 201 ms (< 400 ms), 0% de erros — todos os thresholds aprovados.

## Métricas no terminal e no Grafana

O k6 exibe no terminal o resumo de métricas padrão e customizadas, com contagens, taxas e percentis. Para salvar um resumo JSON ou dados detalhados em CSV:

```bash
mkdir -p results
k6 run --summary-export=results/closed-summary.json test/k6/scenarios/closed-model.js
k6 run --out csv=results/closed.csv test/k6/scenarios/closed-model.js
```

Para enviar séries diretamente ao Prometheus por Remote Write, é necessário k6 com suporte a `experimental-prometheus-rw` e Prometheus iniciado com `--web.enable-remote-write-receiver`. Defina o receiver e execute:

```bash
export K6_PROMETHEUS_RW_SERVER_URL=http://localhost:9090/api/v1/write
npm start
# Em outro terminal, na raiz:
npm run k6:closed:prom
# ou modelo aberto:
RATE=10 npm run k6:open:prom
```

Adicione `http://localhost:9090` como datasource Prometheus no Grafana. Exemplos para consultar no Prometheus/Grafana Explore (use o autocomplete do Prometheus para confirmar o nome exato exportado para Trends e os labels do backend):

```promql
rate(endpoint_requests_total[1m])
rate(endpoint_errors_total[1m])
endpoint_latency_ms
endpoint_success_rate
orders_created_total
checkout_duration_ms
```

Painéis de throughput e erros por `endpoint`, p95 de latência, taxa de sucesso por endpoint, sucesso de checkout, pedidos criados e duração do checkout. Os contadores de negócio de pedido e carrinho são exercitados no modelo fechado; o modelo aberto prioriza throughput, latência, sucesso de leitura e produtos retornados.

