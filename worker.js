const net=chrome.declarativeNetRequest
chrome.tabs.onRemoved.addListener(id=>{if(id>0)net.updateSessionRules({removeRuleIds:[id]})})
chrome.runtime.onMessage.addListener(({url},sender,reply)=>{
 if(sender.origin!=='https://x.com'||!/^https:\/\/x\.com\/\w+\/status\/\d+\/mediaviewer\?source=tweet#xswipe-\d+$/.test(url))return
 ;(async()=>{
   const w=await chrome.windows.create({type:'popup',width:430,height:850,url:'about:blank'})
   const id=w.tabs[0].id
   const ua='Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
   const headers=[{header:'user-agent',operation:'set',value:ua},...['sec-ch-ua','sec-ch-ua-platform','sec-ch-ua-mobile'].map(header=>({header,operation:'remove'}))]
   await net.updateSessionRules({addRules:[{id,action:{type:'modifyHeaders',requestHeaders:headers},condition:{tabIds:[id],urlFilter:'|https://x.com/',resourceTypes:['main_frame','xmlhttprequest']}}]})
   await chrome.tabs.update(id,{url})
   reply(true)
 })().catch(e=>{console.error(e);reply(false)})
 return true
})
chrome.action.onClicked.addListener(tab=>{
  chrome.tabs.sendMessage(tab.id,{action:'openFeed'}).catch(async()=>{
    await chrome.action.setBadgeText({tabId:tab.id,text:'X?'})
    await chrome.action.setTitle({tabId:tab.id,title:'请打开 X 视频或刷新 X 页面'})
  })
})
