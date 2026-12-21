const accounts = ['Карта', 'Наличные', 'Депозит', 'Брокер']
function parseAmount(text) {
  const value = text.trim().replace(/[ \u00a0\u202f]/g,'').replace(',', '.')
  if (!/^\d{1,11}(\.\d{1,2})?$/.test(value)) throw Error('Введите сумму с точностью до тиына')
  const [whole, fraction = ''] = value.split('.')
  const amount = Number(whole)*100 + Number(fraction.padEnd(2,'0'))
  if (!amount) throw Error('Сумма должна быть больше нуля')
  return amount
}

function report(rows, month, names=accounts, deposits=[2]) {
  const reserved=new Set([3,...deposits])
  const balances = names.map(()=>0)
  const categories = new Map()
  let income=0, expense=0, saved=0, returned=0
  for (const {kind, amount, src, dst, category, day} of rows) {
    if (!Number.isSafeInteger(amount) || amount<=0 || !names[src] ||
      !['income','expense','transfer','opening','up','down'].includes(kind) ||
      (kind==='transfer' && (!names[dst] || dst===src))) throw Error('Проверьте счета и сумму')
    balances[src] += ['income','opening','up'].includes(kind) ? amount : -amount
    if (kind==='transfer') balances[dst]+=amount
    if (!day.startsWith(month)) continue
    if (kind==='income') income+=amount
    if (kind==='expense') {
      expense+=amount
      categories.set(category,(categories.get(category)||0)+amount)
    }
    if (kind==='transfer' && !reserved.has(src) && reserved.has(dst)) saved+=amount
    if (kind==='transfer' && reserved.has(src) && !reserved.has(dst)) returned+=amount
  }
  const available=balances.reduce((s,v,i)=>reserved.has(i)?s:s+v,0)
  if (![...balances,available,income,expense,saved,returned].every(Number.isSafeInteger))
    throw Error('Сумма превышает допустимый предел')
  return {balances,available,income,expense,saved,returned,groups:[...categories].sort((a,b)=>b[1]-a[1])}
}
module.exports={accounts,parseAmount,report}

// Only discard a placeholder when no ledger row depends on the affected indexes.
function relabel(prefs,rows){
  if(prefs.deposits)return null
  const cards=prefs.cards||[], slot=cards.indexOf('Kaspi Gold')+4
  if((prefs.bank&&prefs.bank!=='Карта')||slot<4||
    rows.some(r=>r.src>=slot||r.dst>=slot)) return null
  return {bank:'Kaspi Gold',cards:cards.filter((_,i)=>i+4!==slot)}
}
function forecast({start,rate,months,monthly,compound}){
  if(!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(monthly)||monthly<0||
     !Number.isInteger(months)||months<1||months>120||!Number.isInteger(rate)||rate<0||rate>10000)
    throw Error('Проверьте суммы, срок от 1 до 120 месяцев и ставку от 0 до 100%')
  let interest=0
  return Array.from({length:months},(_,i)=>{
    const base=start+i*monthly+(compound?interest:0)
    const earned=Math.round(base*rate/120000)
    interest+=earned
    const total=start+(i+1)*monthly+interest
    if(!Number.isSafeInteger(total)||!Number.isSafeInteger(base*rate))throw Error('Слишком большая сумма')
    return {total,interest,earned}
  })
}
module.exports.relabel=relabel
module.exports.forecast=forecast

function shift(day,n){
  const d=new Date(day+'T00:00:00Z')
  d.setUTCDate(d.getUTCDate()+n)
  return d.toISOString().slice(0,10)
}
function insight(rows,names,ids,today,month,weekly,offset){
  const weekday=(new Date(today+'T00:00:00Z').getUTCDay()+6)%7
  const from=weekly?shift(today,offset*7-weekday):month+'-01'
  const prev=weekly?shift(from,-7):shift(from,-1).slice(0,7)+'-01'
  const end=weekly?shift(from,6):shift(shift(from,32).slice(0,7)+'-01',-1)
  const to=end>today?today:end
  const days=Math.round((Date.parse(to)-Date.parse(from))/86400000)+1
  const limit=shift(prev,days-1)
  const until=to===end||limit>=from?shift(from,-1):limit
  const slice=(a,b)=>report(rows.filter(r=>r.day>=a&&r.day<=b),'',names,ids)
  const now=slice(from,to),before=slice(prev,until)
  const flexible=now.groups.filter(([k])=>['Доставка еды','Кафе','Кофе','Рестораны','Такси','Развлечения','Кино','Игры','Подписки','Хобби'].includes(k))
  const bars=Array.from({length:weekly?7:Math.ceil(Number(end.slice(-2))/7)},(_,i)=>{
    const a=shift(from,i*(weekly?1:7)),b=shift(a,weekly?0:6)
    return slice(a,b>to?to:b).expense
  })
  return {from,to,prev,until,now,before,flexible,bars,days}
}
module.exports.insight=insight
