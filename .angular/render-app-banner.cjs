const fs=require('fs'),path=require('path');const {spawn}=require('child_process');const {pathToFileURL}=require('url');
(async()=>{
 const profile=path.resolve('.angular/banner-cdp-profile');fs.mkdirSync(profile,{recursive:true});
 const stalePort=path.join(profile,'DevToolsActivePort');if(fs.existsSync(stalePort))fs.unlinkSync(stalePort);
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless','--disable-gpu','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
 let ws;try {
  const portFile=path.join(profile,'DevToolsActivePort');let port;
  for(let i=0;i<100;i++){if(fs.existsSync(portFile)){port=fs.readFileSync(portFile,'utf8').split('\n')[0];break;}await new Promise(r=>setTimeout(r,100));}
  if(!port)throw Error('Chrome debugging port unavailable');
  const tabs=await fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json());
  ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
  let id=0;const pending=new Map();ws.addEventListener('message',event=>{const message=JSON.parse(event.data);const request=pending.get(message.id);if(request){pending.delete(message.id);message.error?request.reject(message.error):request.resolve(message.result);}});
  const call=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));});
  await call('Page.enable');
  for(const [name,width,height] of [['desktop',1280,600],['mobile',390,480]]) {
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:name==='mobile'});
   await call('Page.navigate',{url:pathToFileURL(path.resolve('.angular/app-banner-preview.html')).href});
   await new Promise(r=>setTimeout(r,700));
   await call('Runtime.evaluate',{expression:'Promise.all([document.fonts.ready,...Array.from(document.images).map(image=>image.decode().catch(()=>{}))])',awaitPromise:true});
   const metrics=await call('Runtime.evaluate',{expression:'JSON.stringify({viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,bannerWidth:document.querySelector(".app-download__banner").getBoundingClientRect().width})',returnByValue:true});
   const screenshot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(`.angular/app-banner-${name}.png`,Buffer.from(screenshot.data,'base64'));console.log(name,metrics.result.value);
  }
 } finally {ws?.close();chrome.kill();}
})().catch(error=>{console.error(error);process.exitCode=1;});
