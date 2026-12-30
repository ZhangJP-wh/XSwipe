const viewer=/^https:\/\/x\.com\/\w+\/status\/\d+\/media[Vv]iewer\?source=tweet#xswipe-\d+$/
const net=chrome.declarativeNetRequest
chrome.tabs.onRemoved.addListener(id=>{if(id>0)net.updateSessionRules({removeRuleIds:[id]})})
const home='https://x.com/home#xswipe-start'
const pending=new Set()

function fromTab(tab){
  const m=tab.url?.match(/^https:\/\/x\.com\/(\w+)\/status\/(\d+)(?:\/video\/\d+|\/mediaviewer)?(?:[?#]|$)/i)
  if(!m)return null
  const q=new URL(tab.url).searchParams
  const id=q.get('currentTweet')
  const user=q.get('currentTweetUser')
  const path=/\/mediaviewer/i.test(tab.url)&&/^\d+$/.test(id||'')&&/^\w+$/.test(user||'')
    ?user+'/status/'+id:m[1]+'/status/'+m[2]
  return 'https://x.com/'+path+'/mediaViewer?source=tweet#xswipe-0'
}

async function resolveTarget(tab){
  const fallback=fromTab(tab)
  const response=chrome.tabs.sendMessage(tab.id,{action:'openFeed'}).catch(()=>null)
  const target=await Promise.race([response,new Promise(r=>setTimeout(r,fallback?400:1200))])
  if(target===false)return home
  return viewer.test(target)?target:fallback||home
}

chrome.action.onClicked.addListener(async tab=>{
  if(pending.has(tab.id))return
  pending.add(tab.id)
  try{
    const target=resolveTarget(tab)
    await openMobile(target,tab.id)
  }finally{pending.delete(tab.id)}
})

async function openMobile(url,desktop){
   const w=await chrome.windows.create({type:'popup',width:390,height:850,url:'about:blank'})
   const id=w.tabs[0].id
   const ua='Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Mobile Safari/537.36'
   const headers=[{header:'user-agent',operation:'set',value:ua},...['sec-ch-ua','sec-ch-ua-platform','sec-ch-ua-mobile'].map(header=>({header,operation:'remove'}))]
   await net.updateSessionRules({removeRuleIds:[id],addRules:[{id,action:{type:'modifyHeaders',requestHeaders:headers},condition:{tabIds:[id],urlFilter:'|https://x.com/',resourceTypes:['main_frame','xmlhttprequest']}}]})
   const target=await url
   if(desktop&&target!==home){
     const launch={source:desktop,url:target}
     launches.set(id,launch)
     setTimeout(()=>{if(launches.get(id)===launch)launches.delete(id)},60000)
   }
   await navigate(id,target)
}

async function navigate(id,url){
   const destination=new URL(url)
   const match=destination.pathname.match(/^\/(\w+)\/status\/(\d+)\/mediaviewer$/i)
   if(match){
     destination.searchParams.set('currentTweet',match[2])
     destination.searchParams.set('currentTweetUser',match[1])
   }
   await chrome.tabs.update(id,{url:destination.href})
}

// Session rules identify the exact tabs created by openMobile, across navigations.
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(!sender.tab||sender.origin!=='https://x.com')return
  const enter=(msg.action==='enterFeed'||msg.action==='startVideo'&&sender.url===home)&&viewer.test(msg.url)
  const ready=msg.action==='viewerReady'
  const launch=launches.get(sender.tab.id)
  if(launch&&msg.action==='missing'&&!launch.retried){
    launch.retried=true
    chrome.tabs.reload(sender.tab.id,{bypassCache:true}).catch(()=>{})
    return
  }
  if(ready&&launch){
    launches.delete(sender.tab.id)
    if(launch.source)chrome.tabs.sendMessage(launch.source,{action:'handoff',url:launch.url}).catch(()=>{})
  }
  if(!enter&&msg.action!=='isPortrait')return
  const id=sender.tab.id
  net.getSessionRules().then(async rules=>{
    const allowed=rules.some(rule=>rule.id===id&&rule.condition.tabIds?.includes(id))
    if(allowed&&enter){
      if(pending.has(id))return reply(true)
      pending.add(id)
      try{
        const launch={url:msg.url}
        launches.set(id,launch)
        setTimeout(()=>{if(launches.get(id)===launch)launches.delete(id)},60000)
        await navigate(id,msg.url)
      }finally{pending.delete(id)}
    }
    reply(allowed)
  }).catch(()=>reply(false))
  return true
})

// Only the newly created viewer can request frames from its source tab.
const launches=new Map()
chrome.tabs.onRemoved.addListener(id=>launches.delete(id))
chrome.runtime.onConnect.addListener(port=>{
  const tab=port.sender?.tab
  const launch=launches.get(tab?.id)
  if(port.name!=='preview'||!launch?.source||port.sender.frameId!==0||
     port.sender.origin!=='https://x.com'||new URL(port.sender.url).pathname.toLowerCase()!==new URL(launch.url).pathname.toLowerCase()){
    port.disconnect()
    return
  }
  const source=chrome.tabs.connect(launch.source,{name:launch.url,frameId:0})
  source.onMessage.addListener(data=>port.postMessage(data))
  port.onMessage.addListener(()=>source.postMessage(true))
  port.onDisconnect.addListener(()=>source.disconnect())
  source.onDisconnect.addListener(()=>port.disconnect())
})
