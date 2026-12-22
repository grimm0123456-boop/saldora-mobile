const {chromium}=require('playwright')
;(async()=>{
const browser=await chromium.launch({channel:'chrome'})
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
page.on('pageerror',console.error)
page.on('console',m=>console.log(m.text().slice(0,450)))
page.on('dialog',d=>{console.log(d.message());d.accept()})
page.setDefaultTimeout(7000)
try{
 await page.goto('http://localhost:8080/#quick')
 await page.getByPlaceholder('Например, кофе 950').fill('сок 950')
 await page.getByText('Сохранить',{exact:true}).click()
 await page.waitForFunction(()=>localStorage.getItem('saldora.mobile.sqlite.v1'))
 await page.evaluate(()=>navigator.serviceWorker.ready)
 await page.context().setOffline(true)
 await page.reload()
 await page.getByText(/950/).first().waitFor()
 console.log('Offline transaction restored')
}catch(e){console.log((await page.locator('body').innerText()).slice(0,900));throw e}
finally{await browser.close()}
})()