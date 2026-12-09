import http from 'k6/http';
import { check } from 'k6';
const BASE='http://localhost:3000';
let token=null;
export const options={vus:40,iterations:400,duration:'12s'};
export default function(){
  if(!token){const l=http.post(BASE+'/auth/login',JSON.stringify({email:'cliente8@ecommerce.local',password:'123456'}),{headers:{'Content-Type':'application/json'}});token=l.json('token');}
  const res=http.get(BASE+'/orders',{headers:{Authorization:'Bearer '+token}});
  check(res,{'status 200':r=>r.status===200});
}
