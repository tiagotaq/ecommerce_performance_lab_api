import http from 'k6/http';
export const options={vus:40,iterations:400,duration:'12s'};
export default function(){ http.get('http://localhost:3000/search/products?q=notebook&limit=10'); }
