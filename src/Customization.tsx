import {useEffect,useRef,useState} from "react";
import {ArrowLeft,CloudSnow,Palette,SlidersHorizontal,Save,Trash2,Monitor,Power,Keyboard,Image as ImageIcon,Music2,RotateCcw,Sun,Wind,CloudRain} from "lucide-react";
import {invoke} from "@tauri-apps/api/core";

type MonitorInfo={index:number;name:string;x:number;y:number;width:number;height:number;scale_factor:number};
type Preset={name:string;scene:string;intensity:number;particleColor:string;particleSize:number;particleSpeed:number;wind:number;opacity:number};
type CustomSettings={
 particleColor:string;particleSize:number;particleSpeed:number;wind:number;opacity:number;accumulationDepth:number;
 melting:boolean;rainOnWindows:boolean;gravity:number;turbulence:number;brightness:number;particleDensity:number;
 customPresets:Preset[];launchAtStartup:boolean;autoWeather:boolean;weatherTransitions:boolean;monitorEnabled:Record<number,boolean>;
 wallpaperRotation:boolean;wallpaperRotationHours:number;wallpaperIndex:number;seasonalCollection:string;weatherMatchedWallpaper:boolean;
 accentColor:string;compactMode:boolean;animatedAtmosphere:boolean;soundscape:string;soundVolume:number;
};
const defaults:CustomSettings={particleColor:"#eaf6ff",particleSize:100,particleSpeed:100,wind:0,opacity:78,accumulationDepth:13,melting:false,rainOnWindows:false,gravity:100,turbulence:40,brightness:100,particleDensity:100,customPresets:[],launchAtStartup:false,autoWeather:false,weatherTransitions:true,monitorEnabled:{},wallpaperRotation:false,wallpaperRotationHours:24,wallpaperIndex:0,seasonalCollection:"winter",weatherMatchedWallpaper:false,accentColor:"#9ac9e8",compactMode:false,animatedAtmosphere:true,soundscape:"winter-wind",soundVolume:30};
function read():CustomSettings & {scene?:string;intensity?:number;city?:string}{try{return {...defaults,...JSON.parse(localStorage.getItem("winterfall-settings")||"{}")}}catch{return defaults}}
const galleries=[
 {id:"winter",name:"Winter stillness",season:"Winter",top:"#10263d",bottom:"#b8d0dc"},
 {id:"autumn",name:"Amber forest",season:"Autumn",top:"#4b2530",bottom:"#e0a56c"},
 {id:"spring",name:"Cherry dusk",season:"Spring",top:"#43334e",bottom:"#e6a9b8"},
 {id:"summer",name:"Meadow glow",season:"Summer",top:"#244b48",bottom:"#e6c77e"},
 {id:"midnight",name:"Midnight blue",season:"All year",top:"#080d25",bottom:"#435b86"},
 {id:"aurora",name:"Northern lights",season:"Winter",top:"#092d3a",bottom:"#6c6ba6"}
];
export default function Customization(){
 const [s,setS]=useState(read),[presetName,setPresetName]=useState(""),[notice,setNotice]=useState("Changes apply to the desktop atmosphere automatically."),[monitors,setMonitors]=useState<MonitorInfo[]>([]),[audioOn,setAudioOn]=useState(false),[startupBusy,setStartupBusy]=useState(false);
 const audioRef=useRef<{ctx:AudioContext;nodes:AudioNode[];master:GainNode} | null>(null);
 useEffect(()=>{const sync=()=>setS(read());window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync)},[]);
 useEffect(()=>{document.documentElement.style.setProperty("--winterfall-accent",s.accentColor);},[s.accentColor]);
 useEffect(()=>{invoke<MonitorInfo[]>("get_monitors").then(setMonitors).catch(()=>setNotice("Monitor information is unavailable in preview mode."))},[]);
 useEffect(()=>()=>{if(audioRef.current){audioRef.current.nodes.forEach(n=>{try{(n as AudioScheduledSourceNode).stop?.()}catch{}});audioRef.current.ctx.close();audioRef.current=null}},[]);
 const save=(patch:Partial<CustomSettings>)=>{const next={...s,...patch};setS(next);const all={...read(),...next};localStorage.setItem("winterfall-settings",JSON.stringify(all));window.dispatchEvent(new Event("winterfall-settings-updated"));setNotice("Saved. Your desktop settings have been updated.");};
 const toggleStartup=async()=>{setStartupBusy(true);try{const enabled=await invoke<boolean>("set_startup_enabled",{enabled:!s.launchAtStartup});save({launchAtStartup:enabled});setNotice(enabled?"Winterfall will launch when Windows starts.":"Windows startup launch disabled.");}catch(e){setNotice("Couldn't update startup launch: "+String(e));}finally{setStartupBusy(false)}};
 const savePreset=()=>{const name=presetName.trim();if(!name)return;save({customPresets:[...s.customPresets,{name,scene:read().scene||"snow",intensity:read().intensity??58,particleColor:s.particleColor,particleSize:s.particleSize,particleSpeed:s.particleSpeed,wind:s.wind,opacity:s.opacity}]});setPresetName("");};
 const applyPreset=(p:Preset)=>{const all={...read(),scene:p.scene,intensity:p.intensity,particleColor:p.particleColor,particleSize:p.particleSize,particleSpeed:p.particleSpeed,wind:p.wind,opacity:p.opacity};localStorage.setItem("winterfall-settings",JSON.stringify(all));setS(read());window.dispatchEvent(new Event("winterfall-settings-updated"));setNotice("Preset applied to Winterfall.");};
 const applyGallery=async(index:number)=>{
  const item=galleries[index],canvas=document.createElement("canvas");canvas.width=1920;canvas.height=1080;
  const ctx=canvas.getContext("2d");if(!ctx)return;
  const gradient=ctx.createLinearGradient(0,0,0,1080);gradient.addColorStop(0,item.top);gradient.addColorStop(1,item.bottom);ctx.fillStyle=gradient;ctx.fillRect(0,0,1920,1080);
  const glow=ctx.createRadialGradient(1420,280,20,1420,280,420);glow.addColorStop(0,"rgba(255,238,205,.68)");glow.addColorStop(1,"rgba(255,238,205,0)");ctx.fillStyle=glow;ctx.fillRect(950,0,970,850);
  ctx.fillStyle="rgba(5,15,25,.38)";ctx.beginPath();ctx.moveTo(0,800);ctx.quadraticCurveTo(420,450,850,790);ctx.quadraticCurveTo(1320,430,1920,780);ctx.lineTo(1920,1080);ctx.lineTo(0,1080);ctx.fill();
  ctx.fillStyle="rgba(3,12,22,.52)";ctx.beginPath();ctx.moveTo(0,920);ctx.quadraticCurveTo(540,660,1050,910);ctx.quadraticCurveTo(1530,690,1920,900);ctx.lineTo(1920,1080);ctx.lineTo(0,1080);ctx.fill();
  try{await invoke("set_desktop_wallpaper",{dataUrl:canvas.toDataURL("image/png")});save({wallpaperIndex:index,seasonalCollection:item.id});setNotice(item.name+" applied as your Windows wallpaper.");}
  catch(e){setNotice("Couldn't apply wallpaper: "+String(e));}
 };
 const toggleAudio=async()=>{
  if(audioRef.current){audioRef.current.nodes.forEach(n=>{try{(n as AudioScheduledSourceNode).stop?.()}catch{}});await audioRef.current.ctx.close();audioRef.current=null;setAudioOn(false);return;}
  try{
   const ctx=new AudioContext(),master=ctx.createGain();master.gain.value=s.soundVolume/100;master.connect(ctx.destination);
   const filter=ctx.createBiquadFilter();filter.type="lowpass";filter.frequency.value=s.soundscape==="rain" ? 1250 : s.soundscape==="forest" ? 2200 : 650;filter.connect(master);
   const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buffer.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.22;
   const noise=ctx.createBufferSource();noise.buffer=buffer;noise.loop=true;const noiseGain=ctx.createGain();noiseGain.gain.value=s.soundscape==="rain"?.16:.07;noise.connect(noiseGain);noiseGain.connect(filter);noise.start();
   const osc=ctx.createOscillator(),toneGain=ctx.createGain();osc.type="sine";osc.frequency.value=s.soundscape==="summer-night"?174:s.soundscape==="forest"?110:72;toneGain.gain.value=.035;osc.connect(toneGain);toneGain.connect(master);osc.start();
   audioRef.current={ctx,nodes:[noise,osc],master};setAudioOn(true);setNotice("Soundscape playing in this customisation window.");
  }catch(e){setNotice("Audio could not start: "+String(e));}
 };
 return <div className={"custom-window "+(s.compactMode?"compact":"")}><header className="custom-top"><div className="brand"><div className="brand-icon"><SlidersHorizontal/></div><div><b>WINTERFALL</b><small>DESKTOP CUSTOMISATION</small></div></div><button className="custom-back" onClick={()=>window.close()}><ArrowLeft size={15}/> Close window</button></header><main className="custom-content">
 <div className="custom-intro"><label>YOUR DESKTOP, YOUR RULES</label><h1>Make it yours.</h1><p>One control centre for every part of your Winterfall experience.</p></div>
 <section className="custom-section"><div className="custom-section-title"><Palette/><div><h2>Particle appearance & physics</h2><p>Fine-tune the behaviour of your weather effects.</p></div></div>
 {([["Particle size","particleSize",40,180,"%"],["Particle speed","particleSpeed",25,200,"%"],["Wind / drift","wind",-100,100,""],["Opacity","opacity",10,100,"%"],["Gravity","gravity",0,200,"%"],["Turbulence","turbulence",0,100,"%"],["Brightness","brightness",20,160,"%"],["Particle density","particleDensity",20,180,"%"],["Maximum snow accumulation","accumulationDepth",0,30,"px"]] as const).map(([label,key,min,max,unit])=><div className="custom-control" key={key}><div><b>{label}</b><small>Live effect setting</small></div><input type="range" min={min} max={max} value={s[key]} onChange={e=>save({[key]:+e.target.value} as Partial<CustomSettings>)}/><strong>{s[key]}{unit}</strong></div>)}
 <div className="custom-control"><div><b>Particle colour</b><small>Custom colour for the weather renderer</small></div><input type="color" value={s.particleColor} onChange={e=>save({particleColor:e.target.value})}/></div>
 <div className="custom-control"><div><b>Snow melting</b><small>Gradually reduce accumulated snow</small></div><button className={"switch "+(s.melting?"on":"")} onClick={()=>save({melting:!s.melting})}/></div>
 <div className="custom-control"><div><b>Rain on window surfaces</b><small>Subtle droplets over visible application windows</small></div><button className={"switch "+(s.rainOnWindows?"on":"")} onClick={()=>save({rainOnWindows:!s.rainOnWindows})}/></div>
 <div className="custom-control"><div><b>Animated atmosphere</b><small>Enable the live particle animation layer</small></div><button className={"switch "+(s.animatedAtmosphere?"on":"")} onClick={()=>save({animatedAtmosphere:!s.animatedAtmosphere})}/></div>
 </section>
 <section className="custom-section"><div className="custom-section-title"><Monitor/><div><h2>Displays & overlays</h2><p>Winterfall creates an overlay for each connected display.</p></div></div>
 {monitors.length===0?<p className="empty-presets">No display information available yet.</p>:monitors.map(m=><div className="custom-control" key={m.index}><div><b>{m.name}</b><small>{m.width} × {m.height} · Position {m.x}, {m.y}</small></div><button className={"switch "+(s.monitorEnabled[m.index]!==false?"on":"")} onClick={()=>save({monitorEnabled:{...s.monitorEnabled,[m.index]:s.monitorEnabled[m.index]===false}})}/></div>)}
 <p className="custom-hint">Global shortcut: Ctrl + Alt + W toggles the desktop overlay. Ctrl + Alt + P pauses or resumes the atmosphere.</p>
 </section>
 <section className="custom-section"><div className="custom-section-title"><Power/><div><h2>Startup & automation</h2><p>Choose what Winterfall does automatically.</p></div></div>
 <div className="custom-control"><div><b>Launch when Windows starts</b><small>Start Winterfall automatically after sign-in.</small></div><button className={"switch "+(s.launchAtStartup?"on":"")} disabled={startupBusy} onClick={toggleStartup}/></div>
 <div className="custom-control"><div><b>Follow local weather</b><small>Use the city configured in Weather & Wallpaper.</small></div><button className={"switch "+(s.autoWeather?"on":"")} onClick={()=>{save({autoWeather:!s.autoWeather});}}/></div>
 <div className="custom-control"><div><b>Smooth weather transitions</b><small>Prefer gradual changes when the weather scene changes.</small></div><button className={"switch "+(s.weatherTransitions?"on":"")} onClick={()=>save({weatherTransitions:!s.weatherTransitions})}/></div>
 <div className="custom-control"><div><b>Match wallpaper to weather</b><small>Use a seasonal wallpaper palette when the forecast changes.</small></div><button className={"switch "+(s.weatherMatchedWallpaper?"on":"")} onClick={()=>save({weatherMatchedWallpaper:!s.weatherMatchedWallpaper})}/></div>
 <div className="custom-control"><div><b>Wallpaper rotation</b><small>Rotate through the built-in seasonal gallery while Winterfall is running.</small></div><button className={"switch "+(s.wallpaperRotation?"on":"")} onClick={()=>save({wallpaperRotation:!s.wallpaperRotation})}/></div>
 <div className="custom-control"><div><b>Rotation interval</b><small>How often the wallpaper changes.</small></div><select value={s.wallpaperRotationHours} onChange={e=>save({wallpaperRotationHours:+e.target.value})}><option value={1}>Every hour</option><option value={6}>Every 6 hours</option><option value={12}>Every 12 hours</option><option value={24}>Daily</option><option value={168}>Weekly</option></select></div>
 </section>
 <section className="custom-section"><div className="custom-section-title"><ImageIcon/><div><h2>Wallpaper gallery</h2><p>Built-in seasonal collections. Selecting one applies it to Windows.</p></div></div>
 <div className="gallery-grid">{galleries.map((g,i)=><button className={"gallery-card "+(s.wallpaperIndex===i?"selected":"")} key={g.id} onClick={()=>applyGallery(i)}><div className="gallery-art" style={{background:"linear-gradient(160deg,"+g.top+","+g.bottom+")"}}><span/></div><b>{g.name}</b><small>{g.season}</small></button>)}</div>
 <div className="custom-control"><div><b>Restore previous Windows wallpaper</b><small>Return to the wallpaper that was active before Winterfall changed it.</small></div><button className="secondary-action" onClick={()=>invoke("restore_original_wallpaper").then(()=>setNotice("Previous Windows wallpaper restored.")).catch(e=>setNotice(String(e)))}><RotateCcw size={14}/> Restore</button></div>
 <p className="custom-hint">Animated desktop wallpaper is not supported by the standard Windows wallpaper API. Winterfall's animated weather layer remains available as a transparent overlay.</p>
 </section>
 <section className="custom-section"><div className="custom-section-title"><Music2/><div><h2>Soundscape studio</h2><p>Procedural ambient sound generated locally—no audio downloads.</p></div></div>
 <div className="custom-control"><div><b>Sound profile</b><small>Choose the character of the ambient sound.</small></div><select value={s.soundscape} onChange={e=>save({soundscape:e.target.value})}><option value="winter-wind">Winter wind</option><option value="rain">Rain on glass</option><option value="forest">Quiet forest</option><option value="summer-night">Summer night</option></select></div>
 <div className="custom-control"><div><b>Sound volume</b><small>Master soundscape level</small></div><input type="range" min="0" max="100" value={s.soundVolume} onChange={e=>{const value=+e.target.value;save({soundVolume:value});if(audioRef.current)audioRef.current.master.gain.setTargetAtTime(value/100,audioRef.current.ctx.currentTime,.08);}}/><strong>{s.soundVolume}%</strong></div>
 <div className="custom-control"><div><b>Ambient audio</b><small>{audioOn?"Currently playing":"Start or stop the generated soundscape"}</small></div><button className="primary" onClick={toggleAudio}>{audioOn?"Stop soundscape":"Play soundscape"}</button></div>
 </section>
 <section className="custom-section"><div className="custom-section-title"><Sun/><div><h2>Application appearance</h2><p>Adjust the Winterfall control centre.</p></div></div>
 <div className="custom-control"><div><b>Accent colour</b><small>Highlight colour for controls and active states.</small></div><input type="color" value={s.accentColor} onChange={e=>save({accentColor:e.target.value})}/></div>
 <div className="custom-control"><div><b>Compact layout</b><small>Use denser spacing in the control centre.</small></div><button className={"switch "+(s.compactMode?"on":"")} onClick={()=>save({compactMode:!s.compactMode})}/></div>
 </section>
 <section className="custom-section"><div className="custom-section-title"><Save/><div><h2>My atmosphere presets</h2><p>Save and reapply combinations you love.</p></div></div>
 <div className="preset-create"><input value={presetName} onChange={e=>setPresetName(e.target.value)} placeholder="Name this preset"/><button className="primary" onClick={savePreset} disabled={!presetName.trim()}><Save size={14}/> Save current look</button></div>
 {s.customPresets.length===0?<p className="empty-presets">No saved presets yet. Create one from your current settings.</p>:s.customPresets.map((p,i)=><div className="saved-preset" key={p.name+i}><div><b>{p.name}</b><small>{p.scene} · {p.intensity}% intensity</small></div><button onClick={()=>applyPreset(p)}>Apply</button><button className="delete-preset" title="Delete preset" onClick={()=>save({customPresets:s.customPresets.filter((_,n)=>n!==i)})}><Trash2 size={14}/></button></div>)}
 </section><p className="custom-notice">{notice}</p></main></div>;
}
