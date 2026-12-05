// Runs inside the chosen live tab. Only visible page text and new chat rows are read.
(config => {
 const {handle,origin,allowed,demo,pathname}=config;
 if (!allowed.includes(location.hostname) || location.pathname!==pathname) return null;
 const KEY='__liveDesk_'+handle.replace(/-/g,'');
 const old=window[KEY]; if(old) return old.read();
 if(window!==top) return null;
 try{navigator.mediaDevices.setCaptureHandleConfig({handle,exposeOrigin:false,permittedOrigins:[origin]})}catch{return null}
 const compact=s=>String(s||'').replace(/[\s\u200b]+/g,' ').trim();
 const visible=e=>e&&e.nodeType===1&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
 const content=e=>visible(e)?compact(e.innerText):'';
 const fields=['online','likes','views'];
 const labels={online:'在线(?:观众|人数|用户)?|当前观看(?:人数)?|人在线|人在看',likes:'获赞(?:次数)?|点赞(?:数|次数)?|人点赞|个赞|本场(?:获赞|点赞)| likes?',views:'累计观看(?:人数|人次)?|总观看(?:人数|人次)?|人次观看|人看过'};
 const num='([0-9]+(?:[,，][0-9]{3})*(?:\\.[0-9]+)?\\s*(?:万|亿|[wWkK])?\\+?)';
 const parse=(t,k)=>{const l='(?:'+labels[k]+')',a=t.match(new RegExp(l+'\\s*[：:]?\\s*'+num,'i'))||t.match(new RegExp(num+'\\s*'+l,'i'));return a?a[1].replace(/\s/g,''):null};
 const q=(s,r=document)=>{try{return Array.from(r.querySelectorAll(s))}catch{return []}};
 const hints={
 online:'[data-e2e="live-room-audience"],.billboard-top .top-count,[data-e2e="live-room-user-count"],[data-e2e="live-room-online-user"],[class*="online-count" i],[class*="onlineCount"],[data-stat="online"]',
 likes:'.like-fan-group .like-group .number,[data-e2e="live-room-like-count"],[class*="like-count" i],[class*="likeCount"],[data-stat="likes"]',
 views:'[data-e2e="live-room-total-user"],[class*="total-view" i],[class*="totalView"],[data-stat="views"]'};
 const rowSel='.webcast-chatroom___item,[data-e2e="live-room-chat-message"],.chat-history [data-id="item"],.chat-history [data-index],.chat-history [data-item-key],.chat-history .virt-list__client > div[style*="min-height"] > [data-id],.webcast-chatroom___list [data-index],[data-e2e="chat-message"],[data-e2e="chat-message-item"],[class*="chat-message-item" i],[class*="chatMessageItem"],.chat-info,.comment-item,.chat-item,[data-chat-row]';
 const authorSel='[class*="chatroom__nickname"],[data-author],[data-e2e*="nickname"],[class*="nickname" i],[class*="user-name" i],[class*="username" i],[class*="sender" i],.name';
 const msgSel='[data-message],[data-e2e="chat-message-content"],[class*="comment-content" i],.chat-content,.message-text';
 let custom={},customRow='',buf=[],seen=new WeakMap(),lost=0,configuring=false,unhook=null;
 function extract(row){
  if(!visible(row))return null;
  if(row.closest('[data-livedesk-ui]') || (row.matches(rowSel)&&row.querySelector(rowSel)))return null;
  const raw=content(row);if(!raw||raw.length>1200)return null;
  const a=q(authorSel,row).find(visible), b=q(msgSel,row).find(visible);
  let author=content(a).replace(/[：:]\s*$/,''), message=content(b);
  if(author&&!message){let i=raw.indexOf(author);if(i>=0)message=raw.slice(i+author.length).replace(/^\s*[：:]?\s*/,'')}
  if(!message||!author){const m=raw.match(/^(.{1,65}?)[：:]\s*(.{1,1000})$/u);if(m){author=author||m[1].trim();message=message||m[2].trim()}}
  if(!message || !author || !raw.includes(message)) return null;
  return {author:author.slice(0,80),message:message.slice(0,1000)};
 }
 function collect(row,initial){const c=extract(row);if(!c)return;const sign=c.author+'\0'+c.message;if(seen.get(row)===sign)return;seen.set(row,sign);if(initial)return;
  if(buf.length>=5000){buf.shift();lost++}buf.push({at:Date.now(),...c})}
 const selector=()=>customRow||rowSel;
 q(selector()).forEach(e=>collect(e,true));
 const obs=new MutationObserver(records=>{const set=new Set(),sel=selector();for(const r of records){
  const target=r.target.nodeType===1?r.target:r.target.parentElement;const par=target?.closest(sel);if(par)set.add(par);
  for(const n of r.addedNodes)if(n.nodeType===1){if(n.matches(sel))set.add(n);else for(const e of q(sel,n))set.add(e)}
 }for(const row of set)collect(row,false)});
 obs.observe(document.documentElement,{subtree:true,childList:true,characterData:true});
 function stats(){const out={online:null,likes:null,views:null};for(const k of fields){for(const e of q(custom[k]||hints[k])){const t=content(e);if(!t||t.length>60)continue;
  const v=parse(t,k)||t.match(new RegExp('^'+num+'(?:人|次)?$'))?.[1]||(custom[k]&&t.match(new RegExp(num))?.[1]);if(v){out[k]=v.trim();break}}}
  if(fields.every(k=>out[k]))return out;
  // Short label/value groups, excluding chat, recommendations and long articles.
  const nodes=q('span,div,p,b,strong,label').slice(0,22000);
  for(const e of nodes){if(e.childElementCount>3||e.textContent.length>65||e.closest(rowSel+',aside article,[data-livedesk-ui]'))continue;
   const t=compact(e.textContent);if(!t||t.length>38)continue;
   for(const k of fields)if(!out[k]&&new RegExp(labels[k],'i').test(t)&&visible(e)){
    const parent=e.parentElement;
    out[k]=parse(t,k)||((parent&&parent.textContent.length<48)?parse(content(parent),k):null);
   }
  }return out;
 }
 function path(el,row){const parts=[];for(let n=el;n&&n!==document.body;n=n.parentElement){
  let s=n.localName;if(n.id&&!/\d{5}/.test(n.id)){parts.unshift('#'+CSS.escape(n.id));break}
  const data=n.getAttribute('data-e2e');if(data)s+='[data-e2e='+JSON.stringify(data)+']';
  else if(n.classList.length)s+=Array.from(n.classList).slice(0,2).map(x=>'.'+CSS.escape(x)).join('');
  if((n!==el||!row)&&n.parentElement&&q(':scope > '+s,n.parentElement).length>1)s+=':nth-child('+(Array.from(n.parentElement.children).indexOf(n)+1)+')';
  parts.unshift(s);if(parts.length===8)break;
 }return parts.join(' > ')}
 function pick(field){unhook?.(); let prev=null;configuring=true;
  const note=document.createElement('div');note.dataset.livedeskUi='';note.textContent=field==='chat'?'点一条包含昵称和正文的完整弹幕 · Esc 取消':'点选直播间里对应的数字 · Esc 取消';
  Object.assign(note.style,{position:'fixed',top:'14px',left:'50%',transform:'translateX(-50%)',background:'#ffce37',color:'#17140d',font:'bold 16px system-ui',padding:'12px 20px',borderRadius:'10px',zIndex:'2147483647',pointerEvents:'none'});document.body.append(note);
  function target(e){let el=e.target;if(field==='chat')for(let i=0;i<6&&el?.parentElement;i++,el=el.parentElement){if(el.parentElement.children.length>=2&&extract(el))return el}return e.target}
  function clear(){if(prev){prev.el.style.outline=prev.outline;prev=null}}
  function move(e){clear();const el=target(e);if(el?.style){prev={el,outline:el.style.outline};el.style.outline='3px solid #ffca28'}}
  function cancel(){clear();document.removeEventListener('mousemove',move,true);document.removeEventListener('click',click,true);document.removeEventListener('keydown',key,true);note.remove();configuring=false;unhook=null}
  function key(e){if(e.key==='Escape'){e.preventDefault();cancel()}}
  function click(e){e.preventDefault();e.stopImmediatePropagation();const el=target(e);
   if(field==='chat'&&!extract(el)){note.textContent='没有识别到昵称和正文，试选另一条，或按 Esc 取消';return}
   if(field!=='chat'&&!/\d/.test(content(el))){note.textContent='请点选包含数字的文字，或按 Esc 取消';return}
   const s=path(el,field==='chat');if(field==='chat'){customRow=s;q(s).forEach(r=>collect(r,true))}else custom[field]=s;cancel()}
  unhook=cancel;document.addEventListener('mousemove',move,true);document.addEventListener('click',click,true);document.addEventListener('keydown',key,true);return true;
 }
 let lastStats=0,values={online:null,likes:null,views:null};
 function liveSignal(){
  if(demo)return document.body.dataset.onair==='yes'?'live':'offline';
  // Only consider a recognised room's displayed player and short status labels.
  const area=q('[data-e2e="live-player"],#live-player,[class*="live-player" i],.player-container').filter(visible);
  const root=area.length?area:[document.body];
  const markers=q('h1,h2,h3,p,span,div,button').filter(e=>!e.childElementCount&&e.textContent.length<42);
  const has=(re,scope)=>markers.some(e=>re.test(compact(e.textContent))&&visible(e)&&!e.closest(rowSel+',.webcast-chatroom,.chat-history,aside,nav,[class*="recommend" i]')&&(!scope||scope.some(a=>a.contains(e))));
  if(has(/^(请完成安全验证|拖动滑块完成验证|登录后观看(?:直播)?|请登录后观看|扫码登录后观看)[。！!]?$/))return 'blocked';
  if(has(/^(?:主播[暂还]?[未没](?:有)?开播|主播(?:暂时)?不在播|当前未开播|直播(?:已|已经)?结束(?:了)?|本场直播已结束|主播已下播(?:了)?|等待主播开播|未开播|该直播间不存在)[。！!~～]?$/))return 'offline';
  const vids=q('video').filter(v=>visible(v)&&!v.closest('aside,nav,[class*="recommend" i]')&&v.getBoundingClientRect().width>=160&&v.getBoundingClientRect().height>=90);
  if(vids.some(v=>v.readyState>=2&&!v.paused&&!v.ended&&v.videoWidth>0&&(root.some(a=>a.contains(v))||v.duration===Infinity)))return 'live';
  return 'unknown';
 }
 let signal='unknown',signalAt=0;
 const api={pick,read(){if(Date.now()-signalAt>1800){signal=liveSignal();signalAt=Date.now()}if(Date.now()-lastStats>2500){values=stats();lastStats=Date.now()}const dropped=lost;lost=0;return {signal,stats:values,comments:buf.splice(0),dropped,at:Date.now(),title:document.title,playing:q('video').some(v=>v.readyState>=2&&!v.paused&&v.videoWidth>0),configuring}}};
 Object.defineProperty(window,KEY,{value:api,configurable:true});return api.read();
})
