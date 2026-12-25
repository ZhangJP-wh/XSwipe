const net=chrome.declarativeNetRequest
chrome.tabs.onRemoved.addListener(id=>{if(id>0)net.updateSessionRules({removeRuleIds:[id]})})
chrome.action.onClicked.addListener(async tab=>{
   const target=await chrome.tabs.sendMessage(tab.id,{action:'openFeed'}).catch(()=>null)
   const url=/^https:\/\/x\.com\/\w+\/status\/\d+\/mediaviewer\?source=tweet#xswipe-\d+$/.test(target)
     ?target:'https://x.com/home#xswipe-start'
   const w=await chrome.windows.create({type:'popup',width:430,height:850,url:'about:blank'})
   const id=w.tabs[0].id
   const ua='Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
   const headers=[{header:'user-agent',operation:'set',value:ua},...['sec-ch-ua','sec-ch-ua-platform','sec-ch-ua-mobile'].map(header=>({header,operation:'remove'}))]
   await net.updateSessionRules({addRules:[{id,action:{type:'modifyHeaders',requestHeaders:headers},condition:{tabIds:[id],urlFilter:'|https://x.com/',resourceTypes:['main_frame','xmlhttprequest']}}]})
   await chrome.tabs.update(id,{url})
})
