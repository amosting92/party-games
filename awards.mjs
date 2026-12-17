const id=()=>crypto.randomUUID()
const cleanName=x=>typeof x==='string'?x.normalize('NFKC').trim().replace(/\s+/g,' '):''
const validName=x=>x.length<=80&&/[\p{L}\p{N}]/u.test(x)&&!/[\p{Cc}\p{Cf}]/u.test(x)
const nameKey=x=>cleanName(x).toLowerCase()
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
function redirect(location,key,value,age){
 return new Response(null,{status:302,headers:{location,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','Set-Cookie':'__Host-'+key+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age}})
}
export default {fetch(req,env){
 if(!new URL(req.url).pathname.startsWith('/api/awards/'))return env.ASSETS.fetch(req)
 return env.ROOM.get(env.ROOM.idFromName('stage')).fetch(req)
}}
export class Stage {
 constructor(ctx,env){
  this.env=env
  this.db=ctx.storage.sql
  this.db.exec('CREATE TABLE IF NOT EXISTS store(k TEXT PRIMARY KEY,v TEXT)')
 }
 read(k){return JSON.parse([...this.db.exec('SELECT v FROM store WHERE k=?',k)][0]?.v??'null')}
 save(k,v){this.db.exec('INSERT OR REPLACE INTO store VALUES(?,?)',k,JSON.stringify(v))}
 async fetch(req){
  const url=new URL(req.url), action=url.pathname.split('/').pop(),env=this.env
  const cookie=k=>req.headers.get('cookie')?.split(/; */).find(s=>s.startsWith('__Host-'+k+'='))?.split('=')[1]
  const fail=error=>reply({error},400)
  if(['login','callback'].includes(action)){
   if(!env.ADMIN_EMAIL||!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET)return fail('Host sign-in needs configuration.')
   const params={client_id:env.GOOGLE_CLIENT_ID,redirect_uri:url.origin+'/api/awards/callback'}
   if(action==='login'){
    const state=id()
    return redirect('https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({...params,state,response_type:'code',scope:'openid email',prompt:'select_account'}),'state',state,600)
   }
   if(!cookie('state')||cookie('state')!==url.searchParams.get('state'))return fail('Restart sign-in.')
   const token=await (await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({...params,code:url.searchParams.get('code'),client_secret:env.GOOGLE_CLIENT_SECRET,grant_type:'authorization_code'})})).json()
   if(!token.access_token)return fail('Sign-in failed.')
   const user=await (await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+token.access_token}})).json()
   if(user.email_verified!==true||user.email?.toLowerCase()!==env.ADMIN_EMAIL.toLowerCase())return fail('Host only.')
   const sid=id()
   this.save('host',{sid,end:Date.now()+28800000})
   return redirect('/social-night-awards?host','host',sid,28800)
  }
  let b={}
  if(action!=='state'){
   if(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return fail('Invalid request.')
   b=await req.json().catch(()=>null)
   if(!b||typeof b!=='object')return fail('Invalid data.')
  }
  // All reads and writes below are synchronous in one Durable Object.
  const now=Date.now(),h=this.read('host'),admin=!!(h&&h.end>now&&cookie('host')===h.sid)
  let s=this.read('event')
  const code=action==='join'?String(b.code).trim().toUpperCase():cookie('pass')
  const guest=!!s?.codes.includes(code)
  const open=!!(s&&!s.winner&&now<s.end)
  if(action==='state'){
   if(!s)return reply({admin,guest:false,now})
   const {title,phase,end,round,winner,choices,counts,used,history}=s
   return reply({admin,guest,now,title,phase,end,round,winner,open,total:used.length,voted:used.includes(code),
    choices:admin||phase!=='Nominations'?choices:[],
    ...(admin?{counts,codes:s.codes,history}:{})})
  }
  if(action==='join')return guest?redirect('/social-night-awards','pass',code,43200):fail('Check your pass.')
  if(action==='nominate'){
   if(!open||s.phase!=='Nominations'||b.round!==s.round)return fail('Nomination unavailable. Refresh to check the current round.')
   const name=cleanName(b.name), nominee=cleanName(b.nominee)
   if(!validName(name))return fail('Enter your name (up to 80 characters).')
   if(!validName(nominee))return fail('Enter the nominee’s name (up to 80 characters).')
   const nominationKey='name:'+nameKey(name)
   if(s.used.includes(nominationKey))return fail('This name has already submitted a nomination for this award.')
   let pick=s.choices.findIndex(n=>nameKey(n)===nameKey(nominee))
   if(pick===-1){pick=s.choices.push(nominee)-1;s.counts[pick]=0}
   s.used.push(nominationKey)
   s.counts[pick]++
  }else if(action==='vote'){
   if(!open||s.phase==='Nominations'||!guest||b.round!==s.round||s.used.includes(code)||!Number.isInteger(b.pick)||!s.choices[b.pick])return fail('Ballot unavailable. Refresh to check your vote.')
   s.used.push(code)
   s.counts[b.pick]++
  }else{
   if(!admin)return reply({error:'Host only'},403)
   if(action==='logout'){this.save('host',null);return reply({})}
   if(b.round!==(s?.round??null))return fail('Round changed. Refresh.')
   if(action==='clear'){this.save('event',null);return reply({})}
   if(action==='close'&&open)s.end=now
   else{
    if(open)return fail('Close this round first.')
    if(action==='start'&&(!s||s.winner)){
     const title=String(b.title??'').trim()
     if(!title||title.length>100)return fail('Enter an award title (up to 100 characters).')
     if(!s&&(!Number.isInteger(b.size)||b.size<2||b.size>500))return fail('Choose 2 to 500 passes.')
     s={title,choices:[],phase:'Nominations',history:s?.history??[],codes:s?.codes??Array.from({length:b.size},()=>id().slice(0,8).toUpperCase())}
     if(new Set(s.codes).size!==s.codes.length)return fail('Retry pass generation.')
    }else if(action==='advance'&&s&&!s.winner){
     const rank=s.choices.map((name,i)=>({name,n:s.counts[i]})).filter(x=>x.n).sort((a,b)=>b.n-a.n)
     if(rank.length){
      const nom=s.phase==='Nominations'
      const cutoff=nom?(rank[4]?.n??1):rank[0].n
      s.choices=rank.filter(x=>x.n>=cutoff).map(x=>x.name).sort()
      if(!nom&&s.choices.length===1){
       s.winner=s.choices[0]
       s.history.push({title:s.title,winner:s.winner})
       s.phase='Winner'
       s.counts=[rank[0].n]
      }else s.phase=nom?'Final vote':'Runoff'
     }
    }else return fail('Invalid action.')
    if(!s.winner){
     if(!Number.isInteger(b.minutes)||b.minutes<1||b.minutes>120)return fail('Choose 1 to 120 minutes.')
     s.end=now+b.minutes*60000
     s.used=[]
     s.counts=s.choices.map(()=>0)
    }
    s.round=id()
   }
  }
  this.save('event',s)
  return reply({})
 }
}
