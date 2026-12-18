import {useEffect,useState} from "react";
import {getCurrentWindow} from "@tauri-apps/api/window";

export default function InteractiveObject(){
 useEffect(()=>{document.documentElement.classList.add("winterfall-overlay-mode");return()=>document.documentElement.classList.remove("winterfall-overlay-mode")},[]);
 const [lit,setLit]=useState(true);
 const [hue,setHue]=useState(0);
 const hues=["#bde8ff","#e7c7ff","#ffe5b5","#c6f4dc"];
 const colour=hues[hue];
 const drag=()=>{void getCurrentWindow().startDragging().catch(()=>{});};
 const activate=()=>{setLit(v=>!v);setHue(v=>(v+1)%hues.length);};
 return <main style={{width:"100vw",height:"100vh",display:"grid",placeItems:"center",background:"transparent",overflow:"hidden",userSelect:"none"}}>
  <button aria-label="Toggle Winterfall Frostlight" onPointerDown={drag} onClick={activate} title="Drag to move · Click to change its glow" style={{width:94,height:94,border:0,background:"transparent",borderRadius:"50%",cursor:"grab",display:"grid",placeItems:"center",position:"relative",outline:"none"}}>
   <span style={{position:"absolute",inset:5,borderRadius:"50%",background:lit?"radial-gradient(circle, "+colour+"44 0%, "+colour+"18 45%, transparent 74%)":"transparent",filter:"blur(5px)",transition:"all 500ms ease"}}/>
   <span style={{position:"relative",width:35,height:35,borderRadius:"50%",background:lit?"radial-gradient(circle at 35% 30%, #fff 0%, "+colour+" 28%, "+colour+"66 70%, transparent 100%)":"radial-gradient(circle at 35% 30%, #64748b, #1e293b 70%)",boxShadow:lit?"0 0 12px "+colour+", 0 0 28px "+colour+"aa, 0 0 54px "+colour+"55":"0 0 8px #64748b55",transition:"all 500ms ease"}}/>
  </button>
 </main>;
}
