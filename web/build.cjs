const fs=require('fs'),sharp=require('sharp')
const version=process.env.GITHUB_SHA||String(Date.now())
const out='dist/'
fs.mkdirSync(out,{recursive:true})
const write=(name,body)=>fs.writeFileSync(out+name,body)
for(const file of ['bank.js','ledger.js','port.js'])fs.copyFileSync('../'+file,file)
let app=fs.readFileSync('../App.js','utf8')
function patch(from,to,replacement){
 const a=app.indexOf(from),b=app.indexOf(to,a)
 if(a<0||b<0)throw Error('Missing mobile source boundary '+from)
 app=app.slice(0,a)+replacement+'\n'+app.slice(b)
}
patch('import {SafeAreaProvider','import {House,',`import {Alert,NativeModules,SafeAreaProvider,SafeAreaView,LinearGradient,openDatabaseSync,pickLocal,saveBackup} from './runtime'
const Svg='svg',Circle='circle',G='g',Rect='rect',Polygon='polygon',Path='path'`)
patch('async function pickLocal()', ' async function restore(){',`function Backups({db,read,setRows,setPrefs}){
 const {muted}=usePalette()
 function share(){saveBackup(port.backup(db))}`)
app=app.replace('NativeModules,View','View').replace('TextInput,Alert,','TextInput,').replace("from 'react-native'","from 'react-native-web'").replace('lucide-react-native','lucide-react')
 .replaceAll("require('expo-notifications')",'({})')
 .replace('Перед сменой проекта Expo сохраните копию','Регулярно сохраняйте копию')
 .replace('<Backups {...',`<Panel><T b>После оплаты</T><T>При запуске и возвращении на главную из другого приложения сразу открывать ввод расхода. Счёт можно поменять перед сохранением.</T><Button active={!!prefs.webQuick} label={prefs.webQuick?'Быстрый ввод при запуске включён':'Включить быстрый ввод при запуске'} onPress={()=>update({webQuick:!prefs.webQuick})}/></Panel><Backups {...`)
 .replace('async function testQuick(){',`useEffect(()=>{
   if(prefs.webQuick||location.hash==='#quick')quickOpen.current()
   if(location.hash==='#quick')history.replaceState(null,'',location.pathname)
   navigator.storage?.persist?.().catch(()=>{})
 },[])
 useEffect(()=>{
   const resume=()=>{if(!document.hidden&&prefs.webQuick&&tab===0&&!edit)quickOpen.current()}
   document.addEventListener('visibilitychange',resume)
   return ()=>document.removeEventListener('visibilitychange',resume)
 },[prefs.webQuick,tab,edit])
 async function testQuick(){`)
app=app.replace('  const [current,setCurrent]', '  const wifi=useWifi(db,read,setRows,setPrefs)\n  const [current,setCurrent]')
 .replace('<Backups {...',`<Panel><T b>Домашний Wi-Fi</T><T>{wifi.status}</T><T>Новые расходы и доходы по Kaspi, Freedom и наличным. Изменения и удаления остаются на устройстве. После отключения новые записи ждут повторного подключения.</T><Button active={wifi.active} label={wifi.active?'Отключить':'Подключить ноутбук'} onPress={wifi.setup}/></Panel><Backups {...`)
app=app.replace('<Backups {...',`<Panel><T b>SALDORA · ${version.slice(0,7)}</T><Button label="Проверить обновления" onPress={checkVersion}/></Panel><Backups {...`)
app+=`
import {useWifi} from './wifi'
import {createRoot} from 'react-dom/client'
let registration
function offerUpdate(){
 if(document.getElementById('reload-saldora'))return
 const btn=document.createElement('button')
 btn.id='reload-saldora'
 btn.textContent='Обновление готово · Открыть'
 btn.style.cssText='position:fixed;top:calc(env(safe-area-inset-top) + 8px);left:50%;transform:translateX(-50%);background:#d9f784;color:#141817;border:none;padding:14px;border-radius:20px;z-index:99999;white-space:nowrap;font-weight:bold'
 btn.onclick=()=>location.reload()
 document.body.appendChild(btn)
}
if('serviceWorker' in navigator){
 const sw=navigator.serviceWorker
 if(sw.controller)sw.addEventListener('controllerchange',offerUpdate)
 registration=sw.register('./sw.js',{updateViaCache:'none'}).catch(()=>null)
 document.addEventListener('visibilitychange',async()=>{
   if(!document.hidden)(await registration)?.update().catch(()=>{})
 })
}
async function checkVersion(){
 try{
  const reg=await registration
  await reg.update()
  const v=await fetch('./version.txt',{cache:'no-store'})
  if(!v.ok)throw Error()
  if((await v.text()).trim()==='${version}')window.alert('Установлена актуальная версия')
  else if(reg.installing||reg.waiting)window.alert('Обновление загружается. Дождитесь кнопки «Открыть».')
  else offerUpdate()
 }catch{window.alert('Не удалось проверить обновления. Проверьте интернет.')}
}
window.initSqlJs().then(sql=>{
 window.SQL=sql
 createRoot(document.getElementById('root')).render(<App/>)
}).catch(()=>document.getElementById('root').textContent='Не удалось запустить хранилище. Проверьте сеть и откройте SALDORA ещё раз.')
`
require('esbuild').buildSync({stdin:{contents:app,resolveDir:process.cwd(),loader:'jsx'},define:{'process.env.NODE_ENV':'"production"','__DEV__':'false'},bundle:true,minify:true,outfile:out+'app.js'})
for(const f of ['sql-wasm.js','sql-wasm.wasm'])fs.copyFileSync('node_modules/sql.js/dist/'+f,out+f)
write('version.txt',version)
write('index.html',`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#141817"><meta name="apple-mobile-web-app-capable" content="yes"><link rel="apple-touch-icon" href="./180.png"><link rel="manifest" href="./manifest.webmanifest"><title>SALDORA</title>
<style>html,body,#root{height:100%;margin:0;overflow:hidden}#root{display:flex;flex-direction:column;font:600 18px system-ui}input,textarea{font-size:16px!important}body{background:#f4f1ff}@media(min-width:700px){#root{max-width:550px;margin:auto;box-shadow:0 0 60px #17133122}}</style></head>
<body><div id="root"><div style="margin:auto;letter-spacing:4px">SALDORA</div></div><script src="./sql-wasm.js"></script><script src="./app.js?v=${version}"></script></body></html>`)
const sizes=[180,192,512]
write('manifest.webmanifest',JSON.stringify({id:'./',name:'SALDORA',short_name:'SALDORA',start_url:'./',scope:'./',display:'standalone',theme_color:'#141817',background_color:'#141817',icons:sizes.map(n=>({src:n+'.png',sizes:n+'x'+n,type:'image/png'}))}))
for(const n of sizes)sharp(Buffer.from(`<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#d9f784"/><path d="M350 166C323 92 154 101 160 193C166 270 367 224 356 327C346 420 170 412 145 335" fill="none" stroke="#161b1a" stroke-width="59" stroke-linecap="round"/></svg>`)).resize(n,n).png().toFile(out+n+'.png')
write('sw.js',`const name='saldora-${version}'
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(['./','./index.html','./app.js?v=${version}','./manifest.webmanifest','./sql-wasm.js','./sql-wasm.wasm','./180.png','./192.png','./512.png'].map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('saldora-')&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{if(e.request.method==='GET')e.respondWith(caches.open(name).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)))}`)
