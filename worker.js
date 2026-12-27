const viewer=/^https:\/\/x\.com\/\w+\/status\/\d+\/media[Vv]iewer\?source=tweet#xswipe-\d+$/
const net=chrome.declarativeNetRequest
chrome.tabs.onRemoved.addListener(id=>{if(id>0)net.updateSessionRules({removeRuleIds:[id]})})
chrome.action.onClicked.addListener(async tab=>{
   const target=await chrome.tabs.sendMessage(tab.id,{action:'openFeed'}).catch(()=>null)
   const url=viewer.test(target)
     ?target:'https://x.com/home#xswipe-start'
   await openMobile(url)
})

async function openMobile(url){
   const w=await chrome.windows.create({type:'popup',width:390,height:850,url:'about:blank'})
   const id=w.tabs[0].id
   const ua='Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Mobile Safari/537.36'
   const headers=[{header:'user-agent',operation:'set',value:ua},...['sec-ch-ua','sec-ch-ua-platform','sec-ch-ua-mobile'].map(header=>({header,operation:'remove'}))]
   await net.updateSessionRules({addRules:[{id,action:{type:'modifyHeaders',requestHeaders:headers},condition:{tabIds:[id],urlFilter:'|https://x.com/',resourceTypes:['main_frame','xmlhttprequest']}}]})
   await chrome.tabs.update(id,{url})
}

// Navigate from Chrome just as we do for a direct toolbar launch.
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(msg.action!=='startVideo'||!viewer.test(msg.url)||
     sender.url!=='https://x.com/home#xswipe-start'||!sender.tab)return
  openMobile(msg.url).then(async()=>{
    reply(true)
    const old=await chrome.tabs.get(sender.tab.id)
    if(old.url===sender.url)await chrome.tabs.remove(old.id)
  },()=>reply(false)).catch(()=>{})
  return true
})
