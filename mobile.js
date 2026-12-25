(()=>{
 if(location.href!=='https://x.com/home#xswipe-start'&&(!/^#xswipe-\d+$/.test(location.hash)||!location.pathname.match(/\/status\/\d+\/mediaviewer$/)))return
 const ua='Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
 for(const [key,value] of Object.entries({userAgent:ua,platform:'iPhone',maxTouchPoints:5,userAgentData:undefined}))
   Object.defineProperty(navigator,key,{get:()=>value,configurable:true})
 window.ontouchstart=null
})()
