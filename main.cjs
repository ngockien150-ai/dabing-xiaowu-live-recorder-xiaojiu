'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),http=require('node:http'),{spawn}=require('node:child_process');
const {Browser}=require('./browser.cjs'),{Session}=require('./store.cjs'),{address,identity,HOSTS}=require('./accounts.cjs');
const SUP=path.join(os.homedir(),'Library/Application Support/大冰的小屋直播录音台小九'),chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',script=fs.readFileSync(path.join(__dirname,'collector.js'),'utf8');
const fresh=()=>({online:null,likes:null,views:null}),MAX=8,labels={live:'直播中',offline:'未开播',unknown:'待确认',blocked:'需验证',loading:'检测中',closed:'标签页已关闭',moved:'链接待确认',error:'连接中断'};
async function run(o={}){
 const root=o.root||path.join(os.homedir(),'Movies','直播录制'),profile=o.profile||path.join(SUP,'专用浏览器'),listFile=o.listFile||(o.test?path.join(path.dirname(profile),'accounts.json'):path.join(SUP,'监测账号.json'));
 if(!fs.existsSync(chrome))throw Error('请先将 Google Chrome 安装到“应用程序”');
 for(const dir of [root,profile,path.dirname(listFile)])fs.mkdirSync(dir,{recursive:true,mode:0o700});
 const rooms=new Map(),sessions=new Map(),clients=new Map(),token=crypto.randomBytes(32).toString('hex');let b,origin,panelId,shutting=false,awake=null;
 const themeFile=path.join(path.dirname(listFile),'外观.txt');
 let theme='light';
 try{if(fs.readFileSync(themeFile,'utf8')==='blue')theme='blue'}catch{}
 const resources={'/mark.svg':['mark.svg','image/svg+xml'],'/':['index.html','text/html'],'/desk.css':['desk.css','text/css'],'/desk.js':['desk.js','text/javascript'],'/demo':['demo.html','text/html'],'/demo.js':['demo.js','text/javascript'],'/demo.css':['demo.css','text/css']};
 function persist(){const data=[...rooms.values()].filter(r=>!r.demo).map(({id,label,platform,url})=>({id,label,platform,url}));fs.writeFileSync(listFile+'.tmp',JSON.stringify(data,null,2),{mode:0o600});fs.renameSync(listFile+'.tmp',listFile)}
 function updateAwake(){if(rooms.size&&!awake&&!shutting){awake=spawn('/usr/bin/caffeinate',['-i','-w',String(process.pid)],{stdio:'ignore'});awake.on('error',()=>{})}else if((!rooms.size||shutting)&&awake){awake.kill();awake=null}}
 function build(v){if(rooms.size>=MAX)throw Error('最多可同时监测 '+MAX+' 个账号，请先移除不需要的账号');
  const platform=v.platform;if(!Object.hasOwn(HOSTS,platform))throw Error('请选择平台');const demo=v.demo===true,url=demo?'':address(platform,v.url);const canonical=identity(platform,url);
  if(!demo&&[...rooms.values()].some(r=>!r.demo&&(r.url===url||(canonical&&r.key===canonical))))throw Error('这个账号已经在监测列表中');
  const id=crypto.randomUUID(),label=String(v.label||'').trim().slice(0,40)||(demo?'演示 · ':'')+(platform==='dy'?'抖音':'快手')+' '+(canonical?.split('/')[1]||String(rooms.size+1).padStart(2,'0'));
  const r={id,label,platform,demo,url,key:canonical,handle:crypto.randomUUID(),ready:false,target:null,sid:null,notice:'正在打开直播间',signal:'loading',signalSince:Date.now(),lastCheck:0,lastReload:Date.now(),due:0,stats:fresh(),buffer:[],preview:[],session:null,job:null,busy:false,armedBy:null,endReason:'',title:'',gone:false};return r
 }
 function mark(r,s,n){if(s!==r.signal)r.signalSince=Date.now();r.signal=s;r.notice=n||''}
 function frameURL(r){return r.demo?origin+'/demo?platform='+r.platform+'&label='+encodeURIComponent(r.label):r.url}
 async function connect(r){if(r.busy||r.session||r.armedBy)throw Error('请先停止这一路录制或取消值守');r.busy=true;r.ready=false;r.gone=false;mark(r,'loading','正在连接');
  try{const previous=r.target;if(previous)await b.call('Target.closeTarget',{targetId:previous}).catch(()=>{});
   const {targetId}=await b.call('Target.createTarget',{url:'about:blank',background:true});r.target=targetId;r.sid=await b.attach(targetId);
   r.handle=crypto.randomUUID();r.preview=[];r.buffer=[];r.endReason='';r.lastReload=Date.now();await b.call('Page.navigate',{url:frameURL(r)},r.sid);r.due=0;
  }catch(e){r.gone=true;mark(r,'error','无法打开，请点重新连接');throw e}finally{r.busy=false}
 }
 async function add(v){const r=build(v);rooms.set(r.id,r);try{if(!r.demo)persist();await connect(r);updateAwake();return {id:r.id}}catch(e){rooms.delete(r.id);if(r.target)await b.call('Target.closeTarget',{targetId:r.target}).catch(()=>{});if(!r.demo)persist();throw e}}
 function abandon(r,why){r.ready=false;r.stats=fresh();if(r.session)r.endReason=why}
 function poll(r){if(r.job)return r.job;if(r.busy||!r.sid||r.gone)return Promise.resolve();
  r.job=(async()=>{try{const loc=await b.eval(r.sid,'({href:location.href,focused:document.hasFocus()})');if(!rooms.has(r.id)||r.busy||!loc)return;
   const u=new URL(loc.href),key=r.demo?(u.origin===origin&&u.pathname==='/demo'&&u.search===new URL(frameURL(r)).search?r.id:''):identity(r.platform,loc.href);
   if(!key||(r.key&&r.key!==key)){const pending=loc.href==='about:blank';abandon(r,'直播间地址发生变化');mark(r,pending?'loading':'moved',pending?'等待加载':'请进入原账号的电脑端直播间，或更换链接');return}
   r.key=key;
   const f=await b.eval(r.sid,'('+script+')('+JSON.stringify({handle:r.handle,platform:r.platform,origin,demo:r.demo,allowed:[u.hostname],pathname:u.pathname})+')');if(!rooms.has(r.id)||r.busy)return;
   if(!f){r.ready=false;mark(r,'loading','等待页面加载');return}r.ready=true;r.title=f.title;r.stats=f.stats;r.lastCheck=Date.now();mark(r,f.signal,f.configuring?'正在点选采集区域':({live:'已检测到直播播放',offline:'等待开播，后台定期复查',blocked:'请到直播间完成登录或验证',unknown:'请检查播放器是否已播放、登录或被遮挡'}[f.signal]));
   const cc=(f.comments||[]).filter(c=>Number.isFinite(c.at)&&typeof c.author==='string'&&typeof c.message==='string');r.buffer=r.buffer.concat(cc).filter(c=>c.at>Date.now()-12000).slice(-5000);if(cc.length)r.preview=r.preview.concat(cc).slice(-5);
   if(r.session){for(const c of cc)r.session.comment(c);r.session.dropped+=f.dropped||0;r.session.sample(f.at,f.stats)}
   if(!r.demo&&!r.session&&!loc.focused&&!f.configuring&&['offline','unknown'].includes(r.signal)&&Date.now()-r.lastReload>120000){r.lastReload=Date.now();await b.call('Page.reload',{},r.sid)}
  }catch(e){if(!r.gone&&!r.busy){r.ready=false;mark(r,'error','页面暂时无法读取');if(e.code&&r.session)r.endReason='保存异常，请检查磁盘空间'}}finally{r.due=Date.now()+(r.session||r.armedBy||r.demo?750:2400)}})().finally(()=>r.job=null);return r.job;
 }
 function finish(r,end,reason){const s=r.session;if(!s)return;r.session=null;sessions.delete(s.id);r.endReason='';return s.finish(Math.max(s.start,end),reason)}
 function history(){return fs.readdirSync(root,{withFileTypes:true}).filter(e=>e.isDirectory()&&/^\d{4}-\d\d-\d\d_/.test(e.name)).map(e=>e.name).sort().reverse().slice(0,50).flatMap(id=>{try{const m=JSON.parse(fs.readFileSync(path.join(root,id,'场次信息.json'),'utf8')),live=[...sessions.values()].find(r=>r.session?.dir===path.join(root,id));return [{id,platform:m.platform,account:m.account||'',demo:m.demo,status:m.status==='录制中'&&!live?'未正常结束':m.status,start:m.started_at,duration:live?Date.now()-live.session.start:m.duration_ms,comments:live?.session.total??m.comments}]}catch{return []}})}
 function state(){return {limit:MAX,rooms:[...rooms.values()].map(r=>({id:r.id,label:r.label,platform:r.platform,demo:r.demo,handle:r.handle,ready:r.ready,signal:r.signal,status:labels[r.signal],signalSince:r.signalSince,notice:r.notice,lastCheck:r.lastCheck,title:r.title,stats:r.stats,preview:r.preview,armed:!!r.armedBy,endReason:r.endReason,gone:r.gone,active:r.session&&{id:r.session.id,start:r.session.start,count:r.session.total,bytes:r.session.bytes}}))}}
 async function body(req,max){const chunks=[];let n=0;for await(const c of req){n+=c.length;if(n>max)throw Error('内容过大');chunks.push(c)}return Buffer.concat(chunks)}
 const server=http.createServer(async(req,res)=>{const json=(v,s=200)=>{res.writeHead(s,{'Content-Type':'application/json;charset=utf-8'});res.end(JSON.stringify(v))};
  try{if(req.headers.host!==new URL(origin).host)return json({},403);
  res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src blob:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  const u=new URL(req.url,origin),p=u.pathname;
  if(req.method==='GET'&&Object.hasOwn(resources,p)){const [file,type]=resources[p];res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});const content=fs.readFileSync(path.join(__dirname,file));return res.end(p==='/'?content.toString().replace('<html ', '<html data-theme="'+theme+'" '):content)}
  if(req.method!=='POST'||req.headers['x-desk-key']!==token||(req.headers.origin&&req.headers.origin!==origin))return json({},403);
  const owner=req.headers['x-panel-id'];if(typeof owner!=='string'||!/^[-\w]{1,80}$/.test(owner))return json({},403);clients.set(owner,Date.now());
  if(p==='/chunk'){const r=sessions.get(u.searchParams.get('id'));const s=r?.session;if(!s||s.owner!==owner)throw Error('场次已结束');const buf=await body(req,96*1024*1024);if(s!==r.session)throw Error('场次已结束');s.chunk(Number(u.searchParams.get('seq')),buf);return json({ok:true})}
  const v=JSON.parse((await body(req,16384)).toString()||'{}');if(p==='/state')return json(state());if(p==='/history')return json(history());if(p==='/add')return json(await add(v));
  if(p==='/theme'){
   if(!['light','blue'].includes(v.theme))throw Error('请选择暖白或深蓝背景');
   fs.writeFileSync(themeFile+'.tmp',v.theme,{mode:0o600});fs.renameSync(themeFile+'.tmp',themeFile);
   theme=v.theme;return json({theme})
  }
  if(p==='/folder'){let dir=root;if(v.id){if(!history().some(x=>x.id===v.id))throw Error('找不到场次');dir=path.join(root,v.id)}spawn('/usr/bin/open',[dir],{stdio:'ignore'}).unref();return json({ok:true})}
  const r=rooms.get(v.room);if(!r)throw Error('账号不在列表中');
  if(p==='/focus'){if(!r.target||r.gone)throw Error('请重新连接直播间');await b.focus(r.target);return json({ok:true})}
  if(p==='/remove'){if(r.session||r.armedBy||r.busy)throw Error('请先停止这一路录制或值守');rooms.delete(r.id);if(r.target)await b.call('Target.closeTarget',{targetId:r.target}).catch(()=>{});if(!r.demo)persist();updateAwake();return json({ok:true})}
  if(p==='/reconnect'){await connect(r);return json({ok:true})}
  if(p==='/pick'){if(!r.ready||!['chat','online','likes','views'].includes(v.field))throw Error('页面未就绪');await b.eval(r.sid,'window['+JSON.stringify('__liveDesk_'+r.handle.replace(/-/g,''))+']?.pick('+JSON.stringify(v.field)+')');await b.focus(r.target);return json({ok:true})}
  if(p==='/arm'){if(!r.ready||v.handle!==r.handle||r.session||r.armedBy)throw Error('账号暂时无法值守');r.armedBy=owner;r.due=0;return json({ok:true})}
  if(p==='/disarm'){if(r.armedBy===owner)r.armedBy=null;return json({ok:true})}
  if(p==='/start'){if(r.busy||!r.ready||r.session||(r.armedBy&&r.armedBy!==owner)||v.handle!==r.handle)throw Error('此账号尚未就绪或已在录制');if(!/^video\/(mp4|webm)/.test(v.mime)||!Number.isFinite(v.start)||Math.abs(Date.now()-v.start)>30000)throw Error('格式或起始时间无效');
   const space=fs.statfsSync(root);if(space.bavail*space.bsize<150*1024*1024)throw Error('磁盘空间不足');r.endReason='';const s=new Session(root,r,v.start,v.mime,true);r.session=s;s.owner=owner;sessions.set(s.id,r);for(const c of r.buffer)s.comment(c);s.sample(Date.now(),r.stats);return json({id:s.id})}
  const s=r.session;if(!s||s.owner!==owner||s.id!==v.id)throw Error('没有对应的录制场次');
  if(p==='/cutoff'||p==='/finish'){const end=Number.isFinite(v.end)?Math.min(Date.now(),v.end):Date.now();s.endAt=end;if(p==='/cutoff')return json({ok:true});await poll(r);if(s!==r.session)throw Error('场次已结束');return json({dir:finish(r,end,String(v.reason||r.endReason||'').slice(0,200))})}return json({},404)
 }catch(e){json({error:e.message||'操作失败'},400)}});
 await new Promise((res,rej)=>{server.once('error',rej);server.listen(0,'127.0.0.1',res)});origin='http://127.0.0.1:'+server.address().port;b=new Browser(chrome,profile,origin+'/#'+token,o.flags||[]);
 let misses=0,restored=false,checking=false;
 async function restore(){if(!fs.existsSync(listFile))return;let data;try{data=JSON.parse(fs.readFileSync(listFile,'utf8'))}catch{return}for(const v of Array.isArray(data)?data.slice(0,MAX):[]){try{const r=build(v);if(typeof v.id==='string'&&/^[\da-f-]{36}$/.test(v.id)&&!rooms.has(v.id))r.id=v.id;rooms.set(r.id,r);await connect(r).catch(()=>{});}catch{}}updateAwake()}
 function closeAll(why){for(const r of rooms.values())if(r.session)try{finish(r,Date.now(),why)}catch{}}
 async function shutdown(reason='录制台已关闭'){if(shutting)return;shutting=true;clearInterval(timer);clearInterval(guard);updateAwake();closeAll(reason);server.close();await b.call('Browser.close').catch(()=>{});if(!o.test)setTimeout(()=>process.exit(),200).unref()}
 const timer=setInterval(()=>{for(const r of rooms.values())if(Date.now()>=r.due)void poll(r)},350);
 const guard=setInterval(async()=>{if(checking||shutting)return;checking=true;try{const tabs=(await b.call('Target.getTargets')).targetInfos;const panels=tabs.filter(t=>t.type==='page'&&t.url.split('#')[0]===origin+'/');if(panels.length){panelId=panels[0].targetId;misses=0;if(!restored){restored=true;await restore()}}else if(++misses>=3){await shutdown();return}
 for(const r of rooms.values()){if(!r.busy&&r.target&&!tabs.some(t=>t.targetId===r.target)){r.gone=true;abandon(r,'直播间标签页已关闭');mark(r,'closed','点重新连接恢复监测')}
 if(r.session&&Date.now()-(clients.get(r.session.owner)||0)>45000)finish(r,Date.now(),'录制工作台已关闭或刷新');
 if(r.armedBy&&Date.now()-(clients.get(r.armedBy)||0)>45000)r.armedBy=null}
 for(const [id,at] of clients)if(Date.now()-at>60000)clients.delete(id);
 }catch{}finally{checking=false}},1600);
 b.proc.on('error',()=>shutdown('无法启动 Chrome'));b.proc.on('exit',()=>{closeAll('浏览器已关闭');if(!o.test)process.exit()});
 process.on('SIGUSR1',()=>{if(panelId)b.focus(panelId).catch(()=>{})});process.on('SIGTERM',()=>shutdown());process.on('SIGINT',()=>shutdown());return {b,rooms,origin,token,root,state,shutdown,get panel(){return panelId}};
}
module.exports={run};if(require.main===module)run().catch(e=>{console.error(e.message);process.exit(1)});
