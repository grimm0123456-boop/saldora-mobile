const {parseAmount}=require('./ledger')
const rules=[
 [/magnum|small market|анвар|arbuz|супермаркет/i,'Продукты'],
 [/onay|оңай|автобус|citybus|transcard|avtobys/i,'Автобус и метро'],
 [/yandex[ ._-]*(go|taxi)|яндекс такси|indrive/i,'Такси'],
 [/glovo|wolt|яндекс еда|chocofood/i,'Доставка еды'],
 [/kfc|burger king|донер|бургер/i,'Фастфуд'],
 [/кофе|coffee/i,'Кофе'],[/аптек|pharma/i,'Аптека'],
 [/steam|киберклуб|компьютерный клуб|cyber club/i,'Игры'],
 [/spotify|netflix/i,'Подписки'],[/beeline|activ|tele2/i,'Мобильная связь'],
 [/qazaq oil|sinooil|азс/i,'Бензин']
]
const clean=s=>s.replace(/[\u00a0\u202f]/g,' ').replace(/[−–]/g,'-').trim()
const merchant=r=>r.kind+'|'+r.note.toLowerCase().replace(/\s+/g,' ').trim()
function classify(r,saved={}){
 return saved[merchant(r)]||(r.kind==='income'?(/зарплат|заработн/i.test(r.note)?'Зарплата':'Другое'):rules.find(([pattern])=>pattern.test(r.note))?.[1]||'Другое')
}
function parse(text,day,saved={}){
 const s=clean(text).split(/доступно|баланс|остаток/i)[0]
 if(/код|парол|otp|pin|отказ|отмен|не прош|перевод|депозит|kaspi red|возврат|недостаточно|подтверд|рассроч|неуспеш|ошибк|запрос|попытка/i.test(s))return
 const op=s.match(/покупка|оплата|платеж|платёж|пополнение|зачисление/i)
 const amounts=[...s.matchAll(/([+-]?) *(\d[\d ]*(?:[.,]\d{1,2})?) *(?:₸|тг\.?|kzt)/ig)]
 if(!op||amounts.length!==1)return
 const [part,sign,value]=amounts[0]
 const kind=/пополнение|зачисление/i.test(op[0])?'income':'expense'
 if(sign===(kind==='expense'?'+':'-'))return
 let amount
 try{amount=parseAmount(value)}catch{return}
 const note=s.replace(part,' ').replace(op[0],' ').replace(/kaspi\.kz|kaspi gold/ig,' ').replace(/^\s*[:.,-]*\s*/,'').replace(/\s+/g,' ').trim().slice(0,100)
 const r={day,amount,kind,note:note||op[0]}
 return {...r,category:classify(r,saved)}
}
function pdf(text,saved={}){
 const rows=[];let skipped=0
 for(const line of clean(text).split(/\r?\n/)){
  const m=line.trim().match(/^(\d\d)\.(\d\d)\.(\d{4}|\d\d)\s+(.+)$/)
  if(!m)continue
  const day=m[3].padStart(4,'20')+'-'+m[2]+'-'+m[1],date=new Date(day)
  const r=parse(m[4],day,saved)
  if(!r||!Number.isFinite(+date)||date.toISOString().slice(0,10)!==day){skipped++;continue}
  rows.push(r)
 }
 return {rows,skipped}
}
function reconcile(items,history,src){
 const left=history.filter(h=>h.kind!=='opening'&&(h.src===src||h.dst===src))
 return items.map(r=>{
  const same=h=>h.day===r.day&&h.amount===r.amount&&(h.kind==='transfer'?(h.src===src?'expense':'income'):h.kind)===r.kind
  let i=left.findIndex(h=>same(h)&&merchant(h)===merchant(r))
  if(i<0)i=left.findIndex(same)
  const match=i>=0?left.splice(i,1)[0]:null
  return {...r,match,selected:!match}
 })
}
module.exports={parse,pdf,merchant,classify,reconcile}