import React,{useState,useRef,useEffect} from 'react'
import {Linking,NativeModules,View,Text,ScrollView,Pressable,TextInput,Alert,Modal,KeyboardAvoidingView,Platform,StatusBar,AppState,Animated,Easing,AccessibilityInfo,Switch,BackHandler,useColorScheme} from 'react-native'
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context'
import {openDatabaseSync} from 'expo-sqlite'
import {LinearGradient} from 'expo-linear-gradient'
import Svg,{Circle,G,Rect,Polygon,Path} from 'react-native-svg'
import {House,Wallet,Landmark,ChartColumn,LayoutGrid,ArrowDownLeft,ArrowUpRight,ArrowRightLeft,History,ChartNoAxesCombined,Target,HandCoins,Settings,CalendarDays,NotebookPen,Gauge,Plus,ChevronRight,ChevronLeft,Wifi,Coins} from 'lucide-react-native'
import {accounts as original,parseAmount,report,forecast,relabel,insight} from './ledger'

const themes={
 Violet:['#4524AF','#8847F8','#CAB2FF','#F4F1FF','#151126'],
 Emerald:['#005D52','#00836F','#68E6BB','#EAF8F3','#081F1C'],
 Ocean:['#124DAB','#087CB1','#7FCCFF','#ECF6FF','#091A30'],
 Sunset:['#A33442','#D35826','#FFB698','#FFF1EA','#281418'],
 Graphite:['#354445','#576626','#D1EF83','#F2F4ED','#151918'],
 Cosmos:['#392582','#A02C89','#FFAAF0','#FCEFFF','#1C1027']
}
const Palette=React.createContext(null)
const usePalette=()=>React.useContext(Palette)
function palette(prefs,system){
 const key=prefs.theme||'Violet', custom=prefs.styles?.[key]||{}
 const [base,bright,light,pale,night]=themes[key]
 const mode=custom.mode||'system',dark=(mode==='system'?system:mode)==='dark'
 const [accent,glow,tint]=themes[custom.accent||key]
 const paper=custom.plain?(dark?'#000000':'#FFFFFF'):dark?night:pale
 const surface=dark?'#FFFFFF12':'#FFFFFF',ink=dark?'#FAFAFF':'#21183F',muted=dark?'#C7C7D6':'#605D73'
 const soft=dark?'#FFFFFF1C':accent+'16', blue=dark?tint:accent
 const radius=custom.radius??23
 return {key,custom,mode,dark,paper,surface,soft,blue,ink,muted,radius,gradient:['#121B35',base,custom.accent?glow:bright],
 green:dark?'#71EDBA':'#007451',red:dark?'#FF9AAB':'#B42C45',
 field:{backgroundColor:soft,borderRadius:14,padding:14,color:ink,fontSize:17},
 divider:{paddingVertical:14,borderBottomWidth:1,borderColor:dark?'#FFFFFF24':'#18244120'}}
}
function Studio({prefs,update}){
 const {key,mode,custom,radius,ink,blue,soft,gradient}=usePalette()
 const change=patch=>update({styles:{...prefs.styles,[key]:{...custom,...patch}}})
 return <Panel><T size={20} b>Оформление</T>
 <View style={{...line,flexWrap:'wrap'}}>{Object.entries(themes).map(([name,[a,b,c]])=>
 <Tap key={name} label={name} onPress={()=>update({theme:name})} style={{flexBasis:'46%',flexGrow:1}}>
 <LinearGradient colors={[a,b]} style={{padding:13,gap:14,borderRadius:16}}>
 <View style={line}><View style={{width:34,height:6,borderRadius:4,backgroundColor:c}}/><T b c="white">{key===name?'✓':' '}</T></View>
 <T b c="white">{name}</T></LinearGradient></Tap>)}</View>
 <T b>Режим · {key}</T>
 <Choices value={mode} items={[['light','Светлый'],['dark','Тёмный'],['system','Системный']]} onChange={mode=>change({mode})}/>
 <View style={line}><T style={{flex:1}}>Чистый белый или чёрный фон</T><Switch value={!!custom.plain} onValueChange={plain=>change({plain})}/></View>
 <T b>Акцент</T><View style={{...line,flexWrap:'wrap'}}>{Object.entries(themes).map(([name,[a]])=><Tap key={name} label={name} onPress={()=>change({accent:name})} style={{width:44,height:44,borderRadius:22,backgroundColor:a,alignItems:'center',justifyContent:'center'}}><T b c="white">{(custom.accent||key)===name?'✓':''}</T></Tap>)}</View>
 <T b>Углы блоков</T><Choices items={[[8,'Строгие'],[23,'Мягкие'],[32,'Круглые']]} value={radius} onChange={radius=>change({radius})}/>
 <LinearGradient colors={gradient} style={{padding:18,borderRadius:radius}}><T b c="white">SALDORA  ·  {key}</T></LinearGradient>
 <Button label="Сбросить эту тему" onPress={()=>update({styles:{...prefs.styles,[key]:{}}})}/></Panel>
}
const colors=['#7842ED','#E89339','#09998C','#A36ADD','#EB6688','#4D90A6']
const kinds={expense:'Расход',income:'Доход',transfer:'Перевод',opening:'Остаток'}
const groups={
 'Еда':'Продукты|Кафе|Рестораны|Доставка еды|Кофе|Столовая|Фастфуд|Сладости|Напитки|Без категории',
 'Дом':'Жильё|Аренда|Коммунальные услуги|Электричество|Вода|Отопление|Ремонт|Мебель|Бытовая химия|Бытовая техника|Домофон|Охрана',
 'Транспорт':'Транспорт|Такси|Автобус и метро|Бензин|Газ|Парковка|Автомойка|Ремонт авто|Запчасти|Автострахование|Аренда авто|Платные дороги',
 'Обязательства':'Кредиты|Ипотека|Рассрочка|Kaspi Red|Kaspi Кредит|Комиссии|Налоги|Штрафы|Страхование|Алименты',
 'Здоровье':'Здоровье|Аптека|Врачи|Анализы|Стоматология|Оптика|Фитнес|Бассейн|Лечение',
 'Личное':'Покупки|Одежда|Обувь|Аксессуары|Косметика|Парикмахерская|Уход за собой|Электроника|Сигареты|Алкоголь',
 'Семья':'Дети|Детский сад|Школа|Игрушки|Кружки|Помощь родителям|Питомцы|Ветеринар|Благотворительность',
 'Связь и учёба':'Мобильная связь|Интернет|Подписки|Приложения|Образование|Книги|Курсы|Канцелярия|Работа',
 'Досуг':'Развлечения|Кино|Концерты|Игры|Хобби|Подарки|Дни рождения|Праздники|Сборы с коллегами|Турбаза|Путешествия|Авиабилеты|Поезда|Отели|Другое'
}
function ExpensePicker({value,select,previous}){ const {ink,muted,blue,green,red,paper,soft,surface,divider,field,radius,gradient,dark}=usePalette();

 const [expanded,X]=useState(false),[q,Q]=useState(''),[group,H]=useState('Быстрый выбор')
 const all=[...new Set([...previous,...categories.expense])]
 const matches=q.trim()?all.filter(s=>tr(s).toLowerCase().includes(q.trim().toLowerCase())):group==='Быстрый выбор'?[...new Set(['Сигареты',...previous,'Продукты','Кафе','Транспорт','Жильё','Здоровье','Кредиты','Покупки','Развлечения'])].slice(0,8):groups[group].split('|')
 function pick(v){select(v);X(false);Q('')}
 return <>
 <Button active label={value?value+'  ·  Изменить':'Выбрать категорию'} onPress={()=>X(!expanded)}/>
 {(expanded||!value)&&<>
 <TextInput style={field} value={q} onChangeText={Q} placeholder={tr("Поиск или своя категория")} maxLength={45} placeholderTextColor={muted}/>
 {!q.trim()&&<ScrollView horizontal keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:6}}>{['Быстрый выбор',...Object.keys(groups)].map(k=><Button key={k} active={group===k} label={k} onPress={()=>H(k)}/>)}</ScrollView>}
 {!!q.trim()&&!all.some(s=>tr(s).toLowerCase()===q.trim().toLowerCase())&&<Button label={'Использовать «'+q.trim()+'»'} onPress={()=>pick(q.trim())}/>}
 <Choices items={matches.map(s=>[s,s])} value={value} onChange={pick}/>
 </>}</>
}
const categories={expense:Object.values(groups).flatMap(s=>s.split("|")),income:['Зарплата','Подработка','Подарок','Проценты','Другое']}
const months='Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ')
const pad=n=>String(n).padStart(2,'0')
const today=()=>{const d=new Date();return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')}
const money=n=>(n<0?'−':'')+Math.floor(Math.abs(n)/100).toLocaleString('ru-RU')+','+pad(Math.abs(n)%100)+' ₸'
const line={flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}


function T({children,raw,c,size=15,b=false,style}){ const {ink,muted,blue,green,red,paper,soft,surface,divider,field,radius,gradient,dark}=usePalette();

  return <Text style={[{color:c??ink,fontSize:size,fontWeight:b?'700':'400',fontVariant:['tabular-nums']},style]}>{raw?children:Array.isArray(children)?children.map(tr):tr(children)}</Text>
}
function Button({label,onPress,active=false,wide=false,disabled=false}){ const {ink,muted,blue,green,red,paper,soft,surface,divider,field,radius,gradient,dark}=usePalette();

  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({pressed})=>({opacity:disabled ? 0.45 : pressed ? 0.7 : 1,backgroundColor:active?(dark?'#FFFFFF26':blue):soft,borderWidth:1,borderColor:active?blue:"transparent",borderRadius:16,minHeight:46,paddingHorizontal:13,justifyContent:'center',alignItems:'center',flexGrow:wide?1:0})}>
    <T b size={14} c={active?'white':ink}>{label}</T>
  </Pressable>
}
function Choices({items,value,onChange}) {
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{items.map(([key,name])=>
    <Button key={key} label={name} active={key===value} onPress={()=>onChange(key)}/>)}</View>
}
function splitQuick(raw){
 const s=raw.trim().replace(/(\d)\s*(?:тг\.?|тенге|kzt)(?=\s|$)/gi,'$1₸').replace(/([а-яёa-z])(\d+)(?=₸?$)/i,'$1 $2').replace(/[\u00a0\u202f]/g,' ')
 const match=s.match(/^(\d+(?: \d{3})*(?:[.,]\d{1,2})?)\s*₸?(?:\s+(.+)|$)/)
 const end=match?null:s.match(/^(.+?)\s+(\d+(?: \d{3})*(?:[.,]\d{1,2})?)\s*₸?$/)
 const label=(match?match[2]||'':end?end[1]:s).trim()
 const value=match?match[1]:end?end[2]:''
 if(value&&/(?:^|\s)[+-]?\d+(?:[.,]\d+)?(?:\s|$)/.test(label))return {label:s,value:''}
 return {label,value}
}
function quickKey(s){return String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-яәғқңөұүһі0-9]+/g,' ').trim()}
const quickRules={
 income:[['Зарплата','зарплата|зп|аванс|жалақы|айлық'],['Подработка','подработка|фриланс|қосымша жұмыс'],['Подарок','подарок|сыйлық'],['Проценты','проценты|сыйақы']],
 expense:[['Напитки','сок|энергетик|энергетики|шырын|сусын'],['Сигареты','сигареты|сигарета|темекі|табак'],['Автобус и метро','автобус|метро|onay|оңай|проезд'],['Доставка еды','доставка еды|яндекс еда|wolt|glovo'],['Такси','такси|яндекс|yandex go|indrive'],['Кофе','кофе|капучино|латте|кофехана'],['Фастфуд','шаурма|донер|бургер|пицца|kfc'],['Развлечения','компьютерный клуб|компьютер клубы|компы|киберклуб'],['Продукты','продукты|magnum|магнум|хлеб|молоко|нан|сүт|азық түлік'],['Аптека','аптека|дәріхана|лекарства'],['Бензин','бензин|азс|заправка'],['Кафе','кафе|обед|түскі ас'],['Кино','кино|кинотеатр'],['Мобильная связь','beeline|tele2|activ'],['Аренда','аренда|пәтерақы']]
}
function quickMatches(kind,label,list,translate=x=>x){
 const key=quickKey(label)
 if(!key)return []
 return list.filter(c=>[c,translate(c),...(quickRules[kind]?.find(r=>r[0]===c)?.[1]||'').split('|')].some(v=>quickKey(v).includes(key)))
}
function suggestQuick(kind,label,history,list=[],translate=x=>x){
 const key=quickKey(label)
 if(!key)return ''
 const known=history.find(r=>r.kind===kind&&r.category&&quickKey(r.product||(!r.items?.length?r.note:''))===key)
 if(known)return known.category
 const exact=list.find(c=>quickKey(c)===key||quickKey(translate(c))===key)
 if(exact)return exact
 return quickRules[kind]?.find(([,words])=>words.split('|').some(w=>(' '+key+' ').includes(' '+w+' ')))?.[0]||''
}

function Editor({history,cardIds,previous,close,save,initial,accounts,motion}){ const {ink,muted,blue,green,red,paper,soft,surface,divider,field,radius,gradient,dark}=usePalette();

  const [kind,setKind]=useState(initial.kind)
  const [src,setSrc]=useState(initial.src),[dst,setDst]=useState(initial.dst)
  const [parts,setParts]=useState(initial.items||[]),[product,setProduct]=useState('')
  const [value,setValue]=useState(initial.existing&&!initial.items?.length?(initial.amount/100).toFixed(2):''),[note,setNote]=useState(initial.note||'')
  const subtotal=parts.reduce((n,p)=>n+p.amount,0)
  function item(){
    const amount=parseAmount(value)
    if(!category)throw Error('Выберите категорию расхода')
    return {amount,category,product:product.trim()}
  }
  function stage(){
    try{setParts([...parts,item()]);setProduct('');setValue('');setCategory('');setError('')}
    catch(e){setError(e.message)}
  }
  const [day,setDay]=useState(initial.day||today),[category,setCategory]=useState(initial.existing?(initial.items?.length?'':initial.category):initial.deposit&&initial.kind==='income'?'Проценты':'')
  const [error,setError]=useState('')
  const options=accounts.map((a,i)=>[i,a])
  function submit(){
    try {
      const items=kind==='expense'?(parts.length&&!value.trim()&&!product.trim()&&!category?parts:[...parts,item()]):null
      const amount=items?items.reduce((n,p)=>n+p.amount,0):parseAmount(value)
      if(initial.existing&&initial.amount!==amount)throw Error('Сумма товаров должна совпадать с оплатой')
      const date=new Date(day+'T12:00:00Z')
      if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==day||day>today()) throw Error('Укажите существующую дату не позднее сегодняшней')

      save({existing:initial.existing,id:initial.id,items,kind,src,dst:kind==='transfer'?dst:initial.payout!=null&&src!==initial.payout?initial.payout:null,amount,day,category:items?(items.length===1?items[0].category:"Разные покупки"):category||categories[kind]?.[0]||kinds[kind],note:note.trim()})
    } catch(e){setError(e.message)}
  }
  const [fast,F]=useState(!!initial.fast),[raw,R]=useState(''),[manual,M]=useState(false)
  const [search,findCategory]=useState('')
  const allFor=k=>[...new Set([...categories[k],...history.filter(r=>r.kind===k).map(r=>r.category).filter(Boolean)])]
  function readQuick(text,k=kind){
    findCategory('')
    const {value:v,label}=splitQuick(text)
    R(text);setValue(v);setKind(k);setError('')
    setProduct(k==='expense'?label:'');setNote(k==='income'?label:'')
    if(!manual||k!==kind||!text.trim()){
      M(false);setCategory(suggestQuick(k,label,history,allFor(k),tr)||(k==='expense'&&v?'Без категории':''))
    }
  }
  if(fast){
    let n=0
    try{n=parseAmount(value)}catch{}
    const pick=c=>{M(true);setCategory(c);findCategory('')}
    const all=allFor(kind)
    const matches=quickMatches(kind,search||splitQuick(raw).label,all,tr)
    const rest=all.filter(c=>!matches.includes(c))
    return <Modal visible animationType={motion?"slide":"none"} onRequestClose={close}>
     <SafeAreaView style={{flex:1,backgroundColor:paper}}>
      <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
       <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:13}}>
        <View style={line}><T b size={21}>Быстрый ввод</T><Button label="Закрыть" onPress={close}/></View>
        <Choices items={[['expense','Расход'],['income','Доход']]} value={kind} onChange={k=>readQuick(raw,k)}/>
        <TextInput autoFocus accessibilityLabel={tr('Укажите сумму и название')} style={field} value={raw} onChangeText={t=>readQuick(t)} maxLength={90} placeholder={tr("Например, кофе 950")} placeholderTextColor={muted}/>
        <View style={{backgroundColor:soft,borderRadius:20,padding:15,gap:5}}>
         <T b size={n?26:15} c={n?(kind==='expense'?red:green):muted}>{n?(kind==='expense'?'−':'+')+money(n):'Укажите сумму и название'}</T>
         <T b>{accounts[src]}</T>
         <T b c={blue}>{category||'Выберите категорию'}</T>
         {!!splitQuick(raw).label&&<T raw>{splitQuick(raw).label}</T>}
        </View>
        {!!matches.length&&<Choices items={matches.slice(0,5).map(c=>[c,c])} value={category} onChange={pick}/>}
        <Button active label="Сохранить" disabled={!n||!category} onPress={submit}/>
        {!!error&&<T c={red}>{error}</T>}
        <ScrollView horizontal keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:6}}>
         <Choices items={options.filter(([i])=>cardIds.includes(i))} value={src} onChange={i=>{setSrc(i);if(i===dst)setDst(src)}}/>
        </ScrollView>
        {!!category&&!manual&&<T size={13} c={muted}>Подсказка по названию и истории</T>}
        <T b>Все категории</T>
        <TextInput style={field} value={search} onChangeText={findCategory} placeholder={tr('Поиск категории')} placeholderTextColor={muted} clearButtonMode="while-editing"/>
        {!!search.trim()&&!matches.length&&<T c={muted}>Категория не найдена</T>}
        <Choices items={(search.trim()?matches:[...matches,...rest]).map(c=>[c,c])} value={category} onChange={pick}/>
        <Button label="Полная форма" onPress={()=>F(false)}/>
       </ScrollView>
      </KeyboardAvoidingView>
     </SafeAreaView>
    </Modal>
  }
  return <Modal visible animationType={motion?"slide":"none"} onRequestClose={close}>
    <SafeAreaView style={{flex:1,backgroundColor:paper}}>
      <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:14}}>
<Rise motion={motion} key={kind}><View style={line}><T size={22} b>{kinds[kind]}</T><Button label="Закрыть" onPress={close}/></View>
          {initial.payout==null&&!initial.existing&&!parts.length&&<Choices items={Object.entries(kinds)} value={kind} onChange={k=>{setKind(k);setCategory('');setError('')}}/>}
          {kind==='expense'&&<>
           {initial.existing&&<T b>Оплата: {money(initial.amount)}</T>}
           {parts.map((p,i)=><View key={i} style={line}><View style={{flex:1}}>{!!p.product&&<T raw b>{p.product}</T>}<T>{p.category}</T></View><T b>{money(p.amount)}</T><Button label="Убрать" onPress={()=>setParts(parts.filter((_,j)=>j!==i))}/></View>)}
           {!!parts.length&&<T b>В чеке: {money(subtotal)}</T>}
           <T b>Цена товара или сумма покупки</T>
          </>}
          {kind==='opening'&&<T c={muted}>Добавит начальную сумму к балансу счёта один раз. В доходы она не входит.</T>}
<LinearGradient colors={kind==='expense'?['#B51654','#DC4331']:kind==='income'?['#006255','#008867']:gradient} start={{x:0,y:0}} end={{x:1,y:1}} style={{borderRadius:20,padding:16,gap:6}}><T b c="white">{accounts[src]}{kind==='transfer'?' → '+accounts[dst]:''}</T><TextInput accessibilityLabel={tr("Сумма в тенге")} style={[{color:'white',paddingVertical:8,fontSize:32,fontWeight:'700'}]} placeholder={tr("0,00 ₸")} placeholderTextColor="#FFFFFFCA" keyboardType="decimal-pad" value={value} onChangeText={setValue}/></LinearGradient></Rise>
{!initial.existing&&<><T b>{initial.payout!=null?'Куда поступили проценты':kind==='transfer'?'Откуда':'Счёт'}</T>
          <Choices items={initial.payout!=null?options.filter(([i])=>initial.targets.includes(i)):options} value={src} onChange={i=>{setSrc(i);if(i===dst)setDst(src)}}/></>}
          {kind==='transfer'&&<><T b>Куда</T><Choices items={options.filter(([i])=>i!==src)} value={dst} onChange={setDst}/></>}
          {kind==='expense'&&<TextInput style={field} value={product} onChangeText={setProduct} maxLength={90} placeholder={tr("Что купили? Например, сигареты")} placeholderTextColor={muted}/>} 
          {kind==='expense'?<ExpensePicker value={category} select={setCategory} previous={previous}/>:initial.payout!=null?<T b>Проценты</T>:categories[kind]&&<><T b>Категория</T><Choices items={categories[kind].map(a=>[a,a])} value={category||categories[kind][0]} onChange={setCategory}/></>}
          {kind==='expense'&&<><Button label="+ Ещё товар" onPress={stage}/><T size={13} c={muted}>Укажите сумму каждой позиции. Последний товар добавится при сохранении.</T></>}
          {!initial.existing&&<><T b>Дата · ГГГГ-ММ-ДД</T><TextInput style={field} value={day} onChangeText={setDay} maxLength={10}/></>}
          <TextInput style={field} placeholder={tr("Комментарий")} placeholderTextColor={muted} value={note} onChangeText={setNote} maxLength={100}/>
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
// Keep stored account indices intact, including legacy backups.
function currentBank(name){return name==='Jusan'?'Alatau City Bank':name}
const banks={
 'Карта':['#8C56FF','#4221AB'],'Kaspi Gold':['#B49868','#F4DA99','#BD9D69'],'Freedom Bank':['#175941','#10291F','#081713'],
 'Halyk':['#12895C','#005641'],'Forte':['#AB2265','#431455'],'БЦК':['#13745E','#052939'],'Alatau City Bank':['#D64418','#8C1946'],
 'Bereke Bank':['#008057','#045849','#063338'],
 'Наличные':['#3A5279','#17243F'],'Депозит':['#975010','#46244D'],'Брокер':['#295CD9','#182055']}
function Panel({children,style}){ const {ink,muted,blue,green,red,paper,soft,surface,divider,field,radius,gradient,dark}=usePalette();
 return <View style={[{padding:16,borderRadius:radius,backgroundColor:dark?'#FFFFFF12':surface,gap:13,elevation:dark?0:2,shadowColor:'#3C207D',shadowOffset:{width:0,height:4},shadowRadius:14,shadowOpacity:.08},style]}>{children}</View>}
function Tap({children,onPress,style,label}){return <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={({pressed})=>[style,pressed&&{opacity:.68}]}>{children}</Pressable>}
function Icon({icon:Glyph,color,bg,size=42}){ const {ink,muted,blue,green,red,paper,soft,surface,divider,field,radius,gradient,dark}=usePalette();
 return <View style={{height:size,width:size,borderRadius:size*.35,backgroundColor:bg??soft,alignItems:'center',justifyContent:'center'}}><Glyph color={color??blue} size={21} strokeWidth={2.2}/></View>}
function Amount({n,color='white'}){return <Text adjustsFontSizeToFit numberOfLines={1} style={{fontSize:32,fontWeight:'800',color,letterSpacing:-.8}}>{money(n)}</Text>}
function Artwork({bank}){
 const gold=bank==='Kaspi Gold', halyk=bank==='Halyk', freedom=bank==='Freedom Bank'
 const bull='6,87 32,74 52,42 99,25 120,4 151,23 167,48 195,39 177,61 151,58 139,81 114,76 131,55 103,46 80,70 68,108 48,110 56,72 25,99 34,77'
 return <Svg width="100%" height="100%" viewBox="0 0 330 200" preserveAspectRatio="xMidYMid slice" style={{position:'absolute'}}>
 {gold?<G transform="translate(172 87)">
 <Circle r="73" fill="#F6D790" stroke="#EED497"/>
 <Path fill="#A07B43" d="M-44 36 Q-45 -12 -26 -29 Q-34 -47 -18 -54 Q-6 -55 -14 -36 Q-3 -14 8 -16 Q17 -29 21 -20 Q24 -13 19 -10 Q26 -7 36 -24 Q49 -26 37 -6 L25 6 L32 35 L17 45 L11 14 Q5 10 2 17 L1 55 L-14 54 L-16 13 Q-27 9 -26 26 L-29 52 Z"/>
 </G>:halyk?<G>{Array.from({length:19},(_,i)=>Array.from({length:24},(_,j)=>Math.abs(i-9)+Math.abs(j-12)*.65<10&&<Circle key={i+'-'+j} cx={48+j*7} cy={12+i*7} r={1.35} fill="#99FFD1" opacity={.45}/>))}</G>:
 freedom?<G transform="translate(114 13)" stroke="#56DF92" strokeWidth=".8">
 <Polygon points={bull} fill="#0D543B"/>
 <Path fill="none" d="M32 74L80 70 52 42 103 46 99 25 151 23 131 55 120 4 103 46 151 23 151 58 131 55 139 81M99 25L80 70 56 72 52 42 68 108M167 48L151 58 195 39M48 110L80 70"/>
 </G>:bank==='Forte'?<Path fill="#FF82C8" opacity=".38" d="M90 0L320 200H180L60 0M260 0L125 200H250L330 0"/>:
 bank==='БЦК'?<Path d="M200 -25L330 105 200 235M125 -25L255 105 125 235" strokeWidth="30" fill="none" stroke="#4FFCCC" opacity=".34"/>:
 Array.from({length:12},(_,i)=><Circle key={i} cx={bank==='Alatau City Bank'?225:330} cy={bank==='Alatau City Bank'?93:bank==='Bereke Bank'?185:0} r={12+i*11} fill="none" stroke="white" opacity=".25"/>)}
 <Rect x="20" y="62" width="43" height="32" rx="6" fill={gold?'#FFF0BD':'#D9DFE5'} stroke="#787771"/>
 <Path d="M20 72H33L36 69V62M20 83H33L36 87V94M63 72H50L47 69V62M63 83H50L47 87V94M33 72V83M50 72V83" fill="none" stroke="#968867"/>
 </Svg>
}
function Card({name,n,width,onPress,bank=name}){
 if(name==='Наличные')return <Tap onPress={onPress} label={name+' '+money(n)} style={{width}}>
 <LinearGradient colors={['#0D9876','#06574F','#063339']} start={{x:0,y:0}} end={{x:1,y:1}} style={{width:'100%',minHeight:178,aspectRatio:1.65,borderRadius:20,overflow:'hidden',justifyContent:'space-between',padding:19}}>
 {[0,1,2,3,4,5].map(i=><View key={i} style={{position:'absolute',right:-58+i*7,top:16+i*3,width:172,height:93,borderRadius:14,borderWidth:2,borderColor:'#A1FFCE55',transform:[{rotate:(-36+i*5)+'deg'}]}}/>)}
 <View style={{...line,justifyContent:'flex-start'}}><Coins color="#BCFFE0" size={26}/><T b c="white" size={18}>Наличные</T></View>
 <View style={{gap:4}}><T c="#C6FFEA" size={13}>В кошельке</T><Amount n={n}/></View>
 </LinearGradient></Tap>
 const gold=bank==='Kaspi Gold', fg=gold?'#38250D':'white'
 return <Tap onPress={onPress} style={{width}} label={name+' '+money(n)}>
 <LinearGradient colors={banks[bank]||banks['Карта']} start={{x:0,y:0}} end={{x:1,y:1}} style={{borderRadius:20,overflow:'hidden',width:'100%',minHeight:178,aspectRatio:1.65,justifyContent:'space-between'}}>
 <Artwork bank={bank}/>
 <View style={{...line,padding:17}}><Wifi size={23} color={fg} style={{transform:[{rotate:'90deg'}]}}/>
 <T b c={fg} size={18}>{bank==='Halyk'?'Halyk Bonus':name}</T></View>
 <LinearGradient colors={['transparent','#140E22DC']} style={{padding:16,paddingTop:28}}>
 <T size={12} c="white">Остаток на карте</T>
 <View style={line}><View style={{flex:1}}><Amount n={n}/></View>
 <View style={{flexDirection:'row'}}><View style={{width:29,height:29,borderRadius:15,backgroundColor:'#FA2338'}}/><View style={{width:29,height:29,borderRadius:15,marginLeft:-11,backgroundColor:'#FFAD15',opacity:.91}}/></View></View>
 </LinearGradient></LinearGradient></Tap>
}
function Rise({motion,children}){
 const v=useRef(new Animated.Value(motion?0:1)).current
 useEffect(()=>{
  if(!motion){v.setValue(1);return}
  const a=Animated.spring(v,{toValue:1,friction:8,tension:95,useNativeDriver:true})
  a.start();return ()=>a.stop()
 },[motion])
 return <Animated.View style={{gap:12,opacity:v.interpolate({inputRange:[0,1],outputRange:[.4,1],extrapolate:'clamp'}),transform:[{translateY:v.interpolate({inputRange:[0,1],outputRange:[26,0]})},{scale:v.interpolate({inputRange:[0,1],outputRange:[.94,1]})}]}}>{children}</Animated.View>
}
function Deck({prefs,cardIds,activeCard,accounts,balance,width,update,motion,scroll}){
 const {blue,soft,muted}=usePalette()
 const [expanded,set]=useState(false)
 const v=useRef(new Animated.Value(0)).current,y=useRef(0)
 const rest=cardIds.filter(i=>i!==activeCard)
 useEffect(()=>{
  const toValue=expanded?1:0
  if(!motion){v.setValue(toValue);return}
  const a=Animated.timing(v,{toValue,duration:expanded?980:720,easing:Easing.inOut(Easing.cubic),useNativeDriver:false})
  a.start();return ()=>a.stop()
 },[motion,expanded])
 function choose(i){
  if(i!==activeCard&&!update({activeCard:i}))return
  set(i===activeCard&&!expanded)
  scroll.current?.scrollTo({y:y.current,animated:motion})
 }
 const pending=useRef(null)
 useEffect(()=>()=>clearTimeout(pending.current?.timer),[])
 // iOS Universal Links from each bank; Freedom uses its registered SuperApp scheme.
 const iosBankLinks={
   'Freedom Bank':'bankffinlink://',
   'Kaspi Gold':bankSites['Kaspi Gold'],
   'Halyk':'https://halyk.go.link/dzXxN',
   'БЦК':'https://bcc-kz.onelink.me/DHqP/4a2103hk',
   'Forte':'https://forteapp.onelink.me/clGL/lqvuyxon',
   'Alatau City Bank':'https://app.alataucitybank.kz/sFFz/?pid=fallback',
   'Bereke Bank':'bbank://banking.berekebank.kz'
 }
 function launch(bank){
   const iosWeb=Platform.OS==='web'&&(/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))
   const url=(Platform.OS==='ios'||iosWeb)?iosBankLinks[bank]:bankSites[bank]
   if(!url)return
   const failed=()=>Alert.alert(tr('Не удалось открыть банк'),bank)
   if(iosWeb){try{window.location.assign(url)}catch{failed()}return}
   return Linking.openURL(url).catch(()=>{
     if(Platform.OS==='ios'&&bank==='Bereke Bank')return Linking.openURL('https://berekebank.onelink.me/lyyx/storelink').catch(failed)
     failed()
   })
 }
 function tap(i){
  clearTimeout(pending.current?.timer)
  const url=bankSites[accounts[i]]
  if(!url){pending.current=null;choose(i);return}
  if(pending.current?.id===i){
   pending.current=null
   launch(accounts[i])
   return
  }
  pending.current={id:i,timer:setTimeout(()=>{pending.current=null;choose(i)},300)}
 }
 const card=i=><Card name={accounts[i]} n={balance(i)} width={width} onPress={()=>tap(i)}/>
 return <View onLayout={e=>{y.current=e.nativeEvent.layout.y}}>
  <Tap style={{...line,paddingBottom:10}} onPress={()=>choose(activeCard)}>
   <T b style={{flex:1}}>{accounts[activeCard]}</T><T b c={blue}>{expanded?'Свернуть ↑':'Все карты и наличные ↓'}</T>
  </Tap>
  <Animated.View style={{transform:[{translateY:v.interpolate({inputRange:[0,.35,1],outputRange:[0,-6,0]})},{scale:v.interpolate({inputRange:[0,.38,1],outputRange:[1,.972,1]})}]}}>
   {card(activeCard)}
   {bankSites[accounts[activeCard]]&&<T size={12} c={muted}>{tr(Platform.OS==='ios'?'Двойное нажатие · открыть приложение банка':'Двойное нажатие · приложение или сайт банка')}</T>}
   {motion&&<View pointerEvents="none" style={{position:'absolute',inset:0,overflow:'hidden',borderRadius:24}}><Animated.View style={{width:width*.42,height:'100%',transform:[{translateX:v.interpolate({inputRange:[0,1],outputRange:[-width*.6,width*1.2]})},{skewX:'-18deg'}]}}><LinearGradient colors={['#ffffff00','#ffffff39','#ffffff00']} start={{x:0,y:0}} end={{x:1,y:0}} style={{flex:1}}/></Animated.View></View>}
  </Animated.View>
  {rest.slice(0,2).map((i,j)=><Animated.View key={i} style={{opacity:v.interpolate({inputRange:[0,.2,1],outputRange:[1,0,0]}),height:v.interpolate({inputRange:[0,1],outputRange:[7,0]}),marginHorizontal:12+j*12,borderBottomLeftRadius:14,borderBottomRightRadius:14,backgroundColor:i===1?'#0A9879':(banks[accounts[i]]||banks['Карта'])[0]}}/>)}
  <Animated.View pointerEvents={expanded?'auto':'none'} accessibilityElementsHidden={!expanded} importantForAccessibility={expanded?'auto':'no-hide-descendants'} style={{overflow:'hidden',height:v.interpolate({inputRange:[0,1],outputRange:[0,rest.length*(Math.max(178,width/1.65)+12)]})}}>
   {rest.map((i,j)=>{
    const tween=(start,end)=>v.interpolate({inputRange:[.54*j/rest.length,1],outputRange:[start,end],extrapolate:'clamp'})
    return <Animated.View key={i} style={{paddingTop:12,opacity:tween(.1,1),transform:[{translateY:tween(-64,0)},{scale:tween(.9,1)},{rotate:tween(j%2?'2deg':'-2deg','0deg')}]}}>{card(i)}</Animated.View>
   })}
  </Animated.View>
  {!expanded&&activeCard!==1&&<Tap style={{...line,marginTop:10,backgroundColor:soft,padding:12,borderRadius:16}} onPress={()=>choose(1)}><Coins color={blue} size={21}/><T b style={{flex:1}}>Наличные</T><T b>{money(balance(1))}</T><ChevronRight color={blue} size={16}/></Tap>}
  <T size={13} c={muted} style={{marginTop:10}}>{expanded?'Нажмите на нужный счёт':'Для новых операций выбран счёт «'+accounts[activeCard]+'»'}</T>
 </View>
}
function Budget({prefs,update,data,month,motion,rows,scroll}){
 const {field,muted,red,green,blue}=usePalette()
 const key='limits:'+month
 const limits=prefs[key]||[]
 const total=prefs[month]||0
 const [cat,setCat]=useState(null),[amount,setAmount]=useState(''),[note,setNote]=useState('')
 function edit(category){
  const item=limits.find(l=>l.category===category)
  setCat(category)
  const n=category===null?0:category?item?.amount:total
  setAmount(n?(n/100).toFixed(2).replace('.',','):'')
  setNote(item?.note||'')
 }
 function write(n){
  const next=limits.filter(l=>l.category!==cat)
  if(n&&(cat||note.trim()))next.push({category:cat,amount:n,note:note.trim()})
  if(update({[key]:next,...(cat?{}:{[month]:n})}))edit(null)
 }
 const items=[...(total?[{category:'',amount:total,note:limits.find(l=>!l.category)?.note}]:[]),...limits.filter(l=>l.category)]
 return <>
 <Panel><T b size={19}>Лимиты на месяц</T><T c={muted}>Общий лимит учитывает все расходы. Лимиты категорий входят в него. Переводы между счетами не учитываются.</T>
 <Choices items={[[null,'По категории'],['','Все расходы']]} value={cat===''?'':null} onChange={edit}/>
 {cat!==''&&<ExpensePicker previous={[...new Set([...rows.filter(r=>r.kind==='expense').map(r=>r.category),...limits.map(l=>l.category).filter(Boolean)])]} value={cat} select={edit}/>}
 {cat!==null&&<Rise motion={motion} key={cat}>
 <T b>{cat||'Все расходы'} · {month}</T>
 <TextInput style={field} placeholderTextColor={muted} accessibilityLabel={tr("Сумма лимита")} placeholder={tr("Лимит в ₸")} keyboardType="decimal-pad" value={amount} onChangeText={setAmount}/>
 <TextInput style={field} placeholderTextColor={muted} placeholder={tr("На что? Например, обеды на работе")} maxLength={90} value={note} onChangeText={setNote}/>
 <T c={muted} size={13}>Заметка поясняет цель. Считаются все траты {cat?'в категории «'+cat+'»':'за месяц'}.</T>
 <Button active label={items.some(l=>l.category===cat)?'Обновить лимит':'Сохранить лимит'} onPress={()=>{try{write(parseAmount(amount))}catch(e){notify(e.message)}}}/>
 {items.some(l=>l.category===cat)&&<Button label="Удалить лимит" onPress={()=>notify('Удалить лимит?',cat||'Все расходы',[{text:'Отмена',style:'cancel'},{text:'Удалить',style:'destructive',onPress:()=>write(0)}])}/>}
 </Rise>}</Panel>
 {items.map(l=>{
 const used=l.category?(data.groups.find(([k])=>k===l.category)?.[1]||0):data.expense
 const left=l.amount-used
 return <Panel key={l.category}><View style={line}><T b size={18} style={{flex:1}}>{l.category||'Все расходы'}</T><Button label="Изменить" onPress={()=>{edit(l.category);scroll.current?.scrollTo({y:0,animated:motion})}}/></View>
 {!!l.note&&<T c={muted}>{l.note}</T>}
 <T b c={left<0?red:green} size={19}>{left<0?'Превышение ':'Осталось '}{money(Math.abs(left))}</T>
 <Progress motion={motion} value={used/l.amount} color={blue}/><T>Потрачено {money(used)} из {money(l.amount)}</T></Panel>
 })}
 </>
}
function depositInput(value){
 return String(value??'0').replace(/[ \u00a0\u202f]/g,'').replace(/^0+(?=\d)/,'')
}
function depositLabel(value){
 const [whole,part]=depositInput(value).split(/[.,]/)
 return whole.replace(/\B(?=(\d{3})+(?!\d))/g,'\u00a0')+(part?','+part:'')
}
function dailyPlan({start,months,monthly,rate,compound,rows,account,date,asOf,overrides={}}){
 if(!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(monthly)||monthly<0||
    !Number.isInteger(months)||months<1||months>120||!Number.isInteger(rate)||rate<0||rate>10000)
   throw Error('Проверьте суммы, срок от 1 до 120 месяцев и ставку от 0 до 100%')
 const changes=new Map(), first=asOf.slice(0,7)+'-01'
 let principal=start, paid='', interest=0, opened=date
 for(const r of rows){
   if(r.kind==='income'&&r.category==='Проценты'&&(r.src===account||r.dst===account)&&r.day>=first&&r.day<=asOf&&r.day>paid)paid=r.day
   const delta=r.src===account?(['opening','income','up'].includes(r.kind)?r.amount:-r.amount):
      r.kind==='transfer'&&r.dst===account?r.amount:0
   if(!delta)continue
   if(r.day<opened)opened=r.day
   if(r.day<first)continue
   principal-=delta
   changes.set(r.day,(changes.get(r.day)||0)+delta)

 }
 const [y,m]=first.split('-').map(Number)
 return Array.from({length:months},(_,i)=>{
   const last=new Date(Date.UTC(y,m+i,0)), year=last.getUTCFullYear()
   const period=last.toISOString().slice(0,7)
   const days=new Date(Date.UTC(year,1,29)).getUTCMonth()===1?366:365
   let sum=0,accrued=0
   const rounded=()=>Math.round(sum*rate/(days*10000))
   for(let d=1;d<=last.getUTCDate();d++){
     const day=period+'-'+String(d).padStart(2,'0')
     principal+=changes.get(day)||0
     if(day>=opened&&day>=paid)sum+=Math.max(0,principal)
     if(day===asOf)accrued=rounded()
   }
   const custom=overrides[period]||{}, cutoff=paid.startsWith(period)?paid:''
   const top=custom.top??monthly, earned=custom.cutoff===cutoff?(custom.earned??rounded()):rounded()
   if(![top,earned].every(v=>Number.isSafeInteger(v)&&v>=0))throw Error('Проверьте суммы прогноза')
   interest+=earned
   principal+=top+(compound?earned:0)
   const total=principal+(compound?0:interest)
   if(!Number.isSafeInteger(total))throw Error('Слишком большая сумма')
   return {period,top,cutoff,earned,interest,total,accrued,paid}
 })
}
function Deposit({p,commit,balance,cancel,allowInitial,motion,rows=[],account}){ const {ink,muted,blue,green,red,paper,soft,surface,divider,field,radius,gradient,dark}=usePalette();

 const [initial,I]=useState('0'),[date,F]=useState(p?.date||today()),[goal,G]=useState(depositInput(p?.goal))
 let seed=0,target=0
 const optional=x=>/^0+([.,]00?)?$/.test(x)?0:parseAmount(x)
 const [editing,E]=useState(!p), [details,D]=useState(false)
 const [name,N]=useState(p?.name||''),[rate,R]=useState(p?.rate||''),[months,M]=useState(p?.months||'12'),[monthly,A]=useState(depositInput(p?.monthly)),[compound,C]=useState(p?.compound??true)
 let plan=[],error=''
 try{
 if(allowInitial)seed=optional(initial)
 target=optional(goal)
 const d=new Date(date+'T00:00:00Z')
 if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date||date>today())throw Error('Проверьте дату открытия')
 balance+=seed
 if(!/^\d{1,3}([.,]\d{1,2})?$/.test(rate))throw Error('Укажите годовую ставку, например 14,5%')
 if(!/^\d{1,3}$/.test(months))throw Error('Укажите срок в месяцах')
 plan=dailyPlan({overrides:p?.overrides,rows,account,date,asOf:today(),start:balance,months:Number(months),rate:Math.round(Number(rate.replace(',','.'))*100),monthly:/^0+([.,]00?)?$/.test(monthly)?0:parseAmount(monthly),compound})
 }catch(e){error=e.message}
 const end=plan[plan.length-1]

 const [draft,setDraft]=useState(null)
 const payouts=rows.filter(r=>r.kind==='income'&&r.category==='Проценты'&&(r.src===account||r.dst===account)&&r.day<=today())
 const sumRows=list=>list.reduce((s,r)=>s+r.amount,0)
 const thisMonth=r=>r.day.startsWith(today().slice(0,7))
 const actual=sumRows(payouts.filter(thisMonth))
 function changePlan(x,reset){
   try{
     const overrides={...p.overrides}
     delete overrides[x.period]
     if(!reset){
       const item={cutoff:x.cutoff}
       if(draft.top.trim())item.top=optional(draft.top.trim())
       if(draft.earned.trim())item.earned=optional(draft.earned.trim())
       if(item.top!=null||item.earned!=null)overrides[x.period]=item
     }
     dailyPlan({overrides,rows,account,date,asOf:today(),start:balance,months:+months,rate:Math.round(Number(rate.replace(',','.'))*100),monthly:optional(monthly),compound})
     if(commit({...p,overrides},0))setDraft(null)
   }catch(e){notify(e.message)}
 }
 return <Panel>
 <T b size={20}>{editing?'Условия депозита':name}</T>
 {editing?<>{[['Банк и название',name,N,'Kaspi Депозит'],['Номинальная ставка, % годовых',rate,R,'Например, 14,5'],['Срок прогноза, месяцев',months,M,'12'],['Пополнение в конце месяца, ₸',monthly,v=>A(depositInput(v)),'0']].map(([label,v,set,h],i)=><View key={label} style={{gap:5}}><T b size={14}>{label}</T><TextInput style={{...field,backgroundColor:paper}} placeholder={tr(h)} placeholderTextColor={muted} value={v} onChangeText={set} maxLength={i?15:40} keyboardType={i?'decimal-pad':'default'}/></View>)}
 {allowInitial&&<><T b>Уже на депозите, ₸</T><TextInput style={field} value={initial} onChangeText={v=>I(depositInput(v))} keyboardType="decimal-pad"/><T c={muted} size={13}>Укажите остаток до начала учёта. Для перевода с карты оставьте 0 и нажмите «Пополнить» после сохранения.</T></>}
 <T b>Дата открытия · ГГГГ-ММ-ДД</T><TextInput style={field} value={date} onChangeText={F}/>
 <T b>Цель, ₸ · 0 без цели</T><TextInput style={field} value={goal} onChangeText={v=>G(depositInput(v))} keyboardType="decimal-pad"/>
 <View style={line}><T style={{flex:1}}>Добавлять проценты к вкладу каждый месяц</T><Switch value={compound} onValueChange={C}/></View>
 <Button active label="Сохранить условия" onPress={()=>{if(!name.trim()||error)return notify(!name.trim()?'Укажите название':error);if(commit({...p,name:name.trim(),rate,months,monthly,compound,date,goal},seed)){I("0");N(name.trim());E(false)}}}/>
 {p&&<Button label="Отменить" onPress={()=>{N(p.name);R(p.rate);M(p.months);A(depositInput(p.monthly));C(p.compound);F(p.date||today());G(depositInput(p.goal));I("0");E(false)}}/>}
 {cancel&&<Button label="Отмена" onPress={cancel}/>}
 </>:<>
 <T b c={blue} size={19}>{rate}% годовых · {months} мес.</T>
 {!!p.date&&<T c={muted}>Открыт {date}</T>}
 {target>0&&<><T b>Цель {money(target)} · {Math.floor(balance/target*100)}%</T><Progress motion={motion} value={Math.min(1,balance/target)}/></>}
 <T>В конце месяца по {depositLabel(monthly)} ₸</T>
 <T>{compound?'Ежемесячная капитализация':'Выплата процентов отдельно'}</T>
 <Button label="Изменить условия" onPress={()=>{setDraft(null);E(true)}}/>
 </>}
 {p&&<View style={{backgroundColor:soft,borderRadius:16,padding:12,gap:8}}>
 <T b>Фактически за этот месяц</T>
 <View style={line}><T>Пополнения</T><T b>{money(sumRows(rows.filter(r=>thisMonth(r)&&r.day<=today()&&r.kind==='transfer'&&r.dst===account)))}</T></View>
 <View style={line}><T>Выплачено процентов</T><T b c={green}>{money(actual)}</T></View>
 <T c={muted} size={13}>Выплаты за всё время</T>
 <T b>{money(sumRows(payouts))}</T>
 {payouts.slice(0,3).map(r=><View key={r.id} style={line}><T size={13}>{r.day} · {r.src===account?'На депозит':'На карту'}</T><T b c={green}>+{money(r.amount)}</T></View>)}
 <T size={13} c={muted}>Запишите выплату один раз, когда банк зачислит деньги. Прогноз не меняет баланс.</T>
 </View>}
 {end?<><T b>Проценты за текущий месяц</T>
 <View style={line}><T>По сегодня включительно</T><T b c={green}>{money(plan[0].accrued)}</T></View>
 <View style={line}><T>Ожидается ещё</T><T b>{money(plan[0].earned)}</T></View>
 {!!plan[0].paid&&<T size={13} c={muted}>{tr('После выплаты считаем с')} {plan[0].paid}</T>}
 <LinearGradient colors={gradient} style={{borderRadius:17,padding:15,gap:9}}>
 <T c="white">Прогноз с процентами за {months} мес.</T><Amount n={end.total}/>
 <Progress motion={motion} value={end.total?balance/end.total:0} color="#40C996"/>
 <T c="white">Сейчас  {money(balance)}</T>
 <T c="white">Пополнения  {money(end.total-balance-end.interest)}</T>
 <T b c="#84FADA">Проценты  +{money(end.interest)}</T></LinearGradient>
 <Button label={details?'Свернуть график':'График по месяцам'} onPress={()=>D(!details)}/>
 {details&&plan.map(x=>{
 const custom=p?.overrides?.[x.period],manual=custom?.top!=null||custom?.cutoff===x.cutoff&&custom?.earned!=null
 const input=v=>v==null?'':String(v/100).replace('.',',')
 return <View key={x.period} style={{...divider,gap:8,paddingVertical:10}}>
 <View style={line}><T b>{x.period}</T><T b>{money(x.total)}</T></View>
 <View style={line}><T>Ещё пополнить</T><T>{money(x.top)}</T></View>
 <View style={line}><T>Ожидаемые проценты</T><T c={green}>+{money(x.earned)}</T></View>
 {manual&&<T size={12} c={blue}>Ручной прогноз</T>}
 {!editing&&(draft?.period===x.period?<><T c={muted} size={13}>Пустое поле — расчёт по условиям. Введите 0, если взноса или выплаты не будет.</T>
 {[['top','Ещё пополнить, ₸',x.top],['earned','Ожидаемые проценты, ₸',x.earned]].map(([key,label,n])=><View key={key}><T>{label}</T><TextInput style={field} keyboardType="decimal-pad" maxLength={15} placeholder={money(n)} placeholderTextColor={muted} value={draft[key]} onChangeText={v=>setDraft({...draft,[key]:v})}/></View>)}
 <Button active label="Сохранить прогноз" onPress={()=>changePlan(x,false)}/>
 {manual&&<Button label="Вернуть расчёт по условиям" onPress={()=>changePlan(x,true)}/>}
 <Button label="Отмена" onPress={()=>setDraft(null)}/></>:<Button label="Изменить прогноз" onPress={()=>setDraft({period:x.period,top:input(custom?.top),earned:input(custom?.cutoff===x.cutoff?custom.earned:null)})}/>)}
 </View>})}
 </>:<T c={muted}>{error}</T>}
 <T size={13} c={muted}>Оценка по остатку на конец дня, 365 или 366 дней в году. Первый месяц — текущий. Плановые взносы в конце месяца. Записанные проценты закрывают дни до даты выплаты. Баланс меняют только операции.</T>
 </Panel>
}








function Progress({value,motion,color}){ const {ink,muted,blue,green,red,paper,soft,surface,divider,field,radius,gradient,dark}=usePalette();

 const a=useRef(new Animated.Value(motion?0:1)).current
 useEffect(()=>{if(!motion){a.setValue(1);return}const anim=Animated.timing(a,{toValue:1,duration:450,useNativeDriver:false});anim.start();return ()=>anim.stop()},[motion])
 return <View style={{height:10,backgroundColor:soft,borderRadius:9,overflow:'hidden'}}><Animated.View style={{height:10,borderRadius:9,backgroundColor:value>1?red:(color??blue),width:a.interpolate({inputRange:[0,1],outputRange:['0%',Math.max(0,Math.min(100,value*100))+'%']})}}/></View>
}
function Breakdown({data}){ const {ink,muted,blue,green,red,paper,soft,surface,divider,field,radius,gradient,dark}=usePalette();

 let offset=0
 return <Panel><T b size={18}>Расходы по категориям</T>
 {!data.expense?<T c={muted}>За этот период расходов пока нет.</T>:<>
 <View style={{alignItems:'center',justifyContent:'center'}}>
 <Svg width={162} height={162} viewBox="0 0 162 162">{data.groups.map(([k,v],i)=>{
 const part=v/data.expense*402.124, start=offset;offset+=part
 return <Circle key={k} cx={81} cy={81} r={64} fill="none" stroke={colors[i%colors.length]} strokeWidth={19} strokeDasharray={[part,403]} strokeDashoffset={-start} transform="rotate(-90 81 81)"/>
 })}</Svg>
 <View style={{position:'absolute',alignItems:'center',width:102}}><T size={12} c={muted}>Потрачено</T><Text adjustsFontSizeToFit numberOfLines={1} style={{fontSize:16,fontWeight:'bold',color:ink}}>{money(data.expense)}</Text></View></View>
 {data.groups.map(([k,v],i)=><View key={k} style={line}><View style={{width:10,height:10,borderRadius:5,backgroundColor:colors[i%colors.length]}}/><T style={{flex:1}}>{k}</T><T c={muted} size={12}>{(100*v/data.expense).toFixed(1)}%</T><T b size={14}>{money(v)}</T></View>)}
 </>}</Panel>
}

function Organizer({id,prefs,update,month,motion,accounts,cardIds,activeCard,db,read,setRows,setPrefs,ids}){
 const {field,muted,green,red,blue}=usePalette()
 const goal=id===10,debt=id===11,plan=id===12,bill=id===13
 const key=plan?'plans'+month:'list'+id,items=prefs[key]||[]
 const [dir,D]=useState(0),[name,N]=useState(''),[amount,A]=useState(''),[extra,E]=useState(''),[idx,I]=useState(-1)
 const [group,G]=useState('Дом'),[cat,C]=useState('Коммунальные услуги')
 const [pick,P]=useState(null),[sum,S]=useState(''),[src,F]=useState(activeCard),busy=useRef(false)
 const day=today(),now=day.slice(0,7)
 const visible=items.map((r,i)=>({r,i})).filter(({r})=>!debt||Number(r.direction||0)===dir)
 const total=visible.reduce((a,{r})=>a+(goal?port.goalSum(r):r.paid?.[bill?now:'done']?0:r.n),0)
 function input(title,value,set,numeric=true){return <View style={{gap:5}}><T b>{title}</T><TextInput style={field} accessibilityLabel={tr(title)} placeholderTextColor={muted} placeholder={tr(title)} keyboardType={numeric?'decimal-pad':'default'} value={value} onChangeText={set}/></View>}
 function reset(){N('');A('');E('');I(-1);P(null)}
 function submit(){
 try{
 if(!name.trim())throw Error('Заполните название')
 if(bill&&!/^([1-9]|[12]\d|3[01])$/.test(extra))throw Error('Введите день от 1 до 31')
 const n=goal&&!amount.trim()?0:parseAmount(amount)
 const r={...items[idx],name:name.trim(),n,direction:dir,extra:goal?(extra.trim()&&!/^0([.,]0+)?$/.test(extra)?parseAmount(extra):0):extra}
 if(goal&&port.goalSum(r)<0)throw Error('Проверьте сумму')
 if(bill||plan)r.category=cat
 if(bill)r.start=r.start||now
 const list=items.slice();list[idx<0?items.length:idx]=r
 if(update({[key]:list}))reset()
 }catch(e){notify(e.message)}
 }
 function choose(i,action,period='done'){busy.current=false;S('');F(activeCard);P({i,action,period})}
 function pay(r,i){
 if(busy.current)return
 try{
 const {action,period}=pick,amount=goal?parseAmount(sum):r.n
 const kind=goal?(action==='save'?'down':'up'):debt?(dir?'up':'down'):'expense'
 if(kind!=='up'&&report(read(),now,accounts,ids).balances[src]<amount)throw Error('Недостаточно денег на счёте')
 busy.current=true
 let next
 db.withTransactionSync(()=>{
 const category=goal?(action==='save'?'В накопления':'Из накоплений'):debt?'Возврат долга':r.category||'Другое'
 const ref=db.runSync('INSERT INTO entries(day,kind,src,dst,amount,category,note) VALUES (?,?,?,?,?,?,?)',day,kind,src,null,amount,category,r.name).lastInsertRowId
 next={...prefs,[key]:items.map((x,j)=>j===i?port.changeItem(r,action,ref,amount,period):x)}
 db.runSync('INSERT OR REPLACE INTO preferences VALUES(1,?)',JSON.stringify(next))
 })
 setPrefs(next);setRows(read());reset()
 }catch(e){busy.current=false;notify(e.message)}
 }
 return <>
 {debt&&<Choices items={[[0,'Я должен'],[1,'Мне должны']]} value={dir} onChange={v=>{reset();D(v)}}/>}
 <Panel><T b>{goal?'Уже накоплено':debt?'Осталось вернуть':plan?'Разовые траты на месяц':'К оплате в этом месяце'}</T>
 <T size={26} b c={goal||debt&&dir?green:blue}>{money(total)}</T>
 {plan&&<T>{month}</T>}
 <T c={muted}>{goal?'Уже накопленное вводите отдельно от денег на картах. Пополнение уменьшит свободный остаток.':debt?'При возврате выберите карту или наличные. Возврат изменит баланс без записи в доходы или расходы.':plan?'Подарки, поездки и покупки. Сумма попадёт в расходы только после оплаты.':'Укажите день месяца. В коротком месяце платёж переносится на последний день. Отмечайте оплату вручную.'}</T>
 {bill&&Platform.OS==='ios'&&<Button label={prefs.remind?'Отключить напоминания':'Напомнить на следующий день в 09:00'} active={!!prefs.remind} onPress={async()=>{try{
 if(!prefs.remind&&!(await require('expo-notifications').requestPermissionsAsync()).granted)throw Error('Разрешите уведомления в настройках iPhone')
 update({remind:!prefs.remind})
 }catch(e){notify(e.message)}}}/>}
 </Panel>
 {visible.map(({r,i})=>{
 const due=bill?port.cycles(r,day):[],done=bill?!due.length:!!r.paid?.done,saved=port.goalSum(r)
 return <Panel key={i}><T b size={18} raw>{r.name}</T>
 <T c={goal||done?green:blue} b size={21}>{money(goal?saved:r.n)}</T>
 {goal&&!!r.n&&<><Progress motion={motion} value={Math.min(1,saved/r.n)}/><T>{money(r.n)}</T></>}
 {(bill||plan)&&<T c={muted}>{r.category||'Другое'}</T>}
 {bill&&due.map(d=><T key={d} c={d<day?red:blue}>{d<day?'Пропущен платёж':'Срок оплаты'} · {d}</T>)}
 {goal?<Choices items={[['save','Пополнить'],['take','Снять']]} value={pick?.i===i?pick.action:null} onChange={a=>choose(i,a)}/>:done?<T b c={green}>{debt?'Долг возвращён':'Оплачено'}</T>:<Button active label={debt?(dir?'Мне вернули':'Я вернул'):bill?tr('Оплачено')+' · '+due[0]:'Отметить покупку'} onPress={()=>choose(i,'pay',bill?due[0].slice(0,7):'done')}/>}
 {pick?.i===i&&<><T b>{pick.action==='take'||debt&&dir?'Куда зачислить':'Откуда списать'}</T>
 <Choices items={cardIds.map(k=>[k,accounts[k]])} value={src} onChange={F}/>
 {goal&&input('Сумма',sum,S)}
 <Button active label="Подтвердить" onPress={()=>pay(r,i)}/><Button label="Отмена" onPress={()=>P(null)}/></>}
 {(!done||bill)&&<Button label="Изменить" onPress={()=>{P(null);I(i);N(r.name);A(r.n?String(r.n/100):'');E(goal?r.extra?String(r.extra/100):'':String(r.extra||''));C(r.category||'Другое');G(Object.keys(groups).find(k=>groups[k].split('|').includes(r.category))||'Дом')}}/>}
 <Button label="Удалить" onPress={()=>{if(goal&&r.moves?.length&&saved)return notify('Сначала снимите остаток из цели')
 notify('Удалить?', 'Записи в истории сохранятся',[{text:'Отмена',style:'cancel'},{text:'Удалить',onPress:()=>{if(update({[key]:items.filter((_,j)=>j!==i)}))reset()}}])}}/>
 </Panel>})}
 <Panel><T size={18} b>{idx<0?'Добавить':'Изменить'}</T>
 {input(goal?'Цель':debt?'Имя':plan?'Что купить':'Платёж',name,N,false)}
 {goal&&input('Уже накоплено',extra,E)}
 {input(goal?'Сумма цели (необязательно)':debt?'Сумма долга':'Сумма',amount,A)}
 {bill&&input('День месяца',extra,E)}
 {(bill||plan)&&<><T b>Категория</T><Choices items={Object.keys(groups).map(k=>[k,k])} value={group} onChange={k=>{G(k);C(groups[k].split('|')[0])}}/><Choices items={groups[group].split('|').map(k=>[k,k])} value={cat} onChange={C}/></>}
 <Button active label="Сохранить" onPress={submit}/>{idx>=0&&<Button label="Отмена" onPress={reset}/>}</Panel>
 </>
}
function Tracker({id,prefs,update,month,motion}){ const {ink,muted,blue,green,red,paper,soft,surface,divider,field,radius,gradient,dark}=usePalette();

 const key=id===12?'plans'+month:'list'+id
 const items=prefs[key]||[]
 const [name,N]=useState(''),[amount,A]=useState(''),[extra,E]=useState(''),[direction,D]=useState(0)
 const [index,setIndex]=useState(-1)
 const labels={9:['Тикер','Количество акций','Цена за акцию'],10:['Цель','Нужно собрать','Уже накоплено'],11:['Имя','Сумма долга'],12:['Что купить','Сумма'],13:['Платёж','Сумма','День месяца']}[id]
 function add(){
 try{
 if(!name.trim())throw Error('Заполните название')
 if(id===9&&(!/^\d{1,8}([.,]\d{1,8})?$/.test(amount)||!Number(amount.replace(',','.'))))throw Error('Укажите количество акций')
 if(id===13&&!/^([1-9]|[12]\d|3[01])$/.test(extra))throw Error('Введите день от 1 до 31')
 const n=id===9?Math.round(Number(amount.replace(',','.'))*parseAmount(extra)):parseAmount(amount)
 if(!Number.isSafeInteger(n))throw Error('Слишком большая сумма')
 const next=items.slice();next[index<0?items.length:index]={name:name.trim(),n,extra:id===10?(extra.trim()?parseAmount(extra):0):extra,direction,count:amount};if(update({[key]:next})){setIndex(-1);N('');A('');E('')}
 }catch(e){notify(e.message)}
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
 <Button label="Удалить" onPress={()=>notify('Удалить запись?',r.name,[{text:'Отмена',style:'cancel'},{text:'Удалить',onPress:()=>{update({[key]:items.filter((_,j)=>j!==i)});setIndex(-1);N('');A('');E('')}}])}/>
 </View></View>)}
 {id===11&&<Choices items={[[0,'Я должен'],[1,'Мне должны']]} value={direction} onChange={D}/>}
 {labels.map((l,i)=><TextInput key={l} style={{...field,backgroundColor:paper}} placeholder={tr(l)} accessibilityLabel={tr(l)} placeholderTextColor={muted} value={[name,amount,extra][i]} keyboardType={i?'decimal-pad':'default'} onChangeText={[N,A,E][i]}/>)}
 <Button active label={index<0?'Добавить':'Сохранить изменения'} onPress={add}/>
 </Panel>
}

const bankTools=require('./bank')
const bridge=NativeModules.BankBridge
function Bank({visible,db,read,setRows,accounts,ids}){
 const {muted,green,blue,red,field}=usePalette()
 const src=accounts.indexOf('Kaspi Gold')
 const [status,state]=useState(0),[preview,show]=useState(null),[edit,change]=useState(null),[error,warn]=useState(''),[busy,wait]=useState(false)
 const rules=()=>Object.fromEntries(db.getAllSync('SELECT * FROM bank_rules').map(x=>[x.name,x.category]))
 function save(list){
  report([...read(),...list.map(r=>({...r,src}))],today().slice(0,7),accounts,ids)
  for(const r of list){
   const {lastInsertRowId:id}=db.runSync('INSERT INTO entries(day,kind,src,amount,category,note) VALUES(?,?,?,?,?,?)',r.day,r.kind,src,r.amount,r.category,r.note)
   db.runSync('INSERT OR REPLACE INTO bank_log VALUES(?,?)',id,bankTools.merchant(r))
  }
 }
 useEffect(()=>{
  if(!bridge||preview||busy)return
  let live=true,running=false
  async function check(){
   if(!live||running||AppState.currentState!=='active')return
   running=true
   try{
    const s=await bridge.status()
    if(!live)return
    state(s)
    if(s!==3||src<0)return
    const events=JSON.parse(await bridge.pending())
    if(!live||!events.length)return
    const saved=rules()
    db.withTransactionSync(()=>{
     for(const e of events){
      if(!db.runSync('INSERT OR IGNORE INTO bank_seen VALUES(?)',e.key).changes)continue
      const d=new Date(e.time)
      const r=bankTools.parse(e.text,[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-'),saved)
      if(!r)continue
      const [item]=bankTools.reconcile([r],read(),src)
      if(item.match||r.category==='Другое'||!/kaspi gold/i.test(e.text))
       db.runSync('INSERT INTO bank_review VALUES(?,?,?)',e.key,src,JSON.stringify(r))
      else save([r])
     }
    })
    setRows(read())
    await bridge.ack(JSON.stringify(Object.fromEntries(events.map(e=>[e.key,true]))))
   }catch{if(live)warn('Не удалось обработать очередь. Проверьте доступ и историю.')}
   finally{running=false}
  }
  check()
  const timer=setInterval(check,5000),sub=AppState.addEventListener('change',check)
  return ()=>{live=false;clearInterval(timer);sub.remove()}
 },[src,busy,preview,visible])
 if(!visible||!bridge)return null
 async function run(fn){
  wait(true);warn('')
  try{await fn()}catch(e){warn(e.message||'Не удалось выполнить действие')}
  finally{wait(false)}
 }
 const queue=db.getAllSync('SELECT * FROM bank_review WHERE src=?',src)
 const recent=db.getAllSync('SELECT e.*,EXISTS(SELECT 1 FROM receipts WHERE entry=e.id) AS splitReceipt FROM entries e JOIN bank_log l ON l.id=e.id WHERE e.src=? AND l.name IS NOT NULL ORDER BY e.id DESC LIMIT 10',src)
 function commit(){
  if(accounts[preview.src]!=='Kaspi Gold'||src!==preview.src)return warn('Проверьте выбранную карту')
  const fresh=bankTools.reconcile(preview.list,read(),src)
  if(fresh.some((r,i)=>r.match?.id!==preview.list[i].match?.id)){
   show({...preview,list:fresh});warn('История изменилась. Проверьте совпадения ещё раз.');return
  }
  const chosen=preview.list.filter(r=>r.selected)
  run(()=>{
   db.withTransactionSync(()=>{
    save(chosen)
    for(const r of chosen)if(r.learn)learn(r)
    if(preview.key)db.runSync('DELETE FROM bank_review WHERE key=?',preview.key)
   })
   setRows(read());show(null);change(null);notify('Добавлено операций: '+chosen.length)
  })
 }
 function learn(r){db.runSync('INSERT OR REPLACE INTO bank_rules VALUES(?,?)',bankTools.merchant(r),r.category)}
 function row(r,i){
  const patch=data=>show({...preview,list:preview.list.map((x,j)=>i===j?{...x,...data}:x)})
  const select=category=>{
   if(!category)return
   if(preview)patch({category,learn:true})
   else run(()=>{db.withTransactionSync(()=>{db.runSync('UPDATE entries SET category=? WHERE id=?',category,r.id);learn({...r,category})});setRows(read())})
   change(null)
  }
  return <View key={i} style={{gap:6,paddingVertical:8}}>
   <View style={line}><View style={{flex:1}}><T b>{r.note}</T><T size={12} c={muted}>{r.day} · {kinds[r.kind]}</T></View>
   <T b c={r.kind==='income'?green:red}>{money(r.amount)}</T>
   {!!preview&&<Switch value={r.selected} onValueChange={selected=>patch({selected})}/>}</View>
   {!!r.match&&<T c={red}>Возможно, уже есть · {r.match.note||r.match.category}</T>}
   {r.splitReceipt?<T c={muted}>Изменить товары можно в разделе «Расходы»</T>:<Button label={r.category+' · изменить'} onPress={()=>change(edit===i?null:i)}/>}
   {!r.splitReceipt&&edit===i&&<><T c={muted}>Запомним выбор для этого описания.</T>
    {r.kind==='expense'?<ExpensePicker previous={[]} value={r.category} select={select}/>:<Choices items={categories.income.map(k=>[k,k])} value={r.category} onChange={select}/>}</>}
  </View>
 }
 return <Panel>
 <T b size={21}>Kaspi Gold</T>
 <T c={muted}>Android даёт доступ ко всем уведомлениям. SALDORA обрабатывает только Kaspi.kz на устройстве. Покупки и поступления с пометкой Gold и известной категорией добавляются автоматически при открытом приложении. Остальные распознанные операции ждут проверки.</T>
 {!!error&&<T c={red}>{error}</T>}
 {src<0&&<T b>Сначала выберите Kaspi Gold в разделе «Счета».</T>}
 <View style={line}><View style={{flex:1}}><T b>Автоучёт</T><T c={muted}>{status&2?'Доступ Android разрешён':'Нет доступа Android'}</T></View>
 <Switch disabled={busy||(!(status&1)&&src<0)} value={!!(status&1)} onValueChange={v=>run(async()=>{await bridge.toggle(v);state(await bridge.status());if(v&&!(status&2))await bridge.settings()})}/></View>
 <Button label="Доступ к уведомлениям Android" onPress={()=>run(()=>bridge.settings())}/>
 {src>=0&&!preview&&<>
 <Button active disabled={busy} label={busy?'Подождите…':'Сверить выписку PDF'} onPress={()=>run(async()=>{
  const text=await bridge.pick();if(text==null)return
  const {rows,skipped}=bankTools.pdf(text.replace(/(\d{2}\.\d{2}\.\d{4})[ \t]*\r?\n[ \t]*(?=[А-Яа-я])/g,'$1 '),rules())
  if(!rows.length)return warn('Не нашли операций. Выберите текстовую выписку Kaspi Gold на русском языке.')
  change(null);show({src,list:bankTools.reconcile(rows,read(),src),skipped})
 })}/>
 <T size={13} c={muted}>Только выписка своей карты Gold. Переводы и возвраты внесите вручную. Сверьте суммы перед добавлением.</T>
 {!!queue.length&&<><T b>На проверке · {queue.length}</T>
 <Button label="Проверить следующую" onPress={()=>{change(null);show({src,key:queue[0].key,list:bankTools.reconcile([JSON.parse(queue[0].value)],read(),src)})}}/>
</>}
 {!!recent.length&&<T b>Последние из Kaspi</T>}{recent.map(row)}
 </>}
 {preview&&<>
 <T b>{preview.key?'Уведомление':'Выписка'} · выбрано {preview.list.filter(r=>r.selected).length} из {preview.list.length}</T>
 {!!preview.skipped&&<T c={muted}>Пропущено строк с датой: {preview.skipped}</T>}
 {preview.list.map(row)}
 <Button active disabled={busy||!preview.list.some(r=>r.selected)} label="Добавить выбранные" onPress={commit}/>
 <Button label={preview.key?'Пропустить':'Отмена'} onPress={()=>{if(preview.key)db.runSync('DELETE FROM bank_review WHERE key=?',preview.key);show(null);change(null)}}/>
 </>}
 </Panel>
}
class ScreenGuard extends React.Component {
 state={error:null}
 static getDerivedStateFromError(error){return {error}}
 render(){
  if(!this.state.error)return this.props.children
  return <SafeAreaView style={{flex:1,padding:24,justifyContent:'center',gap:16,backgroundColor:'white'}}>
   <Text style={{fontSize:21,color:'#172046'}}>{tr('Не удалось открыть экран')}</Text>
   <Text selectable style={{color:'#663344'}}>{String(this.state.error.message).slice(0,180)}</Text>
   <Pressable onPress={()=>this.setState({error:null})}><Text style={{color:'#3040BD',padding:16}}>{tr('На главную')}</Text></Pressable>
  </SafeAreaView>
 }
}
const port=require('./port')
const bankSites={'Kaspi Gold':'https://kaspi.kz/','Halyk':'https://halykbank.kz/','Freedom Bank':'https://bankffin.kz/','БЦК':'https://www.bcc.kz/','Forte':'https://forte.kz/','Alatau City Bank':'https://alataucitybank.kz/','Bereke Bank':'https://berekebank.kz/ru/'}
async function pickLocal(){
 const result=await require('expo-document-picker').getDocumentAsync({copyToCacheDirectory:true})
 if(result.canceled)return
 const asset=result.assets[0], file=new (require('expo-file-system').File)(asset.uri)
 if(file.size>5000000)throw Error('Выберите файл до 5 МБ')
 return {file,name:asset.name.toLowerCase()}
}
function Backups({db,read,setRows,setPrefs}){
 const {muted}=usePalette()
 async function share(){
  try{
   const {File,Paths}=require('expo-file-system')
   const file=new File(Paths.cache,'SALDORA-'+Date.now()+'.json')
   file.create()
   try{
    file.write(port.backup(db))
    await require('expo-sharing').shareAsync(file.uri,{mimeType:'application/json',UTI:'public.json'})
   }finally{if(file.exists)file.delete()}
  }catch(e){Alert.alert('Ошибка копирования',e.message)}
 }
 async function restore(){
  try{
   const picked=await pickLocal()
   if(!picked)return
   const data=JSON.parse(await picked.file.text())
   port.check(data)
   Alert.alert('Восстановить историю?',data.entries.length+' операций. Настройки будут заменены. Доступно только при пустой истории.',[
    {text:'Отмена',style:'cancel'},{text:'Восстановить',onPress:()=>{
     try{const p=port.restore(db,data);setPrefs(p);setRows(read());Alert.alert('История восстановлена')}
     catch(e){Alert.alert('Не удалось восстановить',e.message)}
    }}])
  }catch(e){Alert.alert('Проверьте файл копии',e.message)}
 }
 return <Panel><T b size={18}>История и резервные копии</T>
 <T c={muted}>Данные сохраняются на устройстве. Перед сменой проекта Expo сохраните копию в «Файлы». В ней есть ваши финансовые данные без пароля.</T>
 <Button active label="Сохранить копию" onPress={share}/><Button label="Восстановить из JSON" onPress={restore}/></Panel>
}
function AccountFiles({db,read,setRows,src,accounts,balance,prefs,update,adjust}){
 const {field,muted,green,red}=usePalette()
 const [mode,set]=useState(''),[value,type]=useState(''),[preview,show]=useState(null)
 const [editing,edit]=useState(-1),[group,setGroup]=useState('Еда'),[day,date]=useState(today())
 const rules=()=>Object.fromEntries(db.getAllSync('SELECT * FROM bank_rules').map(x=>[x.name,x.category]))
 const patch=(i,delta)=>show({...preview,rows:preview.rows.map((r,j)=>i===j?{...r,...delta}:r)})
 const current=prefs.list9||[]
 const total=list=>money(list.reduce((n,r)=>n+r.n,0))
 const stocks=mode==='stocks'
 function change(m){edit(-1);date(today());set(m===mode?'':m);show(null);type('')}
 function review(data){
  if(!data.rows.length||data.rows.length>500)throw Error('Нужно от 1 до 500 распознанных строк. Проверьте формат.')
  const rows=stocks?data.rows.map(r=>({...r,selected:true})):bankTools.reconcile(data.rows,read(),src)
  show({...data,rows})
 }
 async function pick(){
  try{
   const f=await pickLocal()
   if(!f)return
   let rows
   if(f.name.endsWith('.xlsx'))rows=port.spreadsheet(await f.file.bytes())
   else if(f.name.endsWith('.csv'))rows=(await f.file.text()).replace(/^\uFEFF/,'').split(/\r?\n/).map(s=>s.split(';'))
   else throw Error('Выберите XLSX или CSV')
   review(port.table(rows,stocks,rules()))
  }catch(e){Alert.alert('Проверьте выписку',e.message)}
 }
 function apply(){
  try{
   const chosen=preview.rows.filter(r=>r.selected)
   if(stocks){
    if(!update({list9:port.mergeStocks(current,chosen)}))return
   }else{
    db.withTransactionSync(()=>{
     const fresh=bankTools.reconcile(preview.rows,read(),src)
     if(fresh.some((r,i)=>preview.rows[i].selected&&r.match))throw Error('История изменилась. Загрузите выписку ещё раз.')
     report([...read(),...chosen.map(r=>({...r,src}))],today().slice(0,7),accounts)
     for(const r of chosen)if(r.remember&&r.note.trim())db.runSync('INSERT OR REPLACE INTO bank_rules VALUES(?,?)',bankTools.merchant(r),r.category)
     for(const r of chosen)db.runSync('INSERT INTO entries(day,kind,src,amount,category,note) VALUES(?,?,?,?,?,?)',r.day,r.kind,src,r.amount,r.category,r.note)
    })
    setRows(read())
   }
   change(mode);Alert.alert('Сохранено строк: '+chosen.length)
  }catch(e){Alert.alert('Ошибка импорта',e.message)}
 }
 const count=preview?.rows.filter(r=>r.selected).length
 return <Panel><T b size={17}>{accounts[src]} · {money(balance(src))}</T>
 <Button label="Сверить остаток" active={mode==='edit'} onPress={()=>change('edit')}/>
 <Button label="Импорт операций" active={mode==='file'} onPress={()=>change('file')}/>
 {accounts[src]==='Kaspi Gold'&&<Button label="Вставить уведомление Kaspi" active={mode==='notice'} onPress={()=>change('notice')}/>}
 {mode==='notice'&&!preview&&<>
 <T c={muted}>Вставьте одну покупку или пополнение без кодов. Проверьте дату операции.</T>
 <TextInput style={field} value={day} maxLength={10} onChangeText={date} placeholder="ГГГГ-ММ-ДД"/>
 <TextInput multiline style={field} value={value} onChangeText={type} maxLength={500} placeholder="Покупка: 1 250 ₸ Magnum"/>
 <Button active label="Разобрать текст" onPress={()=>{try{review(port.message(value,day,rules()))}catch(e){Alert.alert(e.message)}}}/>
 </>}
 {src===3&&<Button label="Загрузить акции" active={stocks} onPress={()=>change('stocks')}/>}
 {mode==='edit'&&<>
 <T c={muted}>Введите фактический остаток в ₸. Разница попадёт в историю за сегодня отдельно от доходов и расходов.</T>
 <TextInput style={field} keyboardType="decimal-pad" placeholder="0,00" value={value} onChangeText={type}/>
 <Button active label="Проверить разницу" onPress={()=>{
  try{
   const target=/^0+([.,]00?)?$/.test(value.trim())?0:parseAmount(value)
   const diff=target-balance(src)
   if(!diff)return Alert.alert('Остаток совпадает')
   Alert.alert(accounts[src],money(balance(src))+' → '+money(target)+'\nКорректировка '+(diff>0?'+':'−')+money(Math.abs(diff)),[{text:'Отмена',style:'cancel'},{text:'Записать',onPress:()=>{
    try{adjust(src,target);change(mode)}catch(e){Alert.alert(e.message)}
   }}])
  }catch(e){Alert.alert(e.message)}
 }}/></>}
 {(stocks||mode==='file')&&!preview&&<>
 <T c={muted}>{stocks?'Tabys Pro · CSV / XLSX. Тикер, количество, цена за акцию. Только ₸, без пересчёта валют. Совпавшие позиции обновятся без списаний со счёта.':'Дата · Сумма в ₸ · Описание · Категория. Расход со знаком минус. Переводы записывайте отдельно.'}</T>
 <Button label="XLSX (первый лист) или CSV (;)" onPress={pick}/>
 {!stocks&&<><T c={muted}>Или вставьте строки из PDF Kaspi с датой, типом операции и суммой.</T>
 <TextInput multiline style={field} value={value} onChangeText={type} maxLength={100000} placeholder="Текст выписки"/>
 <Button label="Разобрать текст" onPress={()=>{try{review(bankTools.pdf(value.replace(/(\d{2}\.\d{2}\.\d{4})[ \t]*\r?\n[ \t]*(?=[А-Яа-я])/g,'$1 '),rules()))}catch(e){Alert.alert(e.message)}}}/></>}</>}
 {preview&&<>
 <T b>Выбрано {count} · Пропущено {preview.skipped}</T>
 {stocks?<><T b>Стоимость акций</T><T b>{total(current)} → {total(port.mergeStocks(current,preview.rows.filter(r=>r.selected)))}</T><T c={muted}>Снимите отметку, чтобы оставить прежнюю позицию. Деньги на счёте не изменятся.</T></>:<T c={muted}>Нажмите на строку, чтобы изменить выбор. Совпадения с историей исключены.</T>}
 {preview.rows.map((r,i)=><View key={i}><Pressable disabled={!!r.match} onPress={()=>show({...preview,rows:preview.rows.map((v,j)=>j===i?{...v,selected:!v.selected}:v)})} style={{paddingVertical:7}}>
 <T b>{r.match?'Уже есть':r.selected?'✓':'○'} {stocks?r.name+' × '+r.count:r.day+' · '+r.category}</T>
 <T c={stocks?muted:r.kind==='income'?green:red}>{stocks?money(current.find(x=>x.name.toUpperCase()===r.name)?.n??0)+' → '+money(r.n):(r.kind==='income'?'+':'−')+money(r.amount)+' '+r.note}</T></Pressable>
 {!stocks&&r.selected&&<>
 <Button label={editing===i?'Готово':'Изменить категорию'} onPress={()=>{
  setGroup(Object.keys(groups).find(k=>groups[k].split('|').includes(r.category))||'Еда');edit(editing===i?-1:i)
 }}/>
 {editing===i&&<>
 {r.kind==='expense'&&<Choices items={Object.keys(groups).map(k=>[k,k])} value={group} onChange={setGroup}/>}
 <Choices items={(r.kind==='expense'?groups[group].split('|'):categories.income).map(k=>[k,k])} value={r.category} onChange={category=>patch(i,{category})}/>
 {!!r.note.trim()&&!/^(покупка|оплата|платеж|платёж|пополнение|зачисление)$/i.test(r.note)&&<View style={line}><T style={{flex:1}}>Запомнить для этого описания</T><Switch value={!!r.remember} onValueChange={remember=>patch(i,{remember})}/></View>}
 </>}
 </>}
 </View>)}
 <Button active label={'Сохранить · '+count} disabled={!count} onPress={apply}/><Button label="Отмена" onPress={()=>change(mode)}/></>}
 </Panel>
}

function InterestEdit({r,db,read,setRows}){
 const {field}=usePalette()
 const [value,set]=useState(null)
 if(value===null)return <Button label="Исправить проценты" onPress={()=>set(String(r.amount/100))}/>
 return <View><TextInput style={field} keyboardType="decimal-pad" value={value} onChangeText={set}/>
 <Button label="Сохранить" active onPress={()=>{
  try{
   const n=parseAmount(value)
   if(db.runSync("UPDATE entries SET amount=? WHERE id=? AND amount=? AND kind='income' AND category='Проценты'",n,r.id,r.amount).changes!==1)throw Error('Обновите историю')
   setRows(read());set(null)
  }catch(e){Alert.alert(e.message)}
 }}/><Button label="Отмена" onPress={()=>set(null)}/></View>
}
function WalletScreen(){
  const [db]=useState(()=>{
    const conn=openDatabaseSync('wallet.db')
    conn.execSync('CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY,day TEXT,kind TEXT,src INTEGER,dst INTEGER,amount INTEGER,category TEXT,note TEXT)')
    conn.execSync('CREATE TABLE IF NOT EXISTS preferences(id INTEGER PRIMARY KEY,value TEXT)')
    conn.execSync('CREATE TABLE IF NOT EXISTS bank_rules(name TEXT PRIMARY KEY,category TEXT); CREATE TABLE IF NOT EXISTS bank_log(id INTEGER PRIMARY KEY,name TEXT); CREATE TRIGGER IF NOT EXISTS clear_bank AFTER DELETE ON entries BEGIN DELETE FROM bank_log WHERE id=OLD.id; END; CREATE TABLE IF NOT EXISTS bank_seen(key TEXT PRIMARY KEY); CREATE TABLE IF NOT EXISTS bank_review(key TEXT PRIMARY KEY,src INTEGER,value TEXT)')
    conn.execSync('CREATE TABLE IF NOT EXISTS receipts(entry INTEGER PRIMARY KEY,items TEXT); CREATE TRIGGER IF NOT EXISTS clear_receipt AFTER DELETE ON entries BEGIN DELETE FROM receipts WHERE entry=OLD.id; END;')
    return conn
  })
  const [prefs,setPrefs]=useState(()=>JSON.parse(db.getFirstSync('SELECT value FROM preferences WHERE id=1')?.value||'{}'))
  kazakh=prefs.lang==='kk'
  const theme=palette(prefs,useColorScheme()), {ink,muted,blue,green,red,paper,soft,surface,divider,field,radius,gradient,dark}=theme
  const slots=(prefs.slots||prefs.cards||[]).map(currentBank)
  const accounts=[...original,...slots]
  const deposits={2:prefs.deposit,...prefs.deposits}
  const ids=Object.keys(deposits).map(Number)
  for(const id of ids)if(deposits[id])accounts[id]='Вклад · '+deposits[id].name
  const [dep,selectDep]=useState(2),[adding,addDep]=useState(false)
  function commitDeposit(item,seed){
    const id=adding?accounts.length:dep
    if(ids.some(i=>i!==id&&deposits[i]?.name.toLowerCase()===item.name.toLowerCase())){
      notify('Такой вклад уже есть. Допишите название цели к банку.');return false
    }
    const next={...prefs,slots:adding?[...slots,'Вклад · '+item.name]:slots,deposits:{...prefs.deposits,[id]:item}}
    try{
      db.withTransactionSync(()=>{
        db.runSync('INSERT OR REPLACE INTO preferences VALUES(1,?)',JSON.stringify(next))
        if(seed)db.runSync('INSERT INTO entries(day,kind,src,amount,category,note) VALUES(?,?,?,?,?,?)',item.date,'opening',id,seed,'Начальный остаток','')
      })
      setPrefs(next);if(seed)setRows(read());selectDep(id);addDep(false);return true
    }catch{notify('Не удалось сохранить вклад');return false}
  }
  accounts[0]=currentBank(prefs.bank||original[0])
  function update(patch){
    const next={...prefs,...patch}
    try{db.runSync('INSERT OR REPLACE INTO preferences VALUES(1,?)',JSON.stringify(next));setPrefs(next);return true}
    catch{notify('Не удалось сохранить изменения');return false}
  }
  const read=()=>db.getAllSync('SELECT e.*,r.items FROM entries e LEFT JOIN receipts r ON e.id=r.entry ORDER BY e.day DESC,e.id DESC').map(r=>({...r,items:r.items?JSON.parse(r.items):null}))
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
  const [weekly,setWeekly]=useState(true),[offset,setOffset]=useState(0)
  const detailed=rows.flatMap(r=>r.items?.length?r.items.map(item=>({...r,...item})): [r])
  const stats=tab===3?insight(detailed,accounts,ids,today(),month,weekly,offset):null
  const data=stats?.now||report(detailed,month,accounts,ids)
 const fix=prefs.slots?null:relabel(prefs,rows)
  const entries=rows.filter(r=>r.day.startsWith(month))
  function shift(n){
    const d=new Date(year,m-1+n,1)
    const key=d.getFullYear()+'-'+pad(d.getMonth()+1)
    setSelected(key===current?null:key)
  }
  const [clockDay,setClockDay]=useState(today)
  useEffect(()=>{
   const tick=()=>{setClockDay(today());setCurrent(today().slice(0,7))}
   const timer=setInterval(tick,60000),sub=AppState.addEventListener('change',v=>{if(v==='active')tick()})
   return ()=>{clearInterval(timer);sub.remove()}
  },[])
  const missed=(prefs.list13||[]).flatMap(r=>port.cycles(r,clockDay).filter(d=>d<clockDay).map(d=>({r,d})))
  const reminderQueue=useRef(Promise.resolve())
  useEffect(()=>{
   const items=prefs.list13||[]
   if(items.some(x=>!x.start)){update({list13:items.map(x=>({...x,start:x.start||clockDay.slice(0,7)}))});return}
   if(Platform.OS!=='ios'||prefs.remind==null)return
   reminderQueue.current=reminderQueue.current.then(async()=>{
    const n=require('expo-notifications')
    const pending=await n.getAllScheduledNotificationsAsync()
    for(const x of pending)if(x.identifier.startsWith('saldora-bill-'))await n.cancelScheduledNotificationAsync(x.identifier)
    if(!prefs.remind)return
    const dates=new Set(items.flatMap(r=>port.cycles(r,clockDay,12)))
    let count=0
    for(const d of [...dates].sort()){
     const date=new Date(d+'T09:00:00')
     date.setDate(date.getDate()+1)
     if(date.getTime()<=Date.now())continue
     await n.scheduleNotificationAsync({identifier:'saldora-bill-'+d,content:{title:'SALDORA',body:tr('Не отмечена оплата за')+' '+d,sound:'default'},trigger:{type:n.SchedulableTriggerInputTypes.DATE,date}})
     if(++count>=50)break
    }
   }).catch(()=>notify('Не удалось настроить напоминания'))
  },[prefs.list13,prefs.remind,clockDay])
  function adjust(src,target){
   const diff=target-report(read(),today().slice(0,7),accounts,ids).balances[src]
   if(!diff)return
   lock.current=false
   save({kind:diff>0?'up':'down',dst:null,amount:Math.abs(diff),category:'Корректировка',note:'',day:today(),src})
  }
  function save(r){
    if(lock.current)return
    if(r.kind==='opening'&&rows.some(x=>x.kind==='opening'&&x.src===r.src))throw Error('На этом счёте уже есть начальный остаток')
    if(!r.existing)report([...rows,r],r.day.slice(0,7),accounts,ids)
    lock.current=true
    try{
      db.withTransactionSync(()=>{
        const id=r.existing?r.id:db.runSync('INSERT INTO entries(day,kind,src,dst,amount,category,note) VALUES (?,?,?,?,?,?,?)',r.day,r.kind,r.src,r.dst,r.amount,r.category,r.note).lastInsertRowId
        if(r.existing&&db.runSync('UPDATE entries SET category=?,note=? WHERE id=? AND amount=? AND kind=?',r.category,r.note,id,r.amount,'expense').changes!==1)throw Error()
        if(r.items)db.runSync('INSERT OR REPLACE INTO receipts VALUES (?,?)',id,JSON.stringify(r.items))
      })
      setRows(read())
      setSelected(r.day.startsWith(current)?null:r.day.slice(0,7))
      setEdit(null)
    } catch {lock.current=false;throw Error('Не удалось записать операцию на телефон')}
  }
  function open(kind,src=activeCard,dst=src===1?0:1){lock.current=false;setEdit({kind,src,dst,deposit:ids.includes(src)})}
  function remove(r){
    notify('Удалить запись?',r.category+' · '+money(r.amount),[
      {text:'Отмена',style:'cancel'},{text:'Удалить',style:'destructive',onPress:()=>{
        try{const next=port.undo(prefs,r.id);db.withTransactionSync(()=>{db.runSync('DELETE FROM entries WHERE id=?',r.id);db.runSync('INSERT OR REPLACE INTO preferences VALUES(1,?)',JSON.stringify(next))});setPrefs(next);setRows(read())}
        catch{notify('Не удалось удалить запись')}
      }}])
  }

  const [pendingBank,setPendingBank]=useState(null)
  const [cardError,setCardError]=useState('')
  const [reduced,R]=useState(false),[width,W]=useState(320),[showAdd,setShowAdd]=useState(false)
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
  },[tab,month,motion,weekly,offset])
  function go(i){setPendingBank(null);setCardError("");addDep(false);setTab(i);setShowAdd(false);scroll.current?.scrollTo({y:0,animated:false})}
  const walletIds=accounts.map((_,i)=>i).filter(i=>i<=1||(i>=4&&!ids.includes(i)))
  const hiddenWallet=prefs.hiddenWallet||[]
  const cardIds=walletIds.filter(i=>i<=1||!hiddenWallet.includes(i))
  const activeCard=cardIds.includes(prefs.activeCard)?prefs.activeCard:0
  const quickOpen=useRef(null)
  quickOpen.current=()=>{
    if(edit)return
    const src=cardIds.find(i=>accounts[i]==='Kaspi Gold')??activeCard
    lock.current=false
    setEdit(old=>old||{kind:'expense',src,dst:src===1?0:1,fast:true})
  }
  useEffect(()=>{
    if(Platform.OS!=='ios')return
    let live=true,sub,last=''
    const route=url=>{if(live&&url==='saldora://quick/kaspi')quickOpen.current()}
    const link=Linking.addEventListener('url',e=>route(e.url))
    Linking.getInitialURL().then(route).catch(()=>{})
    try{
      const api=require('expo-notifications')
      const receive=response=>{
        const id=response?.notification?.request?.identifier
        if(!live||!id?.startsWith('saldora-quick-')||id===last)return
        last=id
        quickOpen.current()
        api.clearLastNotificationResponseAsync?.().catch(()=>{})
      }
      sub=api.addNotificationResponseReceivedListener(receive)
      api.getLastNotificationResponseAsync().then(receive).catch(()=>{})
    }catch{}
    return ()=>{live=false;link.remove();sub?.remove()}
  },[])
  async function testQuick(){
    try{
      const api=require('expo-notifications')
      if(!(await api.requestPermissionsAsync()).granted)throw Error(tr('Разрешите уведомления в настройках iPhone'))
      await api.scheduleNotificationAsync({identifier:'saldora-quick-'+Date.now(),content:{title:'SALDORA · '+tr('Записать расход?'),body:tr('Нажмите для быстрого ввода'),sound:'default'},trigger:{type:api.SchedulableTriggerInputTypes.TIME_INTERVAL,seconds:8}})
      Alert.alert('SALDORA',tr('Сверните приложение. Через 8 секунд придёт уведомление.'))
    }catch(e){Alert.alert('SALDORA',e.message)}
  }
  const balance=i=>data.balances[i]
  const acct=tab===2?dep:tab===9?3:null
  const kind=tab===5?'income':tab===6?'expense':null
  const [query,setQuery]=useState('')
  const term=tab===6?query.trim().toLowerCase():''
  const hits=term?detailed.filter(r=>r.day.startsWith(month)&&r.kind==='expense'&&[r.product,r.category,tr(r.category),r.note].some(s=>s?.toLowerCase().includes(term))):[]
  const hitIds=new Set(hits.map(r=>r.id))
  const list=entries.filter(r=>tab===1?r.src===activeCard||r.dst===activeCard:acct!==null?r.src===acct||r.dst===acct:!kind||r.kind===kind).filter(r=>!term||hitIds.has(r.id))
  const addCardPanel=<>
   {walletIds.some(i=>i>=4)&&<Panel><T b size={18}>Видимость в кошельке</T>
   <T c={muted}>Скрытые счета сохраняют баланс и историю. Вернуть их можно здесь.</T>
   {walletIds.filter(i=>i>=4).map(i=>{
    const hidden=hiddenWallet.includes(i)
    return <View key={i} style={line}><T b style={{flex:1}}>{accounts[i]}</T>
     <Button label={hidden?'Вернуть':'Скрыть'} onPress={()=>update({hiddenWallet:hidden?hiddenWallet.filter(k=>k!==i):[...hiddenWallet,i],activeCard:activeCard===i?0:activeCard})}/>
    </View>
   })}</Panel>}
   <Panel><T b size={18}>Добавить отдельную карту</T><T c={muted}>Новый счёт начнёт с нуля.</T>
   {Object.keys(banks).slice(1,-3).filter(b=>!accounts.includes(b)).map(b=><View key={b}>
    <Tap style={line} onPress={()=>{setCardError('');setPendingBank(pendingBank===b?null:b)}}><LinearGradient colors={banks[b]} style={{width:57,height:39,borderRadius:9}}/><T b style={{flex:1}}>{b}</T><Plus size={21} color={blue}/></Tap>
    {pendingBank===b&&<View style={{backgroundColor:soft,borderRadius:16,padding:12,gap:10}}>
     <T b>{b} · 0 ₸</T><T>Карта появится в кошельке. Остальные счета и их история сохранятся.</T>
     <Button active label="Добавить карту" onPress={()=>{
      if(update({activeCard:accounts.length,[prefs.slots?"slots":"cards"]:[...slots,b]}))go(1)
      else setCardError('Карта не сохранена. Проверьте свободное место и закройте другие окна SALDORA.')
     }}/>
     {!!cardError&&<T c={red}>{cardError}</T>}
     <Button label="Отмена" onPress={()=>setPendingBank(null)}/>
    </View>}
   </View>)}</Panel></>
  const hero=<LinearGradient colors={gradient} start={{x:0,y:0}} end={{x:1,y:1}} style={{padding:20,borderRadius:radius,overflow:'hidden',gap:7}}>
    {Array.from({length:10},(_,i)=><View key={i} pointerEvents="none" style={{position:'absolute',right:-145+i*10,top:-128+i*5,width:226,height:226,borderRadius:113,borderWidth:1.3,borderColor:'#D7C5FF58'}}/>)}
    <T c="#EFEAFF">{acct!==null?tab===2?'На депозите сейчас':'Свободно у брокера':'Доступно сейчас'}</T>
    <Amount n={acct===null?data.available:balance(acct)}/>
    <T c="#EFEAFF" size={13}>{acct===null?'Карты и наличные':tab===2?'Отдельно от доступных денег':'Без стоимости акций'}</T>
    {acct===null&&<View style={{...line,borderTopWidth:1,borderColor:'#FFFFFF44',marginTop:7,paddingTop:13}}>
    {['Доходы','Расходы'].map((s,i)=><Tap key={s} onPress={()=>go(5+i)} style={{flex:1,gap:4}}><T size={12} c="white">{s} за месяц</T><Text adjustsFontSizeToFit numberOfLines={1} style={{fontWeight:'bold',fontSize:17,color:i?'#FFB7BD':'#71FFCB'}}>{money(i?data.expense:data.income)}</Text></Tap>)}</View>}
  </LinearGradient>
  const flows=<Panel><T b size={18}>Куда ушли деньги</T>
    {['На депозит и брокерский счёт','Вернулось на карты и в наличные'].map((s,i)=><View key={s} style={line}><T style={{flex:1}} c={muted}>{s}</T><T b>{money(i?data.returned:data.saved)}</T></View>)}
    <T c={muted} size={13}>Переводы между своими счетами не входят в расходы.</T></Panel>
  return <Palette.Provider value={theme}><SafeAreaView style={{flex:1,backgroundColor:paper}} edges={['top','left','right']}>
  <StatusBar barStyle={dark?"light-content":"dark-content"}/>
  <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,maxWidth:660,width:'100%',alignSelf:'center'}}>
  <Animated.View onLayout={e=>W(e.nativeEvent.layout.width)} style={{gap:16,opacity:anim.interpolate({inputRange:[0,1],outputRange:[.45,1]}),transform:[{translateY:anim.interpolate({inputRange:[0,1],outputRange:[12,0]})}]}}>
  <View style={line}>
   {tab>4?<Tap label="Назад" onPress={()=>go(4)}><Icon icon={ChevronLeft} bg={soft}/></Tap>:<View style={{width:39,height:39,backgroundColor:blue,borderRadius:14,alignItems:'center',justifyContent:'center'}}><T size={24} c="white" b>S</T></View>}
   <T b size={tab?22:19} style={{flex:1,letterSpacing:tab?0:2}}>{tab?pages[tab][0]:'SALDORA'}</T>
   <Tap label="Настройки" onPress={()=>go(14)}><Icon icon={Settings} bg={soft}/></Tap>
  </View>
  {tab===3&&<Choices items={[[true,'Неделя'],[false,'Месяц']]} value={weekly} onChange={setWeekly}/>}
  {tab===3&&weekly&&<View style={line}><Button label="‹" onPress={()=>setOffset(offset-1)}/><T b>{offset===0?'Эта неделя':offset===-1?'Прошлая неделя':'Неделя'}</T><Button label="›" disabled={!offset} onPress={()=>setOffset(offset+1)}/></View>}
  {!(tab===3&&weekly)&&[0,1,2,3,5,6,7,8,9,12].includes(tab)&&<View style={line}>
  <Tap label="Предыдущий месяц" onPress={()=>shift(-1)}><Icon icon={ChevronLeft}/></Tap><T b size={17}>{months[m-1]} {year}</T>
  <Pressable disabled={month>=current} accessibilityLabel={tr("Следующий месяц")} onPress={()=>shift(1)}><Icon icon={ChevronRight} color={month>=current?'#B6AFCE':blue}/></Pressable></View>}
  {tab===2&&<Panel><View style={line}><T b size={18}>Все вклады</T><Button label="+ Вклад" active onPress={()=>addDep(true)}/></View>
  <Amount n={ids.reduce((s,i)=>s+balance(i),0)} color={ink}/>
  {ids.map(i=><Tap key={i} onPress={()=>{selectDep(i);addDep(false)}} style={{...line,padding:12,borderRadius:14,backgroundColor:i===dep&&!adding?soft:'transparent'}}>
  <View style={{flex:1,gap:4}}><T b c={i===dep&&!adding?blue:ink}>{deposits[i]?.name||'Депозит'}</T>
  <T size={12} c={muted}>{deposits[i]?deposits[i].rate+'%  ·  '+depositLabel(deposits[i].monthly)+' ₸/мес.':'Настроить условия'}</T></View><T b>{money(balance(i))}</T></Tap>)}</Panel>}
  {tab===2&&adding&&<Deposit key="new" commit={commitDeposit} balance={0} cancel={()=>addDep(false)} allowInitial motion={motion}/>}
  {(tab===0||(acct!==null&&!adding))&&hero}
  {tab===0&&<>
  {missed.length>0&&<Pressable onPress={()=>go(13)}><Panel><T b c={red}>Пропущен платёж</T>{missed.slice(0,3).map(({r,d},i)=><T raw key={i}>{d} · {r.name} · {money(r.n)}</T>)}<T c={blue}>Регулярные платежи</T></Panel></Pressable>}
  <Pressable onPress={()=>go(10)}><Panel>
   <View style={line}><T b>Накопления</T>{prefs.list10?.length?<T b size={19} c={green}>{money(prefs.list10.reduce((a,r)=>a+port.goalSum(r),0))} ›</T>:<T b c={blue}>Создать цель</T>}</View>
   {(prefs.list10||[]).slice(0,2).map((r,i)=>{
    const sum=port.goalSum(r),p=r.n?Math.max(0,sum/r.n):0
    return <View key={i} style={{gap:6}}><View style={line}><View style={{flex:1}}><T raw b>{r.name}</T></View><T b c={green}>{Math.floor(p*100)}%</T></View>
     <Progress motion={motion} value={Math.min(1,p)} color={green}/><T c={muted} size={13}>{money(sum)} / {money(r.n)}</T></View>
   })}
  </Panel></Pressable>
  <Button active label="Быстрый ввод" onPress={()=>{lock.current=false;setEdit({kind:'expense',src:activeCard,dst:activeCard===1?0:1,fast:true})}}/>
  <View style={line}>{[...pages.slice(5,7),['Перевод',ArrowRightLeft],pages[7]].map(([s,G],i)=><Tap key={s} style={{alignItems:'center',gap:6,flex:1}} onPress={()=>i===3?go(7):open(['income','expense','transfer'][i])}><Icon icon={G} size={49} color={[green,red,'white',blue][i]} bg={[soft,soft,dark?'#414056':blue,soft][i]}/><T b size={12}>{['Доход','Расход','Перевод','История'][i]}</T></Tap>)}</View>
  {!rows.length&&<Button label="Внести начальный остаток" onPress={()=>open('opening')}/>}
  </>}
  {(tab===0||tab===1)&&<>
  <View style={line}><T b size={19}>Кошелёк</T><Button label={tab?(showAdd?'Закрыть':'Карты и счета'):'Все счета ›'} onPress={()=>tab?(setPendingBank(null),setCardError(""),setShowAdd(!showAdd)):go(1)}/></View>
 {fix&&<Button active label="Оставить одну Kaspi Gold с историей" onPress={()=>{const patch=relabel(prefs,read());if(patch)update(patch)}}/>}
  {tab===1&&showAdd&&addCardPanel}
  <Deck key={tab+'-'+activeCard} {...{prefs,cardIds,activeCard,accounts,balance,width,update,motion,scroll}}/>

  {tab===1&&<><Button label={'Перевести со счёта «'+accounts[activeCard]+'»'} active onPress={()=>open('transfer')}/>
  <Panel>{[...ids,3].map(i=><Tap key={i} style={line} onPress={()=>i===3?go(9):(selectDep(i),go(2))}><Icon icon={[null,Coins,Landmark,ChartNoAxesCombined][i]||Landmark}/><T style={{flex:1}}>{accounts[i]}</T><T b>{money(balance(i))}</T><ChevronRight color={blue} size={16}/></Tap>)}</Panel>
<Button label="Внести начальный остаток" onPress={()=>open('opening')}/></>}
  </>}

  {acct!==null&&!adding&&<><View style={line}><Button wide active label="Пополнить" onPress={()=>open('transfer',activeCard,acct)}/><Button wide label="Вывести" onPress={()=>open('transfer',acct,activeCard)}/></View>
  {tab===2&&<><Button label="Записать проценты" onPress={()=>{lock.current=false;setEdit({kind:'income',deposit:true,src:dep,dst:1,payout:dep,targets:[dep,...cardIds.filter(i=>i!==1)]})}}/><Deposit rows={rows} account={dep} key={dep} p={deposits[dep]} commit={commitDeposit} allowInitial={!deposits[dep]&&!rows.some(r=>r.src===dep||r.dst===dep)} balance={balance(dep)} motion={motion}/></>}</>}
  {tab===4&&<Panel>{pages.slice(5).map(([s,G,h],i)=><Tap key={s} style={{...line,paddingVertical:4}} onPress={()=>go(i+5)}><Icon icon={G} color={i===0?green:i===1?red:blue}/><View style={{flex:1,gap:3}}><T b size={16}>{s}</T><T size={13} c={muted}>{h}</T></View><ChevronRight size={19} color={blue}/></Tap>)}</Panel>}
  {tab===3&&<Panel><T c={muted}>{stats.from} — {stats.to}</T><T b size={18}>Доходы минус расходы</T><Amount color={data.income>=data.expense?green:red} n={data.income-data.expense}/>
  {['Доходы','Расходы'].map((s,i)=><View key={s} style={{gap:8}}><View style={line}><T>{s}</T><T b c={i?red:green}>{money(i?data.expense:data.income)}</T></View>
  <Progress motion={motion} color={i?red:green} value={(i?data.expense:data.income)/Math.max(1,data.expense,data.income)}/></View>)}
  <T b>{weekly?'Расходы по дням':'Расходы по неделям, с 1-го числа'}</T>
  <View style={{...line,alignItems:'flex-end'}}>{stats.bars.map((n,i)=><View key={i} accessible accessibilityLabel={money(n)} style={{flex:1,alignItems:'center',gap:6}}>
  <View style={{height:Math.max(3,96*n/Math.max(...stats.bars,1)),width:'80%',backgroundColor:n?blue:soft,borderRadius:7}}/>
  <T size={12} c={muted}>{weekly?['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]:1+i*7}</T></View>)}</View>
  <T c={muted}>Сравнение с {stats.prev} — {stats.until}</T>
  {['income','expense'].map((k,i)=>{
    const delta=data[k]-stats.before[k]
    return <View key={k} style={line}><T>{i?'Расходы':'Доходы'}</T>
    {stats.before[k]&&data[k]?<T b c={!delta?muted:(i?delta<0:delta>0)?green:red}>{delta>0?'+':''}{money(delta)}</T>:<T c={muted}>Мало данных</T>}</View>
  })}
  </Panel>}
  {tab===3&&<Panel><T b size={19}>Как сэкономить</T>
  {!data.expense?<T>За период нет расходов. Добавьте покупки для анализа.</T>:<>
  <T>В среднем за день уходило {money(Math.round(data.expense/stats.days))}. Самая крупная статья — {data.groups[0][0]}.</T>
  {stats.flexible.length?stats.flexible.slice(0,2).map(([k,v])=>{
   const cut=Math.round(v/10)
   return <View key={k} style={{gap:6,padding:14,borderRadius:16,backgroundColor:soft}}>
   <T b>{k} · {money(v)}</T><T>Попробуйте лимит {money(v-cut)} на следующие {stats.days} дн.</T>
   <T c={green} b>Можно оставить {money(cut)} при сокращении на 10%</T></View>
  }):<T>Пока нет трат на кафе, такси или досуг. Проверьте разбивку ниже и выберите необязательные покупки.</T>}
  {data.expense>data.income&&<T c={red}>Записанные расходы выше поступлений на {money(data.expense-data.income)}. Проверьте, все ли доходы внесены.</T>}
  </>}</Panel>}
  {tab===8&&<Budget key={month} {...{prefs,update,data,month,motion,rows:detailed,scroll}}/>}



  {[10,11,12,13].includes(tab)&&<Organizer key={tab+'-'+month} id={tab} {...{prefs,update,month,motion,accounts,cardIds,activeCard,db,read,setRows,setPrefs,ids}}/>}
  {tab===9&&<Tracker key={tab+'-'+month} id={tab} {...{prefs,update,month,motion}}/>}
  {tab===9&&!!prefs.desktopTrades?.length&&<Panel><T b>Сделки с компьютера</T>{prefs.desktopTrades.map((r,i)=><T raw key={i}>{r}</T>)}</Panel>}
  <Bank visible={tab===14} {...{db,read,setRows,accounts,ids}}/>
  {tab===14&&<>{Platform.OS==='ios'&&<Button active label="Проверить уведомление" onPress={testQuick}/>}<Backups {...{db,setPrefs,setRows,read}}/>
  <Panel><T b>Язык / Тіл</T><Choices items={[['ru','Русский'],['kk','Қазақша']]} value={prefs.lang||'ru'} onChange={lang=>update({lang})}/></Panel>
   <Studio prefs={prefs} update={update}/>
   <Panel><View style={line}><T b>Анимация</T><Switch disabled={reduced} value={motion} onValueChange={v=>update({motion:v})}/></View>
   {reduced&&<T>Движение отключено в системе.</T>}</Panel>
   <Panel><T size={18} b>Оформление первой карты</T><T c={muted}>Выберите банк для счёта «{accounts[0]}». Остаток и операции сохранятся. Подключения к банку нет.</T>
   <Card width="100%" name={accounts[0]} n={balance(0)} onPress={()=>go(1)}/>
   <Choices items={Object.keys(banks).slice(0,-3).filter(b=>!slots.includes(b)).map(b=>[b,b])} value={accounts[0]} onChange={bank=>update({bank})}/></Panel>
{addCardPanel}

  </>}
  {kind&&<Panel><T>{pages[tab][0]} за месяц</T><Amount n={data[kind]} color={kind==='income'?green:red}/><Button active label={kind==='income'?'Добавить доход':'Добавить расход'} onPress={()=>open(kind)}/></Panel>}
  {[0,3].includes(tab)&&flows}
  {[0,3,6,8].includes(tab)&&<Breakdown data={data}/>}
  {!adding&&[1,2,9].includes(tab)&&<AccountFiles key={acct??activeCard} {...{db,read,setRows,src:acct??activeCard,accounts,balance,prefs,update,adjust}}/>}
  {!adding&&[0,1,2,5,6,7,9].includes(tab)&&<Panel>
  <View style={line}><T size={18} b style={{flex:1}}>{tab===1?accounts[activeCard]+' · за месяц':tab?'Операции за месяц':'Последние операции'}</T>{!tab&&<Button label="Все ›" onPress={()=>go(7)}/>}</View>
  {tab===6&&<><TextInput style={field} placeholder={tr("Найти товар или категорию")} placeholderTextColor={muted} value={query} onChangeText={setQuery} clearButtonMode="while-editing"/>{!!term&&<T b>По поиску: {money(hits.reduce((s,r)=>s+r.amount,0))}</T>}</>}
  {!list.length&&<T c={muted}>{term?'Ничего не найдено':'За месяц записей пока нет.'}</T>}
  {(tab?list:list.slice(0,5)).map(r=><View key={r.id} style={{...line,...divider,flexWrap:'wrap'}}>
    <View style={{flexGrow:1,flexBasis:120,gap:4}}><T b>{r.category}</T><T size={13} c={muted}>{r.day.slice(8)}.{pad(m)} · {r.kind==='income'&&r.dst!=null?accounts[r.dst]+' → ':''}{accounts[r.src]}{r.kind==='transfer'?' → '+accounts[r.dst]:''}</T>
    {r.items?.map((p,i)=>(!!p.product||r.items.length>1)&&<View key={i}>{!!p.product&&<T raw b>{p.product}</T>}{r.items.length>1&&<T size={13}>{p.category} · {money(p.amount)}</T>}</View>)}
    {!!r.note&&<T raw c={muted}>{r.note}</T>}</View>
    <View style={{alignItems:'flex-end'}}><T b c={r.kind==='income'?green:r.kind==='expense'?red:ink}>{tab===1&&r.kind==='transfer'?(r.src===activeCard?'−':'+'):['income','up'].includes(r.kind)?'+':['expense','down'].includes(r.kind)?'−':''}{money(r.amount)}</T>
    {r.kind==='income'&&r.category==='Проценты'&&<InterestEdit {...{r,db,read,setRows}}/>}
    {tab===6&&r.kind==='expense'&&<Button label="Состав чека" onPress={()=>{lock.current=false;setEdit({...r,existing:true})}}/>}
    {tab===7&&<Button label="Удалить" onPress={()=>remove(r)}/>}</View>
  </View>)}</Panel>}
  </Animated.View></ScrollView>
  <SafeAreaView edges={['bottom']} style={{backgroundColor:dark?'#20202D':'white',borderTopLeftRadius:24,borderTopRightRadius:24}}>
  <View style={{...line,gap:0,paddingVertical:8}}>
  {pages.slice(0,5).map(([s,G],i)=>{const active=i===Math.min(tab,4);return <Tap key={s} onPress={()=>go(i)} style={{flex:1,alignItems:'center',gap:4}}><Icon size={36} icon={G} bg={active?blue:'transparent'} color={active?(dark?'#101020':'white'):muted}/><T size={11} b c={active?blue:muted}>{s}</T></Tap>})}
  </View></SafeAreaView>
  {edit&&<Editor history={detailed} cardIds={cardIds} previous={detailed.filter(r=>r.kind==='expense').map(r=>r.category)} accounts={accounts} motion={motion} initial={edit} close={()=>setEdit(null)} save={save}/>}
  </SafeAreaView></Palette.Provider>
}
export default function App(){return <SafeAreaProvider><ScreenGuard><WalletScreen/></ScreenGuard></SafeAreaProvider>}

let kazakh=false
const kk={
 'Все категории':'Барлық санаттар','Поиск категории':'Санатты іздеу','Категория не найдена':'Санат табылмады','Выберите категорию':'Санатты таңдаңыз',
 'Проверить уведомление':'Хабарландыруды тексеру','Записать расход?':'Шығысты жазасыз ба?','Нажмите для быстрого ввода':'Жылдам енгізу үшін басыңыз','Сверните приложение. Через 8 секунд придёт уведомление.':'Қолданбаны кішірейтіңіз. 8 секундтан кейін хабарландыру келеді.',
 'Быстрый ввод':'Жылдам енгізу','Например, кофе 950':'Мысалы, кофе 950','Полная форма':'Толық нысан','Укажите сумму и название':'Сома мен атауды енгізіңіз','Подсказка по названию и истории':'Атау мен тарих бойынша ұсыныс',
 'Сумма цели (необязательно)':'Мақсат сомасы (міндетті емес)','Осталось вернуть':'Қалған қарыз','Разовые траты на месяц':'Айлық бір реттік шығындар','К оплате в этом месяце':'Осы айда төлеу керек','Снять':'Шешу','Я вернул':'Қайтардым','Мне вернули':'Маған қайтарды','Оплачено':'Төленді','Долг возвращён':'Қарыз қайтарылды','Отметить покупку':'Сатып алуды белгілеу','Откуда списать':'Қай шоттан алу керек','Куда зачислить':'Қай шотқа аудару керек','Пропущен платёж':'Төлем мерзімі өтті','Срок оплаты':'Төлеу мерзімі','Не отмечена оплата за':'Төлем белгіленбеді','Напомнить на следующий день в 09:00':'Келесі күні 09:00-де еске салу','Отключить напоминания':'Еске салуды өшіру','В накопления':'Жинаққа','Из накоплений':'Жинақтан','Возврат долга':'Қарыз қайтару',
 'Уже накопленное вводите отдельно от денег на картах. Пополнение уменьшит свободный остаток.':'Жинақты картадағы ақшадан бөлек енгізіңіз. Толтырғанда қолжетімді қалдық азаяды.','При возврате выберите карту или наличные. Возврат изменит баланс без записи в доходы или расходы.':'Қайтарғанда картаны немесе қолма-қол ақшаны таңдаңыз. Қалдық өзгереді, кіріс пен шығыс өзгермейді.','Подарки, поездки и покупки. Сумма попадёт в расходы только после оплаты.':'Сыйлықтар, сапарлар мен заттар. Сома төлемнен кейін ғана шығысқа қосылады.','Укажите день месяца. В коротком месяце платёж переносится на последний день. Отмечайте оплату вручную.':'Ай күнін таңдаңыз. Қысқа айда төлем соңғы күнге ауысады. Төлемді қолмен белгілеңіз.',
 "Вставить уведомление Kaspi":"Kaspi хабарламасын қою",
 "Вставьте одну покупку или пополнение без кодов. Проверьте дату операции.":"Бір сатып алу немесе толықтыру мәтінін кодсыз қойыңыз. Операция күнін тексеріңіз.",
 "Запомнить для этого описания":"Осы сипаттама үшін есте сақтау",
 "Изменить категорию":"Санатты өзгерту",
 "Снимите отметку, чтобы оставить прежнюю позицию. Деньги на счёте не изменятся.":"Бұрынғы позицияны қалдыру үшін белгіні алып тастаңыз. Шоттағы ақша өзгермейді.",
 'Куда поступили проценты':'Пайыз қайда түсті','Фактически за этот месяц':'Осы айдағы нақты сома','Выплачено процентов':'Төленген пайыз','Выплаты за всё время':'Барлық төлемдер','На депозит':'Депозитке','На карту':'Картаға','Ожидается ещё':'Тағы күтіледі','Ещё пополнить':'Қосымша салым','Ожидаемые проценты':'Күтілетін пайыз','Ручной прогноз':'Қолмен түзетілген болжам','Ещё пополнить, ₸':'Қосымша салым, ₸','Ожидаемые проценты, ₸':'Күтілетін пайыз, ₸','Сохранить прогноз':'Болжамды сақтау','Вернуть расчёт по условиям':'Шарт бойынша есептеуге оралу','Изменить прогноз':'Болжамды өзгерту','Пустое поле — расчёт по условиям. Введите 0, если взноса или выплаты не будет.':'Бос өріс шарт бойынша есептеледі. Салым немесе төлем болмаса, 0 енгізіңіз.','Запишите выплату один раз, когда банк зачислит деньги. Прогноз не меняет баланс.':'Банк ақша аударғанда төлемді бір рет енгізіңіз. Болжам қалдықты өзгертпейді.','Проверьте, установлен ли Freedom SuperApp на iPhone.':'iPhone құрылғысында Freedom SuperApp орнатылғанын тексеріңіз.','Двойное нажатие · открыть приложение банка':'Екі рет басу · банк қолданбасын ашу',
"Проценты за текущий месяц":"Осы айдың сыйақысы","По сегодня включительно":"Бүгінгі күнді қоса","Прогноз к концу месяца":"Ай соңына болжам","После выплаты считаем с":"Төлемнен кейінгі есептің басталуы","Оценка по остатку на конец дня, 365 или 366 дней в году. Первый месяц — текущий. Плановые взносы в конце месяца. Записанные проценты закрывают дни до даты выплаты. Баланс меняют только операции.":"Күн соңындағы қалдық бойынша есеп, жылына 365 немесе 366 күн. Алғашқы ай — осы ай. Жоспарлы жарна ай соңында қосылады. Жазылған сыйақы төлем күніне дейінгі күндерді қамтиды. Балансты тек операциялар өзгертеді.","Не удалось открыть экран":"Экранды ашу мүмкін болмады","На главную":"Басты бетке",
"Изменить товары можно в разделе «Расходы»":"Тауарларды «Шығындар» бөлімінде өзгертуге болады","Режим ·":"Режим ·","Открыт":"Ашылған күні","В конце месяца по":"Ай соңында","Сейчас":"Қазір","Пополнения":"Толықтырулар","Проценты  +":"Сыйақы  +","Накоплено":"Жиналды","Каждый месяц, день":"Ай сайынғы күн","Возможно, уже есть ·":"Бұрын жазылған болуы мүмкін ·","На проверке ·":"Тексерілуде ·","Пропущено строк с датой:":"Күні бар өткізіп жіберілген жолдар саны:","Сравнение с":"Салыстыру кезеңі",
  "Оформление": "Безендіру",
  "Светлый": "Жарық",
  "Тёмный": "Қараңғы",
  "Системный": "Жүйедегідей",
  "Чистый белый или чёрный фон": "Таза ақ немесе қара фон",
  "Акцент": "Негізгі түс",
  "Углы блоков": "Блок бұрыштары",
  "Строгие": "Тік",
  "Мягкие": "Жұмсақ",
  "Круглые": "Дөңгелек",
  "Сбросить эту тему": "Тақырыпты қалпына келтіру",
  "Расход": "Шығыс",
  "Доход": "Кіріс",
  "Перевод": "Аударым",
  "Остаток": "Қалдық",
  "Еда": "Тамақ",
  "Продукты": "Азық-түлік",
  "Кафе": "Кафе",
  "Рестораны": "Мейрамханалар",
  "Доставка еды": "Тамақ жеткізу",
  "Кофе": "Кофе",
  "Столовая": "Асхана",
  "Фастфуд": "Фастфуд",
  "Сладости": "Тәттілер",
  "Дом": "Үй",
  "Жильё": "Тұрғын үй",
  "Аренда": "Жалдау ақысы",
  "Коммунальные услуги": "Коммуналдық қызметтер",
  "Электричество": "Электр қуаты",
  "Вода": "Су",
  "Отопление": "Жылу",
  "Ремонт": "Жөндеу",
  "Мебель": "Жиһаз",
  "Бытовая химия": "Тұрмыстық химия",
  "Бытовая техника": "Тұрмыстық техника",
  "Домофон": "Домофон",
  "Охрана": "Күзет",
  "Транспорт": "Көлік",
  "Такси": "Такси",
  "Автобус и метро": "Автобус пен метро",
  "Бензин": "Бензин",
  "Газ": "Газ",
  "Парковка": "Тұрақ",
  "Автомойка": "Көлік жуу",
  "Ремонт авто": "Көлік жөндеу",
  "Запчасти": "Қосалқы бөлшектер",
  "Автострахование": "Автосақтандыру",
  "Аренда авто": "Көлік жалдау",
  "Платные дороги": "Ақылы жолдар",
  "Обязательства": "Міндеттемелер",
  "Кредиты": "Несиелер",
  "Ипотека": "Ипотека",
  "Рассрочка": "Бөліп төлеу",
  "Kaspi Red": "Kaspi Red",
  "Kaspi Кредит": "Kaspi Несие",
  "Комиссии": "Комиссиялар",
  "Налоги": "Салықтар",
  "Штрафы": "Айыппұлдар",
  "Страхование": "Сақтандыру",
  "Алименты": "Алимент",
  "Здоровье": "Денсаулық",
  "Аптека": "Дәріхана",
  "Врачи": "Дәрігерлер",
  "Анализы": "Талдаулар",
  "Стоматология": "Стоматология",
  "Оптика": "Оптика",
  "Фитнес": "Фитнес",
  "Бассейн": "Бассейн",
  "Лечение": "Емделу",
  "Личное": "Жеке",
  "Покупки": "Сауда",
  "Одежда": "Киім",
  "Обувь": "Аяқ киім",
  "Аксессуары": "Аксессуарлар",
  "Косметика": "Косметика",
  "Парикмахерская": "Шаштараз",
  "Уход за собой": "Жеке күтім",
  "Электроника": "Электроника",
  "Сигареты": "Темекі",
  "Алкоголь": "Алкоголь",
  "Семья": "Отбасы",
  "Дети": "Балалар",
  "Детский сад": "Балабақша",
  "Школа": "Мектеп",
  "Игрушки": "Ойыншықтар",
  "Кружки": "Үйірмелер",
  "Помощь родителям": "Ата-анаға көмек",
  "Питомцы": "Үй жануарлары",
  "Ветеринар": "Ветеринар",
  "Благотворительность": "Қайырымдылық",
  "Связь и учёба": "Байланыс және оқу",
  "Мобильная связь": "Ұялы байланыс",
  "Интернет": "Интернет",
  "Подписки": "Жазылымдар",
  "Приложения": "Қолданбалар",
  "Образование": "Білім",
  "Книги": "Кітаптар",
  "Курсы": "Курстар",
  "Канцелярия": "Кеңсе тауарлары",
  "Работа": "Жұмыс",
  "Досуг": "Демалыс",
  "Развлечения": "Ойын-сауық",
  "Кино": "Кино",
  "Концерты": "Концерттер",
  "Игры": "Ойындар",
  "Хобби": "Хобби",
  "Подарки": "Сыйлықтар",
  "Дни рождения": "Туған күндер",
  "Праздники": "Мерекелер",
  "Сборы с коллегами": "Әріптестермен жиналыс",
  "Турбаза": "Демалыс базасы",
  "Путешествия": "Саяхат",
  "Авиабилеты": "Әуе билеттері",
  "Поезда": "Пойыздар",
  "Отели": "Қонақүйлер",
  "Другое": "Басқа",
  "Быстрый выбор": "Жылдам таңдау",
  "·  Изменить": "·  Өзгерту",
  "Выбрать категорию": "Санатты таңдау",
  "Поиск или своя категория": "Іздеу немесе өз санатыңыз",
  "Использовать «": "Қолдану «",
  "Зарплата": "Жалақы",
  "Подработка": "Қосымша жұмыс",
  "Подарок": "Сыйлық",
  "Проценты": "Сыйақы",
  "Январь": "Қаңтар",
  "Февраль": "Ақпан",
  "Март": "Наурыз",
  "Апрель": "Сәуір",
  "Май": "Мамыр",
  "Июнь": "Маусым",
  "Июль": "Шілде",
  "Август": "Тамыз",
  "Сентябрь": "Қыркүйек",
  "Октябрь": "Қазан",
  "Ноябрь": "Қараша",
  "Декабрь": "Желтоқсан",
  "Укажите существующую дату не позднее сегодняшней": "Бүгіннен кеш емес дұрыс күнді көрсетіңіз",
  "Выберите категорию расхода": "Шығыс санатын таңдаңыз",
  "Закрыть": "Жабу",
  "Добавит начальную сумму к балансу счёта один раз. В доходы она не входит.": "Бастапқы сома шотқа бір рет қосылады. Ол кіріске кірмейді.",
  "Сумма в тенге": "Теңгемен сома",
  "Откуда": "Қайдан",
  "Счёт": "Шот",
  "Куда": "Қайда",
  "Категория": "Санат",
  "Дата · ГГГГ-ММ-ДД": "Күні · ЖЖЖЖ-АА-КК",
  "Комментарий": "Түсініктеме",
  "Сохранить": "Сақтау",
  "Главная": "Басты",
  "Счета": "Шоттар",
  "Депозиты": "Салымдар",
  "Аналитика": "Талдау",
  "Ещё": "Тағы",
  "Доходы": "Кірістер",
  "Все поступления": "Барлық түсімдер",
  "Расходы": "Шығыстар",
  "Покупки по категориям": "Санат бойынша сатып алулар",
  "История": "Тарих",
  "Операции и переводы": "Операциялар мен аударымдар",
  "Бюджет": "Бюджет",
  "Лимит на месяц": "Айлық шек",
  "Инвестиции": "Инвестициялар",
  "Брокерский счёт и акции": "Брокерлік шот және акциялар",
  "Накопления": "Жинақ", "Без категории":"Санатсыз","Напитки":"Сусындар","Создать цель":"Мақсат жасау","Сделки с компьютера":"Компьютердегі мәмілелер",
  "Цели и прогресс": "Мақсаттар мен жетістіктер",
  "Долги": "Қарыздар",
  "Кому и сколько": "Кімге және қанша",
  "Планы": "Жоспарлар",
  "Будущие траты": "Алдағы шығындар",
  "Регулярные платежи": "Тұрақты төлемдер",
  "Каждый месяц": "Ай сайын",
  "Настройки": "Баптаулар",
  "Карты и анимация": "Карталар мен анимация",
  "Карта": "Карта",
  "БЦК": "БЦК",
  "Наличные": "Қолма-қол ақша",
  "Депозит": "Салым",
  "Брокер": "Брокер",
  "В кошельке": "Әмиянда",
  "Остаток на карте": "Картадағы қалдық",
  "Свернуть ↑": "Жию ↑",
  "Все карты и наличные ↓": "Карталар мен қолма-қол ақша ↓",
  "Нажмите на нужный счёт": "Қажетті шотты басыңыз",
  "Для новых операций выбран счёт «": "Жаңа операцияларға таңдалған шот «",
  "Лимиты на месяц": "Айлық шектер",
  "Общий лимит учитывает все расходы. Лимиты категорий входят в него. Переводы между счетами не учитываются.": "Жалпы шекке барлық шығыс, соның ішінде санат шектері кіреді. Шоттар арасындағы аударымдар есептелмейді.",
  "По категории": "Санат бойынша",
  "Все расходы": "Барлық шығыс",
  "Сумма лимита": "Шек сомасы",
  "Лимит в ₸": "Шек, ₸",
  "На что? Например, обеды на работе": "Не үшін? Мысалы, жұмыстағы түскі ас",
  "в категории «": "санат бойынша «",
  "за месяц": "ай бойынша",
  "Обновить лимит": "Шекті жаңарту",
  "Сохранить лимит": "Шекті сақтау",
  "Удалить лимит": "Шекті жою",
  "Удалить лимит?": "Шекті жоясыз ба?",
  "Отмена": "Бас тарту",
  "Удалить": "Жою",
  "Изменить": "Өзгерту",
  "Превышение": "Артық шығын",
  "Осталось": "Қалды",
  "Проверьте дату открытия": "Ашылған күнін тексеріңіз",
  "Укажите годовую ставку, например 14,5%": "Жылдық мөлшерлемені көрсетіңіз, мысалы 14,5%",
  "Укажите срок в месяцах": "Мерзімді аймен көрсетіңіз",
  "Условия депозита": "Салым шарттары",
  "Банк и название": "Банк және атауы",
  "Kaspi Депозит": "Kaspi Депозит",
  "Номинальная ставка, % годовых": "Номиналды жылдық мөлшерлеме, %",
  "Например, 14,5": "Мысалы, 14,5",
  "Срок прогноза, месяцев": "Болжам мерзімі, ай",
  "Пополнение в конце месяца, ₸": "Ай соңындағы толықтыру, ₸",
  "Уже на депозите, ₸": "Салымдағы ақша, ₸",
  "Укажите остаток до начала учёта. Для перевода с карты оставьте 0 и нажмите «Пополнить» после сохранения.": "Есеп басталғанға дейінгі қалдықты көрсетіңіз. Картадан аудару үшін 0 қалдырып, сақтаған соң «Толықтыру» түймесін басыңыз.",
  "Дата открытия · ГГГГ-ММ-ДД": "Ашылған күні · ЖЖЖЖ-АА-КК",
  "Цель, ₸ · 0 без цели": "Мақсат, ₸ · 0 болса, мақсат жоқ",
  "Добавлять проценты к вкладу каждый месяц": "Сыйақыны салымға ай сайын қосу",
  "Сохранить условия": "Шарттарды сақтау",
  "Укажите название": "Атауын көрсетіңіз",
  "Отменить": "Бас тарту",
  "Ежемесячная капитализация": "Ай сайынғы капиталдандыру",
  "Выплата процентов отдельно": "Сыйақы бөлек төленеді",
  "Изменить условия": "Шарттарды өзгерту",
  "Свернуть график": "Кестені жию",
  "График по месяцам": "Айлық кесте",
  "Месяц · проценты за месяц · всего с выплатами": "Ай · айлық сыйақы · төлемдермен бірге",
  "Расчёт от текущего остатка на выбранный срок. Ставка делится на 12. Для учёта реальных денег используйте «Пополнить» и «Записать проценты». Автоматических списаний нет.": "Болжам ағымдағы қалдық пен таңдалған мерзімге негізделген. Жылдық мөлшерлеме 12-ге бөлінеді. Нақты сомаларды «Толықтыру» және «Сыйақыны жазу» арқылы енгізіңіз. Ақша автоматты түрде алынбайды.",
  "Расходы по категориям": "Санат бойынша шығыстар",
  "За этот период расходов пока нет.": "Бұл кезеңде шығыс жоқ.",
  "Потрачено": "Жұмсалды",
  "Тикер": "Тикер",
  "Количество акций": "Акция саны",
  "Цена за акцию": "Бір акцияның бағасы",
  "Цель": "Мақсат",
  "Нужно собрать": "Қажет сома",
  "Уже накоплено": "Жиналды",
  "Имя": "Аты",
  "Сумма долга": "Қарыз сомасы",
  "Что купить": "Не алу керек",
  "Сумма": "Сома",
  "Платёж": "Төлем",
  "День месяца": "Айдың күні",
  "Заполните название": "Атауын енгізіңіз",
  "Укажите количество акций": "Акция санын бүтін санмен енгізіңіз",
  "Введите день от 1 до 31": "1 мен 31 аралығындағы күнді енгізіңіз",
  "Слишком большая сумма": "Сома тым үлкен",
  "Акции по вашей оценке": "Өз бағаңыз бойынша акциялар",
  "Записи для учёта. Баланс счетов меняют только операции.": "Бұл есепке арналған жазбалар. Шот қалдығын тек операциялар өзгертеді.",
  "Мне должны": "Маған қарыз",
  "Я должен": "Мен қарызбын",
  "Обновить сумму": "Соманы жаңарту",
  "Обновить цену": "Бағаны жаңарту",
  "Удалить запись?": "Жазбаны жоясыз ба?",
  "Добавить": "Қосу",
  "Сохранить изменения": "Өзгерістерді сақтау",
  "Не удалось обработать очередь. Проверьте доступ и историю.": "Кезекті өңдеу мүмкін болмады. Рұқсат пен тарихты тексеріңіз.",
  "Не удалось выполнить действие": "Әрекет орындалмады",
  "Проверьте выбранную карту": "Таңдалған картаны тексеріңіз",
  "История изменилась. Проверьте совпадения ещё раз.": "Тарих өзгерді. Сәйкестіктерді қайта тексеріңіз.",
  "Добавлено операций:": "Қосылған операциялар саны:",
  "· изменить": "· өзгерту",
  "Запомним выбор для этого описания.": "Осы сипаттама үшін таңдауды сақтаймыз.",
  "Android даёт доступ ко всем уведомлениям. SALDORA обрабатывает только Kaspi.kz на устройстве. Покупки и поступления с пометкой Gold и известной категорией добавляются автоматически при открытом приложении. Остальные распознанные операции ждут проверки.": "Android барлық хабарландыруларға рұқсат береді. SALDORA құрылғыда тек Kaspi.kz хабарландыруларын өңдейді. Қолданба ашық кезде Gold белгісі мен санаты белгілі сатып алулар мен түсімдер автоматты түрде қосылады. Қалған операциялар тексеруді күтеді.",
  "Сначала выберите Kaspi Gold в разделе «Счета».": "Алдымен «Шоттар» бөлімінде Kaspi Gold картасын таңдаңыз.",
  "Автоучёт": "Автоматты есеп",
  "Доступ Android разрешён": "Android рұқсат берді",
  "Нет доступа Android": "Android рұқсаты жоқ",
  "Доступ к уведомлениям Android": "Android хабарландыруларына рұқсат",
  "Подождите…": "Күте тұрыңыз…",
  "Сверить выписку PDF": "PDF үзіндісін салыстыру",
  "Не нашли операций. Выберите текстовую выписку Kaspi Gold на русском языке.": "Операциялар табылмады. Орыс тіліндегі Kaspi Gold мәтіндік үзіндісін таңдаңыз.",
  "Только выписка своей карты Gold. Переводы и возвраты внесите вручную. Сверьте суммы перед добавлением.": "Тек өз Gold картаңыздың үзіндісі. Аударымдар мен қайтарымдарды қолмен енгізіңіз. Қоспас бұрын сомаларды тексеріңіз.",
  "Проверить следующую": "Келесісін тексеру",
  "Последние из Kaspi": "Kaspi соңғы операциялары",
  "Уведомление": "Хабарландыру",
  "Выписка": "Үзінді",
  "Добавить выбранные": "Таңдалғандарды қосу",
  "Пропустить": "Өткізіп жіберу",
  "Вклад ·": "Салым ·",
  "Такой вклад уже есть. Допишите название цели к банку.": "Мұндай салым бар. Банк атауына мақсатты қосыңыз.",
  "Начальный остаток": "Бастапқы қалдық",
  "Не удалось сохранить вклад": "Салым сақталмады",
  "Не удалось сохранить изменения": "Өзгерістер сақталмады",
  "На этом счёте уже есть начальный остаток": "Бұл шотта бастапқы қалдық бар",
  "Не удалось записать операцию на телефон": "Операция телефонға сақталмады",
  "Не удалось удалить запись": "Жазба жойылмады",
  "Добавить отдельную карту": "Жеке карта қосу",
  "Новый счёт начнёт с нуля.": "Жаңа шот нөлден басталады.",
  "Добавить отдельную карту?": "Жеке карта қосасыз ба?",
  "· Новый счёт с нулевым остатком. Для смены банка текущей карты откройте настройки.": "· Жаңа шоттағы қалдық нөлге тең. Қазіргі картаның банкін баптаулардан ауыстырыңыз.",
  "На депозите сейчас": "Қазір депозитте",
  "Свободно у брокера": "Брокердегі бос ақша",
  "Доступно сейчас": "Қазір қолжетімді",
  "Карты и наличные": "Карталар мен қолма-қол ақша",
  "Отдельно от доступных денег": "Қолжетімді ақшадан бөлек",
  "Без стоимости акций": "Акциялардың құнын қоспағанда",
  "Куда ушли деньги": "Ақша қайда жұмсалды",
  "На депозит и брокерский счёт": "Депозитке және брокерлік шотқа",
  "Вернулось на карты и в наличные": "Кар­таларға және қолма-қол қайтарылды",
  "Переводы между своими счетами не входят в расходы.": "Өз шоттарыңыз арасындағы аударымдар шығысқа кірмейді.",
  "Назад": "Артқа",
  "Неделя": "Апта",
  "Месяц": "Ай",
  "Эта неделя": "Осы апта",
  "Прошлая неделя": "Өткен апта",
  "Предыдущий месяц": "Алдыңғы ай",
  "Следующий месяц": "Келесі ай",
  "Все вклады": "Барлық салымдар",
  "+ Вклад": "+ Салым",
  "₸/мес.": "₸/ай",
  "Настроить условия": "Шарттарды баптау",
  "Внести начальный остаток": "Бастапқы қалдықты енгізу",
  "Кошелёк": "Әмиян",
  "＋ Карта": "＋ Карта",
  "Все счета ›": "Барлық шоттар ›",
  "Оставить одну Kaspi Gold с историей": "Тарихы бар бір Kaspi Gold қалдыру",
  "Перевести со счёта «": "Аударым жасалатын шот «",
  "Пополнить": "Толықтыру",
  "Вывести": "Шешіп алу",
  "Записать проценты": "Сыйақыны тіркеу",
  "Доходы минус расходы": "Кіріс пен шығыс айырмасы",
  "Расходы по дням": "Күндер бойынша шығыс",
  "Расходы по неделям, с 1-го числа": "Айдың 1-інен бастап апталық шығыс",
  "Пн": "Дс",
  "Вт": "Сс",
  "Ср": "Ср",
  "Чт": "Бс",
  "Пт": "Жм",
  "Сб": "Сб",
  "Вс": "Жс",
  "Мало данных": "Дерек аз",
  "Как сэкономить": "Қалай үнемдеуге болады",
  "За период нет расходов. Добавьте покупки для анализа.": "Бұл кезеңде шығыс жоқ. Талдау үшін сатып алған заттарды қосыңыз.",
  "Пока нет трат на кафе, такси или досуг. Проверьте разбивку ниже и выберите необязательные покупки.": "Кафе, такси немесе демалыс шығыны жоқ. Төменнен міндетті емес шығындарды таңдаңыз.",
  "Анимация": "Анимация",
  "Движение отключено в системе.": "Жүйеде анимация өшірілген.",
  "Оформление первой карты": "Бірінші картаның көрінісі",
  "Добавить доход": "Кіріс қосу",
  "Добавить расход": "Шығыс қосу",
  "· за месяц": "· ай бойынша",
  "Операции за месяц": "Айдағы операциялар",
  "Последние операции": "Соңғы операциялар",
  "Все ›": "Барлығы ›",
  "За месяц записей пока нет.": "Осы айда жазбалар жоқ.",
  "Введите сумму с точностью до тиына": "Соманы тиынға дейін енгізіңіз",
  "Сумма должна быть больше нуля": "Сома нөлден үлкен болуы керек",
  "Проверьте счета и сумму": "Шоттар мен соманы тексеріңіз",
  "Сумма превышает допустимый предел": "Сома рұқсат етілген шектен асты",
  "Проверьте суммы, срок от 1 до 120 месяцев и ставку от 0 до 100%": "Сомаларды, мерзімді (1–120 ай) және мөлшерлемені (0–100%) тексеріңіз",
  "Заметка поясняет цель. Считаются все траты": "Ескертпе мақсатты түсіндіреді. Барлық шығыс есептеледі",
  "из": "ішінен",
  "% годовых ·": "% жылдық ·",
  "мес.": "ай",
  "Прогноз с процентами за": "Сыйақымен болжам",
  "шт. ×": "дана ×",
  "· выбрано": "· таңдалды",
  "В среднем за день уходило": "Орташа күндік шығыс",
  ". Самая крупная статья —": ". Ең үлкен шығыс —",
  "Попробуйте лимит": "Ұсынылатын лимит",
  "на следующие": "алдағы",
  "дн.": "күнге",
  "Можно оставить": "Үнемдеуге болатын сома",
  "при сокращении на 10%": "егер шығысты 10% азайтсаңыз",
  "Записанные расходы выше поступлений на": "Шығыстың кірістен асқан сомасы",
  ". Проверьте, все ли доходы внесены.": ". Барлық кірісті тіркегеніңізді тексеріңіз.",
  "Выберите банк для счёта «": "Мына шот үшін банк таңдаңыз «",
  "». Остаток и операции сохранятся. Подключения к банку нет.": "». Қалдық пен операциялар сақталады. Банкке қосылмайды.",
  "Сумма товаров должна совпадать с оплатой": "Тауарлар сомасы төлем сомасына тең болуы керек",
  "Разные покупки": "Әртүрлі сатып алулар",
  "Оплата:": "Төлем:",
  "Убрать": "Алып тастау",
  "В чеке:": "Чек сомасы:",
  "Цена товара или сумма покупки": "Тауар бағасы немесе сатып алу сомасы",
  "Что купили? Например, сигареты": "Не алдыңыз? Мысалы, темекі",
  "+ Ещё товар": "+ Тағы тауар",
  "Укажите сумму каждой позиции. Последний товар добавится при сохранении.": "Әр тауардың сомасын енгізіңіз. Соңғы тауар сақтаған кезде қосылады.",
  "Найти товар или категорию": "Тауарды немесе санатты іздеу",
  "По поиску:": "Іздеу бойынша:",
  "Ничего не найдено": "Ештеңе табылмады",
  "Состав чека": "Чектегі тауарлар"
}
function tr(s){
 if(!kazakh||typeof s!=='string')return s
 const key=s.trim()
 if(typeof kk[key]==='string')return s.replace(key,()=>kk[key])
 for(const p of ['Для новых операций выбран счёт «','Перевести со счёта «','Вклад ·','Использовать «','в категории «','Добавлено операций:','→ ']){
  if(key.length>p.length&&key.startsWith(p))return s.replace(key,()=>tr(p)+tr(key.slice(p.length)))
 }
 for(const p of ['· за месяц','·  Изменить','· изменить','· Новый счёт с нулевым остатком. Для смены банка текущей карты откройте настройки.']){
  if(key.length>p.length&&key.endsWith(p))return s.replace(key,()=>tr(key.slice(0,-p.length))+tr(p))
 }
 return s.replace('₸/мес.','₸/ай')
}
function notify(title,msg,buttons){
 Alert.alert(tr(title),tr(msg),buttons?.map(b=>({...b,text:tr(b.text)})))
}
