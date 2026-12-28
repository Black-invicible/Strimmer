import { ArrowUp, ArrowDown, X, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { MarketplaceCreation } from "../../marketplace/domain/marketplace";
import { supabase } from "../../../core/lib/supabase";
import { addTrackToStrimmerPlaylist, createStrimmerPlaylist, followStrimmerPlaylist, getStrimmerPlaylists, movePlaylistTrack, removePlaylistTrack, type StrimmerPlaylist } from "../data/playlist-service";

export function MusicPlaylistsPanel({ tracks }: { tracks: MarketplaceCreation[] }) {
  const [playlists,setPlaylists]=useState<StrimmerPlaylist[]>([]); const [userId,setUserId]=useState("");
  const [name,setName]=useState(""); const [description,setDescription]=useState("");
  const [search,setSearch]=useState(""); const [selected,setSelected]=useState("");
  const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [notice,setNotice]=useState("");
  const [publicList,setPublicList]=useState(true);
  async function refresh(){try{setPlaylists(await getStrimmerPlaylists());}catch(e){setError(e instanceof Error?e.message:"Could not load playlists.");}}
  useEffect(()=>{void refresh();void supabase.auth.getUser().then(({data})=>setUserId(data.user?.id||""));},[]);
  const matches=useMemo(()=>tracks.filter(t=>Number(t.price)===0 && t.file_path && ["Audio","Music"].includes(t.category) && [t.title,t.description,t.creator.display_name,t.creator.username||""].join(" ").toLowerCase().includes(search.toLowerCase())).slice(0,12),[tracks,search]);
  async function run(action:()=>Promise<void>,message:string){setBusy(true);setError("");setNotice("");try{await action();await refresh();setNotice(message);}catch(e){setError(e instanceof Error?e.message:"That playlist action failed.");}finally{setBusy(false);}}
  return <section className="music-playlists">
    <div className="music-playlists-heading"><div><p className="eyebrow">YOUR SOUNDTRACKS</p><h2>Strimmer Playlists</h2><p>Collect free community tracks into playlists, arrange them and share public discoveries.</p></div><span>♫</span></div>
    {error&&<p className="global-error" role="alert">{error}</p>}{notice&&<p className="social-notice" role="status">{notice}</p>}
    <form className="music-playlist-create" onSubmit={e=>{e.preventDefault();void run(async()=>{await createStrimmerPlaylist(name,description,publicList);setName("");setDescription("");},"Playlist created.");}}>
      <input value={name} onChange={e=>setName(e.target.value)} placeholder="Name your playlist…" aria-label="Playlist name" maxLength={80} required/>
      <input value={description} onChange={e=>setDescription(e.target.value)} placeholder="Short description (optional)" aria-label="Playlist description" maxLength={300}/>
      <label><input type="checkbox" checked={publicList} onChange={e=>setPublicList(e.target.checked)}/> Public playlist</label>
      <button className="button button-gold" disabled={busy}>＋ Create playlist</button>
    </form>
    <div className="music-playlist-browser">
      <div className="music-playlist-list"><h3>Discover playlists</h3>{playlists.length===0?<p className="identity-muted">No playlists yet. Create the first one.</p>:playlists.map(p=><article key={p.id} className="music-playlist-card">
        <div className="music-playlist-card-head"><div><strong>{p.name}</strong><small>By {p.owner_name} · {p.tracks.length} tracks · {p.follower_count} followers · {p.is_public?"Public":"Private"}</small>{p.description&&<p>{p.description}</p>}</div>{p.is_public&&<button className="text-button" disabled={busy} onClick={()=>void run(()=>followStrimmerPlaylist(p.id,p.following),p.following?"Unfollowed playlist.":"Following playlist.")}>{p.following?"Following ✓":"＋ Follow"}</button>}</div>
        <div className="music-playlist-tracks">{p.tracks.map((t,i)=><div key={t.id}><span>{i+1}. {t.title}</span>{p.owner_id===userId&&<span className="music-playlist-track-actions"><button title="Move up" disabled={busy||i===0} onClick={()=>void run(()=>movePlaylistTrack(p.id,t.id,-1),"Track order updated.")}><ArrowUp size={16} aria-hidden="true" /></button><button title="Move down" disabled={busy||i===p.tracks.length-1} onClick={()=>void run(()=>movePlaylistTrack(p.id,t.id,1),"Track order updated.")}><ArrowDown size={16} aria-hidden="true" /></button><button title="Remove track" disabled={busy} onClick={()=>void run(()=>removePlaylistTrack(t.id),"Track removed.")}><X size={16} aria-hidden="true" /></button></span>}</div>)}</div>
        {p.owner_id===playlists.find(x=>x.id===p.id)?.owner_id&&<div className="music-playlist-add"><input aria-label={"Search tracks for "+p.name} placeholder="Search free tracks to add…" value={selected.startsWith(p.id+"|")?selected.slice(p.id.length+1):""} onChange={e=>{setSelected(p.id+"|"+e.target.value);setSearch(e.target.value);}}/>{selected.startsWith(p.id+"|")&&matches.map(t=><button key={t.id} disabled={busy||p.tracks.some(x=>x.creation_id===t.id)} onClick={()=>void run(()=>addTrackToStrimmerPlaylist(p.id,t),t.title+" added.")}><Plus size={14} aria-hidden="true" /> {t.title}</button>)}</div>}
      </article>)}</div>
    </div>
  </section>;
}
