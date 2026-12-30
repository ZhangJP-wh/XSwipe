(()=>{
 if(location.href!=='https://x.com/home#xswipe-start'&&(!/^#xswipe-\d+$/.test(location.hash)||!location.pathname.match(/\/status\/\d+\/media[Vv]iewer$/)))return
 // Start the connections for X's app, posters and media in parallel.
 for(const host of ['abs.twimg.com','pbs.twimg.com','video.twimg.com']){
   const hint=document.createElement('link')
   hint.rel='preconnect'
   hint.href='https://'+host
   document.documentElement?.append(hint)
 }
 const ua='Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Mobile Safari/537.36'
 for(const [key,value] of Object.entries({userAgent:ua,platform:'Linux armv8l',maxTouchPoints:5,userAgentData:undefined}))
   Object.defineProperty(navigator,key,{get:()=>value,configurable:true})
 window.ontouchstart=null
 for(const [key,value] of Object.entries({width:390,availWidth:390,height:844,availHeight:844}))
   Object.defineProperty(screen,key,{get:()=>value,configurable:true})
 const match=window.matchMedia.bind(window)
 window.matchMedia=q=>match(String(q).replace(/\((?:any-)?(?:pointer:\s*coarse|hover:\s*none)\)/gi,'(min-width: 0px)').replace(/\((?:any-)?(?:pointer:\s*fine|hover:\s*hover)\)/gi,'(max-width: 0px)'))
})()
