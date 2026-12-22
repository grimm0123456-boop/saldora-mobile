import React from 'react'
import {View} from 'react-native-web'
export const NativeModules={}, SafeAreaProvider=React.Fragment
export function SafeAreaView({edges=['top','bottom'],style,children}){
 return <View style={[style,{paddingTop:edges.includes('top')?'env(safe-area-inset-top)':0,paddingBottom:edges.includes('bottom')?'env(safe-area-inset-bottom)':0}]}>{children}</View>
}
export function LinearGradient({colors,style,children}){
 return <View style={[style,{backgroundImage:'linear-gradient(135deg,'+colors.join(',')+')'}]}>{children}</View>
}
export const Alert={alert(title,body,buttons){
 const msg=[title,body].filter(Boolean).join('\n')
 const actions=buttons?.filter(b=>b.style!=='cancel'&&typeof b.onPress==='function')||[]
 if(!actions.length)return window.alert(msg)
 for(const a of actions)if(window.confirm(msg+'\n'+a.text+'?'))return a.onPress?.()
 buttons.find(b=>b.style==='cancel')?.onPress?.()
}}
export function openDatabaseSync(){
 const key='saldora.mobile.sqlite.v1'
 let saved=localStorage.getItem(key), inside=false
 const db=new window.SQL.Database(saved?Uint8Array.from(atob(saved),x=>x.charCodeAt(0)):undefined)
 function getAllSync(sql,...args){
  const st=db.prepare(sql), out=[]
  try{st.bind(args);while(st.step())out.push(st.getAsObject());return out}
  finally{st.free()}
 }
 function persist(){
  const bytes=db.export()
  let s=''
  for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
  const next=btoa(s)
  if(localStorage.getItem(key)!==saved)throw Error('История изменилась в другом окне.')
  localStorage.setItem(key,next)
  saved=next
 }
 function withTransactionSync(fn){
  if(inside)throw Error('Nested transaction')
  inside=true
  db.run('BEGIN')
  try{fn();db.run('COMMIT')}
  catch(e){db.run('ROLLBACK');throw e}
  finally{inside=false}
  try{persist()}catch(e){
   window.alert('Изменения не сохранены. Проверьте свободное место и другие окна. Предыдущая версия будет загружена заново. '+e.message)
   location.reload()
   throw e
  }
 }
 function runSync(sql,...args){
  if(!inside){let result;withTransactionSync(()=>{result=runSync(sql,...args)});return result}
  db.run(sql,args.map(x=>x??null))
  return {changes:db.getRowsModified(),lastInsertRowId:db.exec('SELECT last_insert_rowid()')[0].values[0][0]}
 }
 return {getAllSync,getFirstSync:(...args)=>getAllSync(...args)[0],execSync:s=>db.exec(s),runSync,withTransactionSync}
}
export async function pickLocal(){
 const input=document.createElement('input')
 input.type='file'
 const file=await new Promise(resolve=>{
  input.onchange=()=>resolve(input.files[0])
  input.oncancel=()=>resolve(null)
  input.click()
 })
 if(!file)return
 if(file.size>5000000)throw Error('Выберите файл до 5 МБ')
 return {name:file.name.toLowerCase(),file:{text:()=>file.text(),bytes:async()=>new Uint8Array(await file.arrayBuffer())}}
}
export async function saveBackup(data){
 const file=new File([data],'SALDORA-'+Date.now()+'.json',{type:'application/json'})
 try{
  if(navigator.canShare?.({files:[file]}))return await navigator.share({files:[file]})
 }catch(e){if(e.name==='AbortError')return}
 const a=document.createElement('a')
 a.href=URL.createObjectURL(file);a.download=file.name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
