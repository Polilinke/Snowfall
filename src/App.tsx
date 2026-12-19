import {useEffect,useRef,useState} from "react";
import {Activity,AudioLines,Cloud,CloudRain,CloudSun,Flower2,Gauge,Leaf,Pause,Play,Settings2,Snowflake,Sun,Wind,MapPin,Image as ImageIcon,RefreshCw} from "lucide-react";
import {invoke} from "@tauri-apps/api/core";
import {listen} from "@tauri-apps/api/event";
import Overlay from "./Overlay";
import Customization from "./Customization";
import Wallpaper from "./Wallpaper";
import InteractiveObject from "./InteractiveObject";
import FeatureCenter from "./FeatureCenter";
type Scene={id:string;name:string;desc:string;tag:string;icon:any};
const scenes:Scene[]=[
{id:"snow",name:"Quiet snowfall",desc:"Soft flakes drifting across your desktop",tag:"WINTER",icon:Snowflake},
{id:"rain",name:"Rainy evening",desc:"Gentle rain and a muted atmosphere",tag:"RAIN",icon:CloudRain},
{id:"storm",name:"Distant storm",desc:"Rain and distant lightning",tag:"WEATHER",icon:Cloud},
{id:"autumn",name:"Autumn drift",desc:"Slowly falling amber leaves",tag:"SEASONAL",icon:Leaf},
{id:"meadow",name:"Summer meadow",desc:"Warm air and fireflies",tag:"SUMMER",icon:Sun},
{id:"mist",name:"Mountain mist",desc:"A calm layer of drifting fog",tag:"ATMOSPHERE",icon:Wind},
{id:"cherry",name:"Cherry blossom",desc:"Delicate pink petals drifting on the breeze",tag:"SPRING",icon:Flower2}
];
type Settings={active:boolean;scene:string;intensity:number;sounds:boolean;volume:number;performance:string;city:string;latitude:number|null;longitude:number|null;autoWeather:boolean;wallpaperPath:string;interactiveObjects:boolean;frostEnabled:boolean;frostIntensity:number;fireplaceEnabled:boolean;fairyLights:boolean;fairyLightColour:string};
const base:Settings={active:true,scene:"snow",intensity:58,sounds:true,volume:34,performance:"Balanced",city:"",latitude:null,longitude:null,autoWeather:false,wallpaperPath:"",interactiveObjects:false,frostEnabled:false,frostIntensity:45,fireplaceEnabled:false,fairyLights:false,fairyLightColour:"#f6d58a"};
function load():Settings{try{return {...base,...JSON.parse(localStorage.getItem("winterfall-settings")||"{}")}}catch{return base}}
type WeatherNow={temperature:number;code:number;wind:number;description:string};
function weatherScene(code:number):string{
 if((code>=71&&code<=77)||(code>=85&&code<=86))return "snow";
 if(code>=95&&code<=99)return "storm";
 if((code>=51&&code<=67)||(code>=80&&code<=82))return "rain";
 if(code===0)return "meadow";
 if(code===45||code===48||code===1||code===2||code===3)return "mist";
 return "rain";
}
function weatherCategory(code:number):string{if((code>=71&&code<=77)||(code>=85&&code<=86))return "snow";if(code>=95&&code<=99)return "storm";if((code>=51&&code<=67)||(code>=80&&code<=82))return "rain";if(code===0)return "clear";return "cloudy";}
function weatherDescription(code:number):string{
 if(code===0)return "Clear sky";if(code===1)return "Mainly clear";if(code===2)return "Partly cloudy";if(code===3)return "Overcast";
 if(code===45||code===48)return "Fog";if(code>=51&&code<=57)return "Drizzle";if(code>=61&&code<=67)return "Rain";
 if(code>=71&&code<=77)return "Snow";if(code>=80&&code<=82)return "Rain showers";if(code>=85&&code<=86)return "Snow showers";
 if(code>=95)return "Thunderstorm";return "Current conditions";
}
function Dashboard(){
 const [tab,setTab]=useState("Overview"),[s,setS]=useState<Settings>(load),[ready,setReady]=useState(false),[overlayVisible,setOverlayVisible]=useState(false);
 const [cityDraft,setCityDraft]=useState(s.city),[weather,setWeather]=useState<WeatherNow|null>(null),[weatherStatus,setWeatherStatus]=useState("Add a city to connect local weather.");
 const [wallpaperStatus,setWallpaperStatus]=useState(""),fileRef=useRef<HTMLInputElement>(null);
 useEffect(()=>{localStorage.setItem("winterfall-settings",JSON.stringify(s))},[s]);
 useEffect(()=>{const sync=()=>setS(load());window.addEventListener("storage",sync);window.addEventListener("winterfall-settings-updated",sync);return()=>{window.removeEventListener("storage",sync);window.removeEventListener("winterfall-settings-updated",sync)}},[]);
 useEffect(()=>{
  const applyAppearance=()=>{try{const prefs=JSON.parse(localStorage.getItem("winterfall-settings")||"{}");document.documentElement.style.setProperty("--winterfall-accent",prefs.accentColor||"#9ac9e8");document.body.classList.toggle("winterfall-compact",!!prefs.compactMode);}catch{}};
  applyAppearance();window.addEventListener("storage",applyAppearance);return()=>window.removeEventListener("storage",applyAppearance);
 },[]);
 useEffect(()=>{const refresh=()=>invoke("refresh_display_windows").catch(()=>{});refresh();const timer=window.setInterval(refresh,10000);return()=>window.clearInterval(timer);},[]);
 useEffect(()=>{let alive=true;const check=async()=>{try{const response=await fetch("https://api.github.com/repos/Polilinke/Snowfall/releases/latest");if(!response.ok)return;const data=await response.json();if(!alive)return;localStorage.setItem("winterfall-latest-release",JSON.stringify({tag:data.tag_name,url:data.html_url,publishedAt:data.published_at}));}catch{}};check();const timer=window.setInterval(check,6*60*60*1000);return()=>{alive=false;window.clearInterval(timer)};},[]);
 useEffect(()=>{
  invoke("app_ready").then(()=>{setReady(true);invoke("set_overlay_enabled",{enabled:true}).then(()=>setOverlayVisible(true)).catch(()=>{});invoke("ensure_feature_center").then(()=>{if(!localStorage.getItem("winterfall-onboarding-complete"))invoke("open_feature_center").catch(()=>{});}).catch(()=>{});}).catch(()=>{});
  if(load().interactiveObjects)invoke("set_interactive_objects_enabled",{enabled:true}).catch(()=>{});
  let offPause:(()=>void)|undefined,offOverlay:(()=>void)|undefined;
  listen("winterfall://toggle-pause",()=>{const current=load(),next={...current,active:!current.active};localStorage.setItem("winterfall-settings",JSON.stringify(next));setS(next);window.dispatchEvent(new Event("winterfall-settings-updated"));}).then(f=>offPause=f);
  listen("winterfall://shortcut-toggle-overlay",()=>setOverlayVisible(v=>{const next=!v;invoke("set_overlay_enabled",{enabled:next}).catch(()=>{});return next;})).then(f=>offOverlay=f);
  return()=>{offPause?.();offOverlay?.()};
 },[]);
 const update=(p:Partial<Settings>)=>{const next={...load(),...p};localStorage.setItem("winterfall-settings",JSON.stringify(next));setS(next);window.dispatchEvent(new Event("winterfall-settings-updated"));};
 const current=scenes.find(x=>x.id===s.scene)||scenes[0];
 useEffect(()=>{
  const rotate=()=>{
   try{
    const stored=JSON.parse(localStorage.getItem("winterfall-settings")||"{}");
    if(!stored.wallpaperRotation)return;
    const interval=(Number(stored.wallpaperRotationHours)||24)*60*60*1000;
    if(Date.now()-Number(stored.lastWallpaperRotation||0)<interval)return;
    const imported:string[]=JSON.parse(localStorage.getItem("winterfall-wallpapers")||"[]");
    const palettes=[["#10263d","#b8d0dc"],["#4b2530","#e0a56c"],["#43334e","#e6a9b8"],["#244b48","#e6c77e"],["#080d25","#435b86"],["#092d3a","#6c6ba6"]];
    const index=((Number(stored.wallpaperIndex)||0)+1)%(imported.length||palettes.length);
    if(imported.length){invoke("set_wallpaper_from_path",{path:imported[index]}).then(()=>{stored.wallpaperIndex=index;stored.lastWallpaperRotation=Date.now();localStorage.setItem("winterfall-settings",JSON.stringify(stored));}).catch(()=>{});return;}
    const canvas=document.createElement("canvas");canvas.width=1920;canvas.height=1080;
    const ctx=canvas.getContext("2d");if(!ctx)return;
    const gradient=ctx.createLinearGradient(0,0,0,1080);gradient.addColorStop(0,palettes[index][0]);gradient.addColorStop(1,palettes[index][1]);ctx.fillStyle=gradient;ctx.fillRect(0,0,1920,1080);
    const glow=ctx.createRadialGradient(1450,260,10,1450,260,450);glow.addColorStop(0,"rgba(255,239,211,.62)");glow.addColorStop(1,"rgba(255,239,211,0)");ctx.fillStyle=glow;ctx.fillRect(900,0,1020,800);
    ctx.fillStyle="rgba(5,15,25,.42)";ctx.beginPath();ctx.moveTo(0,800);ctx.quadraticCurveTo(420,450,850,790);ctx.quadraticCurveTo(1320,430,1920,780);ctx.lineTo(1920,1080);ctx.lineTo(0,1080);ctx.fill();
    invoke("set_desktop_wallpaper",{dataUrl:canvas.toDataURL("image/png")}).then(()=>{
      stored.wallpaperIndex=index;stored.lastWallpaperRotation=Date.now();localStorage.setItem("winterfall-settings",JSON.stringify(stored));
    }).catch(()=>{});
   }catch{}
  };
  const timer=window.setInterval(rotate,60*1000);return()=>window.clearInterval(timer);
 },[]);
 const loadWeather=async(lat:number,lon:number)=>{
  setWeatherStatus("Checking the forecast…");
  try{
   const url="https://api.open-meteo.com/v1/forecast?latitude="+lat+"&longitude="+lon+"&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto";
   const response=await fetch(url);if(!response.ok)throw new Error("Weather service unavailable");
   const data=await response.json(),now=data.current;
   const result:WeatherNow={temperature:Math.round(now.temperature_2m),code:now.weather_code,wind:Math.round(now.wind_speed_10m),description:weatherDescription(now.weather_code)};
   setWeather(result);setWeatherStatus("Updated just now");if(s.autoWeather)update({scene:weatherScene(result.code)});
   const preferences=JSON.parse(localStorage.getItem("winterfall-settings")||"{}");
   if(preferences.weatherMatchedWallpaper){
    const category=weatherCategory(result.code),tags:Record<string,string>=JSON.parse(localStorage.getItem("winterfall-wallpaper-tags")||"{}"),collection:string[]=JSON.parse(localStorage.getItem("winterfall-wallpapers")||"[]");
    const matched=collection.find(path=>(tags[path]||"any")===category);
    if(matched){invoke("set_wallpaper_from_path",{path:matched}).catch(()=>{});return;}
    const palette=result.code>=71&&result.code<=86?["#10263d","#b8d0dc"]:result.code>=95?["#171d32","#68768d"]:(result.code>=51&&result.code<=82)?["#183446","#779aa8"]:(result.code===0?["#244b48","#e6c77e"]:["#293b50","#b7c6ce"]);
    const canvas=document.createElement("canvas");canvas.width=1920;canvas.height=1080;const ctx=canvas.getContext("2d");
    if(ctx){const gradient=ctx.createLinearGradient(0,0,0,1080);gradient.addColorStop(0,palette[0]);gradient.addColorStop(1,palette[1]);ctx.fillStyle=gradient;ctx.fillRect(0,0,1920,1080);ctx.fillStyle="rgba(5,15,25,.38)";ctx.beginPath();ctx.moveTo(0,820);ctx.quadraticCurveTo(450,490,900,800);ctx.quadraticCurveTo(1400,470,1920,790);ctx.lineTo(1920,1080);ctx.lineTo(0,1080);ctx.fill();invoke("set_desktop_wallpaper",{dataUrl:canvas.toDataURL("image/png")}).catch(()=>{});}
   }
  }catch{setWeatherStatus("Couldn't retrieve weather. Check your connection and try again.");}
 };
 useEffect(()=>{
  if(s.latitude===null||s.longitude===null)return;
  loadWeather(s.latitude,s.longitude);
  const timer=window.setInterval(()=>loadWeather(s.latitude!,s.longitude!),30*60*1000);
  return()=>window.clearInterval(timer);
 },[s.latitude,s.longitude,s.autoWeather]);
 const findCity=async()=>{
  const city=cityDraft.trim();if(!city)return;setWeatherStatus("Finding your city…");
  try{
   const url="https://geocoding-api.open-meteo.com/v1/search?name="+encodeURIComponent(city)+"&count=1&language=en&format=json";
   const response=await fetch(url);if(!response.ok)throw new Error("City search failed");
   const data=await response.json(),place=data.results?.[0];
   if(!place){setWeatherStatus("City not found. Try a nearby larger city.");return;}
   update({city:place.name+(place.admin1?", "+place.admin1:"")+(place.country?", "+place.country:""),latitude:place.latitude,longitude:place.longitude});
  }catch{setWeatherStatus("Couldn't search for that city. Check your connection.");}
 };
 const chooseWallpaper=(file?:File)=>{
  if(!file)return;if(file.size>20*1024*1024){setWallpaperStatus("Choose an image smaller than 20 MB.");return;}
  const reader=new FileReader();reader.onload=async()=>{
   try{const path=await invoke<string>("set_desktop_wallpaper",{dataUrl:reader.result});update({wallpaperPath:path});setWallpaperStatus("Windows desktop wallpaper updated.");}
   catch(error){setWallpaperStatus(String(error));}
  };reader.onerror=()=>setWallpaperStatus("Couldn't read that image.");reader.readAsDataURL(file);
 };
 return <div className="shell"><aside className="sidebar">
  <div className="brand"><div className="brand-icon"><Snowflake/></div><div><b>WINTERFALL</b><small>DESKTOP ATMOSPHERE</small></div></div>
  <div className="nav-label">WORKSPACE</div>
  {["Overview","Environments","Effects","Weather & Wallpaper","Soundscape","Settings"].map((n,i)=>{const I=[CloudSun,Snowflake,Activity,MapPin,AudioLines,Settings2][i];return <button className={tab===n?"nav active":"nav"} onClick={()=>setTab(n)} key={n}><I size={17}/>{n}</button>})}
  <div className="side-bottom"><div className="status-dot"/><span>{ready?"Desktop service connected":"Preview mode"}</span><small>VERSION 0.6.0</small></div>
 </aside><main className="main"><header><span>WINTERFALL <i>/</i> {tab.toUpperCase()}</span><div className="live"><span className="status-dot"/>{s.active?"ATMOSPHERE ACTIVE":"ATMOSPHERE PAUSED"}</div></header><section className="page">
  <div className="intro"><div><label>YOUR PERSONAL AMBIENCE</label><h1>{tab==="Overview"?"A quieter kind of desktop.":tab}</h1><p>Shape the atmosphere around your workspace.</p></div><div className="intro-actions"><div className="date">✧ &nbsp; WINTER COLLECTION</div><button className="overlay-launch" onClick={()=>invoke("open_customization_window")}>Customise desktop ↗</button><button className="overlay-launch" onClick={()=>invoke("open_feature_center")}>Features & automation ↗</button><button className="overlay-launch" onClick={()=>invoke("set_overlay_enabled",{enabled:!overlayVisible}).then(()=>setOverlayVisible(v=>!v))}>{overlayVisible?"Hide desktop overlay":"Show on desktop ↗"}</button></div></div>
  {tab==="Overview"||tab==="Environments"?<><div className="hero"><div className="moon"/><div className="mountain m1"/><div className="mountain m2"/><div className="pine p1"/><div className="pine p2"/><div className="cabin"><div/><i/><i/></div><div className="ground"/><div className="hero-copy"><label><Snowflake size={13}/> CURRENT ENVIRONMENT</label><h2>{current.name}</h2><p>{current.desc}</p><button className="primary" onClick={()=>update({active:!s.active})}>{s.active?<Pause size={15}/>:<Play size={15}/>} {s.active?"Pause atmosphere":"Resume atmosphere"}</button></div><div className="hero-tag">✦ &nbsp; LIVE SCENE</div></div>
   <div className="section-head"><div><label>DISCOVER</label><h2>Choose your environment</h2></div><span>07 SCENES</span></div>
   <div className="scene-grid">{scenes.map(x=>{const I=x.icon;return <button key={x.id} className={"scene "+(s.scene===x.id?"chosen":"")} onClick={()=>update({scene:x.id})}><div className={"scene-art art-"+x.id}><small>{x.tag}</small><I size={36}/></div><div className="scene-info"><div><b>{x.name}</b><small>{x.desc}</small></div><span>{s.scene===x.id?"✓":"＋"}</span></div></button>})}</div></>:null}
  {tab==="Weather & Wallpaper"?<div className="phase-panel">
   <div className="phase-heading"><div><label>LIVE CONDITIONS</label><h2>Let the sky set the scene.</h2><p>Winterfall can match its atmosphere to the weather in a city you choose.</p></div><CloudSun size={28}/></div>
   <div className="weather-search"><div className="city-input"><MapPin size={17}/><input value={cityDraft} onChange={e=>setCityDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")findCity()}} placeholder="Search a city, e.g. Bengaluru"/></div><button className="primary" onClick={findCity}>Find city</button></div>
   <div className="weather-card"><div><label>YOUR WEATHER LOCATION</label><h3>{s.city||"No city selected"}</h3><small>{weatherStatus}</small></div>{weather?<div className="weather-reading"><b>{weather.temperature}°C</b><span>{weather.description} · Wind {weather.wind} km/h</span></div>:<CloudSun size={38}/>}<button className="refresh-button" title="Refresh weather" onClick={()=>s.latitude!==null&&s.longitude!==null?loadWeather(s.latitude,s.longitude):findCity()}><RefreshCw size={16}/></button></div>
   <div className="setting"><div><b>Follow local weather</b><small>Automatically select the closest matching Winterfall environment and refresh every 30 minutes.</small></div><button className={"switch "+(s.autoWeather?"on":"")} onClick={()=>update({autoWeather:!s.autoWeather})}/></div>
   <div className="section-head"><div><label>DESKTOP PERSONALISATION</label><h2>Your wallpaper</h2></div><ImageIcon size={20}/></div>
   <div className="wallpaper-card"><div className="wallpaper-preview"><div className="wallpaper-sky"/><div className="wallpaper-hill"/><div className="wallpaper-hill second"/></div><div className="wallpaper-copy"><b>Make this desktop yours.</b><small>Choose a JPG, PNG or BMP image to set as your actual Windows desktop wallpaper. Your image stays on this PC.</small><button className="primary" onClick={()=>fileRef.current?.click()}><ImageIcon size={15}/> Choose wallpaper</button><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/bmp" hidden onChange={e=>chooseWallpaper(e.target.files?.[0])}/><small>{s.wallpaperPath?"Current file: "+s.wallpaperPath:"No custom wallpaper applied yet."}</small><small>{wallpaperStatus}</small></div></div>
   <div className="note"><Gauge size={18}/><span><b>Privacy first.</b> Weather lookup uses the city you enter and Open-Meteo. Winterfall does not request your device location; your window positions remain local.</span></div>
  </div>:null}
  {tab==="Effects"||tab==="Settings"||tab==="Soundscape"?<div className="panel"><div className="panel-head"><div><label>{tab.toUpperCase()}</label><h2>{tab==="Effects"?"Atmosphere controls":tab==="Soundscape"?"Ambient audio":"Application preferences"}</h2></div><Settings2/></div>
   {tab!=="Soundscape"?<><div className="setting"><div><b>Atmosphere intensity</b><small>Adjust the density of desktop effects</small></div><div className="range"><input type="range" min="0" max="100" value={s.intensity} onChange={e=>update({intensity:+e.target.value})}/><b>{s.intensity}%</b></div></div><div className="setting"><div><b>Performance profile</b><small>Balance visual detail and resource use</small></div><select value={s.performance} onChange={e=>update({performance:e.target.value})}><option>Battery saver</option><option>Balanced</option><option>High quality</option></select></div>{tab==="Effects"?<><div className="setting"><div><b>Window frost</b><small>Frosted edges appear across visible desktop windows.</small></div><button className={"switch "+(s.frostEnabled?"on":"")} onClick={()=>update({frostEnabled:!s.frostEnabled})}/></div><div className="setting"><div><b>Frost intensity</b><small>Adjust the frost visibility.</small></div><div className="range"><input type="range" min="0" max="100" value={s.frostIntensity} onChange={e=>update({frostIntensity:+e.target.value})}/><b>{s.frostIntensity}%</b></div></div><div className="setting"><div><b>Fireplace warmth</b><small>Add a warm glow and gently melt accumulated snow.</small></div><button className={"switch "+(s.fireplaceEnabled?"on":"")} onClick={()=>update({fireplaceEnabled:!s.fireplaceEnabled})}/></div><div className="setting"><div><b>Window fairy lights</b><small>Decorative lights follow the tops of visible windows.</small></div><button className={"switch "+(s.fairyLights?"on":"")} onClick={()=>update({fairyLights:!s.fairyLights})}/></div><div className="setting"><div><b>Fairy-light colour</b><small>Choose the colour used for the window lights.</small></div><input aria-label="Fairy light colour" type="color" value={s.fairyLightColour} onChange={e=>update({fairyLightColour:e.target.value})}/></div><div className="note"><Gauge size={18}/><span>Snow accumulation is driven by flakes landing on window edges and the desktop. Move a window to see settled snow slide and fall.</span></div></>:null}</>:<><div className="setting"><div><b>Soundscape studio</b><small>Open the procedural ambient audio controls, choose a sound profile and adjust its volume.</small></div><button className="primary" onClick={()=>invoke("open_customization_window")}>Open soundscape studio</button></div></>}
   <div className="note"><Gauge size={18}/> <span><b>Built for everyday hardware.</b> Performance controls are designed with integrated graphics and low-power systems in mind.</span></div><button className="reset" onClick={()=>setS(base)}>Reset preferences</button>
  </div>:null}
 </section></main></div>;
}
export default function App(){const q=new URLSearchParams(window.location.search);return q.get("overlay")==="1"?<Overlay/>:q.get("customize")==="1"?<Customization/>:q.get("features")==="1"?<FeatureCenter/>:q.get("wallpaper")==="1"?<Wallpaper/>:q.get("object")==="1"?<InteractiveObject/>:<Dashboard/>;}
