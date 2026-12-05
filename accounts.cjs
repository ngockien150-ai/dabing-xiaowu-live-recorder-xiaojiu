'use strict';
const HOSTS={dy:['live.douyin.com','www.douyin.com','douyin.com','v.douyin.com','webcast.amemv.com','www.iesdouyin.com'],ks:['live.kuaishou.com','live.kuaishou.cn','www.kuaishou.com','v.kuaishou.com','livev.m.chenzhongtech.com','v.m.chenzhongtech.com','m.gifshow.com','m.chenzhongtech.com']};
function address(platform,input){
 if(!Object.hasOwn(HOSTS,platform))throw Error('请选择抖音或快手');
 const raw=String(input||'').trim();let u;
 if(platform==='dy'&&/^\d{3,24}$/.test(raw))u=new URL('https://live.douyin.com/'+raw);
 else if(platform==='ks'&&/^[A-Za-z0-9_-]{2,60}$/.test(raw))u=new URL('https://live.kuaishou.com/u/'+raw);
 else {const m=raw.match(/https?:\/\/[^\s<>"'，。！？【】]+/i);if(!m)throw Error('请粘贴该主播的直播间链接，或输入房间号');u=new URL(m[0])}
 if(!HOSTS[platform].includes(u.hostname)||u.username||u.password||u.port)throw Error('网址与所选平台不符');
 if(platform==='ks'&&u.hostname==='www.kuaishou.com'&&/^\/profile\/[\w-]+\/?$/.test(u.pathname))u=new URL('https://live.kuaishou.com/u/'+u.pathname.split('/')[2]);
 if(platform==='dy'&&u.pathname.startsWith('/user/'))throw Error('请从这个抖音账号的直播间复制网址，或输入数字房间号');
 u.protocol='https:';u.hash='';if(!u.pathname.replace(/\//g,'')&&!u.search)throw Error('请使用具体主播的直播间链接');return u.href;
}
function identity(platform,addr){
 try{const u=new URL(addr),p=u.pathname;if(!HOSTS[platform]?.includes(u.hostname))return '';
 if(platform==='dy'){const m=(u.hostname==='live.douyin.com'&&p.match(/^\/(\d+)\/?$/))||(u.hostname==='www.douyin.com'&&p.match(/^\/live\/(\d+)\/?$/))||(u.hostname==='webcast.amemv.com'&&p.match(/^\/douyin\/webcast\/reflow\/(\d+)\/?$/));return m?'dy/'+m[1]:''}
 const m=/^live\.kuaishou\.(com|cn)$/.test(u.hostname)&&p.match(/^\/u\/([\w-]+)\/?$/);return m?'ks/'+m[1]:'';
 }catch{return ''}
}
module.exports={address,identity,HOSTS};
