// NETLIFY=true node esa/build.mjs && node esa/check-netlify.mjs
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import guide from '../netlify/functions/guide.mjs'
const read=path=>readFileSync('dist'+path,'utf8')
const links=Array.from(read('/index.html').matchAll(/(?:href|src)="(\/static\/[^"]+)"/g),m=>m[1])
assert.equal(links.length,6)
const manifest=JSON.parse(read(links.find(s=>s.endsWith('-start.js'))).split('\n')[0].slice('window.guideBuild='.length,-1))
for(const path of [...links,...Object.values(manifest.files),...Object.values(manifest.thumbs)])assert.ok(existsSync('dist'+path),path)
for(const key of ['spots','events']){
  const path='data/'+key+'.json'
  assert.deepEqual(JSON.parse(read('/'+path)),JSON.parse(read(manifest.files[path])))
}
let bytes=0, small=0
for(const [path,thumb] of Object.entries(manifest.thumbs)){
  bytes+=readFileSync('dist/'+path).length
  small+=readFileSync('dist'+thumb).length
}
assert.ok(small<bytes)
console.log('Card photos',bytes,'->',small)
const root='https://example.netlify.app/api/'
const call=(name,cookie='')=>guide(new Request(root+name,{headers:{cookie}}))
const sid='__Host-shguide='+'a'.repeat(64)
global.fetch=async (url,opts)=>{
  if(url.endsWith('/content'))return Response.json({items:[]})
  assert.ok(url.endsWith('/me'))
  return Response.json({authenticated:opts.headers.get('cookie')===sid})
}
for(const cookie of ['',sid,'other=value']){
  const r=await call('bootstrap',cookie)
  assert.equal(r.headers.get('cache-control'),'private, no-store')
  assert.deepEqual(await r.json(),{content:{items:[]},user:{authenticated:cookie===sid}})
}
assert.equal((await (await call('me',sid)).json()).authenticated,true)
global.fetch=async()=>{throw Error('offline')}
assert.deepEqual(await (await call('bootstrap')).json(),{content:null,user:null})
console.log('Static references, datasets, session separation, offline fallback OK')
