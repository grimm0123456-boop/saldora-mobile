const test=require('node:test')
const assert=require('node:assert/strict')
const {parseAmount,report}=require('./ledger')
test('Тиыны без округления',()=>{
  assert.equal(parseAmount('1 234,56'),123456)
  for (const x of ['0','-2','1.001','1e2','']) assert.throws(()=>parseAmount(x))
})
const row={src:0,day:'2026-03-01',amount:300,category:'Еда'}
test('Начальный остаток и переводы отделены от доходов и трат',()=>{
  const rows=[{...row,kind:'opening',amount:1000},{...row,kind:'income',day:'2026-02-25'},
    {...row,kind:'transfer',dst:3},{...row,kind:'transfer',dst:2},
    {...row,kind:'transfer',src:2,dst:1,amount:50},{...row,kind:'expense'}]
  assert.deepEqual(report(rows,'2026-03'),{balances:[400,50,250,300],available:450,income:0,expense:300,saved:600,returned:50,groups:[['Еда',300]]})
  assert.throws(()=>report([{...row,kind:'transfer',dst:0}],'2026-03'))
})
test('Все категории видны',()=>{
  const rows=Array.from({length:15},(_,i)=>({...row,kind:'expense',category:String(i)}))
  assert.equal(report(rows,'2026-03').groups.length,15)
})

test('Переводы между картами, на вклад и обратно',()=>{
 const names=['A','Наличные','Депозит','Брокер','B']
 const t={...row,kind:'transfer'}
 const r=report([{...row,kind:'income',amount:950},{...t,dst:4},{...t,src:4,dst:2},{...t,src:2,dst:4,amount:75}],'2026-03',names)
 assert.deepEqual(r.balances,[650,0,225,0,75])
 assert.deepEqual([r.available,r.saved,r.returned,r.expense],[725,300,75,0])
})
