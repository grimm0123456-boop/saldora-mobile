import {useEffect,useState} from 'react'
import {restore} from './port'
const key='saldora.home.connection'
const schema=`
 CREATE TABLE IF NOT EXISTS home_seen(uid TEXT PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS home_queue(id INTEGER PRIMARY KEY,uid TEXT UNIQUE);
 CREATE TABLE IF NOT EXISTS home_base(identity TEXT PRIMARY KEY);
 CREATE TRIGGER IF NOT EXISTS home_add AFTER INSERT ON entries
 WHEN NEW.kind IN ('income','expense') AND NEW.src IN (0,1,4)
 BEGIN INSERT INTO home_queue VALUES(NEW.id,lower(hex(randomblob(16)))); END;
 CREATE TRIGGER IF NOT EXISTS home_remove AFTER DELETE ON entries
 BEGIN DELETE FROM home_queue WHERE id=OLD.id; END;`
async function post(config,data){
 const [ip,token]=config.split('/')
 if(!/^192\.168\.\d{1,3}\.\d{1,3}$/.test(ip)||!/^\w{24,64}$/.test(token))throw Error('Проверьте адрес и код')
 const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),10000)
 try{
 const r=await fetch('https://'+ip+':8765/sync',{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',signal:controller.signal,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(!r.ok)throw Error(r.status===403?'Неверный код':r.status===409?'Проверьте базу и счета на ноутбуке':'Сервер временно недоступен')
 return await r.json()
 }finally{clearTimeout(timer)}
}
function message(e){return e instanceof TypeError||e.name==='AbortError'?'Нет связи. Проверьте Wi-Fi, сертификат и сервер.':e.message}
export function useWifi(db,read,setRows,setPrefs){
 const [config,set]=useState(()=>localStorage.getItem(key))
 const [status,show]=useState(config?'Подключение…':'Отключено')
 async function setup(){
 if(config){localStorage.removeItem(key);set(null);show('Отключено');return}
 const code=window.prompt('Введите строку подключения с экрана ноутбука (адрес/код)')
 if(!code)return
 try{
 show('Проверяем ноутбук…')
 const {base,identity}=await post(code.trim(),{init:true})
 const previous=db.getFirstSync("SELECT 1 FROM sqlite_master WHERE name='home_base'")&&db.getFirstSync('SELECT identity FROM home_base')
 if(previous&&previous.identity!==identity)throw Error('Другая база. Соединение отменено.')
 if(!previous){
 const rows=db.getAllSync('SELECT * FROM entries ORDER BY id')
 if(!rows.length){
 if(!confirm('Загрузить историю ноутбука ('+base.entries.length+' записей) и заменить настройки телефона настройками из копии?')){show('Отменено');return}
 setPrefs(restore(db,base));setRows(read())
 }else if(rows.length!==base.entries.length||rows.some((r,i)=>Object.keys(base.entries[i]).some(k=>r[k]!==base.entries[i][k])))throw Error('Истории различаются. Чтобы избежать дублей, автоматическое объединение остановлено. Сохраните обе копии.')
 db.withTransactionSync(()=>{db.execSync(schema);db.runSync('INSERT INTO home_base VALUES(?)',identity)})
 }
 localStorage.setItem(key,code.trim());set(code.trim())
 }catch(e){show(message(e))}
 }
 useEffect(()=>{
 if(!config)return
 let busy=false,closed=false
 async function run(){
 if(busy||closed||document.hidden)return
 busy=true
 try{
 const identity=db.getFirstSync('SELECT identity FROM home_base').identity
 const prefs=JSON.parse(db.getFirstSync('SELECT value FROM preferences WHERE id=1').value)
 if(!/freedom/i.test((prefs.slots||prefs.cards||[])[0]))throw Error('Проверьте привязку Freedom')
 const send=db.getAllSync('SELECT e.*,q.uid FROM entries e JOIN home_queue q ON e.id=q.id LIMIT 100')
 const {changes}=await post(config,{identity,send})
 if(closed)return
 const known=new Set(db.getAllSync('SELECT uid FROM home_seen UNION SELECT uid FROM home_queue').map(r=>r.uid))
 const fresh=changes.filter(r=>!known.has(r.uid))
 if(send.length||fresh.length){
 db.withTransactionSync(()=>{
 for(const r of send){
 db.runSync('INSERT OR IGNORE INTO home_seen VALUES(?)',r.uid)
 db.runSync('DELETE FROM home_queue WHERE uid=?',r.uid)
 }
 for(const r of fresh){
 const {lastInsertRowId:id}=db.runSync('INSERT INTO entries(day,kind,src,dst,amount,category,note) VALUES(?,?,?,NULL,?,?,?)',r.day,r.kind,r.src,r.amount,r.category,r.note)
 db.runSync('DELETE FROM home_queue WHERE id=?',id)
 db.runSync('INSERT INTO home_seen VALUES(?)',r.uid)
 }
 })
 setRows(read())
 }
 show('Последняя связь · '+new Date().toLocaleTimeString())
 }catch(e){if(!closed)show(message(e))}finally{busy=false}
 }
 const t=setInterval(run,5000)
 document.addEventListener('visibilitychange',run);run()
 return ()=>{closed=true;clearInterval(t);document.removeEventListener('visibilitychange',run)}
 },[config])
 return {status,setup,active:!!config}
}
