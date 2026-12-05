'use strict';
const $=id=>document.getElementById(id),owner=crypto.randomUUID(),key=location.hash.slice(1)||sessionStorage.getItem('deskKey');if(location.hash){sessionStorage.setItem('deskKey',key);history.replaceState(null,'',location.pathname)}
const jobs=new Map(),cards=new Map(),hints=new Map(),names={dy:'抖音',ks:'快手'},labels={online:'在线',likes:'点赞',views:'累计观看'};
let state={rooms:[],limit:8},fetching=false,adding=false,choosing=false,picking=null;
const clock=ms=>{const t=Math.max(0,Math.floor(ms/1000));return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(x=>String(x).padStart(2,'0')).join(':')};
const headers={'X-Desk-Key':key,'X-Panel-Id':owner};
async function api(p,v={}){const r=await fetch(p,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(v)}),o=await r.json();if(!r.ok)throw Error(o.error||'本机服务无法访问');return o}
function notice(m,err=false){$('alert').textContent=m;$('alert').className=err?'error':'';$('alert').hidden=!m}
function error(e){return e.name==='NotAllowedError'?'共享已取消或未获授权，请重新选择标签页。':e.message||String(e)}
const guard=f=>async(...a)=>{try{await f(...a)}catch(e){notice(error(e),true)}};
const elem=(tag,cl='',txt='')=>{const n=document.createElement(tag);n.className=cl;n.textContent=txt;return n};
const by=id=>state.rooms.find(r=>r.id===id);
function card(r){const node=elem('article','room');node.dataset.room=r.id;
 node.innerHTML=`
 <div class="roomrow">
  <div class="identity"><span class="avatar" aria-hidden="true"></span><div><h3 data-k="name"></h3><span data-k="platform"></span></div></div>
  <div class="state"><span class="status" data-k="signal"></span></div>
  <div class="number" data-k="online" data-title="在线人数"></div>
  <div class="number" data-k="likes" data-title="点赞"></div>
  <div class="number" data-k="views" data-title="累计观看"></div>
  <div class="actions"><button class="tint" data-action="record">立即录制</button><button class="outline" data-action="arm">开播自动录</button>
   <button class="link" data-action="focus">查看直播间 ↗</button><button class="link" data-action="reconnect">重新连接</button><button class="link danger" data-action="remove">移除</button></div>
 </div>
 <div class="meta"><span class="roomstate" data-k="mode"></span><span class="timer" data-k="timer"></span><span data-k="metrics"></span><span class="message" data-k="message"></span></div>
 <details class="roomdetails"><summary>弹幕与采集详情</summary><div data-k="chat"></div><button class="link" data-action="pick">校准采集 ↗</button></details>`;
 node.querySelector('.avatar').textContent=r.demo?names[r.platform][0]:Array.from(r.label)[0];
 node.addEventListener('click',guard(async e=>{const a=e.target.closest('button')?.dataset.action;if(!a)return;const id=r.id,j=jobs.get(id);if(a==='record'){if(j?.c)await end(j,'',false);else if(!j)await share(id,false);else if(j.auto&&j.stream){j.busy='切换手动录制';try{await api('/disarm',{room:id});j.auto=false}finally{j.busy=''}await begin(j)}}
 else if(a==='arm'){if(j)await end(j,'',false);else await share(id,true)}
 else if(a==='pick'){picking=id;$('pick').showModal()}
 else if(a==='remove'){if(!confirm('从监测列表移除“'+r.label+'”？已保存的录像会保留。'))return;await api('/remove',{room:id});await tick()}
 else {await api('/'+a,{room:id});await tick()}}));return node
}
function render(){const rr=state.rooms;$('summary').textContent=rr.length+' / '+state.limit;
 const totals={monitor:rr.length,live:rr.filter(r=>r.signal==='live').length,
   arm:rr.filter(r=>r.armed).length,record:rr.filter(r=>r.active).length};
 for(const [k,num] of Object.entries(totals))$('count-'+k).textContent=num;
 $('count-record').parentElement.classList.toggle('active',totals.record>0);
 $('add').disabled=$('openAdd').disabled=$('firstAdd').disabled=adding||rr.length>=state.limit;
 $('demo').disabled=adding||rr.length+2>state.limit;
 for(const [id,node] of cards)if(!by(id)){node.remove();cards.delete(id);hints.delete(id)}
 $('roomEmpty').hidden=rr.length>0;
 for(const r of rr){let n=cards.get(r.id);if(!n){n=card(r);cards.set(r.id,n);$('rooms').append(n)}const k=t=>n.querySelector('[data-k="'+t+'"]'),btn=t=>n.querySelector('[data-action="'+t+'"]'),j=jobs.get(r.id),c=j?.c,busy=j?.busy,armed=!!j?.auto,external=!j&&(r.active||r.armed);
 k('platform').textContent=(r.demo?'演示 · ':'')+names[r.platform];k('platform').className='chip '+r.platform;k('name').textContent=r.label;k('signal').textContent=r.status;k('signal').dataset.s=r.signal;k('signal').classList.toggle('live',r.signal==='live');
 k('mode').textContent=busy||((c||r.active)?(armed?'自动录制中':'录制中'):(armed||r.armed?'等待开播 · 已值守':'监测中'));k('timer').textContent=c||r.active?clock((c?.end||Date.now())-(c?.start||r.active.start)):'';
 const au=c?.analyser;if(au){au.getByteTimeDomainData(c.level);if(c.level.some(x=>Math.abs(x-128)>1))c.lastSound=Date.now()}
 n.classList.toggle('recording',!!(c||r.active));n.classList.toggle('onair',r.signal==='live');
 for(const f of Object.keys(labels))k(f).textContent=r.stats[f]??'—';
 k('metrics').textContent='弹幕 '+(r.active?.count||0)+' 条'+(r.active?' · '+(r.active.bytes/1048576).toFixed(1)+' MB':'')+(au&&Date.now()-c.lastSound>5000?' · 暂未检测到声音':'');
 btn('record').textContent=c?'停止并保存':'立即录制';btn('record').disabled=!!(external||busy||(!c&&(!r.ready||choosing)));btn('arm').textContent=armed?(c?'停止并取消值守':'取消值守'):'开播自动录';btn('arm').hidden=!!c&&!armed;btn('arm').disabled=!!(external||busy||(!armed&&(choosing||!r.ready)));btn('focus').disabled=r.gone;btn('remove').disabled=!!(j||external);btn('pick').disabled=!r.ready;btn('reconnect').hidden=!!j||!!external||!['closed','moved','error','unknown'].includes(r.signal);
 k('message').textContent=[hints.get(r.id),r.notice,r.lastCheck?'上次检测 '+new Date(r.lastCheck).toLocaleTimeString('zh-CN',{hour12:false}):''].filter(Boolean).join(' · ');
 const ch=k('chat');if(n.querySelector('details').open){ch.replaceChildren();for(const x of r.preview){ch.append(elem('div','chatrow',(c&&x.at>=c.start?clock(x.at-c.start):'预览')+'  '+x.author+'：'+x.message))}if(!r.preview.length)ch.append(elem('div','note','等待新弹幕'))}
 }}
function checkTrack(j){const t=j.stream?.getVideoTracks()[0];return t?.readyState==='live'&&t.getCaptureHandle?.()?.handle===j.handle}
function drop(j){jobs.delete(j.id);for(const t of j.stream?.getTracks()||[]){t.onended=null;t.oncapturehandlechange=null;t.stop()}if(j.auto)void api('/disarm',{room:j.id}).catch(()=>{});render()}
async function share(id,auto){const r=by(id);if(!r?.ready||jobs.has(id)||choosing)return;const j={id,handle:r.handle,auto,busy:'选择共享标签页',stream:null,c:null};choosing=true;jobs.set(id,j);render();hints.delete(id);
 try{j.stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser',frameRate:{ideal:30,max:30},width:{max:1920},height:{max:1080}},audio:true,selfBrowserSurface:'exclude',systemAudio:'exclude',surfaceSwitching:'exclude',monitorTypeSurfaces:'exclude'});const t=j.stream.getVideoTracks()[0];
 if(t.getSettings().displaySurface!=='browser'||!checkTrack(j))throw Error('选错了标签页。请重新选择“'+r.label+'”对应的直播间。');if(!j.stream.getAudioTracks().length)throw Error('请勾选“同时分享标签页音频”');
 t.onended=()=>{j.interrupt='标签页已停止共享';if(!j.busy)void end(j,j.interrupt,false)};
 t.oncapturehandlechange=()=>{if(!checkTrack(j)&&j.c){j.interrupt='共享页面发生变化';if(!j.busy)void end(j,j.interrupt,false)}};
 if(auto)await api('/arm',{room:id,handle:r.handle});j.busy='';if(j.interrupt)throw Error(j.interrupt);
 if(!auto)await begin(j);else hints.set(id,'已授权，确认开播后自动写入');
 }catch(e){drop(j);hints.set(id,error(e));throw e}finally{choosing=false;render()}}
function enqueue(j,c,data){if(!data.size||c.failed)return;c.pending+=data.size;if(c.pending>100*1024*1024){c.failed='写入速度不足';if(!j.busy)void end(j,c.failed,false);return}const seq=c.seq++;
 c.chain=c.chain.then(async()=>{if(c.failed)return;const id=await c.idPromise;if(!id)return;const res=await fetch('/chunk?id='+id+'&seq='+seq,{method:'POST',headers,body:data});if(!res.ok)throw Error((await res.json()).error||'写入失败')}).catch(e=>{c.failed=error(e);if(!j.busy)void end(j,c.failed,false)}).finally(()=>c.pending-=data.size)}
// Hold encoded dimensions constant when Chrome changes the source viewport as other tabs start sharing.
async function fixedVideo(stream){
 const input=stream.getVideoTracks()[0],reader=new MediaStreamTrackProcessor({track:input,maxBufferSize:1}).readable.getReader(),track=new MediaStreamTrackGenerator({kind:'video'}),writer=track.writable.getWriter();
 let canvas,ctx,closed=false,last=-Infinity;
 const clean=()=>{if(closed)return;closed=true;void reader.cancel().catch(()=>{});void writer.abort().catch(()=>{});track.stop()};
 const pump=async()=>{try{while(!closed){const {done,value:f}=await reader.read();if(done)break;try{
 if(f.timestamp-last<32000&&f.timestamp>=last)continue;last=f.timestamp;
 if(!canvas){const z=Math.min(1,1920/f.displayWidth,1080/f.displayHeight);canvas=new OffscreenCanvas(Math.max(2,2*Math.round(f.displayWidth*z/2)),Math.max(2,2*Math.round(f.displayHeight*z/2)));ctx=canvas.getContext('2d',{alpha:false})}
 const z=Math.min(canvas.width/f.displayWidth,canvas.height/f.displayHeight),w=f.displayWidth*z,h=f.displayHeight*z;ctx.fillStyle='black';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(f,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
 const out=new VideoFrame(canvas,{timestamp:f.timestamp});try{await writer.write(out)}finally{out.close()}
 }finally{f.close()}}}catch(e){if(!closed)console.warn('视频轨道已断开',e.message)}finally{if(!closed){clean();track.dispatchEvent(new Event('ended'))}}};void pump();
 return {stream:new MediaStream([track,...stream.getAudioTracks()]),clean}
}
async function begin(j){if(j.c||j.busy||!checkTrack(j))return;j.busy='启动录制';let c,fixed;try{
 const mime=['video/mp4;codecs=avc1.42E02A,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus'].find(m=>MediaRecorder.isTypeSupported(m));if(!mime)throw Error('没有可用的视频编码器');
 fixed=await fixedVideo(j.stream);if(!checkTrack(j))throw Error('直播间共享已变化，请重新授权');const rec=new MediaRecorder(fixed.stream,{mimeType:mime,videoBitsPerSecond:4500000,audioBitsPerSecond:128000});c={rec,fixed,start:Date.now(),pending:0,seq:0,chain:Promise.resolve(),failed:'',id:null};j.c=c;fixed.stream.getVideoTracks()[0].addEventListener('ended',()=>{if(!c.end&&j.c===c){j.interrupt='视频轨道已断开';if(!j.busy)void end(j,j.interrupt,false)}},{once:true});c.stopped=new Promise(ok=>rec.addEventListener('stop',ok,{once:true}));rec.ondataavailable=e=>enqueue(j,c,e.data);rec.onerror=e=>{c.failed=e.error?.message||'编码异常';if(!j.busy)void end(j,c.failed,false)};
 rec.start(1200);c.idPromise=api('/start',{room:j.id,handle:j.handle,start:c.start,mime:rec.mimeType}).then(d=>c.id=d.id);await c.idPromise;
 try{c.ctx=new AudioContext();const source=c.ctx.createMediaStreamSource(j.stream);c.analyser=c.ctx.createAnalyser();c.analyser.fftSize=1024;c.level=new Uint8Array(1024);source.connect(c.analyser);c.lastSound=Date.now();void c.ctx.resume().catch(()=>{})}catch{}
 hints.delete(j.id);j.busy='';if(c.failed||j.interrupt)await end(j,c.failed||j.interrupt,false);
 }catch(e){if(c?.rec.state==='recording')c.rec.stop();fixed?.clean();if(c?.id)await api('/finish',{room:j.id,id:c.id,end:Date.now(),reason:error(e)}).catch(()=>{});drop(j);hints.set(j.id,error(e));throw e}finally{j.busy='';render()}}
async function end(j,reason='',keep=false){if(j.busy||jobs.get(j.id)!==j)return;const c=j.c;if(!c){drop(j);hints.set(j.id,reason||'已取消值守');render();return}
 j.busy='正在保存';c.end=Date.now();render();try{if(c.rec.state!=='inactive')c.rec.stop();const id=await c.idPromise;await api('/cutoff',{room:j.id,id,end:c.end}).catch(()=>{});await c.stopped;await c.chain;await api('/finish',{room:j.id,id,end:c.end,reason:c.failed||reason});hints.set(j.id,(c.failed||reason)?'已保留录制文件 · '+(c.failed||reason):keep?'下播录像已保存，继续值守':'已保存录像、数据和弹幕');}
 catch(e){keep=false;hints.set(j.id,'保存异常 · '+error(e));notice('请检查该账号的场次文件夹。'+error(e),true)}
 finally{c.fixed?.clean();void c.ctx?.close().catch(()=>{});j.c=null;j.busy='';const r=by(j.id);if(r)r.active=null;if(!keep||c.failed||j.interrupt||!j.auto)drop(j);render();void guard(loadHistory)()}}
async function tick(){if(fetching)return;fetching=true;try{state=await api('/state');render();for(const r of state.rooms){const j=jobs.get(r.id);if(!j||j.busy)continue;if(r.gone||r.signal==='moved'||j.interrupt||r.endReason||j.c?.failed){void end(j,j.c?.failed||j.interrupt||r.endReason||'标签页已关闭或离开原直播间',false);continue}
 if(j.auto&&!j.c&&r.signal==='live'&&Date.now()-r.signalSince>=1500&&checkTrack(j))void guard(begin)(j);
 if(j.auto&&j.c&&r.signal==='offline'&&Date.now()-r.signalSince>=4000)void end(j,'',true);
 }}finally{fetching=false}}
async function loadHistory(){const list=await api('/history'),h=$('history');h.replaceChildren();if(!list.length)h.append(elem('div','empty','完成录制后，在这里查看各账号的场次文件。'));
 for(const x of list){const row=elem('div','histrow');row.append(elem('b','',x.platform+(x.account?' · '+x.account:'')),elem('time','',new Date(x.start).toLocaleString('zh-CN',{hour12:false})),elem('small','',x.status+' · '+clock(x.duration||0)+' · '+x.comments+' 条弹幕'));const btn=elem('button','link','打开文件夹 ↗');btn.onclick=guard(()=>api('/folder',{id:x.id}));row.append(btn);h.append(row)}}
$('addForm').onsubmit=guard(async e=>{e.preventDefault();if(adding)return;adding=true;render();try{await api('/add',{platform:$('platform').value,label:$('label').value,url:$('url').value});$('label').value='';$('url').value='';$('addDialog').close();notice('');await tick()}catch(e){if(!$('addDialog').open)throw e;$('addError').hidden=false;$('addError').textContent=error(e)}finally{adding=false;render()}});
$('demo').onclick=guard(async()=>{if(adding)return;adding=true;render();try{for(const [platform,label] of [['dy','演示一号'],['ks','演示二号']])await api('/add',{demo:true,platform,label});notice('');await tick()}finally{adding=false;render()}});
$('folder').onclick=guard(()=>api('/folder'));$('refresh').onclick=guard(loadHistory);$('closePick').onclick=()=>$('pick').close();document.querySelectorAll('[data-pick]').forEach(n=>n.onclick=guard(async()=>{$('pick').close();await api('/pick',{room:picking,field:n.dataset.pick})}));
const theme=$('theme'),root=document.documentElement;
theme.value=root.dataset.theme||'light';
theme.onchange=guard(async()=>{
 theme.disabled=true;
 try{root.dataset.theme=(await api('/theme',{theme:theme.value})).theme}
 catch(e){theme.value=root.dataset.theme;throw e}
 finally{theme.disabled=false}
});
$('firstAdd').onclick=$('openAdd').onclick=()=>{$('addError').hidden=true;$('addDialog').showModal();$('url').focus()};
$('closeAdd').onclick=()=>$('addDialog').close();
const descriptions={monitor:$('desc').textContent,history:'查看最近 50 场录制，打开对应的录像、数据和弹幕文件夹。',help:'了解开播检测、标签页授权和文件保存方式。'};
const tabs=document.querySelectorAll('[data-view]');
for(const btn of tabs)btn.onclick=guard(async()=>{
 const page=btn.dataset.view;
 for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab===btn));
 for(const area of document.querySelectorAll('[data-page]'))area.hidden=area.dataset.page!==page;
 $('title').textContent=btn.textContent;$('desc').textContent=descriptions[page];
 if(page==='history')await loadHistory();
});
window.addEventListener('beforeunload',e=>{if(jobs.size){e.preventDefault();e.returnValue=''}});
guard(tick)();guard(loadHistory)();setInterval(()=>guard(tick)(),900);
