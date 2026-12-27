(()=>{
 const mobile=/^#xswipe-(\d+)$/.exec(location.hash)
 if(mobile){
   const id=location.pathname.match(/status\/(\d+)/)?.[1]
   let tries=0
   const poll=setInterval(()=>{
     if(++tries>60||!location.pathname.includes('/status/'+id)||(new URLSearchParams(location.search).get('currentTweet')||id)!==id)return clearInterval(poll)
     const v=[...document.querySelectorAll('video')].find(x=>{
       const r=x.getBoundingClientRect()
       return r.width>100&&r.top<innerHeight&&r.bottom>0&&r.right>0&&r.left<innerWidth
     })
     if(!v||v.readyState<1)return
     clearInterval(poll)
     const t=Number(mobile[1])/1000
     if(t>0&&t<v.duration)v.currentTime=t
     if(v.paused){v.muted=true;v.play().catch(()=>{})}
   },250)
   return
 }
 function findVideo(visibleOnly){
   const candidates=[]
   const modal=document.querySelector('[aria-modal="true"]')
   const scope=document.fullscreenElement||modal||document
   for(const el of scope.querySelectorAll('video,[data-testid="videoPlayer"],[aria-label="嵌入式视频"],[aria-label="Embedded video"],[aria-label^="播放 视频"],[aria-label^="Play video"],[aria-label="视频"],[aria-label="Video"],[data-testid="playButton"]')){
     const r=el.getBoundingClientRect()
     if(!r.width||!r.height||visibleOnly&&(r.bottom<0||r.top>innerHeight)||r.right<0||r.left>innerWidth)continue
     const v=el.matches('video')?el:el.querySelector('video')
     const score=(v&&!v.paused?10000:0)+(v?1000:0)-Math.abs(r.top+r.height/2-innerHeight/2)
     candidates.push({el,v,score})
   }
   for(const item of candidates.sort((a,b)=>b.score-a.score)){
   const {el,v}=item
   const r=el.getBoundingClientRect()
   const post=el.closest('article')||[...document.querySelectorAll('article')].find(x=>{
     const b=x.getBoundingClientRect()
     return b.top<=r.top+r.height/2&&b.bottom>=r.top+r.height/2&&b.left<r.right&&b.right>r.left
   })
   const link=el.closest('a[href*="/status/"][href*="/video/"]')||post?.querySelector('time')?.closest('a')||post?.querySelector('a[href*="/status/"]')
   const route=location.pathname.match(/^\/([\w]+)\/status\/(\d+)\/video\/(\d+)/)
   const match=(modal&&route)||link?.pathname.match(/^\/(\w+)\/status\/(\d+)(?:\/video\/(\d+))?/)||route||post?.querySelector('a[href*="/status/"]')?.pathname.match(/^\/(\w+)\/status\/(\d+)/)
   if(!match)continue
   const url='https://x.com/'+match[1]+'/status/'+match[2]+'/mediaViewer?source=tweet#xswipe-'+Math.round((v?.currentTime||0)*1000)
   return {url,v}
   }
 }
 chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
   if(msg.action!=='openFeed')return
   const item=findVideo(true)||findVideo(false)
   reply(item?.url||null)
   item?.v?.pause()
 })
 if(location.pathname==='/home'&&location.hash==='#xswipe-start'){
   let attempts=0
   const host=document.createElement('div')
   host.style.cssText='all:initial;position:fixed;inset:12px 12px auto;z-index:2147483647;pointer-events:none'
   const shadow=host.attachShadow({mode:'closed'})
   const status=document.createElement('div')
   status.lang='zh-CN'
   status.setAttribute('role','status')
   status.style.cssText='box-sizing:border-box;max-width:28rem;margin-inline:auto;padding:10px 14px;border:1px solid #697483;border-radius:12px;background:#252c34;color:white;font:400 0.875rem/1.5 system-ui,sans-serif;overflow-wrap:anywhere'
   shadow.append(status)
   document.documentElement.append(host)
   status.textContent='正在寻找可播放的 X 视频…'
   const poll=setInterval(()=>{
     if(location.pathname!=='/home'||location.hash!=='#xswipe-start'){
       host.remove()
       return clearInterval(poll)
     }
     if(++attempts>45){
       clearInterval(poll)
       status.textContent='暂未找到视频。请检查登录状态，或在首页手动点开视频。'
       setTimeout(()=>host.remove(),9000)
       return
     }
     const item=findVideo(false)
     if(item){
       clearInterval(poll)
       host.remove()
       chrome.runtime.sendMessage({action:"startVideo",url:item.url}).catch(()=>false).then(ok=>{
         if(!ok)location.replace(item.url)
       })
     }else if(attempts>5&&attempts%3===0&&document.querySelector('article')){
       scrollBy(0,innerHeight*.8)
     }
   },400)
 }
})()
