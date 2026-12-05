'use strict';
const {spawn}=require('node:child_process');
class Browser {
 constructor(bin,profile,url,extra=[]){
  this.n=0; this.waiting=new Map(); this.buffer=Buffer.alloc(0);
  this.proc=spawn(bin,['--user-data-dir='+profile,'--remote-debugging-pipe','--no-first-run','--no-default-browser-check','--disable-background-timer-throttling','--disable-renderer-backgrounding','--new-window','--window-size=1240,900',...extra,url],{stdio:['ignore','ignore','ignore','pipe','pipe']});
  this.proc.stdio[3].on('error',()=>{}); this.proc.stdio[4].on('error',()=>{});
  this.proc.stdio[4].on('data',chunk=>{
   this.buffer=Buffer.concat([this.buffer,chunk]); let i;
   while((i=this.buffer.indexOf(0))>=0){const msg=this.buffer.subarray(0,i);this.buffer=this.buffer.subarray(i+1);try{const m=JSON.parse(msg);const p=this.waiting.get(m.id);if(p){clearTimeout(p.timer);this.waiting.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}}catch{}}
  });
  this.proc.on('exit',()=>{for(const p of this.waiting.values()){clearTimeout(p.timer);p.reject(Error('专用 Chrome 已关闭'))}this.waiting.clear()});
 }
 call(method,params={},sessionId){
  const id=++this.n; return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{this.waiting.delete(id);reject(Error('页面响应超时，请再试一次'))},8000);
   this.waiting.set(id,{resolve,reject,timer});
   this.proc.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0',e=>{if(e){clearTimeout(timer);this.waiting.delete(id);reject(e)}});
  });
 }
 async attach(targetId){return (await this.call('Target.attachToTarget',{targetId,flatten:true})).sessionId}
 async eval(s,expression){const r=await this.call('Runtime.evaluate',{expression,sessionId:undefined,returnByValue:true,awaitPromise:true},s);if(r.exceptionDetails)throw Error('直播间页面尚未就绪'); return r.result.value}
 async focus(targetId){return this.call('Target.activateTarget',{targetId})}
}
module.exports={Browser};
