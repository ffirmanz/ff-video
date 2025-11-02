"use client";
import { useState } from "react";
import JSZip from "jszip";

export default function Page(){
  const [apiKey, setApiKey] = useState("");
  const [prompts, setPrompts] = useState<string[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [form, setForm] = useState({ duration:5, width:1920, height:1080, fps:30, guidance:7.5 });
  const [loading, setLoading] = useState(false);

  const loadTxt = async (file: File)=>{
    const text = await file.text();
    const arr = text.split(/\r?\n/).map(l=>l.trim().replace(/^"|"$/g, '')).filter(Boolean);
    setPrompts(arr);
  };

  async function generate(){
    if(!apiKey) return alert("Masukkan API Key dulu");
    if(prompts.length===0) return alert("Upload file prompt dulu");
    setLoading(true);
    const out:any[] = [];
    for(const p of prompts){
      const res = await fetch("https://firefly-api.adobe.io/v3/video/generate-async", {
        method:"POST",
        headers:{
          "x-api-key": apiKey,
          "Content-Type":"application/json"
        },
        body: JSON.stringify({
          prompt:p,
          video:{ duration:form.duration, width:form.width, height:form.height, fps:form.fps },
          guidance:form.guidance
        })
      });
      const data = await res.json();
      out.push({ prompt:p, jobId:data.jobId });
    }
    setVideos(out);
    poll(out);
  }

  async function poll(list:any[]){
    const updated:any[] = [];
    for(const v of list){
      const st = await fetch(`https://firefly-api.adobe.io/v3/status/${v.jobId}`, {
        headers:{ "x-api-key": apiKey }
      });
      const js = await st.json();
      if(js.status==='succeeded'){
        const url = js?.result?.outputs?.[0]?.video?.url || js?.result?.outputs?.[0]?.url;
        updated.push({ ...v, status:'succeeded', url });
      }else{
        updated.push({ ...v, status:js.status });
      }
    }
    setVideos(updated);
    const done = updated.every(v=>v.status==='succeeded');
    if(!done) setTimeout(()=>poll(updated),2000);
    else setLoading(false);
  }

  async function downloadAll(){
    const ok = videos.filter(v=>v.url);
    if(ok.length===0) return alert("Belum ada hasil untuk diunduh");
    const zip = new JSZip();
    for(const v of ok){
      const blob = await fetch(v.url).then(r=>r.blob());
      zip.file(`${slug(v.prompt).slice(0,60)}.mp4`, blob);
    }
    const blob = await zip.generateAsync({type:'blob'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'firefly_batch.zip';
    a.click();
  }

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-bold">Firefly Video Generator (Manual API Key)</h1>
      <div className="card space-y-4">
        <input type="text" placeholder="Tempel API Key Firefly disini..." className="input" value={apiKey} onChange={e=>setApiKey(e.target.value)} />
        <input type="file" accept=".txt" className="input" onChange={e=>e.target.files && loadTxt(e.target.files[0])} />
        <div className="grid grid-cols-5 gap-3">
          <Num label="Durasi" val={form.duration} set={(v)=>setForm(f=>({...f,duration:v}))} />
          <Num label="Width" val={form.width} set={(v)=>setForm(f=>({...f,width:v}))} />
          <Num label="Height" val={form.height} set={(v)=>setForm(f=>({...f,height:v}))} />
          <Num label="FPS" val={form.fps} set={(v)=>setForm(f=>({...f,fps:v}))} />
          <Num label="Guidance" val={form.guidance} set={(v)=>setForm(f=>({...f,guidance:v}))} />
        </div>
        <button className="btn" onClick={generate} disabled={loading}>{loading?"Generating...":"Start Generate"}</button>
        <button className="btn bg-neutral-700" onClick={downloadAll}>Download ZIP</button>
      </div>
      <div className="card space-y-2">
        {videos.map((v,i)=>(
          <div key={i} className="border-b border-neutral-800 pb-2">
            <p className="text-sm">{v.prompt}</p>
            <p className="text-xs text-neutral-400">{v.status}</p>
            {v.url && <a className="btn mt-1" href={v.url} download>Download</a>}
          </div>
        ))}
      </div>
    </main>
  );
}

function Num({label,val,set}:{label:string,val:number,set:(v:number)=>void}){
  return (
    <label className="text-xs text-neutral-400">
      {label}
      <input type="number" className="input mt-1" value={val} onChange={e=>set(parseFloat(e.target.value))} />
    </label>
  );
}

function slug(s:string){ return s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,''); }
