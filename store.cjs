'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const name={dy:'抖音',ks:'快手',demo:'本地演示'};
const pad=(n,len=2)=>String(n).padStart(len,'0');
function stamp(ms){ms=Math.max(0,Math.round(ms));return pad(Math.floor(ms/3600000))+':'+pad(Math.floor(ms/60000)%60)+':'+pad(Math.floor(ms/1000)%60)+'.'+pad(ms%1000,3)}
class Session{
 constructor(root,room,start,mime,audio){this.id=crypto.randomUUID();this.start=start;this.mime=mime;this.audio=audio;this.room=room.platform;this.account=room.label||name[this.room];this.accountId=room.id||null;this.demo=!!room.demo;const d=new Date(start);const ds=[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')+'_'+[d.getHours(),d.getMinutes(),d.getSeconds()].map(n=>pad(n)).join('-');this.dir=path.join(root,ds+'_'+name[this.room]+'_'+this.account.replace(/[\x00-\x1f\/\\:]/g,'_').slice(0,28)+'_'+this.id.slice(0,8));fs.mkdirSync(this.dir,{recursive:true,mode:0o700});this.ext=mime.includes('mp4')?'mp4':'webm';this.tmp='录制中.'+this.ext;this.seq=0;this.bytes=0;this.total=0;this.samples=0;this.dropped=0;this.lastSample=-Infinity;this.pendingSub=null;this.endAt=Infinity;
  this.put(this.tmp,'');this.put('弹幕.jsonl','');this.put('弹幕.srt','');this.put('直播数据.csv','\ufeff相对毫秒,录像时间,采样时间,在线人数,点赞,累计观看\r\n');this.meta('录制中',null);
 }
 put(n,data,append=false){fs[append?'appendFileSync':'writeFileSync'](path.join(this.dir,n),data,{mode:0o600})}
 chunk(index,data){if(index!==this.seq)throw Error('录像分片顺序错误');if(!data.length)throw Error('录像分片为空');this.put(this.tmp,data,true);this.seq++;this.bytes+=data.length}
 comment(c){const ms=c.at-this.start;if(ms<0||c.at>this.endAt)return;this.total++;this.put('弹幕.jsonl',JSON.stringify({elapsed_ms:ms,timecode:stamp(ms),observed_at:new Date(c.at).toISOString(),author:c.author,text:c.message})+'\n',true);
  if(this.pendingSub&&this.pendingSub.ms===ms){this.pendingSub.text+='\n'+c.author+'：'+c.message;return}this.flushSub(ms);this.pendingSub={i:this.total,ms,text:c.author+'：'+c.message}}
 flushSub(next){const p=this.pendingSub;if(!p)return;const end=Math.max(p.ms+1,Math.min(p.ms+3000,next));this.put('弹幕.srt',p.i+'\n'+stamp(p.ms).replace('.',',')+' --> '+stamp(end).replace('.',',')+'\n'+p.text+'\n\n',true);this.pendingSub=null}
 sample(at,stats){if(at<this.start||at>this.endAt||at-this.lastSample<4800)return;this.lastSample=at;this.samples++;const ms=at-this.start;this.put('直播数据.csv',[ms,stamp(ms),new Date(at).toISOString(),...['online','likes','views'].map(k=>{const t=String(stats?.[k]||'');return /^[0-9][0-9,.，万亿wWkK+ ]*$/.test(t)?'"'+t+'"':''})].join(',')+'\r\n',true)}
 meta(status,end,reason=''){this.put('场次信息.json',JSON.stringify({version:2,platform:name[this.room],account:this.account,account_id:this.accountId,demo:this.demo,status,started_at:new Date(this.start).toISOString(),ended_at:end?new Date(end).toISOString():null,duration_ms:end?Math.max(0,end-this.start):null,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,video:this.tmp,audio_track:this.audio,mime_type:this.mime,bytes:this.bytes,comments:this.total,metrics_samples:this.samples,collector_overflow:this.dropped,note:reason,timing:'录像开始为 0。弹幕按出现在网页上的时间记录。各项指标来自页面，空白表示未显示或未识别。'},null,2))}
 finish(end,reason=''){this.flushSub(Math.max(1,end-this.start));if(this.bytes>0){const n=(reason?'中断录像':'直播录像')+'.'+this.ext;fs.renameSync(path.join(this.dir,this.tmp),path.join(this.dir,n));this.tmp=n}
  this.meta(reason||!this.bytes?'已中断':'已完成',end,reason||(!this.bytes?'没有收到录像数据':''));return this.dir}
}
module.exports={Session,stamp,name};
