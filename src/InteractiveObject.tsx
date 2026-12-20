import {useEffect,useState} from "react";
import {getCurrentWindow} from "@tauri-apps/api/window";

export default function InteractiveObject(){
 useEffect(()=>{document.documentElement.classList.add("winterfall-overlay-mode");return()=>document.documentElement.classList.remove("winterfall-overlay-mode")},[]);
 const [lit,setLit]=useState(true),[hue,setHue]=useState(0),[stage,setStage]=useState(1),[motion,setMotion]=useState(false);
 const type=new URLSearchParams(window.location.search).get("type")||"frostlight";
 const hues=["#bde8ff","#e7c7ff","#ffe5b5","#c6f4dc"],colour=hues[hue];
 const drag=()=>{void getCurrentWindow().startDragging().catch(()=>{});};
 const activate=()=>{
  if(type==="snowman")setStage(v=>v>=3?1:v+1);
  else if(type==="snowplough"){localStorage.setItem("winterfall-snowplough-pass",String(Date.now()));setMotion(true);window.setTimeout(()=>setMotion(false),850);}
  else if(type==="snowball"){setMotion(true);window.setTimeout(()=>setMotion(false),850);}
  else if(type==="snowglobe"){setMotion(true);window.setTimeout(()=>setMotion(false),900);}
  else if(type==="frost-scraper"){localStorage.setItem("winterfall-frost-cleared-until",String(Date.now()+45000));setMotion(true);window.setTimeout(()=>setMotion(false),500);}
  else {setLit(v=>!v);setHue(v=>(v+1)%hues.length);}
 };
 const orb=(size:number)=> <span style={{position:"relative",display:"block",width:size,height:size,borderRadius:"50%",background:lit?"radial-gradient(circle at 35% 30%, #fff 0%, "+colour+" 28%, "+colour+"66 70%, transparent 100%)":"#334155",boxShadow:lit?"0 0 12px "+colour+", 0 0 28px "+colour+"aa, 0 0 54px "+colour+"55":"0 0 8px #64748b55",transition:"all 500ms ease"}}/>;
 const snowman=<span style={{display:"flex",flexDirection:"column-reverse",alignItems:"center",position:"relative",filter:"drop-shadow(0 0 8px #bde8ff66)"}}>
  <span style={{width:47,height:39,borderRadius:"50%",background:"linear-gradient(135deg,#fff,#b9d8e9)",border:"1px solid #dff5ff"}}/>
  {stage>=2&&<span style={{width:33,height:29,borderRadius:"50%",background:"linear-gradient(135deg,#fff,#c5e0ed)",border:"1px solid #e8f8ff",marginBottom:-2}}/>}
  {stage>=3&&<span style={{width:23,height:21,borderRadius:"50%",background:"linear-gradient(135deg,#fff,#c5e0ed)",border:"1px solid #e8f8ff",marginBottom:-2,position:"relative"}}/>}
  <span style={{position:"absolute",top:stage===1?0:stage===2?8:13,width:stage===3?20:0,height:stage===3?5:0,background:"#26394a",borderRadius:"3px 3px 0 0"}}/>
 </span>;
 const tree=<span style={{position:"relative",width:74,height:82,display:"grid",placeItems:"center"}}>
  <span style={{position:"absolute",bottom:3,width:12,height:15,background:"#95633f",borderRadius:2}}/>
  {[0,1,2].map(n=><span key={n} style={{position:"absolute",bottom:15+n*17,width:0,height:0,borderLeft:(20+n*8)+"px solid transparent",borderRight:(20+n*8)+"px solid transparent",borderBottom:(29+n*9)+"px solid "+(n===0?"#2c765e":n===1?"#24634f":"#1b4d40")}}/>)}
  {[0,1,2,3,4].map(n=><span key={n} style={{position:"absolute",left:18+(n%2)*28,top:27+Math.floor(n/2)*15,width:5,height:5,borderRadius:"50%",background:lit?(n%2?"#ffd98b":"#b9e9ff"):"#52616b",boxShadow:lit?"0 0 9px "+(n%2?"#ffd98b":"#b9e9ff"):"none"}}/>)}
  <span style={{position:"absolute",top:0,color:"#ffe8a8",fontSize:17,textShadow:"0 0 12px #ffe8a8"}}>✦</span>
 </span>;
 const yeti=<span style={{position:"relative",display:"block",width:72,height:82,filter:"drop-shadow(0 0 9px #bde8ff88)"}}><span style={{position:"absolute",left:10,top:17,width:52,height:57,borderRadius:"48% 48% 42% 42%",background:"linear-gradient(145deg,#f5fcff,#8fb9d0)",border:"2px solid #e7f8ff"}}/><span style={{position:"absolute",left:18,top:4,width:37,height:34,borderRadius:"48%",background:"linear-gradient(145deg,#fff,#a8c9dc)",border:"2px solid #e7f8ff"}}/><span style={{position:"absolute",left:24,top:17,width:5,height:6,borderRadius:"50%",background:"#183348",boxShadow:"18px 0 #183348"}}/><span style={{position:"absolute",left:31,top:28,width:12,height:5,borderRadius:"50%",background:"#29495d"}}/><span style={{position:"absolute",left:3,top:22,width:16,height:24,borderRadius:"60%",background:"#a9c9dc",transform:"rotate(-24deg)"}}/><span style={{position:"absolute",right:3,top:22,width:16,height:24,borderRadius:"60%",background:"#a9c9dc",transform:"rotate(24deg)"}}/><span style={{position:"absolute",left:28,top:48,fontSize:13,color:"#d8efff"}}>❄</span></span>;
 const snowplough=<span style={{width:80,height:42,position:"relative",display:"block",transform:motion?"translateX(15px)":"translateX(0)",transition:"transform 650ms cubic-bezier(.2,.8,.2,1)"}}>
  <span style={{position:"absolute",left:16,top:4,width:48,height:23,borderRadius:"8px 12px 3px 3px",background:"linear-gradient(145deg,#f5c45c,#b8752d)",border:"1px solid #ffe0a0"}}/>
  <span style={{position:"absolute",left:28,top:8,width:20,height:12,background:"#9ed4e8",borderRadius:3}}/>
  <span style={{position:"absolute",left:12,top:26,width:55,height:8,background:"#34495a",borderRadius:5}}/>
  <span style={{position:"absolute",left:2,top:21,width:17,height:18,background:"#c5e9f7",clipPath:"polygon(0 0,100% 20%,100% 100%,0 75%)",border:"1px solid #fff"}}/>
  <span style={{position:"absolute",left:20,top:30,width:11,height:11,borderRadius:"50%",background:"#172b3a",border:"2px solid #8ea5b4"}}/>
  <span style={{position:"absolute",left:53,top:30,width:11,height:11,borderRadius:"50%",background:"#172b3a",border:"2px solid #8ea5b4"}}/>
 </span>;
 return <main style={{width:"100vw",height:"100vh",display:"grid",placeItems:"center",background:"transparent",overflow:"hidden",userSelect:"none"}}>
 <button aria-label={"Interact with Winterfall "+type} onPointerDown={drag} onClick={activate} title={type==="frost-scraper"?"Click to clear window frost for 45 seconds":type==="snowman"?"Click to build your snowman":type==="yeti"?"Click to greet the yeti":type==="snowball"?"Click to toss a snowball":type==="snowplough"?"Click to push snow":type==="snowglobe"?"Click to shake the snow globe":"Drag to move · Click to interact"} style={{width:108,height:108,border:0,background:"transparent",borderRadius:"50%",cursor:"grab",display:"grid",placeItems:"center",position:"relative",outline:"none"}}>
 <span style={{position:"absolute",inset:4,borderRadius:"50%",background:lit?"radial-gradient(circle, "+colour+"44 0%, "+colour+"18 45%, transparent 74%)":"transparent",filter:"blur(5px)",transition:"all 500ms ease"}}/>
 {type==="frost-scraper"?<span style={{width:62,height:16,borderRadius:8,background:"linear-gradient(90deg,#8eb8ca,#e8f8ff)",border:"2px solid #dff7ff",boxShadow:"0 0 14px #bde8ff88",transform:motion?"rotate(-18deg)":"rotate(0)",transition:"transform 350ms ease"}}/>:type==="snowman"?snowman:type==="yeti"?yeti:type==="christmas-tree"?tree:type==="snowplough"?snowplough:type==="snowball"?<span style={{width:34,height:34,borderRadius:"50%",background:"radial-gradient(circle at 32% 25%,#fff 0%,#e9f8ff 35%,#9fc9dc 100%)",border:"1px solid #e9f8ff",boxShadow:"0 0 18px #bde8ff88",transform:motion?"translate(22px,-28px) scale(.75)":"translate(0,0) scale(1)",transition:"transform 700ms cubic-bezier(.2,.8,.2,1)"}}/>:type==="snowglobe"?<span style={{width:70,height:78,borderRadius:"48% 48% 43% 43%",border:"2px solid "+(lit?colour:"#64748b"),background:"radial-gradient(circle at 35% 28%,#ffffff55,transparent 45%),#a9d9ef22",display:"grid",placeItems:"center",boxShadow:lit?"0 0 24px "+colour+"88":"none",transform:motion?"rotate(12deg)":"rotate(0)",transition:"transform 450ms ease"}}><span style={{fontSize:23,color:lit?"#e9f8ff":"#64748b"}}>❄</span></span>:type==="lantern"?<span style={{width:48,height:66,borderRadius:"45% 45% 35% 35%",border:"3px solid "+(lit?colour:"#64748b"),background:lit?"radial-gradient(ellipse,#fff8d5,#f6b85c55 45%,transparent 75%)":"#334155",boxShadow:lit?"0 0 25px #f6c76b99":"none"}}/>:type==="moon"?<span style={{fontSize:64,lineHeight:1,color:lit?"#f4e8bd":"#64748b",textShadow:lit?"0 0 25px #f4e8bd99":"none"}}>☾</span>:type==="firefly"?<span style={{display:"grid",placeItems:"center"}}>{orb(20)}</span>:orb(35)}
 </button></main>;
}
