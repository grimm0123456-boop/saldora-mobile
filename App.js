import React,{useState,useRef,useEffect} from 'react'
import {View,Text,ScrollView,Pressable,TextInput,Alert,Modal,KeyboardAvoidingView,Platform,StatusBar,AppState,Animated,AccessibilityInfo,Switch,BackHandler} from 'react-native'
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context'
import {openDatabaseSync} from 'expo-sqlite'
import {LinearGradient} from 'expo-linear-gradient'
import Svg,{Circle} from 'react-native-svg'
import {House,Wallet,Landmark,ChartColumn,LayoutGrid,ArrowDownLeft,ArrowUpRight,ArrowRightLeft,History,ChartNoAxesCombined,Target,HandCoins,Settings,CalendarDays,NotebookPen,Gauge,Plus,ChevronRight,ChevronLeft,Wifi,Coins} from 'lucide-react-native'
import {accounts as original,parseAmount,report} from './ledger'

const ink='#21183F', blue='#6534DC', muted='#665D80', green='#007451', red='#B42C45', paper='#F4F1FF'
const colors=['#7842ED','#E89339','#09998C','#A36ADD','#EB6688','#4D90A6']
const kinds={expense:'Расход',income:'Доход',transfer:'Перевод',opening:'Остаток'}
const categories={expense:['Продукты','Транспорт','Кафе','Жильё','Здоровье','Покупки','Развлечения','Кредиты','Другое'],income:['Зарплата','Подработка','Подарок','Проценты','Другое']}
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
    style={({pressed})=>({opacity:disabled ? 0.45 : pressed ? 0.7 : 1,backgroundColor:active?blue:'#EAE4FF',borderRadius:16,minHeight:46,paddingHorizontal:13,justifyContent:'center',alignItems:'center',flexGrow:wide?1:0})}>
    <T b size={14} c={active?'white':ink}>{label}</T>
  </Pressable>
}
function Choices({items,value,onChange}) {
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{items.map(([key,name])=>
    <Button key={key} label={name} active={key===value} onPress={()=>onChange(key)}/>)}</View>
}
function Editor({close,save,initial,accounts,motion}) {
  const [kind,setKind]=useState(initial.kind)
  const [src,setSrc]=useState(initial.src),[dst,setDst]=useState(initial.dst)
  const [value,setValue]=useState(''),[note,setNote]=useState('')
  const [day,setDay]=useState(today),[category,setCategory]=useState(initial.src===2&&initial.kind==='income'?'Проценты':'')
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
  return <Modal visible animationType={motion?"slide":"none"} onRequestClose={close}>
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


const pages=[
 ['Главная',House],['Счета',Wallet],['Депозиты',Landmark],['Аналитика',ChartColumn],['Ещё',LayoutGrid],
 ['Доходы',ArrowDownLeft,'Все поступления'],['Расходы',ArrowUpRight,'Покупки по категориям'],['История',History,'Операции и переводы'],
 ['Бюджет',Gauge,'Лимит на месяц'],['Инвестиции',ChartNoAxesCombined,'Брокерский счёт и акции'],['Накопления',Target,'Цели и прогресс'],['Долги',HandCoins,'Кому и сколько'],
 ['Планы',NotebookPen,'Будущие траты'],['Регулярные платежи',CalendarDays,'Каждый месяц'],['Настройки',Settings,'Карты и анимация']]
const banks={
 'Карта':['#8C56FF','#4221AB'],'Kaspi Gold':['#AA5214','#712413'],'Freedom Bank':['#118A5B','#034338'],
 'Halyk':['#00796E','#003C49'],'Forte':['#AB2265','#431455'],'БЦК':['#13745E','#052939'],'Jusan':['#D64418','#8C1946'],
 'Наличные':['#3A5279','#17243F'],'Депозит':['#975010','#46244D'],'Брокер':['#295CD9','#182055']}
function Panel({children,style}){return <View style={[{padding:16,borderRadius:23,backgroundColor:'white',gap:13,elevation:2,shadowColor:'#3C207D',shadowOffset:{width:0,height:4},shadowRadius:14,shadowOpacity:.08},style]}>{children}</View>}
function Tap({children,onPress,style,label}){return <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={({pressed})=>[style,pressed&&{opacity:.68}]}>{children}</Pressable>}
function Icon({icon:Glyph,color=blue,bg='#EFE9FF',size=42}){return <View style={{height:size,width:size,borderRadius:size*.35,backgroundColor:bg,alignItems:'center',justifyContent:'center'}}><Glyph color={color} size={21} strokeWidth={2.2}/></View>}
function Amount({n,color='white'}){return <Text adjustsFontSizeToFit numberOfLines={1} style={{fontSize:32,fontWeight:'800',color,letterSpacing:-.8}}>{money(n)}</Text>}
function Card({name,n,width,onPress,bank=name}){
 const gold=bank==='Kaspi Gold',free=bank==='Freedom Bank'
 return <Tap onPress={onPress} style={{width}}>
 <LinearGradient colors={banks[bank]||banks['Карта']} start={{x:0,y:0}} end={{x:1,y:1}} style={{borderRadius:22,padding:19,overflow:'hidden',minHeight:154,justifyContent:'space-between'}}>
 {Array.from({length:9},(_,i)=><View key={i} style={{position:'absolute',height:210,width:free?32:190,top:free?-35:gold?-55+i*8:-106+i*5,right:free?i*17-45:-96+i*8,borderRadius:free?8:gold?45:110,borderWidth:gold?2:1,borderColor:gold?'#FFDC88AA':'#FFFFFF55',backgroundColor:free?'#AFFFBD16':'transparent',transform:[{rotate:free?'32deg':'45deg'}]}}/>)}
 <View style={line}><T b c="white" size={18}>{name}</T><Wifi color="white" size={21} style={{transform:[{rotate:'90deg'}]}}/></View>
 <View><T c="#FFF" size={12}>Текущий остаток</T><Amount n={n}/></View>
 </LinearGradient></Tap>
}
function Progress({value,motion,color=blue}){
 const a=useRef(new Animated.Value(motion?0:1)).current
 useEffect(()=>{if(!motion){a.setValue(1);return}const anim=Animated.timing(a,{toValue:1,duration:450,useNativeDriver:false});anim.start();return ()=>anim.stop()},[motion])
 return <View style={{height:10,backgroundColor:'#EEE8FF',borderRadius:9,overflow:'hidden'}}><Animated.View style={{height:10,borderRadius:9,backgroundColor:value>1?red:color,width:a.interpolate({inputRange:[0,1],outputRange:['0%',Math.max(0,Math.min(100,value*100))+'%']})}}/></View>
}
function Breakdown({data}){
 let offset=0
 return <Panel><T b size={18}>Расходы по категориям</T>
 {!data.expense?<T c={muted}>В этом месяце расходов пока нет.</T>:<>
 <View style={{alignItems:'center',justifyContent:'center'}}>
 <Svg width={162} height={162} viewBox="0 0 162 162">{data.groups.map(([k,v],i)=>{
 const part=v/data.expense*402.124, start=offset;offset+=part
 return <Circle key={k} cx={81} cy={81} r={64} fill="none" stroke={colors[i%colors.length]} strokeWidth={19} strokeDasharray={[part,403]} strokeDashoffset={-start} transform="rotate(-90 81 81)"/>
 })}</Svg>
 <View style={{position:'absolute',alignItems:'center',width:102}}><T size={12} c={muted}>Потрачено</T><Text adjustsFontSizeToFit numberOfLines={1} style={{fontSize:16,fontWeight:'bold',color:ink}}>{money(data.expense)}</Text></View></View>
 {data.groups.map(([k,v],i)=><View key={k} style={line}><View style={{width:10,height:10,borderRadius:5,backgroundColor:colors[i%colors.length]}}/><T style={{flex:1}}>{k}</T><T c={muted} size={12}>{(100*v/data.expense).toFixed(1)}%</T><T b size={14}>{money(v)}</T></View>)}
 </>}</Panel>
}

function Tracker({id,prefs,update,month,motion}){
 const key=id===12?'plans'+month:'list'+id
 const items=prefs[key]||[]
 const [name,N]=useState(''),[amount,A]=useState(''),[extra,E]=useState(''),[direction,D]=useState(0)
 const [index,setIndex]=useState(-1)
 const labels={9:['Тикер','Количество акций','Цена за акцию'],10:['Цель','Нужно собрать','Уже накоплено'],11:['Имя','Сумма долга'],12:['Что купить','Сумма'],13:['Платёж','Сумма','День месяца']}[id]
 function add(){
 try{
 if(!name.trim())throw Error('Заполните название')
 if(id===9&&!/^[1-9]\d{0,7}$/.test(amount))throw Error('Укажите целое количество акций')
 if(id===13&&!/^([1-9]|[12]\d|3[01])$/.test(extra))throw Error('Введите день от 1 до 31')
 const n=id===9?Number(amount)*parseAmount(extra):parseAmount(amount)
 if(!Number.isSafeInteger(n))throw Error('Слишком большая сумма')
 const next=items.slice();next[index<0?items.length:index]={name:name.trim(),n,extra:id===10?(extra.trim()?parseAmount(extra):0):extra,direction,count:amount};if(update({[key]:next})){setIndex(-1);N('');A('');E('')}
 }catch(e){Alert.alert(e.message)}
 }
 return <Panel><T size={19} b>{id===9?'Акции по вашей оценке':pages[id][0]}</T>
 <T c={muted} size={13}>Записи для учёта. Баланс счетов меняют только операции.</T>
 {id!==11&&<T size={22} b>{money(items.reduce((s,r)=>s+r.n,0))}</T>}
 {items.map((r,i)=><View key={i} style={{gap:7,...divider}}>
 <View style={{...line,flexWrap:'wrap'}}><T b>{r.name}</T><T b>{money(r.n)}</T></View>
 {id===10&&<><Progress motion={motion} value={r.extra/r.n}/><T>Накоплено {money(r.extra)}</T></>}
 {id===11&&<T c={r.direction?green:red}>{r.direction?'Мне должны':'Я должен'}</T>}
 {id===13&&<T>Каждый месяц, день {r.extra}</T>}
 {id===9&&<T>{r.count} шт. × {r.extra} ₸</T>}
 <View style={line}>
 {(id===10||id===9)&&<Button label={id===10?'Обновить сумму':'Обновить цену'} onPress={()=>{N(r.name);A(r.count);E('');setIndex(i)}}/>}
 <Button label="Удалить" onPress={()=>Alert.alert('Удалить запись?',r.name,[{text:'Отмена'},{text:'Удалить',onPress:()=>{update({[key]:items.filter((_,j)=>j!==i)});setIndex(-1);N('');A('');E('')}}])}/>
 </View></View>)}
 {id===11&&<Choices items={[[0,'Я должен'],[1,'Мне должны']]} value={direction} onChange={D}/>}
 {labels.map((l,i)=><TextInput key={l} style={{...field,backgroundColor:paper}} placeholder={l} accessibilityLabel={l} placeholderTextColor={muted} value={[name,amount,extra][i]} keyboardType={i?'decimal-pad':'default'} onChangeText={[N,A,E][i]}/>)}
 <Button active label={index<0?'Добавить':'Сохранить изменения'} onPress={add}/>
 </Panel>
}

function WalletScreen(){
  const [db]=useState(()=>{
    const conn=openDatabaseSync('wallet.db')
    conn.execSync('CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY,day TEXT,kind TEXT,src INTEGER,dst INTEGER,amount INTEGER,category TEXT,note TEXT)')
    conn.execSync('CREATE TABLE IF NOT EXISTS preferences(id INTEGER PRIMARY KEY,value TEXT)')
    return conn
  })
  const [prefs,setPrefs]=useState(()=>JSON.parse(db.getFirstSync('SELECT value FROM preferences WHERE id=1')?.value||'{}'))
  const accounts=[...original,...(prefs.cards||[])]
  accounts[0]=prefs.bank||original[0]
  function update(patch){
    const next={...prefs,...patch}
    try{db.runSync('INSERT OR REPLACE INTO preferences VALUES(1,?)',JSON.stringify(next));setPrefs(next);return true}
    catch{Alert.alert('Не удалось сохранить изменения');return false}
  }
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
  const data=report(rows,month,accounts)
  const entries=rows.filter(r=>r.day.startsWith(month))
  function shift(n){
    const d=new Date(year,m-1+n,1)
    const key=d.getFullYear()+'-'+pad(d.getMonth()+1)
    setSelected(key===current?null:key)
  }
  function save(r){
    if(lock.current)return
    if(r.kind==='opening'&&rows.some(x=>x.kind==='opening'&&x.src===r.src))throw Error('На этом счёте уже есть начальный остаток')
    report([...rows,r],r.day.slice(0,7),accounts)
    lock.current=true
    try{
      const result=db.runSync('INSERT INTO entries(day,kind,src,dst,amount,category,note) VALUES (?,?,?,?,?,?,?)',r.day,r.kind,r.src,r.dst,r.amount,r.category,r.note)
      setRows([{...r,id:result.lastInsertRowId},...rows].sort((a,b)=>b.day.localeCompare(a.day)))
      setSelected(r.day.startsWith(current)?null:r.day.slice(0,7))
      setEdit(null)
    } catch {lock.current=false;throw Error('Не удалось записать операцию на телефон')}
  }
  function open(kind,src=0,dst=2){lock.current=false;setEdit({kind,src,dst})}
  function remove(r){
    Alert.alert('Удалить запись?',r.category+' · '+money(r.amount),[
      {text:'Отмена',style:'cancel'},{text:'Удалить',style:'destructive',onPress:()=>{
        try{db.runSync('DELETE FROM entries WHERE id=?',r.id);setRows(list=>list.filter(x=>x.id!==r.id))}
        catch{Alert.alert('Не удалось удалить запись')}
      }}])
  }

  const [reduced,R]=useState(false),[width,W]=useState(320),[limit,L]=useState('')
  const motion=!reduced&&prefs.motion!==false
  const anim=useRef(new Animated.Value(1)).current
  useEffect(()=>{
    AccessibilityInfo.isReduceMotionEnabled().then(R)
    const s=AccessibilityInfo.addEventListener('reduceMotionChanged',R)
    return ()=>s.remove()
  },[])
  useEffect(()=>{
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>{if(tab===0)return false;go(tab>4?4:0);return true})
    return ()=>sub.remove()
  },[tab])
  useEffect(()=>{
    if(!motion){anim.setValue(1);return}
    anim.setValue(0)
    const a=Animated.timing(anim,{toValue:1,duration:290,useNativeDriver:true})
    a.start();return ()=>a.stop()
  },[tab,month,motion])
  function go(i){setTab(i);L('');scroll.current?.scrollTo({y:0,animated:false})}
  const cardIds=accounts.map((_,i)=>i).filter(i=>i===0||i>=4)
  const balance=i=>data.balances[i]
  const acct=tab===2?2:tab===9?3:null
  const kind=tab===5?'income':tab===6?'expense':null
  const list=entries.filter(r=>acct!==null?r.src===acct||r.dst===acct:!kind||r.kind===kind)
  const budget=prefs[month]||0
  const hero=<LinearGradient colors={['#191943','#4524AF','#8847F8']} start={{x:0,y:0}} end={{x:1,y:1}} style={{padding:20,borderRadius:26,overflow:'hidden',gap:7}}>
    {Array.from({length:10},(_,i)=><View key={i} pointerEvents="none" style={{position:'absolute',right:-145+i*10,top:-128+i*5,width:226,height:226,borderRadius:113,borderWidth:1.3,borderColor:'#D7C5FF58'}}/>)}
    <T c="#EFEAFF">{acct!==null?acct===2?'На депозите сейчас':'Свободно у брокера':'Доступно сейчас'}</T>
    <Amount n={acct===null?data.available:balance(acct)}/>
    <T c="#EFEAFF" size={13}>{acct===null?'Карты и наличные':acct===2?'Отдельно от доступных денег':'Без стоимости акций'}</T>
    {acct===null&&<View style={{...line,borderTopWidth:1,borderColor:'#FFFFFF44',marginTop:7,paddingTop:13}}>
    {['Доходы','Расходы'].map((s,i)=><Tap key={s} onPress={()=>go(5+i)} style={{flex:1,gap:4}}><T size={12} c="white">{s} за месяц</T><Text adjustsFontSizeToFit numberOfLines={1} style={{fontWeight:'bold',fontSize:17,color:i?'#FFB7BD':'#71FFCB'}}>{money(i?data.expense:data.income)}</Text></Tap>)}</View>}
  </LinearGradient>
  const flows=<Panel><T b size={18}>Куда ушли деньги</T>
    {['На депозит и брокерский счёт','Вернулось на карты и в наличные'].map((s,i)=><View key={s} style={line}><T style={{flex:1}} c={muted}>{s}</T><T b>{money(i?data.returned:data.saved)}</T></View>)}
    <T c={muted} size={13}>Переводы между своими счетами не входят в расходы.</T></Panel>
  return <SafeAreaView style={{flex:1,backgroundColor:paper}} edges={['top','left','right']}>
  <StatusBar barStyle="dark-content"/>
  <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,maxWidth:660,width:'100%',alignSelf:'center'}}>
  <Animated.View onLayout={e=>W(e.nativeEvent.layout.width)} style={{gap:16,opacity:anim.interpolate({inputRange:[0,1],outputRange:[.45,1]}),transform:[{translateY:anim.interpolate({inputRange:[0,1],outputRange:[12,0]})}]}}>
  <View style={line}>
   {tab>4?<Tap label="Назад" onPress={()=>go(4)}><Icon icon={ChevronLeft} bg="white"/></Tap>:<View style={{width:39,height:39,backgroundColor:blue,borderRadius:14,alignItems:'center',justifyContent:'center'}}><T size={24} c="white" b>S</T></View>}
   <T b size={tab?22:19} style={{flex:1,letterSpacing:tab?0:2}}>{tab?pages[tab][0]:'SALDORA'}</T>
   <Tap label="Настройки" onPress={()=>go(14)}><Icon icon={Settings} bg="white"/></Tap>
  </View>
  {[0,2,3,5,6,7,8,9,12].includes(tab)&&<View style={line}>
  <Tap label="Предыдущий месяц" onPress={()=>shift(-1)}><Icon icon={ChevronLeft}/></Tap><T b size={17}>{months[m-1]} {year}</T>
  <Pressable disabled={month>=current} accessibilityLabel="Следующий месяц" onPress={()=>shift(1)}><Icon icon={ChevronRight} color={month>=current?'#B6AFCE':blue}/></Pressable></View>}
  {(tab===0||acct!==null)&&hero}
  {tab===0&&<>
  <View style={line}>{[...pages.slice(5,7),['Перевод',ArrowRightLeft],pages[7]].map(([s,G],i)=><Tap key={s} style={{alignItems:'center',gap:6,flex:1}} onPress={()=>i===3?go(7):open(['income','expense','transfer'][i])}><Icon icon={G} size={49} color={[green,red,'white',blue][i]} bg={['#CCF9E8','#FFE0E7',blue,'white'][i]}/><T b size={12}>{['Доход','Расход','Перевод','История'][i]}</T></Tap>)}</View>
  {!rows.length&&<Button label="Внести начальный остаток" onPress={()=>open('opening')}/>}
  </>}
  {(tab===0||tab===1)&&<>
  <View style={line}><T b size={19}>Мои карты</T><Button label={tab?'＋ Карта':'Все счета ›'} onPress={()=>go(tab?14:1)}/></View>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={width*.85+12} contentContainerStyle={{gap:12}}>
  {cardIds.map(i=><Card key={i} width={cardIds.length===1?width:width*.85} name={accounts[i]} n={balance(i)} onPress={()=>tab?open('transfer',i):go(1)}/>)}</ScrollView>
  {tab===1&&<><T c={muted}>Нажмите карту для перевода. Банк можно выбрать в настройках.</T>
  <Panel>{[1,2,3].map(i=><Tap key={i} style={line} onPress={()=>i===1?open('transfer',1):go(i===2?2:9)}><Icon icon={[null,Coins,Landmark,ChartNoAxesCombined][i]}/><T style={{flex:1}}>{accounts[i]}</T><T b>{money(balance(i))}</T><ChevronRight color={blue} size={16}/></Tap>)}</Panel>
  <Button label="Перевести между счетами" active onPress={()=>open('transfer')}/><Button label="Внести начальный остаток" onPress={()=>open('opening')}/></>}
  </>}

  {acct!==null&&<><View style={line}><Button wide active label="Пополнить" onPress={()=>open('transfer',0,acct)}/><Button wide label="Вывести" onPress={()=>open('transfer',acct,0)}/></View>
  {acct===2&&<Button label="Записать проценты" onPress={()=>open('income',2)}/>}</>}
  {tab===4&&<Panel>{pages.slice(5).map(([s,G,h],i)=><Tap key={s} style={{...line,paddingVertical:4}} onPress={()=>go(i+5)}><Icon icon={G} color={i===0?green:i===1?red:blue}/><View style={{flex:1,gap:3}}><T b size={16}>{s}</T><T size={13} c={muted}>{h}</T></View><ChevronRight size={19} color={blue}/></Tap>)}</Panel>}
  {tab===3&&<Panel><T b size={18}>Доходы минус расходы</T><Amount color={data.income>=data.expense?green:red} n={data.income-data.expense}/>
  {['Доходы','Расходы'].map((s,i)=><View key={s} style={{gap:8}}><View style={line}><T>{s}</T><T b c={i?red:green}>{money(i?data.expense:data.income)}</T></View>
  <Progress motion={motion} color={i?red:green} value={(i?data.expense:data.income)/Math.max(1,data.expense,data.income)}/></View>)}
  {!!data.expense&&<T c={muted}>Больше всего ушло на «{data.groups[0][0]}». Сокращение этой статьи на 5% оставит ещё {money(Math.round(data.groups[0][1]/20))} за месяц.</T>}</Panel>}
  {tab===8&&<Panel><T b>Лимит расходов на месяц</T>
  {!!budget&&<><Amount color={budget<data.expense?red:green} n={budget-data.expense}/><Progress motion={motion} value={data.expense/budget}/><T>Потрачено {money(data.expense)} из {money(budget)}</T></>}
  <TextInput style={{...field,backgroundColor:paper}} placeholderTextColor={muted} placeholder="Лимит в ₸" keyboardType="decimal-pad" value={limit} onChangeText={L}/>
  <Button active label="Сохранить лимит" onPress={()=>{try{if(update({[month]:parseAmount(limit)}))L('')}catch(e){Alert.alert(e.message)}}}/></Panel>}
  {[9,10,11,12,13].includes(tab)&&<Tracker key={tab+'-'+month} id={tab} {...{prefs,update,month,motion}}/>}
  {tab===14&&<>
   <Panel><View style={line}><T b>Анимация</T><Switch disabled={reduced} value={motion} onValueChange={v=>update({motion:v})}/></View>
   {reduced&&<T>Движение отключено в системе.</T>}</Panel>
   <Panel><T size={18} b>Оформление первой карты</T><T c={muted}>Выберите банк для счёта «{accounts[0]}». Остаток и операции сохранятся. Подключения к банку нет.</T>
   <Card width="100%" name={accounts[0]} n={balance(0)} onPress={()=>go(1)}/>
   <Choices items={Object.keys(banks).slice(0,-3).filter(b=>!(prefs.cards||[]).includes(b)).map(b=>[b,b])} value={accounts[0]} onChange={bank=>update({bank})}/></Panel>
   <Panel><T b size={18}>Добавить отдельную карту</T><T c={muted}>Новый счёт начнёт с нуля.</T>
   {Object.keys(banks).slice(1,-3).filter(b=>!accounts.includes(b)).map(b=><Tap key={b} style={line} onPress={()=>Alert.alert('Добавить карту?',b,[{text:'Отмена'},{text:'Добавить',onPress:()=>{if(update({cards:[...(prefs.cards||[]),b]}))go(1)}}])}><LinearGradient colors={banks[b]} style={{width:57,height:39,borderRadius:9}}/><T b style={{flex:1}}>{b}</T><Plus size={21} color={blue}/></Tap>)}</Panel>
  </>}
  {kind&&<Panel><T>{pages[tab][0]} за месяц</T><Amount n={data[kind]} color={kind==='income'?green:red}/><Button active label={kind==='income'?'Добавить доход':'Добавить расход'} onPress={()=>open(kind)}/></Panel>}
  {[0,3].includes(tab)&&flows}
  {[0,3,6,8].includes(tab)&&<Breakdown data={data}/>}
  {[0,2,5,6,7,9].includes(tab)&&<Panel>
  <View style={line}><T size={18} b style={{flex:1}}>{tab?'Операции за месяц':'Последние операции'}</T>{!tab&&<Button label="Все ›" onPress={()=>go(7)}/>}</View>
  {!list.length&&<T c={muted}>За месяц записей пока нет.</T>}
  {(tab?list:list.slice(0,5)).map(r=><View key={r.id} style={{...line,...divider,flexWrap:'wrap'}}>
    <View style={{flexGrow:1,flexBasis:120,gap:4}}><T b>{r.category}</T><T size={13} c={muted}>{r.day.slice(8)}.{pad(m)} · {accounts[r.src]}{r.kind==='transfer'?' → '+accounts[r.dst]:''}</T>
    {!!r.note&&<T c={muted}>{r.note}</T>}</View>
    <View style={{alignItems:'flex-end'}}><T b c={r.kind==='income'?green:r.kind==='expense'?red:ink}>{r.kind==='income'?'+':r.kind==='expense'?'−':''}{money(r.amount)}</T>
    {tab===7&&<Button label="Удалить" onPress={()=>remove(r)}/>}</View>
  </View>)}</Panel>}
  </Animated.View></ScrollView>
  <SafeAreaView edges={['bottom']} style={{backgroundColor:'white',borderTopLeftRadius:24,borderTopRightRadius:24}}>
  <View style={{...line,gap:0,paddingVertical:8}}>
  {pages.slice(0,5).map(([s,G],i)=>{const active=i===Math.min(tab,4);return <Tap key={s} onPress={()=>go(i)} style={{flex:1,alignItems:'center',gap:4}}><Icon size={36} icon={G} bg={active?blue:'white'} color={active?'white':muted}/><T size={11} b c={active?blue:muted}>{s}</T></Tap>})}
  </View></SafeAreaView>
  {edit&&<Editor accounts={accounts} motion={motion} initial={edit} close={()=>setEdit(null)} save={save}/>}
  </SafeAreaView>
}
export default function App(){return <SafeAreaProvider><WalletScreen/></SafeAreaProvider>}
