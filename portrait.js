(()=>{
  const inFeed=()=>/\/status\/\d+\/mediaviewer\/?$/i.test(location.pathname)
  if(inFeed()&&/^#xswipe-\d+$/.test(location.hash)){
    function ready(e){
      if(!inFeed()||e.target.tagName!=='VIDEO')return
      document.removeEventListener('playing',ready,true)
      chrome.runtime.sendMessage({action:'viewerReady'}).catch(()=>{})
    }
    document.addEventListener('playing',ready,true)
  }
  let enabled=false,timer
  function check(){
    if(!enabled||document.fullscreenElement)return
    const width=innerWidth,height=innerHeight
    if(width<=460&&height>=width*1.5&&width>=320)return
    chrome.runtime.sendMessage({action:'fitPortrait',width,height}).catch(()=>{})
  }
  window.addEventListener('resize',()=>{
    if(!enabled)return
    clearTimeout(timer)
    timer=setTimeout(check,120)
  })
  window.addEventListener('pageshow',check)
  chrome.runtime.sendMessage({action:'isPortrait'}).then(ok=>{
    enabled=ok===true
    check()
  }).catch(()=>{})

  function clickedVideo(e){
    const box=e.target.closest('[data-testid="videoPlayer"],[data-testid="videoComponent"],[aria-label="嵌入式视频"],[aria-label="Embedded video"]')
    const video=e.target.closest('video')||box?.querySelector('video')
    if(video)return video
    // X sometimes renders playback controls in a sibling layer.
    return [...document.querySelectorAll('video')].find(v=>{
      const r=v.getBoundingClientRect()
      return r.width>80&&r.left<=e.clientX&&r.right>=e.clientX&&r.top<=e.clientY&&r.bottom>=e.clientY&&
        document.elementsFromPoint(e.clientX,e.clientY).includes(v)
    })
  }
  function source(video){
    const status=/^\/(\w+)\/status\/(\d+)/
    const route=location.pathname.match(status)
    if(route&&/\/video\/\d+/.test(location.pathname))return route
    const post=video.closest('article,[data-testid="tweet"]')
    const link=video.closest('a[href*="/status/"]')||Array.from(post?.querySelectorAll('time')||[]).reverse().find(t=>t.compareDocumentPosition(video)&Node.DOCUMENT_POSITION_FOLLOWING)?.closest('a')||post?.querySelector('a[href*="/status/"]')
    return link?.pathname.match(status)||route
  }
  let pressed
  window.addEventListener('pointerdown',e=>{
    pressed=null
    if(!enabled||inFeed()||e.button!==0)return
    const video=clickedVideo(e)
    if(video&&!video.paused)pressed=video
  },true)
  window.addEventListener('click',e=>{
    const before=pressed
    pressed=null
    if(!enabled||inFeed()||e.button!==0||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return
    const control=e.target.closest('button,a,input,textarea,select,[role="slider"],[role="menu"],[contenteditable="true"],[role="button"]')
    if(control&&!control.querySelector('video')&&!control.matches('[data-testid="videoPlayer"]'))return
    const video=clickedVideo(e)
    if(!video||video.paused&&video!==before)return
    const match=source(video)
    if(!match)return
    const [,user,id]=match
    const target=new URL('/'+user+'/status/'+id+'/mediaViewer',location.origin)
    target.searchParams.set('source','tweet')
    target.hash='xswipe-'+Math.round((video.currentTime||0)*1000)
    e.preventDefault()
    e.stopImmediatePropagation()
    chrome.runtime.sendMessage({action:'enterFeed',url:target.href}).catch(()=>{})
  },true)
})()
