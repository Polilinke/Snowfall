import {useEffect,useState} from "react";
import {convertFileSrc,invoke} from "@tauri-apps/api/core";

export default function Wallpaper(){
 const [media,setMedia]=useState("");
 const [kind,setKind]=useState("video");
 const [failed,setFailed]=useState(false);\n const [transition,setTransition]=useState("fade");\n useEffect(()=>{try{const p=JSON.parse(localStorage.getItem("winterfall-settings")||"{}");setTransition(p.wallpaperTransition||"fade")}catch{}},[]);
 useEffect(()=>{invoke<string>("get_animated_wallpaper_path").then(path=>{setMedia(convertFileSrc(path));setKind(path.toLowerCase().endsWith(".gif")?"gif":"video")}).catch(()=>setFailed(true));},[]);
 useEffect(()=>{document.documentElement.style.cssText="margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#000";document.body.style.cssText="margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#000";},[]);
 if(failed)return <div style={{width:"100vw",height:"100vh",background:"#000"}}/>;
 if(!media)return <div style={{width:"100vw",height:"100vh",background:"#000"}}/>;
 return <div style={{position:"fixed",inset:0,width:"100vw",height:"100vh",overflow:"hidden",background:"#000",pointerEvents:"none"}}>
  {kind==="gif"?<img src={media} alt="" className={"wallpaper-media transition-"+transition} className={"wallpaper-media transition-"+transition} style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<video src={media} autoPlay muted loop playsInline onError={()=>setFailed(true)} style={{width:"100%",height:"100%",objectFit:"cover"}}/>}
 </div>;
}
