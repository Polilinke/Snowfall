import {useEffect,useState} from "react";
import {getCurrentWindow} from "@tauri-apps/api/window";
export default function InteractiveObject(){
 useEffect(()=>{document.documentElement.classList.add("winterfall-overlay-mode");return()=>document.documentElement.classList.remove("winterfall-overlay-mode")},[]);
 const [lit,setLit]=useState(true),[hue,setHue]=useState(0);
 const type=new URLSearchParams(window.location.search).get("type")||"frostlight";
 const hues=["#bde8ff","#e7c7ff","#ffe5b5","#c6f4dc"],colour=hues[hue];
 const drag=()=>{void getCurrentWindow().startDragging().catch(()=>{});};
 const activate=()=>{setLit(v=>!v);setHue(v=>(v+1)%hues.length);};
 const orb=(size:number)=> <span style={{position:"relative",display:"block",width:size,height:size,borderRadius:"50%",background:lit?"radial-gradient(circle at 35% 30%, #fff 0%, "+colour+" 28%, "+colour+"66 70%, transparent 100%)":"#334155",boxShadow:lit?"0 0 12px "+colour+", 0 0 28px "+colour+"aa, 0 0 54px "+colour+"55":"0 0 8px #64748b55",transition:"all 500ms ease"}}/>;
 return <main style={{width:"100vw",height:"100vh",display:"grid",placeItems:"center",background:"transparent",overflow:"hidden",userSelect:"none"}}>
 <button aria-label={"Interact with Winterfall "+type} onPointerDown={drag} onClick={activate} title="Drag to move · Click to change the glow" style={{width:100,height:100,border:0,background:"transparent",borderRadius:"50%",cursor:"grab",display:"grid",placeItems:"center",position:"relative",outline:"none"}}>
 <span style={{position:"absolute",inset:4,borderRadius:"50%",background:lit?"radial-gradient(circle, "+colour+"44 0%, "+colour+"18 45%, transparent 74%)":"transparent",filter:"blur(5px)",transition:"all 500ms ease"}}/>
 {type==="snowglobe"?<span style={{width:68,height:78,borderRadius:"48% 48% 43% 43%",border:"2px solid "+(lit?colour:"#64748b"),background:"radial-gradient(circle at 35% 28%,#ffffff55,transparent 45%),#a9d9ef22",display:"grid",placeItems:"center",boxShadow:lit?"0 0 24px "+colour+"88":"none"}}><span style={{fontSize:23,color:lit?"#e9f8ff":"#64748b"}}>❄</span></span>:type==="lantern"?<span style={{width:48,height:66,borderRadius:"45% 45% 35% 35%",border:"3px solid "+(lit?colour:"#64748b"),background:lit?"radial-gradient(ellipse,#fff8d5,#f6b85c55 45%,transparent 75%)":"#334155",boxShadow:lit?"0 0 25px #f6c76b99":"none"}}/>:type==="moon"?<span style={{fontSize:64,lineHeight:1,color:lit?"#f4e8bd":"#64748b",textShadow:lit?"0 0 25px #f4e8bd99":"none"}}>☾</span>:type==="firefly"?<span style={{display:"grid",placeItems:"center"}}>{orb(20)}</span>:orb(35)}
 </button></main>;
}