import {useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";

type Settings={active:boolean;scene:string;intensity:number;performance:string;particleColor:string;particleSize:number;particleSpeed:number;wind:number;opacity:number;accumulationDepth:number;melting:boolean;rainOnWindows:boolean;gravity:number;turbulence:number;brightness:number;particleDensity:number;monitorEnabled:Record<number,boolean>;monitorSettings:Record<number,{scene:string;intensity:number;particleColor:string;offsetX:number;offsetY:number}>;animatedAtmosphere:boolean;weatherTransitions:boolean;wallpaperTransition:string;overlayFpsCap:number;frostEnabled:boolean;frostIntensity:number;fireplaceEnabled:boolean;fairyLights:boolean;fairyLightColour:string};
const defaults:Settings={active:true,scene:"snow",intensity:58,performance:"Balanced",particleColor:"#eaf6ff",particleSize:100,particleSpeed:100,wind:0,opacity:78,accumulationDepth:13,melting:false,rainOnWindows:false,gravity:100,turbulence:40,brightness:100,particleDensity:100,monitorEnabled:{},monitorSettings:{},animatedAtmosphere:true,weatherTransitions:true,wallpaperTransition:"fade",overlayFpsCap:40,frostEnabled:false,frostIntensity:45,fireplaceEnabled:false,fairyLights:false,fairyLightColour:"#f6d58a"};
function readSettings():Settings{
  try{return {...defaults,...JSON.parse(localStorage.getItem("winterfall-settings")||"{}")};}
  catch{return defaults;}
}
type Particle={x:number;y:number;size:number;speed:number;drift:number;alpha:number;phase:number;rotation:number;spin:number;length:number};
type DesktopWindow={id:number;left:number;top:number;right:number;bottom:number;is_fullscreen:boolean;is_taskbar:boolean};
type SnowSurfaceState={depth:number;seen:number;lastLeft:number;lastTop:number;lastRight:number;lastBottom:number;lastSampleTime:number;velocityX:number;velocityY:number;shakeEnergy:number;kind:"window"|"taskbar"|"desktop"};
type FallingSnow={x:number;y:number;vx:number;vy:number;size:number;alpha:number;sourceId:number;age:number};
type SeasonalSurface={rain:number;leaves:number;seen:number};

export default function Overlay(){
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const [settings,setSettings]=useState(readSettings);
  const [frostClearUntil,setFrostClearUntil]=useState(()=>Number(localStorage.getItem("winterfall-frost-cleared-until")||0));
  const ploughStampRef=useRef(Number(localStorage.getItem("winterfall-snowplough-pass")||0));
  const windowsRef=useRef<DesktopWindow[]>([]);
  const snowDepthRef=useRef(new Map<number,SnowSurfaceState>());
  const fallingSnowRef=useRef<FallingSnow[]>([]);
  const seasonalSurfaceRef=useRef(new Map<number,SeasonalSurface>());
  const monitorIndex=Number(new URLSearchParams(window.location.search).get("monitor")||0);
  useEffect(()=>{
    let alive=true;
    const refresh=()=>invoke<DesktopWindow[]>("get_visible_windows").then(items=>{if(alive)windowsRef.current=items}).catch(()=>{});
    refresh();
    const timer=window.setInterval(refresh,50);
    return ()=>{alive=false;window.clearInterval(timer)};
  },[]);
  useEffect(()=>{
    document.documentElement.classList.add("winterfall-overlay-mode");
    const sync=()=>setSettings(readSettings());
    const frostSync=(event:StorageEvent)=>{if(event.key==="winterfall-frost-cleared-until")setFrostClearUntil(Number(event.newValue||0));if(event.key==="winterfall-snowplough-pass"){const stamp=Number(event.newValue||0);if(stamp>ploughStampRef.current){ploughStampRef.current=stamp;for(const state of snowDepthRef.current.values()){if(state.kind==="taskbar"||state.kind==="desktop")state.depth=0;}}}};
    window.addEventListener("storage",sync);window.addEventListener("storage",frostSync);window.addEventListener("winterfall-settings-updated",sync);
    return ()=>{
      document.documentElement.classList.remove("winterfall-overlay-mode");
      window.removeEventListener("storage",sync);window.removeEventListener("storage",frostSync);window.removeEventListener("winterfall-settings-updated",sync);
    };
  },[]);
  useEffect(()=>{
    const canvas=canvasRef.current;
    if(!canvas)return;
    const ctx=canvas.getContext("2d",{alpha:true});
    if(!ctx)return;
    let width=0,height=0,raf=0,last=0,lightning=0,nextFlash=0;
    if(settings.weatherTransitions){const mode=settings.wallpaperTransition||"fade";canvas.style.transition=mode==="none"?"none":"opacity 850ms ease, filter 850ms ease, transform 850ms ease";canvas.style.opacity="0";canvas.style.filter=mode==="dissolve"?"blur(14px)":"none";canvas.style.transform=mode==="zoom"?"scale(1.035)":mode==="drift"?"translateY(8px)":"none";requestAnimationFrame(()=>{canvas.style.opacity="1";canvas.style.filter="blur(0)";canvas.style.transform="none";});}else{canvas.style.transition="none";canvas.style.opacity="1";canvas.style.filter="none";canvas.style.transform="none";}
    let particles:Particle[]=[];
    const quality=settings.performance==="Battery saver"?0.38:settings.performance==="High quality"?1.15:0.72;
    const profileFps=settings.performance==="Battery saver"?24:settings.performance==="High quality"?60:40;
    const frameInterval=1000/Math.min(profileFps,Math.max(15,Math.min(60,settings.overlayFpsCap||40)));
    const monitorConfig=settings.monitorSettings?.[monitorIndex];
    const intensity=monitorConfig?.intensity??settings.intensity;
    const count=Math.min(320,Math.max(0,Math.round(intensity*quality*(settings.particleDensity/100))));
    const scene=monitorConfig?.scene||settings.scene;
    const particleColor=monitorConfig?.particleColor||settings.particleColor;
    const offsetX=monitorConfig?.offsetX||0,offsetY=monitorConfig?.offsetY||0;
    const random=(min:number,max:number)=>min+Math.random()*(max-min);
    const makeParticle=(scatter:boolean):Particle=>({
      x:random(0,width),y:scatter?random(0,height):random(-50,-8),
      size:random(scene==="snow"?.65:1,scene==="snow"?2.65:scene==="rain"||scene==="storm"?2.4:3.2)*(settings.particleSize/100),
      speed:(scene==="rain"||scene==="storm"?random(520,900):scene==="mist"?random(5,18):scene==="snow"?random(17, 62):random(15,52))*(settings.particleSpeed/100)*(settings.gravity/100),
      drift:random(-10,10)+(settings.wind/2)+(random(-1,1)*(settings.turbulence/8)),alpha:random(.28,.82),phase:random(0,Math.PI*2),
      rotation:random(0,Math.PI*2),spin:random(-1.8,1.8),length:random(9,22)
    });
    const resize=()=>{
      const dpr=Math.min(window.devicePixelRatio||1,settings.performance==="Battery saver"?0.9:settings.performance==="High quality"?1.25:1);
      width=window.innerWidth;height=window.innerHeight;
      canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
      canvas.style.width=width+"px";canvas.style.height=height+"px";
      ctx.setTransform(dpr,0,0,dpr,0,0);
      particles=Array.from({length:count},()=>makeParticle(true));
    };
    const reset=(p:Particle)=>Object.assign(p,makeParticle(false),{x:random(0,width)});
    const draw=(time:number)=>{
      if(time-last<frameInterval){raf=requestAnimationFrame(draw);return;}
      const dt=Math.min((time-last)/1000||0,.05);last=time;
      ctx.clearRect(0,0,width,height);
      const dpr=Math.max(1,window.devicePixelRatio||1);
      const screenOffsetX=(window.screenX||0)*dpr;
      const screenOffsetY=(window.screenY||0)*dpr;
      if(settings.monitorEnabled?.[monitorIndex]===false){raf=requestAnimationFrame(draw);return;}
      // Native Windows detection distinguishes borderless full-screen apps from maximized windows.
      const monitorLeft=screenOffsetX,monitorTop=screenOffsetY;
      const monitorRight=monitorLeft+width*dpr,monitorBottom=monitorTop+height*dpr;
      const fullscreen=windowsRef.current.some(win=>win.is_fullscreen&&
        win.left<monitorRight&&win.right>monitorLeft&&win.top<monitorBottom&&win.bottom>monitorTop);
      if(fullscreen){snowDepthRef.current.clear();fallingSnowRef.current=[];seasonalSurfaceRef.current.clear();raf=requestAnimationFrame(draw);return;}
      ctx.save();ctx.translate(offsetX,offsetY);
      const monitorWindows=windowsRef.current.filter(win=>
        win.right>monitorLeft&&win.left<monitorRight&&win.bottom>monitorTop&&win.top<monitorBottom
      );
      const bottomTaskbar=monitorWindows.some(win=>win.is_taskbar&&win.bottom>=monitorBottom-5);
      let desktopState=snowDepthRef.current.get(0);
      if(scene==="snow"&&settings.active&&settings.animatedAtmosphere!==false&&intensity>0){
        // Snow engine v2: each horizontal surface owns a stable snow depth.
        // Flakes collide with the top of the accumulated layer, not the raw window edge.
        const live = new Set<number>();
        const randomBetween = (a:number,b:number)=>a+Math.random()*(b-a);
        const surfaces = monitorWindows.map(win=>({
          id:win.id,
          left:(win.left-monitorLeft)/dpr,
          right:(win.right-monitorLeft)/dpr,
          top:(win.top-monitorTop)/dpr,
          taskbar:win.is_taskbar,
          win
        })).filter(s=>s.right>0&&s.left<width&&s.top>=0&&s.top<=height)
          .sort((a,b)=>a.top-b.top);
        for(const surface of surfaces){
          live.add(surface.id);
          let state=snowDepthRef.current.get(surface.id);
          if(!state){
            state={depth:0,seen:time,lastLeft:surface.win.left,lastTop:surface.win.top,lastRight:surface.win.right,lastBottom:surface.win.bottom,
              lastSampleTime:time,velocityX:0,velocityY:0,shakeEnergy:0,kind:surface.taskbar?"taskbar":"window"};
          }
          const elapsed=Math.max(.025,Math.min(.2,(time-state.lastSampleTime)/1000||.05));
          const dx=surface.win.left-state.lastLeft,dy=surface.win.top-state.lastTop;
          const vx=dx/elapsed,vy=dy/elapsed,speed=Math.hypot(vx,vy);
          const acceleration=Math.hypot(vx-state.velocityX,vy-state.velocityY)/elapsed;
          state.shakeEnergy=Math.max(0,state.shakeEnergy*.82+Math.max(0,acceleration-900)*elapsed);
          const shake=state.shakeEnergy>650&&speed>85;
          if(state.depth>0.8&&(speed>180||shake)){
            const fraction=shake?.72:Math.min(.58,.18+(speed-180)/1500);
            const amount=state.depth*fraction;
            const pieces=Math.min(24,Math.max(3,Math.ceil(amount*1.6)));
            for(let n=0;n<pieces&&fallingSnowRef.current.length<360;n++){
              fallingSnowRef.current.push({
                x:randomBetween(surface.left,surface.right),
                y:surface.top-state.depth*randomBetween(.35,.95),
                vx:-vx*.16/dpr+randomBetween(-38,38),
                vy:randomBetween(35,115)+Math.abs(vy)*.05/dpr,
                size:randomBetween(1.1,2.8),alpha:randomBetween(.55,.9),sourceId:surface.id,age:0
              });
            }
            state.depth=Math.max(0,state.depth-amount);
            state.shakeEnergy*=.2;
          }
          state.velocityX=vx;state.velocityY=vy;state.lastLeft=surface.win.left;state.lastTop=surface.win.top;
          state.lastRight=surface.win.right;state.lastBottom=surface.win.bottom;state.lastSampleTime=time;state.seen=time;
          state.kind=surface.taskbar?"taskbar":"window";
          // Give every exposed horizontal surface a slow baseline snowfall deposit.
          // Individual flake collisions add detail, but must not be the only way a
          // normal stationary window can ever build a visible snow cap.
          if(state.depth<settings.accumulationDepth){
            // Target a clearly visible cap within roughly five seconds at
            // the default intensity, while respecting the user's depth limit.
            const snowfallRate=(intensity/58)*1.25;
            state.depth=Math.min(settings.accumulationDepth,state.depth+dt*snowfallRate);
          }
          if(settings.melting||settings.fireplaceEnabled)state.depth=Math.max(0,state.depth-dt*(settings.fireplaceEnabled?.48:.12));
          snowDepthRef.current.set(surface.id,state);
        }
        if(!bottomTaskbar){
          let state=snowDepthRef.current.get(0);
          if(!state)state={depth:0,seen:time,lastLeft:0,lastTop:0,lastRight:width,lastBottom:height,lastSampleTime:time,velocityX:0,velocityY:0,shakeEnergy:0,kind:"desktop"};
          state.seen=time;if(settings.melting||settings.fireplaceEnabled)state.depth=Math.max(0,state.depth-dt*(settings.fireplaceEnabled?.48:.12));
          snowDepthRef.current.set(0,state);live.add(0);
        }else{const state=snowDepthRef.current.get(0);if(state)state.depth=0;}

        // Integrate falling flakes and deposit every collision onto the nearest exposed surface.
        const falling=fallingSnowRef.current;
        for(let i=falling.length-1;i>=0;i--){
          const p=falling[i],oldY=p.y;p.age+=dt;p.vy+=430*dt;p.vx*=Math.pow(.985,dt*60);
          p.x+=p.vx*dt;p.y+=p.vy*dt;
          let target:{id:number;surfaceY:number}|null=null;
          for(const s of surfaces){
            if(s.id===p.sourceId||p.x<s.left||p.x>s.right)continue;
            const state=snowDepthRef.current.get(s.id);if(!state)continue;
            const surfaceY=s.top-Math.min(state.depth,s.taskbar?5:state.depth);
            if(oldY<=surfaceY&&p.y>=surfaceY&&(!target||surfaceY<target.surfaceY))target={id:s.id,surfaceY};
          }
          if(!target&&!bottomTaskbar&&p.y>=height-1)target={id:0,surfaceY:height-1};
          if(target){
            const state=snowDepthRef.current.get(target.id);
            if(state)state.depth=Math.min(settings.accumulationDepth,state.depth+Math.max(.12,p.size*.38));
            falling.splice(i,1);continue;
          }
          if(p.y>height+24||p.x<-35||p.x>width+35||p.age>7)falling.splice(i,1);
        }

        const ridge=(left:number,right:number,y:number,depth:number,seed:number)=>{
          if(right-left<5||depth<.2)return;
          const steps=Math.max(8,Math.ceil((right-left)/5));
          ctx.beginPath();ctx.moveTo(left,y+1);
          for(let k=0;k<=steps;k++){
            const x=left+(right-left)*k/steps;
            const broad=Math.sin(x*.012+seed)*.22+Math.sin(x*.031+seed*.7)*.13;
            const grain=Math.sin(x*.19+seed*2.1)*.045;
            const mound=Math.max(.16,.68+broad+grain);
            ctx.lineTo(x,y-depth*mound);
          }
          ctx.lineTo(right,y+1);ctx.closePath();
          const snow=ctx.createLinearGradient(0,y-depth,0,y+2);
          snow.addColorStop(0,"rgba(255,255,255,.99)");
          snow.addColorStop(.32,"rgba(239,248,253,.96)");
          snow.addColorStop(1,"rgba(196,216,229,.78)");
          ctx.fillStyle=snow;ctx.shadowColor="rgba(4,15,25,.24)";ctx.shadowBlur=3;ctx.shadowOffsetY=1;ctx.fill();
          ctx.shadowBlur=0;ctx.shadowOffsetY=0;
          ctx.strokeStyle="rgba(255,255,255,.94)";ctx.lineWidth=Math.min(1.5,.55+depth*.035);
          ctx.beginPath();ctx.moveTo(left,y-depth*.45);
          ctx.bezierCurveTo(left+(right-left)*.22,y-depth*.88,left+(right-left)*.7,y-depth*.8,right,y-depth*.42);ctx.stroke();
          // Fine icy grains catch light along the uneven ridge.
          ctx.fillStyle="rgba(255,255,255,.58)";
          for(let k=0;k<Math.min(90,Math.floor((right-left)/7));k++){
            const x=left+((k*47+seed*13)%(Math.max(1,Math.floor(right-left))));
            const yy=y-depth*(.35+((k*29)%50)/100);
            ctx.globalAlpha=.25+(k%4)*.1;ctx.fillRect(x,yy,.7+(k%2)*.45,.7);
          }
          ctx.globalAlpha=1;
        };
        // Clip each edge where another visible window covers it.
        for(let i=0;i<surfaces.length;i++){
          const s=surfaces[i],state=snowDepthRef.current.get(s.id);if(!state)continue;
          const y=s.top,depth=s.taskbar?Math.min(5,state.depth):state.depth;
          let spans:[number,number][]=[[Math.max(0,s.left),Math.min(width,s.right)]];
          for(let j=0;j<i&&spans.length;j++){
            const cover=surfaces[j];if(cover.top>y||cover.win.bottom/ dpr<monitorTop+y)continue;
            const next:[number,number][]=[];
            for(const [a,b] of spans){
              if(cover.right<=a||cover.left>=b){next.push([a,b]);continue;}
              if(cover.left-a>4)next.push([a,cover.left]);
              if(b-cover.right>4)next.push([cover.right,b]);
            }
            spans=next;
          }
          for(const [a,b] of spans)ridge(a,b,y,depth,s.id);
        }
        const desktop=snowDepthRef.current.get(0);
        if(!bottomTaskbar&&desktop)ridge(0,width,height-1,Math.min(5,desktop.depth),7919);
        for(const p of falling){
          ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.age*1.8);
          ctx.globalAlpha=p.alpha;ctx.fillStyle="#f8fcff";
          ctx.shadowColor="rgba(220,242,255,.8)";ctx.shadowBlur=3;
          ctx.beginPath();ctx.ellipse(0,0,p.size*1.25,p.size*.72,0,0,Math.PI*2);ctx.fill();
          ctx.restore();
        }
        ctx.globalAlpha=1;
        for(const p of particles){
          const previousY=p.y;
          p.y+=p.speed*dt;p.x+=(p.drift+Math.sin(time/1300+p.phase)*7)*dt;
          let landed=false,landingTop=Infinity;
          for(const s of surfaces){
            if(p.x<s.left||p.x>s.right)continue;
            const state=snowDepthRef.current.get(s.id);if(!state)continue;
            const top=s.top-Math.min(state.depth,s.taskbar?5:state.depth);
            if(previousY<=top&&p.y>=top&&top<landingTop){
              landingTop=top;state.depth=Math.min(settings.accumulationDepth,state.depth+Math.max(.14,p.size*.32));landed=true;
            }
          }
          if(!landed&&!bottomTaskbar&&previousY<=height&&p.y>=height){
            if(desktop)desktop.depth=Math.min(settings.accumulationDepth,desktop.depth+Math.max(.12,p.size*.26));
            landed=true;
          }
          if(landed||p.y>height+12)reset(p);
          if(p.x<-12)p.x=width+8;if(p.x>width+12)p.x=-8;
          const visibility=Math.min(1,p.alpha*(settings.opacity/100)*(settings.brightness/100));
          ctx.save();ctx.translate(p.x,p.y);
          const sway=Math.sin(time/720+p.phase)*.22;
          ctx.rotate(p.rotation+sway);
          ctx.globalAlpha=visibility;
          ctx.fillStyle=particleColor;
          if(p.size<1.05){
            ctx.beginPath();ctx.arc(0,0,p.size*.72,0,Math.PI*2);ctx.fill();
          }else{
            ctx.shadowColor="rgba(225,243,255,.72)";ctx.shadowBlur=p.size*2.1;
            ctx.beginPath();ctx.ellipse(0,0,p.size*.82,p.size*.62,0,0,Math.PI*2);ctx.fill();
            ctx.shadowBlur=0;
            ctx.strokeStyle="rgba(255,255,255,.7)";ctx.lineWidth=Math.max(.35,p.size*.19);
            ctx.beginPath();ctx.moveTo(-p.size*.72,0);ctx.lineTo(p.size*.72,0);
            ctx.moveTo(0,-p.size*.68);ctx.lineTo(0,p.size*.68);
            if(p.size>1.8){ctx.moveTo(-p.size*.48,-p.size*.42);ctx.lineTo(p.size*.48,p.size*.42);ctx.moveTo(-p.size*.48,p.size*.42);ctx.lineTo(p.size*.48,-p.size*.42);}
            ctx.stroke();
          }
          ctx.restore();ctx.globalAlpha=1;
        }
        for(const [id,state] of snowDepthRef.current){
          if(id!==0&&!live.has(id)&&time-state.seen>1800)snowDepthRef.current.delete(id);
        }
      }
      // Phase 3: subtle frost on window glass, with a temporary clear state from the scraper object.
      if(settings.active&&settings.frostEnabled&&Date.now()>frostClearUntil){
        const strength=Math.max(.08,Math.min(1,(settings.frostIntensity||45)/100));
        for(const win of windowsRef.current){
          const left=Math.max(0,(win.left-monitorLeft)/dpr),right=Math.min(width,(win.right-monitorLeft)/dpr);
          const top=Math.max(0,(win.top-monitorTop)/dpr),bottom=Math.min(height,(win.bottom-monitorTop)/dpr);
          if(right-left<90||bottom-top<70)continue;
          ctx.save();ctx.beginPath();ctx.rect(left,top,right-left,bottom-top);ctx.clip();
          const edge=ctx.createLinearGradient(0,top,0,top+Math.min(105,(bottom-top)*.34));
          edge.addColorStop(0,"rgba(220,244,255,"+(.20*strength)+")");edge.addColorStop(1,"rgba(220,244,255,0)");
          ctx.fillStyle=edge;ctx.fillRect(left,top,right-left,Math.min(105,(bottom-top)*.34));
          const side=ctx.createLinearGradient(left,0,left+Math.min(70,(right-left)*.18),0);
          side.addColorStop(0,"rgba(225,245,255,"+(.13*strength)+")");side.addColorStop(1,"rgba(225,245,255,0)");
          ctx.fillStyle=side;ctx.fillRect(left,top,Math.min(70,(right-left)*.18),bottom-top);
          for(let n=0;n<Math.min(26,Math.floor((right-left)/35));n++){
            const x=left+((n*67+win.id%31)%(Math.max(1,Math.floor(right-left))));
            const y=top+((n*43+win.id%23)%Math.max(1,Math.floor(Math.min(92,bottom-top))));
            ctx.beginPath();ctx.arc(x,y,1+(n%3),0,Math.PI*2);ctx.fillStyle="rgba(242,251,255,"+(.18*strength)+")";ctx.fill();
          }
          ctx.restore();
        }
      }
      // Phase 3: warm fireplace glow at the bottom of each display.
      if(settings.active&&settings.fireplaceEnabled){
        const warm=ctx.createRadialGradient(width*.5,height+20,5,width*.5,height+20,Math.max(width*.7,240));
        warm.addColorStop(0,"rgba(255,153,75,.16)");warm.addColorStop(1,"rgba(255,153,75,0)");
        ctx.fillStyle=warm;ctx.fillRect(0,0,width,height);
      }
      // Phase 3: fairy lights follow the top edges of visible application windows.
      if(settings.active&&settings.fairyLights){
        for(const win of windowsRef.current){
          const left=Math.max(0,(win.left-monitorLeft)/dpr),right=Math.min(width,(win.right-monitorLeft)/dpr);
          const top=(win.top-monitorTop)/dpr;
          if(right-left<100||top<0||top>height)continue;
          ctx.save();ctx.strokeStyle="rgba(210,220,226,.55)";ctx.lineWidth=1.4;ctx.beginPath();
          for(let x=left;x<=right;x+=18){const y=top+5+Math.sin((x-left)*.035)*3;if(x===left)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
          ctx.stroke();
          for(let x=left+8;x<right;x+=28){const y=top+5+Math.sin((x-left)*.035)*3;ctx.beginPath();ctx.arc(x,y+5,2.7,0,Math.PI*2);ctx.fillStyle=settings.fairyLightColour||"#f6d58a";ctx.shadowColor=settings.fairyLightColour||"#f6d58a";ctx.shadowBlur=8;ctx.fill();}
          ctx.restore();
        }
      }
      if(settings.active&&settings.rainOnWindows&&(scene==="rain"||scene==="storm")){
        const dpr=Math.max(1,window.devicePixelRatio||1);
        for(const win of windowsRef.current){
          const left=Math.max(0,(win.left-monitorLeft)/dpr),right=Math.min(width,(win.right-monitorLeft)/dpr);
          const top=Math.max(0,(win.top-monitorTop)/dpr),bottom=Math.min(height,(win.bottom-monitorTop)/dpr);
          if(right-left<80||bottom-top<80)continue;
          ctx.save();ctx.beginPath();ctx.rect(left,top,right-left,bottom-top);ctx.clip();
          for(let k=0;k<18;k++){
            const seed=(win.id%997+k*53)%997;
            const x=left+(seed/997)*(right-left);
            const y=top+(((seed*37+Math.floor(time/55)*3)%997)/997)*(bottom-top);
            ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-1.2,y+5+((k%3)*2));
            ctx.strokeStyle="rgba(190,220,238,"+(.13+(k%4)*.035)*(settings.opacity/100)+")";ctx.lineWidth=1;ctx.stroke();
          }
          ctx.restore();
        }
      }
      if(settings.active&&settings.animatedAtmosphere!==false&&intensity>0){
        if(scene==="rain"||scene==="storm"){
          const surfaces=monitorWindows.filter(win=>win.is_taskbar).map(win=>({
            id:win.id,left:(win.left-monitorLeft)/dpr,right:(win.right-monitorLeft)/dpr,y:(win.top-monitorTop)/dpr
          }));
          if(!bottomTaskbar)surfaces.push({id:0,left:0,right:width,y:height-1});
          for(const surface of surfaces){
            let state=seasonalSurfaceRef.current.get(surface.id);
            if(!state){state={rain:0,leaves:0,seen:time};seasonalSurfaceRef.current.set(surface.id,state);}
            state.rain=Math.max(0,state.rain-dt*.012);state.seen=time;
          }
          for(const p of particles){
            const previousY=p.y;
            p.y+=p.speed*dt;p.x+=(p.drift-45)*dt;
            let hit=false;
            for(const surface of surfaces){
              if(p.x>=surface.left&&p.x<=surface.right&&previousY<=surface.y&&p.y>=surface.y){
                const state=seasonalSurfaceRef.current.get(surface.id);
                if(state)state.rain=Math.min(9,state.rain+.12+p.size*.12);
                hit=true;break;
              }
            }
            if(hit||p.y>height+30)reset(p);
            ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-5,p.y+p.length);
            ctx.globalAlpha=p.alpha*(settings.opacity/100);ctx.strokeStyle=particleColor;ctx.lineWidth=p.size*.75;ctx.stroke();ctx.globalAlpha=1;
          }
          // Shallow reflective water gathers along the real taskbar edge or desktop edge.
          for(const surface of surfaces){
            const state=seasonalSurfaceRef.current.get(surface.id);if(!state||state.rain<.08)continue;
            const depth=Math.min(5,state.rain*.58),span=surface.right-surface.left;
            const gradient=ctx.createLinearGradient(0,surface.y-depth,0,surface.y+2);
            gradient.addColorStop(0,"rgba(95,165,190,.05)");gradient.addColorStop(.55,"rgba(66,132,160,"+Math.min(.34,.08+state.rain*.025)+")");gradient.addColorStop(1,"rgba(25,65,87,.12)");
            ctx.fillStyle=gradient;ctx.beginPath();ctx.moveTo(surface.left,surface.y);ctx.lineTo(surface.left,surface.y-depth*.35);
            ctx.quadraticCurveTo(surface.left+span*.25,surface.y-depth,surface.left+span*.5,surface.y-depth*.48);
            ctx.quadraticCurveTo(surface.left+span*.76,surface.y-depth*.95,surface.right,surface.y-depth*.28);
            ctx.lineTo(surface.right,surface.y+1);ctx.closePath();ctx.fill();
            for(let ripple=0;ripple<Math.min(5,Math.floor(state.rain));ripple++){
              const x=surface.left+((ripple*137+surface.id*19+Math.floor(time/180)*3)%(Math.max(1,span)));
              const y=surface.y-depth*(.25+((ripple*17)%50)/100);
              ctx.beginPath();ctx.ellipse(x,y,2.5+(ripple%2)*2,.7,0,0,Math.PI*2);
              ctx.strokeStyle="rgba(190,229,242,.42)";ctx.lineWidth=.7;ctx.stroke();
            }
          }
        }
        if(scene==="autumn"||scene==="cherry"){
          const surfaces=scene==="autumn"?monitorWindows.filter(win=>win.is_taskbar).map(win=>({
            id:win.id,left:(win.left-monitorLeft)/dpr,right:(win.right-monitorLeft)/dpr,y:(win.top-monitorTop)/dpr
          })):[];
          if(scene==="autumn"&&!bottomTaskbar)surfaces.push({id:0,left:0,right:width,y:height-1});
          for(const surface of surfaces){
            let state=seasonalSurfaceRef.current.get(surface.id);
            if(!state){state={rain:0,leaves:0,seen:time};seasonalSurfaceRef.current.set(surface.id,state);}
            state.seen=time;
          }
          for(const p of particles){
            const previousY=p.y;
            p.y+=p.speed*dt;p.x+=(p.drift+Math.sin(time/900+p.phase)*24)*dt;p.rotation+=p.spin*dt;
            let landed=false;
            if(scene==="autumn"){
              for(const surface of surfaces){
                if(p.x>=surface.left&&p.x<=surface.right&&previousY<=surface.y&&p.y>=surface.y){
                  const state=seasonalSurfaceRef.current.get(surface.id);
                  if(state)state.leaves=Math.min(12,state.leaves+.22+p.size*.07);
                  landed=true;break;
                }
              }
            }
            if(landed||p.y>height+20)reset(p);
            if(p.x<-20)p.x=width+12;if(p.x>width+20)p.x=-12;
            ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rotation);
            ctx.fillStyle=scene==="autumn"?"rgba(220,143,70,"+(p.alpha*settings.opacity*settings.brightness/10000)+")":"rgba(246,178,197,"+(p.alpha*settings.opacity*settings.brightness/10000)+")";
            ctx.beginPath();
            if(scene==="autumn"){ctx.ellipse(0,0,p.size*1.7,p.size*.8,0,0,Math.PI*2);}
            else{ctx.moveTo(0,-p.size);ctx.bezierCurveTo(p.size*2,-p.size*1.8,p.size*2.3,p.size,0,p.size*1.5);ctx.bezierCurveTo(-p.size*2.3,p.size,-p.size*2,-p.size*1.8,0,-p.size);}
            ctx.fill();ctx.restore();
          }
          // Layered leaf litter builds up in little drifts on the taskbar, not at an arbitrary screen line.
          if(scene==="autumn"){
            for(const surface of surfaces){
              const state=seasonalSurfaceRef.current.get(surface.id);if(!state||state.leaves<.1)continue;
              const countLeaves=Math.min(72,Math.ceil(state.leaves*5)),span=surface.right-surface.left;
              for(let leaf=0;leaf<countLeaves;leaf++){
                const seed=(leaf*137+surface.id*31)%997;
                const x=surface.left+(seed/997)*span;
                const y=surface.y-1-((leaf*19)%Math.max(2,Math.ceil(Math.min(7,state.leaves))));
                ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(leaf*8.7)*.7);
                ctx.fillStyle=["#b85e32","#d58a3e","#e2ad55","#874b32","#c97736"][leaf%5];
                ctx.beginPath();ctx.ellipse(0,0,2.1+(leaf%3)*.65,1.15,0,0,Math.PI*2);ctx.fill();
                ctx.strokeStyle="rgba(255,221,164,.42)";ctx.lineWidth=.45;ctx.beginPath();ctx.moveTo(-1.4,0);ctx.lineTo(1.4,0);ctx.stroke();ctx.restore();
              }
            }
          }
        }
        if(scene==="meadow"){
          for(const p of particles){
            p.phase+=dt*1.6;p.y+=Math.sin(p.phase)*dt*7;p.x+=Math.cos(p.phase*.7)*dt*8;
            if(p.x<0)p.x=width;if(p.x>width)p.x=0;
            const glow=(.35+.45*(.5+.5*Math.sin(time/500+p.phase)))*(settings.opacity/100)*(settings.brightness/100);
            ctx.beginPath();ctx.arc(p.x,p.y,p.size*1.35,0,Math.PI*2);
            ctx.fillStyle="rgba(255,224,139,"+glow+")";ctx.shadowColor="#ffe29a";ctx.shadowBlur=12;ctx.fill();ctx.shadowBlur=0;
          }
        }
        if(scene==="mist"){
          for(const p of particles){
            p.x+=p.speed*dt;p.y+=Math.sin(time/1800+p.phase)*dt*5;
            if(p.x>width+180){p.x=-220;p.y=random(0,height);}
            const radius=80+p.size*45;
            const gradient=ctx.createRadialGradient(p.x,p.y,2,p.x,p.y,radius);
            gradient.addColorStop(0,"rgba(190,211,220,"+(p.alpha*.09*settings.opacity/100*settings.brightness/100)+")");
            gradient.addColorStop(1,"rgba(190,211,220,0)");
            ctx.fillStyle=gradient;ctx.fillRect(p.x-radius,p.y-radius,radius*2,radius*2);
          }
        }
        if(scene==="storm"){
          if(time>nextFlash){lightning=random(.12,.32)*(settings.opacity/100)*(settings.brightness/100);nextFlash=time+random(3800,8500);}
          if(lightning>0){ctx.fillStyle="rgba(210,226,255,"+lightning+")";ctx.fillRect(0,0,width,height);lightning*=.84;if(lightning<.015)lightning=0;}
        }
      }
      ctx.restore();
      raf=requestAnimationFrame(draw);
    };
    resize();
    window.addEventListener("resize",resize);
    raf=requestAnimationFrame(draw);
    return ()=>{cancelAnimationFrame(raf);window.removeEventListener("resize",resize);};
  },[settings,frostClearUntil]);
  return <div className="overlay-root" aria-hidden="true"><canvas ref={canvasRef}/></div>;
}
