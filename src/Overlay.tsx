import {useEffect,useRef,useState} from "react";

type Settings={active:boolean;scene:string;intensity:number;performance:string};
const defaults:Settings={active:true,scene:"snow",intensity:58,performance:"Balanced"};
function readSettings():Settings{
  try{return {...defaults,...JSON.parse(localStorage.getItem("winterfall-settings")||"{}")};}
  catch{return defaults;}
}
type Particle={x:number;y:number;size:number;speed:number;drift:number;alpha:number;phase:number;rotation:number;spin:number;length:number};

export default function Overlay(){
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const [settings,setSettings]=useState(readSettings);
  useEffect(()=>{
    document.documentElement.classList.add("winterfall-overlay-mode");
    const sync=()=>setSettings(readSettings());
    window.addEventListener("storage",sync);
    return ()=>{
      document.documentElement.classList.remove("winterfall-overlay-mode");
      window.removeEventListener("storage",sync);
    };
  },[]);
  useEffect(()=>{
    const canvas=canvasRef.current;
    if(!canvas)return;
    const ctx=canvas.getContext("2d",{alpha:true});
    if(!ctx)return;
    let width=0,height=0,raf=0,last=0,lightning=0,nextFlash=0;
    let particles:Particle[]=[];
    const quality=settings.performance==="Battery saver"?0.42:settings.performance==="High quality"?1.25:0.78;
    const count=Math.max(0,Math.round(settings.intensity*quality));
    const scene=settings.scene;
    const random=(min:number,max:number)=>min+Math.random()*(max-min);
    const makeParticle=(scatter:boolean):Particle=>({
      x:random(0,width),y:scatter?random(0,height):random(-50,-8),
      size:random(1,scene==="rain"||scene==="storm"?2.4:3.2),
      speed:scene==="rain"||scene==="storm"?random(520,900):scene==="mist"?random(5,18):random(15,52),
      drift:random(-18,18),alpha:random(.22,.78),phase:random(0,Math.PI*2),
      rotation:random(0,Math.PI*2),spin:random(-1.8,1.8),length:random(9,22)
    });
    const resize=()=>{
      const dpr=Math.min(window.devicePixelRatio||1,1.25);
      width=window.innerWidth;height=window.innerHeight;
      canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
      canvas.style.width=width+"px";canvas.style.height=height+"px";
      ctx.setTransform(dpr,0,0,dpr,0,0);
      particles=Array.from({length:count},()=>makeParticle(true));
    };
    const reset=(p:Particle)=>Object.assign(p,makeParticle(false),{x:random(0,width)});
    const draw=(time:number)=>{
      const dt=Math.min((time-last)/1000||0,.035);last=time;
      ctx.clearRect(0,0,width,height);
      if(settings.active&&settings.intensity>0){
        if(scene==="snow"||scene==="storm"){
          for(const p of particles){
            p.y+=p.speed*dt;p.x+=(p.drift+Math.sin(time/1300+p.phase)*8)*dt;
            if(p.y>height+12)reset(p);
            if(p.x<-12)p.x=width+8;if(p.x>width+12)p.x=-8;
            ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);
            ctx.fillStyle="rgba(235,246,255,"+p.alpha+")";ctx.fill();
          }
        }
        if(scene==="rain"||scene==="storm"){
          for(const p of particles){
            p.y+=p.speed*dt;p.x+=(p.drift-45)*dt;
            if(p.y>height+30)reset(p);
            ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-5,p.y+p.length);
            ctx.strokeStyle="rgba(174,211,235,"+(p.alpha*.58)+")";ctx.lineWidth=p.size*.75;ctx.stroke();
          }
        }
        if(scene==="autumn"||scene==="cherry"){
          for(const p of particles){
            p.y+=p.speed*dt;p.x+=(p.drift+Math.sin(time/900+p.phase)*24)*dt;p.rotation+=p.spin*dt;
            if(p.y>height+20)reset(p);
            if(p.x<-20)p.x=width+12;if(p.x>width+20)p.x=-12;
            ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rotation);
            ctx.fillStyle=scene==="autumn"?"rgba(220,143,70,"+p.alpha+")":"rgba(246,178,197,"+p.alpha+")";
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
            const glow=.35+.45*(.5+.5*Math.sin(time/500+p.phase));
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
            gradient.addColorStop(0,"rgba(190,211,220,"+(p.alpha*.09)+")");
            gradient.addColorStop(1,"rgba(190,211,220,0)");
            ctx.fillStyle=gradient;ctx.fillRect(p.x-radius,p.y-radius,radius*2,radius*2);
          }
        }
        if(scene==="storm"){
          if(time>nextFlash){lightning=random(.12,.32);nextFlash=time+random(3800,8500);}
          if(lightning>0){ctx.fillStyle="rgba(210,226,255,"+lightning+")";ctx.fillRect(0,0,width,height);lightning*=.84;if(lightning<.015)lightning=0;}
        }
      }
      raf=requestAnimationFrame(draw);
    };
    resize();
    window.addEventListener("resize",resize);
    raf=requestAnimationFrame(draw);
    return ()=>{cancelAnimationFrame(raf);window.removeEventListener("resize",resize);};
  },[settings]);
  return <div className="overlay-root" aria-hidden="true"><canvas ref={canvasRef}/></div>;
}
