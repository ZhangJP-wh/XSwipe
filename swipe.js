(()=>{
 const mobile=/^#xswipe-(\d+)$/.exec(location.hash)
 if(mobile){
   const id=location.pathname.match(/status\/(\d+)/)?.[1]
   const preview=previewViewer()
   let tries=0,missing=false
   const finish=()=>{preview.stop();stop()}
   document.addEventListener('playing',e=>{
     if(e.target.tagName==='VIDEO')preview.stop()
   },true)
   const resume=()=>{
     if(!missing&&/^(未找到页面|找不到页面|Page not found)\s*\/\s*X/i.test(document.title)){
       missing=true
       preview.stop()
       chrome.runtime.sendMessage({action:'missing'}).catch(()=>{})
     }
     if(++tries>240||!location.pathname.includes('/status/'+id)||(new URLSearchParams(location.search).get('currentTweet')||id)!==id)return finish()
     const v=[...document.querySelectorAll('video')].find(x=>{
       const r=x.getBoundingClientRect()
       return r.width>100&&r.top<innerHeight&&r.bottom>0&&r.right>0&&r.left<innerWidth
     })
     if(!v||v.readyState<1)return
     stop()
     const t=preview.time??Number(mobile[1])/1000
     if(t>0&&t<v.duration)v.currentTime=t
     if(!v.paused&&v.readyState>=3)preview.stop()
     if(v.paused){v.muted=true;v.play().catch(()=>{})}
   }
   function stop(){
     clearInterval(poll)
     document.removeEventListener('loadedmetadata',resume,true)
   }
   const poll=setInterval(resume,250)
   document.addEventListener('loadedmetadata',resume,true)
   return
 }
 const media='video,[data-testid="videoPlayer"],[data-testid="videoComponent"],[aria-label="嵌入式视频"],[aria-label="Embedded video"],[aria-label^="播放 视频"],[aria-label^="Play video"],[aria-label="视频"],[aria-label="Video"],[data-testid="playButton"]'
 const routePattern=/^\/(\w+)\/status\/(\d+)/
 const playerPattern=/^\/(\w+)\/status\/(\d+)\/(?:video\/\d+|mediaviewer)/i
 let recent,selected
 function makeItem(match,v){
   const ms=Math.round((v?.currentTime||0)*1000)
   return {url:'https://x.com/'+match[1]+'/status/'+match[2]+'/mediaViewer?source=tweet#xswipe-'+ms,v}
 }
 function postMatch(post){
   const a=post?.querySelector('time')?.closest('a')||post?.querySelector('a[href*="/status/"]')
   return a?.pathname.match(routePattern)
 }
 document.addEventListener('pointerdown',e=>{
   const box=e.target.closest?.(media)
   recent=null
   if(!box)return
   const post=box.closest('article,[data-testid="tweet"]')
   const match=location.pathname.match(playerPattern)||postMatch(post)||location.pathname.match(routePattern)
   if(match)recent={match,box,post,path:location.pathname,at:performance.now()}
 },true)
 function direct(){
   const route=location.pathname.match(playerPattern)
   if(route){
     const q=new URLSearchParams(location.search)
     const id=q.get('currentTweet'),user=q.get('currentTweetUser')
     if(/^\d+$/.test(id||'')&&/^\w+$/.test(user||'')){route[1]=user;route[2]=id}
     const root=document.fullscreenElement||document.querySelector('[aria-modal="true"]')||document
     const videos=[...root.querySelectorAll('video')]
     return makeItem(route,videos.find(v=>!v.paused)||videos[0])
   }
   if(recent&&recent.path===location.pathname&&performance.now()-recent.at<15000){
     const {box,post,match}=recent
     const r=(post||box).getBoundingClientRect()
     if((r.bottom>0&&r.top<innerHeight)||!box.isConnected&&performance.now()-recent.at<1500)
       return makeItem(match,box.querySelector('video')||post?.querySelector('video')||(box.matches('video')?box:null))
   }
 }
 function findVideo(visibleOnly){
   const candidates=[]
   const modal=document.querySelector('[aria-modal="true"]')
   const scope=document.fullscreenElement||modal||document
   for(const el of scope.querySelectorAll(media)){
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
   const match=el.closest('a[href*="/video/"]')?.pathname.match(routePattern)||postMatch(post)
   if(match)return makeItem(match,v)
   }
 }
 chrome.runtime.onConnect.addListener(port=>{
   if(!selected?.v||selected.url!==port.name||selected.v.currentSrc!==selected.src||!selected.v.isConnected)return port.disconnect()
   sendPreview(port,selected.v)
 })
 chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
   if(msg.action==='popupOpened'){
     const video=selected?.v
     if(video?.isConnected&&video.currentSrc===selected.src&&!video.paused){
       video.pause()
     }else if(!video||!video.isConnected){
       const visible=[...document.querySelectorAll('video')].find(v=>{
         const r=v.getBoundingClientRect()
         return !v.paused&&r.width>0&&r.height>0&&r.top<innerHeight&&r.bottom>0&&r.left<innerWidth&&r.right>0
       })
       visible?.pause()
     }
     return
   }
   if(msg.action!=='openFeed')return
   const route=location.pathname.match(routePattern)
   selected=direct()||findVideo(true)
   if(!selected&&route){
     const post=[...document.querySelectorAll('article')].find(p=>postMatch(p)?.[2]===route[2])
     if(!post||post.querySelector(media))selected=makeItem(route)
   }
   selected ||= findVideo(false)
   if(selected)selected.src=selected.v?.currentSrc
   reply(selected?.url||false)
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
