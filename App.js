import React,{useState,useRef,useEffect} from 'react'
import {View,Text,ScrollView,Pressable,TextInput,Alert,Modal,KeyboardAvoidingView,Platform,StatusBar,AppState} from 'react-native'
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context'
import {openDatabaseSync} from 'expo-sqlite'
import {accounts,parseAmount,report} from './ledger'

const ink='#132747', blue='#2053CD', muted='#536783', green='#007451', red='#B42C45', paper='#F3F6FB'
const colors=['#275EDD','#E89339','#09998C','#A36ADD','#EB6688','#4D90A6']
const kinds={expense:'Расход',income:'Доход',transfer:'Перевод',opening:'Остаток'}
const categories={expense:['Продукты','Транспорт','Кафе','Жильё','Здоровье','Покупки','Развлечения','Кредиты','Другое'],income:['Зарплата','Подработка','Подарок','Другое']}
const months='Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ')
const pad=n=>String(n).padStart(2,'0')
const today=()=>{const d=new Date();return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')}
const money=n=>(n<0?'−':'')+Math.floor(Math.abs(n)/100).toLocaleString('ru-RU')+','+pad(Math.abs(n)%100)+' ₸'
const line={flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}
const divider={paddingVertical:14,borderBottomWidth:1,borderColor:'#DDE5EE'}
const field={backgroundColor:'white',borderRadius:14,padding:14,color:ink,fontSize:17}
function T({children,c=ink,size=15,b=false,style}) {
  return <Text style={[{color:c,fontSize:size,fontWeight:b?'700':'400',fontVariant:['tabular-nums']},style]}>{children}</Text>
}
function Button({label,onPress,active=false,wide=false,disabled=false}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({pressed})=>({opacity:disabled ? 0.45 : pressed ? 0.7 : 1,backgroundColor:active?blue:'#E4EBF7',borderRadius:16,minHeight:46,paddingHorizontal:13,justifyContent:'center',alignItems:'center',flexGrow:wide?1:0})}>
    <T b size={14} c={active?'white':ink}>{label}</T>
  </Pressable>
}
function Choices({items,value,onChange}) {
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{items.map(([key,name])=>
    <Button key={key} label={name} active={key===value} onPress={()=>onChange(key)}/>)}</View>
}
function Editor({close,save,initial}) {
  const [kind,setKind]=useState(initial)
  const [src,setSrc]=useState(0),[dst,setDst]=useState(2)
  const [value,setValue]=useState(''),[note,setNote]=useState('')
  const [day,setDay]=useState(today),[category,setCategory]=useState('')
  const [error,setError]=useState('')
  const options=accounts.map((a,i)=>[i,a])
  function submit(){
    try {
      const amount=parseAmount(value)
      const date=new Date(day+'T12:00:00Z')
      if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==day||day>today()) throw Error('Укажите существующую дату не позднее сегодняшней')
      save({kind,src,dst:kind==='transfer'?dst:null,amount,day,category:category||categories[kind]?.[0]||kinds[kind],note:note.trim()})
    } catch(e){setError(e.message)}
  }
  return <Modal visible animationType="slide" onRequestClose={close}>
    <SafeAreaView style={{flex:1,backgroundColor:paper}}>
      <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:14}}>
          <View style={line}><T size={22} b>Новая запись</T><Button label="Закрыть" onPress={close}/></View>
          <Choices items={Object.entries(kinds)} value={kind} onChange={k=>{setKind(k);setCategory('');setError('')}}/>
          {kind==='opening'&&<T c={muted}>Добавит начальную сумму к балансу счёта один раз. В доходы она не входит.</T>}
          <TextInput accessibilityLabel="Сумма в тенге" style={[field,{fontSize:32,fontWeight:'700'}]} placeholder="0,00 ₸" placeholderTextColor={muted} keyboardType="decimal-pad" value={value} onChangeText={setValue}/>
          <T b>{kind==='transfer'?'Откуда':'Счёт'}</T>
          <Choices items={options} value={src} onChange={i=>{setSrc(i);if(i===dst)setDst(src)}}/>
          {kind==='transfer'&&<><T b>Куда</T><Choices items={options.filter(([i])=>i!==src)} value={dst} onChange={setDst}/></>}
          {categories[kind]&&<><T b>Категория</T><Choices items={categories[kind].map(a=>[a,a])} value={category||categories[kind][0]} onChange={setCategory}/></>}
          <T b>Дата · ГГГГ-ММ-ДД</T><TextInput style={field} value={day} onChangeText={setDay} maxLength={10}/>
          <TextInput style={field} placeholder="Комментарий" placeholderTextColor={muted} value={note} onChangeText={setNote} maxLength={100}/>
          {!!error&&<T c={red}>{error}</T>}
          <Button label="Сохранить" active onPress={submit}/>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </Modal>
}

function Wallet(){
  const [db]=useState(()=>{
    const conn=openDatabaseSync('wallet.db')
    conn.execSync('CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY,day TEXT,kind TEXT,src INTEGER,dst INTEGER,amount INTEGER,category TEXT,note TEXT)')
    return conn
  })
  const read=()=>db.getAllSync('SELECT * FROM entries ORDER BY day DESC,id DESC')
  const [rows,setRows]=useState(read),[tab,setTab]=useState(0),[edit,setEdit]=useState(null)
  const [current,setCurrent]=useState(()=>today().slice(0,7))
  const [selected,setSelected]=useState(null)
  const month=selected||current
  const [year,m]=month.split('-').map(Number)
  const lock=useRef(false), scroll=useRef(null)
  useEffect(()=>{
    const sub=AppState.addEventListener('change',s=>{if(s==='active')setCurrent(today().slice(0,7))})
    return ()=>sub.remove()
  },[])
  const data=report(rows,month)
  const entries=rows.filter(r=>r.day.startsWith(month))
  function shift(n){
    const d=new Date(year,m-1+n,1)
    const key=d.getFullYear()+'-'+pad(d.getMonth()+1)
    setSelected(key===current?null:key)
  }
  function save(r){
    if(lock.current)return
    if(r.kind==='opening'&&rows.some(x=>x.kind==='opening'&&x.src===r.src))throw Error('На этом счёте уже есть начальный остаток')
    report([...rows,r],r.day.slice(0,7))
    lock.current=true
    try{
      const result=db.runSync('INSERT INTO entries(day,kind,src,dst,amount,category,note) VALUES (?,?,?,?,?,?,?)',r.day,r.kind,r.src,r.dst,r.amount,r.category,r.note)
      setRows([{...r,id:result.lastInsertRowId},...rows].sort((a,b)=>b.day.localeCompare(a.day)))
      setSelected(r.day.startsWith(current)?null:r.day.slice(0,7))
      setEdit(null)
    } catch {lock.current=false;throw Error('Не удалось записать операцию на телефон')}
  }
  function open(k){lock.current=false;setEdit(k)}
  function remove(r){
    Alert.alert('Удалить запись?',r.category+' · '+money(r.amount),[
      {text:'Отмена',style:'cancel'},{text:'Удалить',style:'destructive',onPress:()=>{
        try{db.runSync('DELETE FROM entries WHERE id=?',r.id);setRows(list=>list.filter(x=>x.id!==r.id))}
        catch{Alert.alert('Не удалось удалить запись')}
      }}])
  }
  return <SafeAreaView style={{flex:1,backgroundColor:paper}}>
    <StatusBar barStyle="dark-content"/>
    <ScrollView ref={scroll} contentContainerStyle={{padding:19,gap:18,maxWidth:680,width:'100%',alignSelf:'center'}}>
      <View style={line}><View style={{...line,gap:10}}>
        <View style={{backgroundColor:blue,borderRadius:13,width:39,height:39,alignItems:'center',justifyContent:'center'}}><T c="white" b size={24}>S</T></View>
        <T size={19} b style={{letterSpacing:2}}>SALDORA</T></View>
        <Button label="＋ Запись" active onPress={()=>open('expense')}/>
      </View>
      {tab!==1&&<View style={line}>
        <Button label="‹" onPress={()=>shift(-1)}/><T size={18} b>{months[m-1]} {year}</T>
        <Button label="›" disabled={month>=current} onPress={()=>shift(1)}/>
      </View>}
      {tab!==2&&<View style={{backgroundColor:ink,borderRadius:26,padding:21,gap:10,overflow:'hidden'}}>
        {[0,1,2,3,4,5].map(i=><View key={i} pointerEvents="none" style={{position:'absolute',right:-128+i*12,top:-109+i*5,width:226,height:226,borderRadius:113,borderWidth:1.5,borderColor:'#35537D'}}/>)}
        <T c="#C5D9FA">Доступно сейчас</T>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{color:'white',fontSize:37,fontWeight:'700'}}>{money(data.available)}</Text>
        <T c="#C5D9FA" size={13}>Карта и наличные</T>
        {tab===0&&<View style={{...line,flexWrap:'wrap',borderTopColor:'#395075',borderTopWidth:1,paddingTop:14,marginTop:6}}>
          {['Доходы','Расходы'].map((name,i)=><View key={name} style={{gap:5}}><T c="#DCE8FF" size={13}>{name} за месяц</T>
            <T b size={17} c={i?'#FFA7AF':'#77EDBF'}>{money(i?data.expense:data.income)}</T></View>)}
        </View>}
      </View>}
      {tab===1?<View style={{gap:12}}>
        <T size={22} b>Мои счета</T>
        {accounts.map((a,i)=><View key={a} style={{...line,...divider,flexWrap:'wrap'}}><T size={17}>{a}</T><T size={18} b c={data.balances[i]<0?red:ink}>{money(data.balances[i])}</T></View>)}
        <T c={muted}>На брокерском счёте показаны только деньги, без стоимости акций.</T>
        <Button label="Перевести между счетами" active onPress={()=>open('transfer')}/>
        <Button label="Внести начальный остаток" onPress={()=>open('opening')}/>
      </View>:<>
        {tab===0&&<>
          {!rows.length&&<Button label="Указать начальный остаток" onPress={()=>open('opening')}/>}
          <View style={{gap:9}}>
            <T b size={20}>Куда ушли деньги</T>
            <View style={{...line,flexWrap:'wrap'}}><T c={muted}>На депозит и брокерский счёт</T><T b>{money(data.saved)}</T></View>
            <View style={line}><T c={muted}>Вернулось на карту и в наличные</T><T b>{money(data.returned)}</T></View>
            <T c={muted} size={13}>Переводы между своими счетами не входят в расходы.</T>
          </View>
          <View style={{gap:12}}>
            <T size={20} b>Расходы по категориям</T>
            {data.expense===0?<T c={muted}>За этот месяц расходов пока нет.</T>:<View style={{flexDirection:'row',height:19,borderRadius:8,overflow:'hidden'}}>
              {data.groups.map(([k,v],i)=><View key={k} style={{flex:v/data.expense,backgroundColor:colors[i%colors.length]}}/>)}
            </View>}
            {data.groups.map(([k,v],i)=><View key={k} style={line}>
              <View style={{backgroundColor:colors[i%colors.length],width:11,height:11,borderRadius:5}}/>
              <T style={{flex:1}}>{k}</T><T c={muted} size={13}>{(100*v/data.expense).toFixed(1)}%</T><T b>{money(v)}</T>
            </View>)}
          </View>
        </>}
        <View><T size={21} b>{tab===0?'Последние операции':'Все операции'}</T>
          {!entries.length&&<T c={muted} style={{marginTop:10}}>Нажмите «＋ Запись», чтобы добавить операцию.</T>}
          {(tab===0?entries.slice(0,5):entries).map(r=><View key={r.id} style={{...line,...divider,flexWrap:'wrap'}}>
            <View style={{flexGrow:1,flexBasis:135,gap:4}}>
              <T b>{r.category}</T><T size={13} c={muted}>{r.day.slice(8)}.{pad(m)} · {accounts[r.src]}{r.kind==='transfer'?' → '+accounts[r.dst]:''}</T>
              {!!r.note&&<T c={muted}>{r.note}</T>}
            </View>
            <View style={{alignItems:'flex-end'}}><T b c={r.kind==='income'?green:r.kind==='expense'?red:ink}>{r.kind==='income'?'+':r.kind==='expense'?'−':''}{money(r.amount)}</T>
            {tab===2&&<Pressable accessibilityRole="button" style={{paddingVertical:13}} onPress={()=>remove(r)}><T size={14} c={red}>Удалить</T></Pressable>}</View>
          </View>)}
        </View>
      </>}
    </ScrollView>
    <View style={{...line,padding:10,backgroundColor:'white',flexWrap:'wrap'}}>
      {['Главная','Счета','История'].map((t,i)=><Button wide key={t} label={t} active={tab===i} onPress={()=>{setTab(i);scroll.current?.scrollTo({y:0,animated:false})}}/>)}
    </View>
    {edit&&<Editor initial={edit} close={()=>setEdit(null)} save={save}/>}
  </SafeAreaView>
}
export default function App(){return <SafeAreaProvider><Wallet/></SafeAreaProvider>}
