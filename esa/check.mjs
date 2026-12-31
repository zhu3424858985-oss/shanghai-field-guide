import assert from 'node:assert/strict'
import {handle} from './entry.js'
const req=(path,options)=>new Request('https://guide.test/api/'+path,options)
const bad=()=>{throw Error('unexpected fetch')}
assert.equal((await handle(req('login',{method:'POST',headers:{origin:'https://wrong.test'}}),bad)).status,403)
assert.equal((await handle(req('unknown'),bad)).status,404)
assert.equal((await handle(req('me'),bad)).status,503)
assert.equal((await handle(req('me'),()=>new Response('<html>'))).status,503)
let called=false
const response=await handle(req('me',{headers:{cookie:'other=data','oai-authenticated-user-id':'user'}}),async(url,opts)=>{
  called=true
  assert.equal(opts.headers.has('cookie'),false)
  assert.equal(opts.headers.has('oai-authenticated-user-id'),false)
  assert.equal(opts.redirect,'manual')
  return Response.json({authenticated:false})
})
assert.ok(called)
assert.equal(response.status,200)
assert.match(response.headers.get('cache-control'),/no-store/)
console.log('Routing, response type, session isolation and error handling OK')
