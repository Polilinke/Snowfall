import {useEffect,useRef,useState} from "react";

type Settings={active:boolean;scene:string;intensity:number;performance:string};
const defaults:Settings={active:true,scene:"snow",intensity:58,performance:"Balanced"};
function readSettings():Settings{
  try{return {...defaults,...JSON.parse(localStorage.getItem("winterfall-settings")||"{}")};}
  catch{return defaults;}
}
type Flake={x:number;y:number;radius:number;speed:number;drift:number;alpha:number;phase:number};

export default function Overlay(){
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const [settings,setSettings]=useState(readSettings);
  useEffect(()=>{
    document.documentElement.classList.add("winterfall-overlay-mode");
    const sync=()=>setSettings(readSettings());
    window.addEventListener("storage",sync);
    const poll=window.setInterval(sync,900);
    return ()=>{
      document.documentElement.classList.remove("winterfall-overlay-mode");
      window.removeEventListener("storage",sync);
      window.clearInterval(poll);
    };
  },[]);
  useEffect(()=>{
    const canvas=canvasRef.current;
    if(!canvas)return;
    const ctx=canvas.getContext("2d",{alpha:true});
    if(!ctx)return;
    let width=0,height=0,raf=0,last=0;
    const flakes:Flake[]=[];
    const quality=settings.performance==="Battery saver"?0.48:settings.performance==="High quality"?1.35:0.85;
    const count=Math.round(settings.intensity*1.05*quality);
    const resize=()=>{
      const dpr=Math.min(window.devicePixelRatio||1,1.25);
      width=window.innerWidth;height=window.innerHeight;
      canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
      canvas.style.width=width+"px";canvas.style.height=height+"px";
      ctx.setTransform(dpr,0,0,dpr,0,0);
      flakes.length=0;
      for(let i=0;i<count;i++)flakes.push(makeFlake(true));
    };
    const makeFlake=(scatter:boolean):Flake=>({x:Math.random()*width,y:scatter?Math.random()*height:-12-Math.random()*30,radius:0.8+Math.random()*2.1,speed:18+Math.random()*38,drift:-8+Math.random()*16,alpha:0.25+Math.random()*0.58,phase:Math.random()*Math.PI*2});
    const draw=(time:number)=>{
      const dt=Math.min((time-last)/1000||0,0.04);last=time;
      ctx.clearRect(0,0,width,height);
      if(settings.active&&settings.scene==="snow"&&settings.intensity>0){
        for(const f of flakes){
          f.y+=f.speed*dt;
          f.x+=(f.drift+Math.sin(time/1300+f.phase)*7)*dt;
          if(f.y>height+10){Object.assign(f,makeFlake(false));}
          if(f.x<-10)f.x=width+8;if(f.x>width+10)f.x=-8;
          ctx.beginPath();ctx.arc(f.x,f.y,f.radius,0,Math.PI*2);
          ctx.fillStyle="rgba(235,246,255,"+f.alpha+")";ctx.fill();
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
