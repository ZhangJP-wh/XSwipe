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
    await openMobile(target)
    const url=await target
    if(url!==home)chrome.tabs.sendMessage(tab.id,{action:'handoff',url}).catch(()=>{})
  }finally{pending.delete(tab.id)}
})

async function openMobile(url,bounds={},source){
   const w=await chrome.windows.create({type:'popup',width:390,height:850,...bounds,url:'about:blank'})
   const id=w.tabs[0].id
   const ua='Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Mobile Safari/537.36'
   const headers=[{header:'user-agent',operation:'set',value:ua},...['sec-ch-ua','sec-ch-ua-platform','sec-ch-ua-mobile'].map(header=>({header,operation:'remove'}))]
   await net.updateSessionRules({removeRuleIds:[id],addRules:[{id,action:{type:'modifyHeaders',requestHeaders:headers},condition:{tabIds:[id],urlFilter:'|https://x.com/',resourceTypes:['main_frame','xmlhttprequest']}}]})
   if(source){
     transfers.set(id,source)
     setTimeout(()=>transfers.delete(id),60000)
   }
   await navigate(id,await url)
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

const transfers=new Map()
chrome.tabs.onRemoved.addListener(id=>transfers.delete(id))

// Session rules identify the exact tabs created by openMobile, across navigations.
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(!sender.tab||sender.origin!=='https://x.com')return
  const enter=msg.action==='enterFeed'&&viewer.test(msg.url)
  const ready=msg.action==='viewerReady'
  if(!enter&&!ready&&msg.action!=='isPortrait')return
  const id=sender.tab.id
  net.getSessionRules().then(async rules=>{
    const allowed=rules.some(rule=>rule.id===id&&rule.condition.tabIds?.includes(id))
    if(allowed&&enter&&!pending.has(id)){
      pending.add(id)
      try{
        const {width,height,left,top}=await chrome.windows.get(sender.tab.windowId)
        await openMobile(msg.url,{width,height,left,top},{id,url:sender.url,windowId:sender.tab.windowId})
      }finally{pending.delete(id)}
    }
    if(allowed&&ready&&transfers.has(id)){
      const old=transfers.get(id)
      transfers.delete(id)
      const tab=await chrome.tabs.get(old.id)
      if(tab.url===old.url&&tab.windowId===old.windowId&&!tab.pendingUrl)await chrome.tabs.remove(old.id)
    }
    reply(allowed)
  }).catch(()=>reply(false))
  return true
})
