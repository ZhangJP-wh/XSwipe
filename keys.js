(()=>{
  const viewer=()=>/^\/\w+\/status\/\d+\/mediaviewer\/?$/i.test(location.pathname)
  if(!viewer()||!/^#xswipe-\d+$/.test(location.hash))return

  function currentVideo(){
    let best,area=0
    for(const video of document.querySelectorAll('video')){
      const r=video.getBoundingClientRect()
      const width=Math.max(0,Math.min(innerWidth,r.right)-Math.max(0,r.left))
      const height=Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top))
      const score=width*height
      if(score>area||(score===area&&score>0&&!video.paused)){
        best=video
        area=score
      }
    }
    return best
  }

  let timer,notice
  function showTime(video){
    if(!notice){
      notice=document.createElement('div')
      notice.style.cssText='position:fixed;bottom:23%;left:50%;transform:translateX(-50%);pointer-events:none;background:#000c;color:white;font:600 15px system-ui;padding:7px 14px;border-radius:24px;z-index:2147483647;white-space:nowrap'
      notice.setAttribute('role','status')
    }
    const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
    notice.textContent=clock(video.currentTime)+' / '+clock(video.duration)
    document.body.append(notice)
    clearTimeout(timer)
    timer=setTimeout(()=>notice.remove(),1000)
  }

  let last=-Infinity
  function move(video,dir){
    if(performance.now()-last<350)return
    last=performance.now()
    notice?.remove()
    const start=location.href,stamp=last
    function wheel(){
      if(location.href!==start||stamp!==last||!video.isConnected)return
      const x=innerWidth/2,y=innerHeight/2
      const target=document.elementFromPoint(x,y)||video
      target.dispatchEvent(new WheelEvent('wheel',{deltaY:dir*innerHeight,bubbles:true,cancelable:true,clientX:x,clientY:y}))
    }
    for(let el=video.parentElement;el;el=el.parentElement){
      if(el.clientHeight<innerHeight*.5||el.scrollHeight<=el.clientHeight+4)continue
      const css=getComputedStyle(el)
      if(!/auto|scroll|overlay/.test(css.overflowY)&&css.scrollSnapType==='none'&&el!==document.scrollingElement)continue
      const before=el.scrollTop
      el.scrollBy({top:dir*el.clientHeight,behavior:'smooth'})
      setTimeout(()=>{if(el.scrollTop===before)wheel()},600)
      return
    }
    wheel()
  }

  window.addEventListener('keydown',e=>{
    if(!viewer()||e.isComposing||e.metaKey||e.altKey||e.ctrlKey||e.shiftKey||
       !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return
    const target=e.composedPath()[0]
    if(target.isContentEditable||target.closest?.('input,textarea,select,[role="textbox"],[role="menu"],[role="listbox"],[role="slider"]'))return
    const video=currentVideo()
    if(!video)return
    const vertical=e.key==='ArrowUp'||e.key==='ArrowDown'
    if(!vertical&&(!Number.isFinite(video.duration)||video.duration<=0))return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(vertical){
      if(!e.repeat)move(video,e.key==='ArrowDown'?1:-1)
    }else{
      video.currentTime=Math.min(video.duration,Math.max(0,video.currentTime+(e.key==='ArrowRight'?10:-10)))
      showTime(video)
    }
  },true)
})()
