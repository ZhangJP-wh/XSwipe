(()=>{
 const button=document.createElement('button')
 button.style.cssText='position:fixed;right:18px;top:40%;z-index:9999;border:1px solid #ffffff60;background:#087bd6;color:white;padding:10px 15px;border-radius:24px;font:bold 14px system-ui;cursor:pointer;box-shadow:0 3px 14px #0003'
 const mobile=/^#xswipe-(\d+)$/.exec(location.hash)
 const ready=fn=>document.body?fn():document.addEventListener('DOMContentLoaded',fn,{once:true})
 if(mobile){
   const id=location.pathname.match(/status\/(\d+)/)?.[1]
   let tries=0
   const poll=setInterval(()=>{
     if(++tries>60||!location.pathname.includes('/status/'+id))return clearInterval(poll)
     const v=[...document.querySelectorAll('video')].find(x=>x.getBoundingClientRect().width>100)
     if(!v||v.readyState<1)return
     clearInterval(poll)
     const t=Number(mobile[1])/1000
     if(t>0&&t<v.duration)v.currentTime=t
     if(v.paused){v.muted=true;v.play().catch(()=>{})}
   },250)
   return
 }
 button.title='打开 X 原生推荐流 · 上下滑动切换'
 const label=document.createElement('span')
 label.textContent='刷视频'
 const mark=document.createElementNS('http://www.w3.org/2000/svg','svg')
 mark.setAttribute('viewBox','5 20 91 60')
 mark.setAttribute('aria-hidden','true')
 mark.style.cssText='width:27px;height:18px;vertical-align:middle;margin:-2px 6px 0 -3px'
 const shape=document.createElementNS(mark.namespaceURI,'path')
 shape.setAttribute('d','M38.03 46.22L55.99 25.35L51.74 25.35L36.14 43.47L23.69 25.35L9.32 25.35L28.16 52.76L9.32 74.66L13.58 74.66L30.05 55.51L43.20 74.66L57.57 74.66ZM32.20 53.02L30.29 50.29L15.10 28.55L21.64 28.55L33.90 46.10L35.80 48.83L51.74 71.60L45.20 71.60ZM73.00 28.00L80.00 28.00L80.00 59.00L88.00 51.00L92.50 56.00L76.50 72.00L60.50 56.00L65.00 51.00L73.00 59.00Z')
 shape.setAttribute('fill-rule','evenodd')
 shape.setAttribute('fill','white')
 mark.append(shape)
 button.append(mark,label)
 chrome.runtime.onMessage.addListener(msg=>{if(msg.action==='openFeed')button.click()})
 let timer
 function hint(msg){
   label.textContent=msg
   clearTimeout(timer)
   timer=setTimeout(()=>label.textContent='刷视频',2200)
 }
 function attach(){
   const root=document.fullscreenElement||document.body
   if(root&&button.parentNode!==root)root.append(button)
   button.hidden=!document.querySelector('article, [role="dialog"] video')
 }
 ready(()=>{attach();setInterval(attach,700)})
 document.addEventListener('fullscreenchange',attach)
 button.onclick=()=>{
   const candidates=[]
   const modal=document.querySelector('[aria-modal="true"]')
   const scope=document.fullscreenElement||modal||document
   for(const el of scope.querySelectorAll('video,[data-testid="videoPlayer"],[aria-label="视频"],[aria-label="Video"],[data-testid="playButton"]')){
     const r=el.getBoundingClientRect()
     if(!r.width||!r.height||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)continue
     const v=el.matches('video')?el:el.querySelector('video')
     const score=(v&&!v.paused?10000:0)+(v?1000:0)-Math.abs(r.top+r.height/2-innerHeight/2)
     candidates.push({el,v,score})
   }
   const item=candidates.sort((a,b)=>b.score-a.score)[0]
   if(!item)return hint('请先播放视频')
   const {el,v}=item
   const r=el.getBoundingClientRect()
   const post=el.closest('article')||[...document.querySelectorAll('article')].find(x=>{
     const b=x.getBoundingClientRect()
     return b.top<=r.top+r.height/2&&b.bottom>=r.top+r.height/2&&b.left<r.right&&b.right>r.left
   })
   const link=el.closest('a[href*="/status/"][href*="/video/"]')||post?.querySelector('time')?.closest('a')||post?.querySelector('a[href*="/status/"]')
   const route=location.pathname.match(/^\/([\w]+)\/status\/(\d+)\/video\/(\d+)/)
   const match=(modal&&route)||link?.pathname.match(/^\/(\w+)\/status\/(\d+)(?:\/video\/(\d+))?/)||route||post?.querySelector('a[href*="/status/"]')?.pathname.match(/^\/(\w+)\/status\/(\d+)/)
   if(!match)return hint('请先点进视频原帖')
   const url='https://x.com/'+match[1]+'/status/'+match[2]+'/mediaviewer?source=tweet#xswipe-'+Math.round((v?.currentTime||0)*1000)
   chrome.runtime.sendMessage({url}).then(ok=>ok?v?.pause():hint('窗口打开失败')).catch(()=>hint('请刷新页面'))
 }
})()
