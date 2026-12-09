// Leitura de massa de dados de teste via SharedArray (Data Driven Test).
// O SharedArray é carregado uma única vez e compartilhado entre todos os VUs.
// Nota: open() é relativo ao diretório deste arquivo (test/k6/lib).

import { SharedArray } from 'k6/data';

const usersFile = open('../data/users.json');
export const USERS = new SharedArray('users', () => JSON.parse(usersFile));

const productsFile = open('../data/products.json');
export const PRODUCTS = new SharedArray('products', () => JSON.parse(productsFile));

export function pickUser() {
  return USERS[Math.floor(Math.random() * USERS.length)];
}

export function pickProduct() {
  return PRODUCTS[Math.floor(Math.random() * PRODUCTS.length)];
}
