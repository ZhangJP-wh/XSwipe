// Both endpoints are isolated extension scripts. Frames stay in Chrome.
function sendPreview(port,video){
  const canvas=document.createElement('canvas')
  const ctx=canvas.getContext('2d',{alpha:false})
  const src=video.currentSrc
  let timer,waiting=false
  const stop=()=>{clearInterval(timer);port.disconnect()}
  port.onDisconnect.addListener(()=>clearInterval(timer))
  port.onMessage.addListener(()=>{waiting=false})
  function frame(){
    if(!video.isConnected||src!==video.currentSrc||video.ended)return stop()
    if(waiting||video.readyState<2)return
    try{
      const scale=Math.min(1,800/Math.max(video.videoWidth,video.videoHeight))
      canvas.width=Math.round(video.videoWidth*scale)
      canvas.height=Math.round(video.videoHeight*scale)
      ctx.drawImage(video,0,0,canvas.width,canvas.height)
      waiting=true
      port.postMessage({image:canvas.toDataURL('image/jpeg',0.75),time:video.currentTime})
    }catch{stop()}
  }
  timer=setInterval(frame,80)
  frame()
  setTimeout(stop,30000)
}

function previewViewer(){
  const port=chrome.runtime.connect({name:'preview'})
  const host=document.createElement('div')
  host.style.cssText='all:initial;position:fixed;inset:0;background:black;z-index:2147483647;pointer-events:none'
  const root=host.attachShadow({mode:'closed'})
  const image=new Image()
  image.style.cssText='width:100%;height:100%;object-fit:contain'
  const note=document.createElement('div')
  note.style.cssText='position:absolute;bottom:20px;width:100%;text-align:center;color:white;font:13px system-ui;text-shadow:0 1px 4px black'
  note.textContent='推荐流加载中…'
  root.append(image,note)
  let stopped=false,time,expiry
  function stop(){
    if(stopped)return
    stopped=true
    clearTimeout(expiry)
    host.remove()
    port.disconnect()
  }
  port.onDisconnect.addListener(stop)
  port.onMessage.addListener(data=>{
    if(stopped)return
    time=data.time
    image.src=data.image
    if(!host.isConnected)document.documentElement.append(host)
    clearTimeout(expiry)
    expiry=setTimeout(stop,1500)
    port.postMessage(true)
  })
  window.addEventListener('pagehide',stop,{once:true})
  window.addEventListener('pointerdown',stop,{once:true,capture:true})
  return {stop,get time(){return time}}
}
