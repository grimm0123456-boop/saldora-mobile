const {parseAmount,report}=require('./ledger')
const bank=require('./bank')
const schema={
 preferences:'id,value', entries:'id,day,kind,src,dst,amount,category,note',
 receipts:'entry,items',bank_rules:'name,category',bank_log:'id,name',bank_seen:'key',bank_review:'key,src,value'
}
function backup(db){
 const data={format:'SALDORA-1'}
 for(const k of Object.keys(schema))data[k]=db.getAllSync('SELECT '+schema[k]+' FROM '+k)
 return JSON.stringify(data)
}
const validDay=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
function check(data){
 if(data.format!=='SALDORA-1'||!Object.keys(schema).every(k=>Array.isArray(data[k])))throw Error('Нужна копия SALDORA')
 const prefs=JSON.parse(data.preferences[0]?.value||'{}')
 const names=['Карта','Наличные','Вклад','Брокер',...(prefs.slots||prefs.cards||[])]
 if(!names.every(n=>typeof n==='string')||data.entries.some(e=>!validDay(e.day)||!Number.isInteger(e.src)||typeof e.category!=='string'))throw Error('Ошибка истории')
 report(data.entries,'',names,[2,...Object.keys(prefs.deposits||{}).map(Number)])
 const entries=new Map(data.entries.map(e=>[e.id,e]))
 for(const r of data.receipts){
  const items=JSON.parse(r.items)
  if(!Array.isArray(items)||items.some(i=>!Number.isSafeInteger(i.amount)||i.amount<=0||typeof i.category!=='string')||items.reduce((n,i)=>n+i.amount,0)!==entries.get(r.entry)?.amount)throw Error('Ошибка чека')
 }
 for(const item of data.bank_review)JSON.parse(item.value)
 return prefs
}
function restore(db,data){
 const prefs=check(data)
 db.withTransactionSync(()=>{
  for(const k of Object.keys(schema)){
   if(k!=='preferences'&&db.getFirstSync('SELECT 1 FROM '+k+' LIMIT 1'))throw Error('Восстановление доступно только в пустой базе')
   const cols=schema[k].split(',')
   for(const row of data[k])db.runSync('INSERT '+(k==='preferences'?'OR REPLACE ':'')+'INTO '+k+' ('+schema[k]+') VALUES ('+cols.map(()=>'?').join(',')+')',...cols.map(c=>row[c]))
  }
 })
 return prefs
}
function spreadsheet(bytes){
 const {unzipSync,strFromU8}=require('fflate')
 let total=0
 const files=unzipSync(bytes,{filter:f=>{
  if(!/^xl\/(sharedStrings|worksheets\/sheet1)\.xml$/.test(f.name))return false
  if((total+=f.originalSize)>5000000)throw Error('Слишком большая таблица')
  return true
 }})
 const xml=name=>strFromU8(files['xl/'+name+'.xml']||new Uint8Array())
 const plain=s=>s.replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').trim()
 const strings=Array.from(xml('sharedStrings').matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g),m=>plain(m[1]))
 return Array.from(xml('worksheets/sheet1').matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g),m=>{
  const row=[]
  for(const [,col,attr,body] of m[1].replace(/<c\b[^>]*\/>/g,'').matchAll(/<c\b[^>]*?\br="([A-Z])\d+"([^>]*?)>([\s\S]*?)<\/c>/g)){
   const value=plain(body)
   row[col.charCodeAt(0)-65]=/t="s"/.test(attr)?strings[+value]:value
  }
  return row
 })
}
function table(rows,stocks,saved={}){
 if(stocks)rows=stockColumns(rows)
 const list=[];let skipped=0
 for(let [a='',b='',c='',d=''] of rows){
  a=a.trim();b=b.trim();c=c.trim();d=d.trim();if(!a||/^(дата|тикер|date|ticker)$/i.test(a))continue
  try{
   if(stocks){
    const name=a.trim().toUpperCase(),n=Number(b)*parseAmount(c)
    if(!/^[A-Z0-9._-]{1,20}$/.test(name)||!/^[1-9]\d*$/.test(b)||!Number.isSafeInteger(n)||list.some(x=>x.name===name))throw Error()
    list.push({name,n,extra:c,count:b,direction:0});continue
   }
   const day=/^\d{5}$/.test(a)?new Date((+a-25569)*86400000).toISOString().slice(0,10):a.replace(/^(\d\d)\.(\d\d)\.(\d{4})$/,'$3-$2-$1')
   if(!validDay(day)||/[^₸]*[€$£¥]|USD|EUR|RUB/i.test(b)||/перевод|transfer/i.test(c+' '+d))throw Error()
   const r={day,kind:/^[-−]/.test(b)?'expense':'income',amount:parseAmount(b.replace(/^[-+−]/,'')),note:c.slice(0,140)}
   list.push({...r,category:d||bank.classify(r,saved)})
  }catch{skipped++}
 }
 if(list.length>500)throw Error('Разделите файл по 500 строк')
 return {rows:list,skipped}
}
function message(text,day,saved={}){
 if(!validDay(day))throw Error('Проверьте дату в формате ГГГГ-ММ-ДД')
 if(text.length>500||/код|парол|otp|pin|cvv|cvc|пин|перевод|отмен|отказ|подтверд/i.test(text))throw Error('Вставьте только текст одной покупки или пополнения без кодов.')
 const r=bank.parse(text,day,saved)
 if(!r)throw Error('Не удалось распознать одну операцию в тенге. Проверьте текст.')
 return {rows:[r],skipped:0}
}
function mergeStocks(current,chosen){
 const map=new Map(current.map(r=>[r.name.toUpperCase(),r]))
 for(const {selected,...r} of chosen)map.set(r.name,r)
 return [...map.values()]
}
function dueDate(month,day){
 const [y,m]=month.split('-').map(Number)
 return month+'-'+String(Math.min(+day,new Date(y,m,0).getDate())).padStart(2,'0')
}
function cycles(item,day,ahead=0){
 const [y,m]=day.split('-').map(Number), result=[]
 const start=item.start||day.slice(0,7)
 for(let i=0;i<1200;i++){
  const d=new Date(y,m-1+ahead-i,1)
  const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')
  if(key<start)break
  if(!item.paid?.[key])result.push(dueDate(key,item.extra))
 }
 return result.reverse()
}
function goalSum(r){return (Number(r.extra)||0)+(r.moves||[]).reduce((s,m)=>s+m.delta,0)}
function changeItem(r,action,id,amount,period){
 if(action==='save'||action==='take'){
  const delta=action==='take'?-amount:amount
  const n=goalSum(r)+delta
  if(n<0||!Number.isSafeInteger(n))throw Error('Проверьте сумму')
  return {...r,moves:[...(r.moves||[]),{id,delta}]}
 }
 if(r.paid?.[period])throw Error('Уже оплачено')
 return {...r,paid:{...r.paid,[period]:id}}
}
function undo(prefs,id){
 const patch={}
 for(const key of Object.keys(prefs).filter(k=>/^list1[013]$|^plans\d{4}-\d{2}$/.test(k))){
  patch[key]=prefs[key].map(r=>{
   if(r.moves?.some(m=>m.id===id)){
    const next={...r,moves:r.moves.filter(m=>m.id!==id)}
    if(goalSum(next)<0)throw Error('Сначала отмените снятие из цели')
    return next
   }
   if(!r.paid)return r
   return {...r,paid:Object.fromEntries(Object.entries(r.paid).filter(([,v])=>v!==id))}
  })
 }
 return {...prefs,...patch}
}
function stockColumns(rows){
 const labels=rows.map(row=>row.map(v=>String(v||'').trim().toLowerCase()))
 const i=labels.findIndex(row=>row.some(c=>/^(тикер|ticker|symbol|код бумаги)$/.test(c)))
 if(i<0)return rows
 const h=labels[i],idx=re=>h.findIndex(c=>re.test(c))
 const t=idx(/^(тикер|ticker|symbol|код бумаги)$/),q=idx(/^(количество|кол-во|quantity|qty|shares)(\s|,|$)/)
 const p=idx(/^(текущая цена|рыночная цена|цена за акцию|цена|last price|market price|price)(,?\s*(₸|kzt|тг|тенге))?$/)
 const currency=idx(/^(валюта|currency|валюта цены)$/)
 if(q<0||p<0)throw Error('Нужны тикер, количество и цена за акцию в тенге')
 return rows.slice(i+1).map(row=>[row[t],row[q],currency>=0&&!/^(kzt|тг|₸|тенге)$/i.test(String(row[currency]||'').trim())?'':row[p]])
}
module.exports={cycles,goalSum,undo,changeItem,dueDate,message,mergeStocks,backup,check,restore,spreadsheet,table}
