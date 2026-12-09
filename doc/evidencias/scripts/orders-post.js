import http from 'k6/http';
import { check } from 'k6';
const BASE='http://localhost:3000';
let token=null, ready=false;
export const options={vus:15,iterations:150,duration:'15s'};
export default function(){
  if(!token){
    const l=http.post(BASE+'/auth/login',JSON.stringify({email:'cliente7@ecommerce.local',password:'123456'}),{headers:{'Content-Type':'application/json'}});
    token=l.json('token');
    http.post(BASE+'/cart/items',JSON.stringify({productId:10+(Math.floor(Math.random()*50)),quantity:1}),{headers:{'Content-Type':'application/json',Authorization:'Bearer '+token}});
    ready=true;
  }
  if(!ready) return;
  const res=http.post(BASE+'/orders',null,{headers:{Authorization:'Bearer '+token}});
  check(res,{'status 201':r=>r.status===201});
}
