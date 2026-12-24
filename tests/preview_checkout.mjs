// Loopback preview with a simulated provider. No external traffic or secrets.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {extname} from 'node:path';
import {handle} from '../server/worker.mjs';
const origin='http://127.0.0.1:18368';
const root=new URL('../dist/',import.meta.url);
const headers=Object.fromEntries(readFileSync(new URL('_headers',root),'utf8').trim().split('\n').slice(1).map(s=>{
  const n=s.indexOf(':'); return [s.slice(0,n).trim(),s.slice(n+1).trim()];
}));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.png':'image/png'};
const env={GEOAPIFY_API_KEY:'mock-only',ADDRESS_SEARCH:'enabled',ADDRESS_LIMIT:{limit:async()=>({success:true})}};
async function mock(url) {
  const text=url.searchParams.get('text');
  if (text==='unavailable') return new Response(null,{status:503});
  if (text==='nothing') return Response.json({results:[]});
  if (text==='delayed') await new Promise(resolve=>setTimeout(resolve,1300));
  return Response.json({results:['94','96','98'].map(housenumber=>({housenumber,country_code:'gb',city:'London',
    postcode:'NW1 2DB',street:text==='delayed'?'Old Street':'Euston Road'}))});
}
createServer(async(req,res)=>{
  try {
    if (req.headers.host!=='127.0.0.1:18368') throw Error();
    const url=new URL(req.url,origin);
    if (url.pathname==='/api/address') {
      const h={...req.headers,'cf-connecting-ip':'127.0.0.1'};
      const request=new Request(url,{method:req.method,headers:h,body:req.method==='POST'?req:undefined,duplex:'half'});
      const response=await handle(request,env,mock);
      res.writeHead(response.status,Object.fromEntries(response.headers));
      return res.end(await response.text());
    }
    const path=url.pathname==='/'?'index.html':url.pathname.slice(1);
    if (!/^[\w.\/-]+$/.test(path) || path.includes('..') || !types[extname(path)]) throw Error();
    const file=readFileSync(new URL(path,root));
    res.writeHead(200,{...headers,'Content-Type':types[extname(path)]});
    res.end(file);
  } catch { res.writeHead(404);res.end(); }
}).listen(18368,'127.0.0.1',()=>console.log(origin));
