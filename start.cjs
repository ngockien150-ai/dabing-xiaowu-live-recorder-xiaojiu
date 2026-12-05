'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
function check(){
 if(process.platform!=='darwin')throw Error('请在 macOS 桌面运行此技能。');
 if(Number(process.versions.node.split('.')[0])<22)throw Error('需要 Node.js 22 或以上版本。');
 const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
 if(!fs.existsSync(chrome))throw Error('请将 Google Chrome 安装到“应用程序”。');
 for(const name of ['main.cjs','store.cjs','accounts.cjs','browser.cjs','collector.js','index.html','desk.js','desk.css','mark.svg','demo.html','demo.js','demo.css']){
  fs.accessSync(path.join(__dirname,name),fs.constants.R_OK);
 }
 const lock=path.join(os.homedir(),'Library/Application Support/大冰的小屋直播录音台小九/专用浏览器/SingletonLock');
 try{
  const pid=Number(fs.readlinkSync(lock).split('-').pop());
  if(pid>0){process.kill(pid,0);return true}
 }catch(e){if(!['ENOENT','ESRCH'].includes(e.code))throw e}
 return false
}
async function main(){
 if(check()){console.log('专用浏览器已运行。请切回“大冰的小屋直播录音台小九”，不要重复启动。');return}
 if(process.argv[2]==='--check'){console.log('环境检查通过。');return}
 if(process.argv.length!==2)throw Error('仅支持无参数启动或 --check 检查。');
 const app=await require('./main.cjs').run();
 for(let i=0;i<30;i++){
  if(app.panel){console.log('大冰的小屋直播录音台小九已打开。请从实时监控添加直播间。');return}
  await new Promise(ok=>setTimeout(ok,300))
 }
 throw Error('未能确认工作台已打开，请检查 Chrome 窗口。')
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
