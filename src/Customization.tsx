import {useEffect,useState} from "react";
import {ArrowLeft,CloudSnow,Droplets,Palette,SlidersHorizontal,Save,Trash2} from "lucide-react";

type CustomSettings={
  particleColor:string;particleSize:number;particleSpeed:number;wind:number;opacity:number;
  accumulationDepth:number;melting:boolean;rainOnWindows:boolean;customPresets:{name:string;scene:string;intensity:number;particleColor:string;particleSize:number;particleSpeed:number;wind:number;opacity:number}[];
};
const defaults:CustomSettings={particleColor:"#eaf6ff",particleSize:100,particleSpeed:100,wind:0,opacity:78,accumulationDepth:13,melting:false,rainOnWindows:false,customPresets:[]};
function read():CustomSettings & {scene?:string;intensity?:number}{try{return {...defaults,...JSON.parse(localStorage.getItem("winterfall-settings")||"{}")}}catch{return defaults}}
export default function Customization(){
 const [s,setS]=useState(read),[presetName,setPresetName]=useState(""),[notice,setNotice]=useState("Changes apply to the desktop atmosphere automatically.");
 useEffect(()=>{const sync=()=>setS(read());window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync)},[]);
 const save=(patch:Partial<CustomSettings>)=>{const next={...s,...patch};setS(next);const all={...read(),...next};localStorage.setItem("winterfall-settings",JSON.stringify(all));window.dispatchEvent(new Event("winterfall-settings-updated"));setNotice("Saved. Your desktop settings have been updated.");};
 const savePreset=()=>{const name=presetName.trim();if(!name)return;save({customPresets:[...s.customPresets,{name,scene:read().scene||"snow",intensity:read().intensity??58,particleColor:s.particleColor,particleSize:s.particleSize,particleSpeed:s.particleSpeed,wind:s.wind,opacity:s.opacity}]});setPresetName("");};
 const applyPreset=(p:CustomSettings["customPresets"][number])=>{const all={...read(),scene:p.scene,intensity:p.intensity,particleColor:p.particleColor,particleSize:p.particleSize,particleSpeed:p.particleSpeed,wind:p.wind,opacity:p.opacity};localStorage.setItem("winterfall-settings",JSON.stringify(all));setS(read());window.dispatchEvent(new Event("winterfall-settings-updated"));setNotice("Preset applied to Winterfall.");};
 return <div className="custom-window"><header className="custom-top"><div className="brand"><div className="brand-icon"><SlidersHorizontal/></div><div><b>WINTERFALL</b><small>DESKTOP CUSTOMISATION</small></div></div><button className="custom-back" onClick={()=>window.close()}><ArrowLeft size={15}/> Close window</button></header><main className="custom-content"><div className="custom-intro"><label>YOUR DESKTOP, YOUR RULES</label><h1>Make it yours.</h1><p>Fine-tune the atmosphere and save combinations you love.</p></div>
 <section className="custom-section"><div className="custom-section-title"><Palette/><div><h2>Particle appearance</h2><p>Change how the weather effects look on your desktop.</p></div></div>
 <div className="custom-control"><div><b>Particle colour</b><small>Used for snow and weather particles.</small></div><input type="color" value={s.particleColor} onChange={e=>save({particleColor:e.target.value})}/></div>
 <div className="custom-control"><div><b>Particle size</b><small>Scale falling flakes, leaves and petals.</small></div><input type="range" min="40" max="180" value={s.particleSize} onChange={e=>save({particleSize:+e.target.value})}/><strong>{s.particleSize}%</strong></div>
 <div className="custom-control"><div><b>Particle speed</b><small>Slow drifting or a livelier atmosphere.</small></div><input type="range" min="25" max="200" value={s.particleSpeed} onChange={e=>save({particleSpeed:+e.target.value})}/><strong>{s.particleSpeed}%</strong></div>
 <div className="custom-control"><div><b>Wind / drift</b><small>Horizontal movement of falling particles.</small></div><input type="range" min="-100" max="100" value={s.wind} onChange={e=>save({wind:+e.target.value})}/><strong>{s.wind}</strong></div>
 <div className="custom-control"><div><b>Particle opacity</b><small>Control how subtle or visible the effects are.</small></div><input type="range" min="10" max="100" value={s.opacity} onChange={e=>save({opacity:+e.target.value})}/><strong>{s.opacity}%</strong></div>
 </section>
 <section className="custom-section"><div className="custom-section-title"><CloudSnow/><div><h2>Window-aware effects</h2><p>Control how weather interacts with open windows.</p></div></div>
 <div className="custom-control"><div><b>Maximum snow accumulation</b><small>Maximum depth of snow caps on window edges.</small></div><input type="range" min="0" max="30" value={s.accumulationDepth} onChange={e=>save({accumulationDepth:+e.target.value})}/><strong>{s.accumulationDepth}px</strong></div>
 <div className="custom-control"><div><b>Snow melting</b><small>Gradually reduce accumulated snow while paused or outside snowfall.</small></div><button className={"switch "+(s.melting?"on":"")} onClick={()=>save({melting:!s.melting})}/></div>
 <div className="custom-control"><div><b>Rain on window surfaces</b><small>Enable subtle rain droplets on visible window areas.</small></div><button className={"switch "+(s.rainOnWindows?"on":"")} onClick={()=>save({rainOnWindows:!s.rainOnWindows})}/></div>
 </section>
 <section className="custom-section"><div className="custom-section-title"><Save/><div><h2>My presets</h2><p>Save and reapply your own atmosphere combinations.</p></div></div>
 <div className="preset-create"><input value={presetName} onChange={e=>setPresetName(e.target.value)} placeholder="Name this preset"/><button className="primary" onClick={savePreset} disabled={!presetName.trim()}><Save size={14}/> Save current look</button></div>
 {s.customPresets.length===0?<p className="empty-presets">No saved presets yet. Create one from your current settings.</p>:s.customPresets.map((p,i)=><div className="saved-preset" key={p.name+i}><div><b>{p.name}</b><small>{p.scene} · {p.intensity}% intensity</small></div><button onClick={()=>applyPreset(p)}>Apply</button><button className="delete-preset" title="Delete preset" onClick={()=>save({customPresets:s.customPresets.filter((_,n)=>n!==i)})}><Trash2 size={14}/></button></div>)}
 </section><p className="custom-notice">{notice}</p></main></div>;
}
