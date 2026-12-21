const {withMainApplication,withAndroidManifest,withAppBuildGradle,withDangerousMod}=require('expo/config-plugins')
const fs=require('fs'),path=require('path')
module.exports=config=>{
 withAndroidManifest(config,c=>{
  const app=c.modResults.manifest.application[0]
  app.service=(app.service||[]).filter(s=>s.$['android:name']!=='.KaspiListener')
  app.service.push({$:{"android:name":".KaspiListener","android:permission":"android.permission.BIND_NOTIFICATION_LISTENER_SERVICE","android:exported":"false"},'intent-filter':[{action:[{$:{'android:name':'android.service.notification.NotificationListenerService'}}]}]})
  return c
 })
 withAppBuildGradle(config,c=>{
  c.modResults.contents+="\ndependencies { implementation 'com.tom-roush:pdfbox-android:2.0.27.0' }\n"
  return c
 })
 withMainApplication(config,c=>{
  const s=c.modResults.contents
  c.modResults.contents=s.replace(/PackageList\(this\)\.packages\.apply\s*\{/,m=>m+'\n          add(BankPackage())')
  if(!c.modResults.contents.includes('add(BankPackage())'))throw Error('Check package list')
  return c
 })
 return withDangerousMod(config,['android',async c=>{
  const target=path.join(c.modRequest.platformProjectRoot,'app/src/main/java/app/saldora/mobile')
  fs.mkdirSync(target,{recursive:true})
  for(const file of ['BankPackage.java','KaspiListener.java'])fs.copyFileSync(path.join(__dirname,'bank-native',file),path.join(target,file))
  return c
 }])
}