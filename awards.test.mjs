import {Stage} from './awards.mjs'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
const stage=new Stage({storage:{sql:{exec:(q,...args)=>db.prepare(q).all(...args)}}},{})
stage.save('host',{sid:'test',end:Date.now()+800000})
const origin='https://example.org',host='__Host-host=test'
async function run(a,b={},cookie=host,status=200){
 const r=await stage.fetch(new Request(origin+'/api/awards/'+a,{method:'POST',body:JSON.stringify({minutes:1,round:stage.read('event')?.round??null,...b}),headers:{origin,cookie,'content-type':'application/json'}}))
 assert.equal(r.status,status,a)
 return r.status===302?r.headers.get('set-cookie'):r.json()
}
const setup={title:'Best',size:8,names:'A\nB\nC\nD\nE\nF\nG'}
await run('start',setup,'',403)
await run('start',setup)
const {codes,round}=await run('state')
const guests=await Promise.all(codes.map(code=>run('join',{code},'',302)))
assert.equal((await run('state',{},'')).codes,undefined)
async function cast(...picks){for(const [i,pick] of picks.entries())await run('vote',{pick},guests[i])}
await cast(0,0,1,2,3,4,5)
await run('vote',{pick:2},guests[0],400)
await run('close')
await run('vote',{pick:2},guests[7],400)
await run('advance')
assert.equal((await run('state')).choices.length,6)
await run('vote',{pick:1,round},guests[0],400)
await cast(0,1,0,1,2)
await run('close')
await run('advance')
assert.deepEqual((await run('state')).choices,['A','B'])
stage.save('event',{...stage.read('event'),end:Date.now()-1})
await run('vote',{pick:0},guests[0],400)
await run('advance')
await cast(0,1,1)
await run('close')
await run('advance')
assert.equal((await run('state')).winner,'B')
await run('start',setup)
assert.equal((await run('state',{},guests[0])).guest,true)
await run('clear')
assert.equal(stage.read('event'),null)
