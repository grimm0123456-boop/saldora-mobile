const accounts = ['Карта', 'Наличные', 'Депозит', 'Брокер']
function parseAmount(text) {
  const value = text.trim().replace(/[ \u00a0\u202f]/g,'').replace(',', '.')
  if (!/^\d{1,11}(\.\d{1,2})?$/.test(value)) throw Error('Введите сумму с точностью до тиына')
  const [whole, fraction = ''] = value.split('.')
  const amount = Number(whole)*100 + Number(fraction.padEnd(2,'0'))
  if (!amount) throw Error('Сумма должна быть больше нуля')
  return amount
}

function report(rows, month, names=accounts) {
  const balances = names.map(()=>0)
  const categories = new Map()
  let income=0, expense=0, saved=0, returned=0
  for (const {kind, amount, src, dst, category, day} of rows) {
    if (!Number.isSafeInteger(amount) || amount<=0 || !names[src] ||
      !['income','expense','transfer','opening'].includes(kind) ||
      (kind==='transfer' && (!names[dst] || dst===src))) throw Error('Проверьте счета и сумму')
    balances[src] += ['income','opening'].includes(kind) ? amount : -amount
    if (kind==='transfer') balances[dst]+=amount
    if (!day.startsWith(month)) continue
    if (kind==='income') income+=amount
    if (kind==='expense') {
      expense+=amount
      categories.set(category,(categories.get(category)||0)+amount)
    }
    if (kind==='transfer' && ![2,3].includes(src) && [2,3].includes(dst)) saved+=amount
    if (kind==='transfer' && [2,3].includes(src) && ![2,3].includes(dst)) returned+=amount
  }
  const available=balances.reduce((s,v,i)=>[2,3].includes(i)?s:s+v,0)
  if (![...balances,available,income,expense,saved,returned].every(Number.isSafeInteger))
    throw Error('Сумма превышает допустимый предел')
  return {balances,available,income,expense,saved,returned,groups:[...categories].sort((a,b)=>b[1]-a[1])}
}
module.exports={accounts,parseAmount,report}
