import {useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";

type Settings={active:boolean;scene:string;intensity:number;performance:string;particleColor:string;particleSize:number;particleSpeed:number;wind:number;opacity:number;accumulationDepth:number;melting:boolean;rainOnWindows:boolean;gravity:number;turbulence:number;brightness:number;particleDensity:number;monitorEnabled:Record<number,boolean>;monitorSettings:Record<number,{scene:string;intensity:number;particleColor:string;offsetX:number;offsetY:number}>;animatedAtmosphere:boolean;weatherTransitions:boolean;wallpaperTransition:string;overlayFpsCap:number};
const defaults:Settings={active:true,scene:"snow",intensity:58,performance:"Balanced",particleColor:"#eaf6ff",particleSize:100,particleSpeed:100,wind:0,opacity:78,accumulationDepth:13,melting:false,rainOnWindows:false,gravity:100,turbulence:40,brightness:100,particleDensity:100,monitorEnabled:{},monitorSettings:{},animatedAtmosphere:true,weatherTransitions:true,wallpaperTransition:"fade",overlayFpsCap:40};
function readSettings():Settings{
  try{return {...defaults,...JSON.parse(localStorage.getItem("winterfall-settings")||"{}")};}
  catch{return defaults;}
}
type Particle={x:number;y:number;size:number;speed:number;drift:number;alpha:number;phase:number;rotation:number;spin:number;length:number};
type DesktopWindow={id:number;left:number;top:number;right:number;bottom:number};
type WindowMotion={vx:number;vy:number;speed:number;shakeEnergy:number;lastSample:number;lastSeen:number;releaseCount:number;releaseStrength:number;lastReleaseAt:number};
type LooseSnow={x:number;y:number;vx:number;vy:number;size:number;alpha:number;rotation:number;spin:number;life:number;sourceId:number};

export default function Overlay(){
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const [settings,setSettings]=useState(readSettings);
  const windowsRef=useRef<DesktopWindow[]>([]);
  const snowDepthRef=useRef(new Map<number,{depth:number;seen:number}>());
  const motionRef=useRef(new Map<number,WindowMotion>());
  const monitorIndex=Number(new URLSearchParams(window.location.search).get("monitor")||0);
  useEffect(()=>{
    let alive=true;
    let refreshing=false;
    const refresh=async()=>{
      if(refreshing)return;
      refreshing=true;
      try{
        const items=await invoke<DesktopWindow[]>("get_visible_windows");
        if(!alive)return;
        const now=performance.now();
        const activeIds=new Set<number>();
        for(const item of items){
          activeIds.add(item.id);
          const previous=motionRef.current.get(item.id);
          if(!previous){
            motionRef.current.set(item.id,{vx:0,vy:0,speed:0,shakeEnergy:0,lastSample:now,lastSeen:now,releaseCount:0,releaseStrength:0,lastReleaseAt:0});
            continue;
          }
          const elapsed=Math.max(16,now-previous.lastSample);
          const dx=item.left-(windowsRef.current.find(w=>w.id===item.id)?.left??item.left);
          const dy=item.top-(windowsRef.current.find(w=>w.id===item.id)?.top??item.top);
          const rawVx=dx/elapsed*1000,rawVy=dy/elapsed*1000;
          const vx=previous.vx*.35+rawVx*.65,vy=previous.vy*.35+rawVy*.65;
          const speed=Math.hypot(vx,vy);
          let shakeEnergy=Math.max(0,previous.shakeEnergy-elapsed/680);
          const reversedX=previous.vx*rawVx< -18000&&Math.abs(previous.vx)>130&&Math.abs(rawVx)>130;
          const reversedY=previous.vy*rawVy< -18000&&Math.abs(previous.vy)>130&&Math.abs(rawVy)>130;
          if(reversedX||reversedY)shakeEnergy+=.78;
          let releaseCount=previous.releaseCount,releaseStrength=previous.releaseStrength,lastReleaseAt=previous.lastReleaseAt;
          if(speed>920&&now-lastReleaseAt>420){releaseCount++;releaseStrength=.24;lastReleaseAt=now;}
          else if(speed>480&&now-lastReleaseAt>650){releaseCount++;releaseStrength=.12;lastReleaseAt=now;}
          if(shakeEnergy>=1.2&&now-lastReleaseAt>300){releaseCount++;releaseStrength=.72;lastReleaseAt=now;shakeEnergy*=.2;}
          motionRef.current.set(item.id,{vx,vy,speed,shakeEnergy,lastSample:now,lastSeen:now,releaseCount,releaseStrength,lastReleaseAt});
        }
        for(const [id,motion] of motionRef.current)if(!activeIds.has(id)&&now-motion.lastSeen>5000)motionRef.current.delete(id);
        windowsRef.current=items;
      }catch{}
      finally{refreshing=false;}
    };
    refresh();
    const timer=window.setInterval(refresh,120);
    return ()=>{alive=false;window.clearInterval(timer)};
  },[]);
  useEffect(()=>{
    document.documentElement.classList.add("winterfall-overlay-mode");
    const sync=()=>setSettings(readSettings());
    window.addEventListener("storage",sync);window.addEventListener("winterfall-settings-updated",sync);
    return ()=>{
      document.documentElement.classList.remove("winterfall-overlay-mode");
      window.removeEventListener("storage",sync);window.removeEventListener("winterfall-settings-updated",sync);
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
    let looseSnow:LooseSnow[]=[];
    const handledReleases=new Map<number,number>();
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
      size:random(1,scene==="rain"||scene==="storm"?2.4:3.2)*(settings.particleSize/100),
      speed:(scene==="rain"||scene==="storm"?random(520,900):scene==="mist"?random(5,18):random(15,52))*(settings.particleSpeed/100)*(settings.gravity/100),
      drift:random(-18,18)+(settings.wind/3)+(random(-1,1)*(settings.turbulence/10)),alpha:random(.22,.78),phase:random(0,Math.PI*2),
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
      ctx.save();ctx.translate(offsetX,offsetY);
      if(scene==="snow"){
        const dpr=Math.max(1,window.devicePixelRatio||1);
        const visible=windowsRef.current;
        const liveIds=new Set<number>();
        for(let i=0;i<visible.length;i++){
          const win=visible[i];liveIds.add(win.id);
          const x1=(win.left-screenOffsetX)/dpr,x2=(win.right-screenOffsetX)/dpr,y=(win.top-screenOffsetY)/dpr;
          if(x2<=0||x1>=width||y<0||y>=height)continue;
          let segments:[number,number][]=[[x1,x2]];
          for(let j=0;j<i&&segments.length;j++){
            const above=visible[j];
            if((above.top-screenOffsetY)/dpr<=y&&(above.bottom-screenOffsetY)/dpr>y){
              const coverL=(above.left-screenOffsetX)/dpr,coverR=(above.right-screenOffsetX)/dpr;
              const remaining:[number,number][]=[];
              for(const [a,b] of segments){
                if(coverR<=a||coverL>=b){remaining.push([a,b]);continue;}
                if(coverL-a>3)remaining.push([a,Math.min(b,coverL)]);
                if(b-coverR>3)remaining.push([Math.max(a,coverR),b]);
              }
              segments=remaining;
            }
          }
          let pile=snowDepthRef.current.get(win.id)||{depth:0,seen:time};
          pile.seen=time;
          const motion=motionRef.current.get(win.id);
          if(motion&&motion.releaseCount>(handledReleases.get(win.id)||0)&&pile.depth>.35){
            const released=Math.min(pile.depth,Math.max(.8,pile.depth*motion.releaseStrength));
            pile.depth=Math.max(0,pile.depth-released);
            const amount=Math.min(24,Math.max(4,Math.round(5+released*1.5)));
            for(let n=0;n<amount;n++){
              const spawnX=Math.max(0,Math.min(width,random(x1,x2)));
              looseSnow.push({x:spawnX,y:y-random(0,Math.max(1,released)),vx:random(-48,48)+(motion.vx*.12),vy:random(25,95)+Math.abs(motion.vy)*.035,size:random(1.2,3.7),alpha:random(.45,.9),rotation:random(0,Math.PI*2),spin:random(-3,3),life:random(1.4,3.2),sourceId:win.id});
            }
            handledReleases.set(win.id,motion.releaseCount);
          }
          if(settings.active&&intensity>0)pile.depth=Math.min(settings.accumulationDepth,pile.depth+dt*.32*(intensity/58));
          else if(settings.melting&&pile.depth>0)pile.depth=Math.max(0,pile.depth-dt*.22);
          snowDepthRef.current.set(win.id,pile);
          if(pile.depth>0.15){
            for(const [a,b] of segments){
              const left=Math.max(0,a),right=Math.min(width,b);
              if(right-left<4)continue;
              const depth=pile.depth;
              ctx.beginPath();ctx.moveTo(left,y+1);
              const steps=Math.max(2,Math.ceil((right-left)/42));
              const drift=motion?Math.max(-.16,Math.min(.16,motion.vx/4200)):0;
              for(let k=0;k<=steps;k++){
                const x=left+(right-left)*k/steps;
                const progress=k/steps;
                const mound=Math.sin((x-left)*.075+win.id%17)*.22+.72+Math.sin((x-left)*.021+win.id%11)*.18+drift*(progress-.5);
                ctx.lineTo(x,y-depth*Math.max(.15,mound));
              }
              ctx.lineTo(right,y+1);ctx.closePath();
              const snowShade=ctx.createLinearGradient(0,y-depth,0,y+2);
              snowShade.addColorStop(0,"rgba(250,254,255,.97)");
              snowShade.addColorStop(.58,"rgba(226,241,249,.92)");
              snowShade.addColorStop(1,"rgba(184,211,226,.68)");
              ctx.shadowColor="rgba(210,232,244,.22)";ctx.shadowBlur=5;
              ctx.fillStyle=snowShade;ctx.fill();ctx.shadowBlur=0;
              ctx.beginPath();ctx.moveTo(left,y-depth*.32);ctx.quadraticCurveTo((left+right)/2,y-depth*.62,right,y-depth*.3);
              ctx.strokeStyle="rgba(255,255,255,.76)";ctx.lineWidth=1.15;ctx.stroke();
            }
          }
        }
        for(const [id,pile] of snowDepthRef.current)if(!liveIds.has(id)&&time-pile.seen>5000){snowDepthRef.current.delete(id);handledReleases.delete(id);}
        for(let i=looseSnow.length-1;i>=0;i--){
          const flake=looseSnow[i],previousY=flake.y;
          flake.vy+=360*dt;flake.vx*=Math.pow(.985,dt*60);flake.x+=flake.vx*dt;flake.y+=flake.vy*dt;
          flake.rotation+=flake.spin*dt;flake.life-=dt;
          let landed=false;
          for(const target of visible){
            if(target.id===flake.sourceId)continue;
            const left=(target.left-screenOffsetX)/dpr,right=(target.right-screenOffsetX)/dpr,top=(target.top-screenOffsetY)/dpr;
            if(flake.x>=left&&flake.x<=right&&previousY<=top+2&&flake.y>=top&&flake.y<top+18){
              const targetPile=snowDepthRef.current.get(target.id)||{depth:0,seen:time};
              targetPile.depth=Math.min(settings.accumulationDepth,targetPile.depth+flake.size*.42);
              targetPile.seen=time;snowDepthRef.current.set(target.id,targetPile);landed=true;break;
            }
          }
          if(landed||flake.life<=0||flake.y>height+24||flake.x< -30||flake.x>width+30){looseSnow.splice(i,1);continue;}
          ctx.save();ctx.translate(flake.x,flake.y);ctx.rotate(flake.rotation);
          ctx.globalAlpha=flake.alpha*(settings.opacity/100);
          ctx.fillStyle="#f4fbff";ctx.shadowColor="rgba(225,244,255,.75)";ctx.shadowBlur=4;
          ctx.beginPath();ctx.ellipse(0,0,flake.size*1.35,flake.size*.78,0,0,Math.PI*2);ctx.fill();ctx.restore();
        }
      }
      if(settings.active&&settings.rainOnWindows&&(scene==="rain"||scene==="storm")){
        const dpr=Math.max(1,window.devicePixelRatio||1);
        for(const win of windowsRef.current){
          const left=Math.max(0,win.left/dpr),right=Math.min(width,win.right/dpr);
          const top=Math.max(0,win.top/dpr),bottom=Math.min(height,win.bottom/dpr);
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
        if(scene==="snow"){
          for(const p of particles){
            p.y+=p.speed*dt;p.x+=(p.drift+Math.sin(time/1300+p.phase)*8)*dt;
            if(p.y>height+12)reset(p);
            if(p.x<-12)p.x=width+8;if(p.x>width+12)p.x=-8;
            ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);
            ctx.globalAlpha=Math.min(1,p.alpha*(settings.opacity/100)*(settings.brightness/100));ctx.fillStyle=particleColor;ctx.fill();ctx.globalAlpha=1;
          }
        }
        if(scene==="rain"||scene==="storm"){
          for(const p of particles){
            p.y+=p.speed*dt;p.x+=(p.drift-45)*dt;
            if(p.y>height+30)reset(p);
            ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-5,p.y+p.length);
            ctx.globalAlpha=p.alpha*(settings.opacity/100);ctx.strokeStyle=particleColor;ctx.lineWidth=p.size*.75;ctx.stroke();ctx.globalAlpha=1;
          }
        }
        if(scene==="autumn"||scene==="cherry"){
          for(const p of particles){
            p.y+=p.speed*dt;p.x+=(p.drift+Math.sin(time/900+p.phase)*24)*dt;p.rotation+=p.spin*dt;
            if(p.y>height+20)reset(p);
            if(p.x<-20)p.x=width+12;if(p.x>width+20)p.x=-12;
            ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rotation);
            ctx.fillStyle=scene==="autumn"?"rgba(220,143,70,"+(p.alpha*settings.opacity*settings.brightness/10000)+")":"rgba(246,178,197,"+(p.alpha*settings.opacity*settings.brightness/10000)+")";
            ctx.beginPath();
            if(scene==="autumn"){ctx.ellipse(0,0,p.size*1.7,p.size*.8,0,0,Math.PI*2);}
            else{ctx.moveTo(0,-p.size);ctx.bezierCurveTo(p.size*2,-p.size*1.8,p.size*2.3,p.size,0,p.size*1.5);ctx.bezierCurveTo(-p.size*2.3,p.size,-p.size*2,-p.size*1.8,0,-p.size);}
            ctx.fill();ctx.restore();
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
  },[settings]);
  return <div className="overlay-root" aria-hidden="true"><canvas ref={canvasRef}/></div>;
}
