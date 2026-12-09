// Geração dinâmica de dados para cadastros (e-mails/nomes únicos).
// Implementação local inspirada em libs de faker — evita dependência externa
// e garante unicidade por combinação de VU + iteração + timestamp.

const FIRST = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Felipe', 'Gabi', 'Henrique', 'Isabela', 'Joao', 'Karen', 'Lucas', 'Marina', 'Nicolas', 'Olivia', 'Pedro', 'Rafaela', 'Samuel', 'Tatiana', 'Vitor'];
const LAST = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Lima', 'Costa', 'Pereira', 'Ferreira', 'Rodrigues', 'Almeida'];
const DOMAINS = ['teste.local', 'performance.dev', 'ecommerce.local'];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function randomName() {
  return `${pick(FIRST)} ${pick(LAST)}`;
}

export function uniqueEmail(prefix = 'perf') {
  // Único por VU + iteração + timestamp em ms — não repete entre execuções.
  // No setup() não há contexto de VU, então usa 'setup' como identificador.
  const vu = typeof __VU !== 'undefined' ? __VU : 'setup';
  const it = typeof __ITER !== 'undefined' ? __ITER : 0;
  const stamp = Date.now().toString(36);
  const rand = randInt(1000, 9999);
  return `${prefix}.vu${vu}.it${it}.${rand}.${stamp}@${pick(DOMAINS)}`;
}

export function uniquePassword() {
  return `K6!${pick(DOMAINS).split('.')[0]}${randInt(10000, 99999)}`;
}

export function randomProductPayload(categoryId) {
  const vu = typeof __VU !== 'undefined' ? __VU : 'setup';
  const it = typeof __ITER !== 'undefined' ? __ITER : 0;
  return {
    name: `Produto Perf ${vu}-${it}-${randInt(1000, 9999)}`,
    description: `Produto criado automaticamente pelo teste de carga (VU ${vu})`,
    categoryId: categoryId || randInt(1, 50),
    price: Number((randInt(10, 5000) / 10).toFixed(2)),
    stock: randInt(1, 100),
  };
}
