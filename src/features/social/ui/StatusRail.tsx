import { Plus, Star, Music, Eye, X, Type, ImagePlus, Sticker, Music2, Users, Sparkles, LoaderCircle } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../../../core/lib/supabase";
import { getFreeCreationDownloadUrl, getPublishedMarketplaceCreations } from "../../marketplace/data/marketplace-service";
import type { MarketplaceCreation } from "../../marketplace/domain/marketplace";
import { LinkifiedText } from "../../../core/ui/LinkifiedText";
import "./status-rail-v2.css";

type StatusRow = { id:string; user_id:string; media_path:string|null; media_asset_id:string|null; media_type:"image"|"video"|"text"; caption:string; audio_path:string|null; audio_creation_id:string|null; audio_asset_id:string|null; audio_start_seconds:number|null; audio_end_seconds:number|null; created_at:string; expires_at:string };
type Person = { id:string; display_name:string; username:string|null; avatar_url:string|null };
type StatusItem = StatusRow & { person:Person };
type StatusComment = { id:string; status_id:string; author_id:string; body:string; created_at:string; author?:Person };
type StatusViewer = { viewer_id:string; viewed_at:string; person?:Person };
const STATUS_AUDIO_EXTENSIONS = new Set(["mp3","mp2","ogg","opus","wav","wave","aac","m4a","mp4","flac","aif","aiff","amr","3gp","3g2","mid","midi","caf","wma","ac3","ape","mka"]);
const STATUS_AUDIO_MIME_BY_EXTENSION: Record<string,string> = { mp3:"audio/mpeg",mp2:"audio/mpeg",ogg:"audio/ogg",opus:"audio/opus",wav:"audio/wav",wave:"audio/wav",aac:"audio/aac",m4a:"audio/mp4",mp4:"audio/mp4",flac:"audio/flac",aif:"audio/aiff",aiff:"audio/aiff",amr:"audio/amr","3gp":"audio/3gpp","3g2":"audio/3gpp2",mid:"audio/midi",midi:"audio/midi",caf:"audio/x-caf",wma:"audio/x-ms-wma",ac3:"audio/ac3",ape:"audio/ape",mka:"audio/x-matroska" };

export function StatusRail({ user, profile, pageMode = false }: { user:User|null; profile:{avatar_url?:string|null;display_name?:string|null}|null; pageMode?:boolean }) {
  const [items,setItems]=useState<StatusItem[]>([]);
  const [file,setFile]=useState<File|null>(null);
  const [filePreview,setFilePreview]=useState<string>("");
  const [musicFile,setMusicFile]=useState<File|null>(null);
  const [musicLibrary,setMusicLibrary]=useState<MarketplaceCreation[]>([]);
  const [selectedLibraryTrack,setSelectedLibraryTrack]=useState<MarketplaceCreation|null>(null);
  const [communityMusicAssets,setCommunityMusicAssets]=useState<Array<{id:string;title:string;description:string;storage_path:string;preview_url:string}>>([]);
  const [communityStickerAssets,setCommunityStickerAssets]=useState<Array<{id:string;title:string;storage_path:string;preview_url:string}>>([]);
  const [selectedStickerAsset,setSelectedStickerAsset]=useState<{id:string;title:string;storage_path:string;preview_url:string}|null>(null);
  const [selectedCommunityTrack,setSelectedCommunityTrack]=useState<{id:string;title:string;storage_path:string;preview_url:string}|null>(null);
  const [librarySearch,setLibrarySearch]=useState("");
  const [libraryBusy,setLibraryBusy]=useState(false);
  const [musicStart,setMusicStart]=useState(0);
  const [musicEnd,setMusicEnd]=useState(30);
  const [musicDuration,setMusicDuration]=useState(0);
  const [musicPreviewUrl,setMusicPreviewUrl]=useState("");
  const [audioUrls,setAudioUrls]=useState<Record<string,string>>({});
  const statusAudioRef=useRef<HTMLAudioElement|null>(null);
  const [textMode,setTextMode]=useState(false);
  const [textContent,setTextContent]=useState("");
  const [caption,setCaption]=useState("");
  const [busy,setBusy]=useState(false);
  const [viewer,setViewer]=useState<{personId:string;index:number}|null>(null);
  const [urls,setUrls]=useState<Record<string,string>>({});
  const [comments,setComments]=useState<StatusComment[]>([]);
  const [comment,setComment]=useState("");
  const [reaction,setReaction]=useState<string|null>(null);
  const [floatingReaction,setFloatingReaction]=useState<{emoji:string;key:string}|null>(null);
  const [paused,setPaused]=useState(false);
  const [reactionCounts,setReactionCounts]=useState<Record<string,number>>({});
  const [statusViewers,setStatusViewers]=useState<StatusViewer[]>([]);
  const [showViewers,setShowViewers]=useState(false);
  const [visibility,setVisibility]=useState<"everyone"|"followers"|"selected">("everyone");
  const [audienceSearch,setAudienceSearch]=useState("");
  const [audienceResults,setAudienceResults]=useState<Person[]>([]);
  const [selectedAudience,setSelectedAudience]=useState<string[]>([]);
  const [error,setError]=useState("");
  const [activeTool,setActiveTool]=useState<"text"|"media"|"stickers"|"music"|"audience"|"ai">("media");
  const [aiInput,setAiInput]=useState("");
  const [aiReply,setAiReply]=useState("");
  const [aiBusy,setAiBusy]=useState(false);
  const db=supabase as any;

  async function refresh() {
    if(!user){setItems([]);return;}
    const {data,error:qError}=await db.from("strimmer_statuses").select("id,user_id,media_path,media_type,media_asset_id,caption,audio_path,audio_creation_id,audio_asset_id,audio_start_seconds,audio_end_seconds,created_at,expires_at").gt("expires_at",new Date().toISOString()).order("created_at",{ascending:true}).limit(300);
    if(qError)throw qError;
    const rows=(data??[]) as StatusRow[];
    const ids=[...new Set(rows.map(x=>x.user_id))];
    if(!ids.length){setItems([]);return;}
    const {data:profiles,error:pError}=await db.from("profiles").select("id,display_name,username,avatar_url").in("id",ids);
    if(pError)throw pError;
    const map=new Map<string,Person>((profiles??[]).map((x:Person)=>[x.id,x]));
    setItems(rows.flatMap(x=>{const person=map.get(x.user_id);return person?[{...x,person}]:[];}));
  }
  useEffect(()=>{void refresh().catch(e=>setError(e.message||"Statuses could not load."));},[user?.id]);
  useEffect(()=>{if(!musicFile){if(!selectedLibraryTrack&&!selectedCommunityTrack)setMusicPreviewUrl("");setMusicDuration(0);return;}const url=URL.createObjectURL(musicFile);setMusicPreviewUrl(url);return()=>URL.revokeObjectURL(url);},[musicFile,selectedLibraryTrack,selectedCommunityTrack]);
  useEffect(()=>{if(!file){setFilePreview("");return;}const url=URL.createObjectURL(file);setFilePreview(url);return()=>URL.revokeObjectURL(url);},[file]);
  useEffect(()=>()=>{statusAudioRef.current?.pause();},[]);
  useEffect(()=>{let active=true;void getPublishedMarketplaceCreations().then(rows=>{if(active)setMusicLibrary(rows.filter(x=>(x.category==="Music"||x.category==="Audio")&&Number(x.price)===0&&Boolean(x.file_path)));}).catch(()=>undefined);void db.from("strimmer_community_assets").select("id,asset_type,title,description,storage_path").in("asset_type",["music","sticker"]).eq("is_published",true).order("created_at",{ascending:false}).limit(100).then(async({data,error}:any)=>{if(!active||error)return;const rows=await Promise.all((data??[]).map(async(a:any)=>{const {data:signed}=await db.storage.from("strimmer-community-assets").createSignedUrl(a.storage_path,3600);return signed?.signedUrl?{...a,preview_url:signed.signedUrl}:null;}));if(active){setCommunityMusicAssets(rows.filter((a:any)=>a?.asset_type==="music"));setCommunityStickerAssets(rows.filter((a:any)=>a?.asset_type==="sticker"));}});return()=>{active=false;};},[]);
  useEffect(()=>{
    let active=true;
    const term=audienceSearch.trim();
    if(!user||visibility!=="selected"||term.length<2){setAudienceResults([]);return;}
    const timer=window.setTimeout(async()=>{
      const {data,error:e}=await db.from("profiles").select("id,display_name,username,avatar_url").neq("id",user.id).or("username.ilike.%"+term+"%,display_name.ilike.%"+term+"%").limit(12);
      if(!active)return;
      if(e){setError(e.message);return;}
      setAudienceResults((data??[]) as Person[]);
    },250);
    return()=>{active=false;window.clearTimeout(timer);};
  },[audienceSearch,visibility,user?.id]);

  const groups=useMemo(()=>{const map=new Map<string,StatusItem[]>();for(const item of items){const group=map.get(item.user_id)??[];group.push(item);map.set(item.user_id,group);}return [...map.entries()].map(([personId,statuses])=>({personId,person:statuses[0].person,statuses}));},[items]);
  const [thumbs,setThumbs]=useState<Record<string,string>>({});
  useEffect(()=>{
    let active=true;
    const pending=groups.map(g=>g.statuses[0]).filter((item):item is StatusItem=>Boolean(item&&item.media_type==="image"&&item.media_path&&!thumbs[item.id]));
    if(!pending.length)return;
    void Promise.all(pending.map(async item=>{const {data}=await db.storage.from("strimmer-statuses").createSignedUrl(item.media_path as string,3600);return [item.id,data?.signedUrl??""] as const;}))
      .then(pairs=>{if(active)setThumbs(current=>({...current,...Object.fromEntries(pairs.filter(([,url])=>url))}));})
      .catch(()=>undefined);
    return()=>{active=false;};
  },[groups]);
  const currentGroup=viewer?groups.find(g=>g.personId===viewer.personId):null;
  const current=currentGroup?.statuses[viewer?.index??0]??null;

  async function publish(){
    if(!user||busy)return;
    if(textMode&&!textContent.trim()){setError("Write something before sharing your text status.");return;}
    if(!textMode&&!file&&!selectedStickerAsset)return;
    const kind=textMode?"text":file?.type.startsWith("video/")?"video":file?.type.startsWith("image/")?"image":selectedStickerAsset?"image":null;
    if(!kind){setError("Choose an image or video.");return;}
    if(file&&file.size>50*1024*1024){setError("Status files must be 50 MB or smaller.");return;}
    if([Boolean(musicFile),Boolean(selectedLibraryTrack),Boolean(selectedCommunityTrack)].filter(Boolean).length>1){setError("Choose only one music source.");return;}
    if(musicFile&&(!(musicFile.type.startsWith("audio/")||STATUS_AUDIO_EXTENSIONS.has(musicFile.name.split(".").pop()?.toLowerCase()??""))||musicFile.size>15*1024*1024)){setError("Choose a supported audio file no larger than 15 MB.");return;}
    if((musicFile||selectedLibraryTrack||selectedCommunityTrack)&&(!musicDuration||musicStart<0||musicEnd<=musicStart||musicEnd>musicDuration||musicEnd-musicStart>30)){setError("Choose a valid music section of up to 30 seconds.");return;}
    if(visibility==="selected"&&!selectedAudience.length){setError("Choose at least one person for this status.");return;}
    setBusy(true);setError("");
    const ext=(file?.name.split(".").pop()||(kind==="image"?"jpg":"mp4")).toLowerCase().replace(/[^a-z0-9]/g,"");
    const path=textMode||selectedStickerAsset?null:user.id+"/"+crypto.randomUUID()+"."+ext;
    const audioExt=(musicFile?.name.split(".").pop()||"mp3").toLowerCase().replace(/[^a-z0-9]/g,"");
    const audioPath=musicFile?user.id+"/"+crypto.randomUUID()+"."+audioExt:null;
    try{
      if(file&&path){const {error:uploadError}=await db.storage.from("strimmer-statuses").upload(path,file,{contentType:file.type});if(uploadError)throw uploadError;}
      if(musicFile&&audioPath){const audioExtension=musicFile.name.split(".").pop()?.toLowerCase()??"";const audioContentType=musicFile.type||STATUS_AUDIO_MIME_BY_EXTENSION[audioExtension]||"application/octet-stream";const {error:audioUploadError}=await db.storage.from("strimmer-statuses").upload(audioPath,musicFile,{contentType:audioContentType});if(audioUploadError)throw audioUploadError;}
      const body=textMode?textContent.trim():caption.trim();
      const {data:created,error:insertError}=await db.from("strimmer_statuses").insert({user_id:user.id,media_path:path,media_asset_id:selectedStickerAsset?.id??null,media_type:kind,caption:body,visibility,audio_path:audioPath,audio_creation_id:selectedLibraryTrack?.id??null,audio_asset_id:selectedCommunityTrack?.id??null,audio_start_seconds:(musicFile||selectedLibraryTrack||selectedCommunityTrack)?musicStart:null,audio_end_seconds:(musicFile||selectedLibraryTrack||selectedCommunityTrack)?musicEnd:null}).select("id").single();
      if(insertError){if(path)await db.storage.from("strimmer-statuses").remove([path]);if(audioPath)await db.storage.from("strimmer-statuses").remove([audioPath]);throw insertError;}
      if(visibility==="selected"){
        const {error:audienceError}=await db.from("strimmer_status_audience").insert(selectedAudience.map(member_id=>({status_id:created.id,member_id})));
        if(audienceError){await db.from("strimmer_statuses").delete().eq("id",created.id);if(path)await db.storage.from("strimmer-statuses").remove([path]);if(audioPath)await db.storage.from("strimmer-statuses").remove([audioPath]);throw audienceError;}
      }
      setFile(null);setSelectedStickerAsset(null);setMusicFile(null);setSelectedLibraryTrack(null);setSelectedCommunityTrack(null);setLibrarySearch("");setMusicStart(0);setMusicEnd(30);setCaption("");setTextContent("");setTextMode(false);setVisibility("everyone");setAudienceSearch("");setSelectedAudience([]);
      const picker=document.getElementById("strimmer-status-file") as HTMLInputElement|null;if(picker)picker.value="";
      await refresh();
    }catch(e){setError(e instanceof Error?e.message:"Status could not be published.");}finally{setBusy(false);}
  }
  async function openGroup(personId:string){
    const group=groups.find(g=>g.personId===personId);if(!group)return;
    const next:Record<string,string>={};
    for(const item of group.statuses){
      if(item.media_asset_id){const {data:asset,error:assetError}=await db.from("strimmer_community_assets").select("storage_path").eq("id",item.media_asset_id).eq("asset_type","sticker").eq("is_published",true).maybeSingle();if(assetError||!asset?.storage_path){setError("This Strimmer sticker is no longer available.");return;}const {data:signed,error:signedError}=await db.storage.from("strimmer-community-assets").createSignedUrl(asset.storage_path,3600);if(signedError||!signed?.signedUrl){setError(signedError?.message||"Could not load this sticker.");return;}next[item.id]=signed.signedUrl;}else if(!item.media_path||item.media_type==="text"){}else{
      const seconds=Math.max(60,Math.min(3600,Math.floor((new Date(item.expires_at).getTime()-Date.now())/1000)));
      const {data,error:urlError}=await db.storage.from("strimmer-statuses").createSignedUrl(item.media_path,seconds);
      if(urlError){setError(urlError.message);return;}next[item.id]=data.signedUrl;}
      if(item.audio_path){const audioSeconds=Math.max(60,Math.min(3600,Math.floor((new Date(item.expires_at).getTime()-Date.now())/1000)));const {data:audioData,error:audioError}=await db.storage.from("strimmer-statuses").createSignedUrl(item.audio_path,audioSeconds);if(audioError){setError(audioError.message);return;}setAudioUrls(prev=>({...prev,[item.id]:audioData.signedUrl}));}else if(item.audio_creation_id){const latestLibrary=await getPublishedMarketplaceCreations();const track=latestLibrary.find(x=>x.id===item.audio_creation_id);if(!track?.file_path||Number(track.price)>0){setError("The selected free library track is no longer available.");return;}try{const audioUrl=await getFreeCreationDownloadUrl(track.id,track.file_path);setAudioUrls(prev=>({...prev,[item.id]:audioUrl}));}catch(e){setError(e instanceof Error?e.message:"Could not load the selected library track.");return;}}else if(item.audio_asset_id){const {data:asset,error:assetError}=await db.from("strimmer_community_assets").select("storage_path").eq("id",item.audio_asset_id).eq("is_published",true).maybeSingle();if(assetError||!asset?.storage_path){setError("The selected Strimmer music asset is no longer available.");return;}const {data:signed,error:signedError}=await db.storage.from("strimmer-community-assets").createSignedUrl(asset.storage_path,3600);if(signedError||!signed?.signedUrl){setError(signedError?.message||"Could not load the official music track.");return;}setAudioUrls(prev=>({...prev,[item.id]:signed.signedUrl}));}
    }
    setUrls(prev=>({...prev,...next}));setViewer({personId,index:0});setError("");
  }

  async function loadEngagement(statusId:string){
    const [{data:cs,error:ce},{data:rs,error:re}]=await Promise.all([
      db.from("strimmer_status_comments").select("id,status_id,author_id,body,created_at").eq("status_id",statusId).order("created_at",{ascending:true}).limit(100),
      db.from("strimmer_status_reactions").select("user_id,reaction").eq("status_id",statusId)
    ]);
    if(ce||re){setError(ce?.message||re?.message||"Could not load status responses.");return;}
    const rows=(cs??[]) as StatusComment[];const ids=[...new Set(rows.map(x=>x.author_id))];
    const {data:profiles}=ids.length?await db.from("profiles").select("id,display_name,username,avatar_url").in("id",ids):{data:[]};
    const byId=new Map<string,Person>((profiles??[]).map((x:Person)=>[x.id,x]));
    setComments(rows.map(x=>({...x,author:byId.get(x.author_id)})));
    setReaction((rs??[]).find((x:{user_id:string})=>x.user_id===user?.id)?.reaction??null);
    setReactionCounts((rs??[]).reduce((a:Record<string,number>,x:{reaction:string})=>({...a,[x.reaction]:(a[x.reaction]??0)+1}),{}));
  }
  useEffect(()=>{
    if(!current||!user)return;
    void loadEngagement(current.id);setComment("");setStatusViewers([]);setShowViewers(false);
    if(current.user_id===user.id){
      void (async()=>{
        const {data,error:e}=await db.from("strimmer_status_views").select("viewer_id,viewed_at").eq("status_id",current.id).order("viewed_at",{ascending:false});
        if(e){setError(e.message);return;}
        const rows=(data??[]) as StatusViewer[];
        const ids=[...new Set(rows.map(x=>x.viewer_id))];
        const {data:ps}=ids.length?await db.from("profiles").select("id,display_name,username,avatar_url").in("id",ids):{data:[]};
        const byId=new Map<string,Person>((ps??[]).map((p:Person)=>[p.id,p]));
        setStatusViewers(rows.map(x=>({...x,person:byId.get(x.viewer_id)})));
      })();
    }else{
      void db.from("strimmer_status_views").upsert({status_id:current.id,viewer_id:user.id},{onConflict:"status_id,viewer_id"}).then(({error:e}:{error:any})=>{if(e)setError(e.message);});
    }
  },[current?.id,user?.id]);
  useEffect(()=>{if(!current||current.media_type==="video"||!viewer||paused)return;const hasMusic=Boolean(current.audio_path||current.audio_creation_id||current.audio_asset_id);const duration=hasMusic?Math.max(5000,((current.audio_end_seconds??30)-(current.audio_start_seconds??0))*1000):5000;const timer=window.setTimeout(()=>move(1),duration);return()=>window.clearTimeout(timer);},[current?.id,current?.audio_path,current?.audio_creation_id,current?.audio_asset_id,current?.audio_start_seconds,current?.audio_end_seconds,viewer?.personId,viewer?.index,paused]);
  useEffect(()=>{if(!floatingReaction)return;const timer=window.setTimeout(()=>setFloatingReaction(null),1450);return()=>window.clearTimeout(timer);},[floatingReaction]);
  async function sendComment(){
    if(!user||!current||!comment.trim())return;
    const {error:e}=await db.from("strimmer_status_comments").insert({status_id:current.id,author_id:user.id,body:comment.trim()});
    if(e){setError(e.message);return;}setComment("");await loadEngagement(current.id);
  }
  async function react(value:string){
    if(!user||!current)return;
    const next=reaction===value?null:value;
    const result=next?await db.from("strimmer_status_reactions").upsert({status_id:current.id,user_id:user.id,reaction:next},{onConflict:"status_id,user_id"}):await db.from("strimmer_status_reactions").delete().eq("status_id",current.id).eq("user_id",user.id);
    if(result.error){setError(result.error.message);return;}
    if(next)setFloatingReaction({emoji:value,key:crypto.randomUUID()});
    await loadEngagement(current.id);
  }
  function move(direction:number){
    if(!viewer||!currentGroup)return;
    const next=viewer.index+direction;
    if(next>=0&&next<currentGroup.statuses.length){setViewer({...viewer,index:next});return;}
    const groupIndex=groups.findIndex(g=>g.personId===viewer.personId);
    const nextGroup=groups[groupIndex+direction];
    if(nextGroup)void openGroup(nextGroup.personId);else setViewer(null);
  }

  async function analyzeStatus(){
    const draft=(aiInput.trim()||textContent.trim()||caption.trim()).slice(0,3500);
    if(!draft){setError("Write a few words first so Strimmer AI can analyse your idea.");return;}
    setAiBusy(true);setAiReply("");setError("");
    try{
      const {data,error:invokeError}=await supabase.functions.invoke("strimmer-ai",{body:{
        mode:"official",task:"status_assist",
        message:"Analyse and improve this Strimmer status draft. Preserve the writer's original meaning and voice. Make it clear, engaging and natural. Do not invent facts. Return these exact sections: IMPROVED VERSION (the ready-to-post text first), WHY IT WORKS (brief analysis), OPTIONAL ALTERNATIVE (one different style). Keep the improved version under 500 characters. Draft: "+draft
      }});
      if(invokeError)throw invokeError;
      if(!data?.reply)throw new Error(data?.error||"Strimmer AI could not analyse this draft.");
      setAiReply(data.reply);
    }catch(cause){setError(cause instanceof Error?cause.message:"Strimmer AI could not analyse this status.");}
    finally{setAiBusy(false);}
  }
  function applyAiDraft(){
    const improved=aiReply.split(/WHY IT WORKS/i)[0].replace(/^\s*IMPROVED VERSION\s*:*/i,"").trim().slice(0,500);
    if(!improved){setError("There is no improved draft to apply yet.");return;}
    setTextMode(true);setFile(null);setSelectedStickerAsset(null);setTextContent(improved);setActiveTool("text");setError("");
  }

  return <section className={"strimmer-status-rail whatsapp-inspired-status"+(pageMode?" status-create-page":"")} aria-label={pageMode?"Create a status":"Member statuses"}>
    {pageMode&&<div className="status-rail-heading"><div><Link className="status-create-back" to="/">← Back to Home</Link><p className="eyebrow">STRIMMER MOMENTS</p><h2>Create a status</h2></div><span>Updates disappear after 24 hours</span></div>}
    {!pageMode&&<div className="status-rail-items">
      <Link to="/status/create" className="status-add-card status-own-card"><span className="status-own-avatar-wrap"><span className="status-add-avatar">{profile?.avatar_url?<img src={profile.avatar_url} alt=""/>:(profile?.display_name||user?.email||"S").slice(0,1).toUpperCase()}</span><span className="status-own-add"><Plus size={20} aria-hidden="true" /></span></span><strong>Create story</strong></Link>
      {groups.filter(g=>g.personId!==user?.id).map(g=><button className="status-person-card" type="button" key={g.personId} onClick={()=>void openGroup(g.personId)}><span className="status-person-ring">{g.person.avatar_url?<img src={g.person.avatar_url} alt=""/>:(g.person.display_name||"S").slice(0,1).toUpperCase()}</span><strong>{g.person.display_name||g.person.username||"Member"}</strong><small>{g.statuses.length} update{g.statuses.length===1?"":"s"}</small></button>)}
      {groups.find(g=>g.personId===user?.id)&&<button className="status-person-card" type="button" onClick={()=>void openGroup(user!.id)}><span className="status-person-ring">{profile?.avatar_url?<img src={profile.avatar_url} alt=""/>:"Y"}</span><strong>Your updates</strong><small>{groups.find(g=>g.personId===user?.id)?.statuses.length} updates</small></button>}
      {!groups.length&&<p className="status-empty">No recent updates. Be the first to share a moment.</p>}
    </div>}
    {pageMode&&<div className="status-studio-tool-grid" aria-label="Status creation tools">
      <button type="button" className={activeTool==="text"?"active":""} onClick={()=>{setActiveTool("text");setTextMode(true);setFile(null);setSelectedStickerAsset(null);}}><Type size={21}/><span>Text</span></button>
      <label className={activeTool==="media"?"active":""}><ImagePlus size={21}/><span>Photo / video</span><input type="file" accept="image/*,video/*" onClick={()=>setActiveTool("media")} onChange={e=>{setActiveTool("media");setTextMode(false);setSelectedStickerAsset(null);setFile(e.target.files?.[0]??null);}}/></label>
      <button type="button" className={activeTool==="stickers"?"active":""} onClick={()=>{setActiveTool("stickers");setTextMode(false);setFile(null);}}><Sticker size={21}/><span>Stickers</span></button>
      <button type="button" className={activeTool==="music"?"active":""} onClick={()=>setActiveTool("music")}><Music2 size={21}/><span>Music</span></button>
      <button type="button" className={activeTool==="audience"?"active":""} onClick={()=>setActiveTool("audience")}><Users size={21}/><span>Audience</span></button>
      <button type="button" className={activeTool==="ai"?"active":""} onClick={()=>{setActiveTool("ai");setAiInput(textContent||caption);setAiReply("");}}><Sparkles size={21}/><span>Strimmer AI</span></button>
    </div>}
    {pageMode&&activeTool==="ai"&&<section className="status-ai-assist">
      <div className="status-ai-assist-heading"><span><Sparkles size={19}/></span><div><strong>Strimmer AI · Writing assistant</strong><small>Analyse your idea, improve your words and find the right tone.</small></div></div>
      <textarea value={aiInput} onChange={e=>setAiInput(e.target.value)} maxLength={3500} placeholder="Write your idea or paste your status draft here…"/>
      <button type="button" disabled={aiBusy||!aiInput.trim()} onClick={()=>void analyzeStatus()}>{aiBusy?<LoaderCircle className="spin" size={17}/>:<Sparkles size={17}/>} {aiBusy?"Analysing…":"Analyse with Strimmer AI"}</button>
      {aiReply&&<div className="status-ai-result"><p>{aiReply}</p><button type="button" onClick={applyAiDraft}>Use improved version</button></div>}
    </section>}
    {pageMode&&activeTool==="stickers"&&communityStickerAssets.length>0&&<div className="status-create-stickers"><strong>Strimmer sticker library</strong><div>{communityStickerAssets.slice(0,24).map(asset=><button type="button" key={asset.id} className={selectedStickerAsset?.id===asset.id?"selected":""} title={asset.title} onClick={()=>{setSelectedStickerAsset(asset);setFile(null);setTextMode(false);}}><img src={asset.preview_url} alt={asset.title}/></button>)}</div></div>}
    {pageMode&&activeTool==="stickers"&&!communityStickerAssets.length&&<p className="status-tool-empty">Strimmer stickers will appear here when published in the community library.</p>}
    {/* Official sticker assets are now accessed from Strimmer Keyboard, keeping the home feed uncluttered. */}
    {(pageMode||file||textMode||selectedStickerAsset)&&<div className={textMode?"status-publish-panel status-text-composer":"status-publish-panel"}>{textMode?<textarea value={textContent} onChange={e=>setTextContent(e.target.value)} maxLength={500} placeholder="What is on your mind?"/>:<>{(file&&filePreview||selectedStickerAsset)&&<figure className="status-media-preview">{selectedStickerAsset?<img src={selectedStickerAsset.preview_url} alt={selectedStickerAsset.title}/>:file?.type.startsWith("video/")?<video src={filePreview} controls playsInline muted/>:<img src={filePreview} alt="Your selected status media preview"/>}<figcaption>{selectedStickerAsset?"Sticker selected":file?.type.startsWith("video/")?"Video preview":"Photo preview"}{file?` · ${(file.size/(1024*1024)).toFixed(1)} MB`:""}</figcaption></figure>}<input value={caption} onChange={e=>setCaption(e.target.value)} maxLength={500} placeholder="Add a caption (optional)"/></>}{activeTool==="music"&&<div className="status-music-picker"><strong>Choose a track from Strimmer Music Library</strong><input aria-label="Search music library" value={librarySearch} onChange={e=>setLibrarySearch(e.target.value)} placeholder="Search free published tracks…"/><div className="status-library-results status-official-library">{communityMusicAssets.filter(t=>(t.title+" "+t.description).toLowerCase().includes(librarySearch.toLowerCase())).slice(0,6).map(track=><button type="button" key={"official-"+track.id} className={selectedCommunityTrack?.id===track.id?"status-library-track selected":"status-library-track"} disabled={libraryBusy} onClick={()=>{setSelectedCommunityTrack(track);setSelectedLibraryTrack(null);setMusicFile(null);setMusicPreviewUrl(track.preview_url);setMusicDuration(0);setMusicStart(0);setMusicEnd(30);}}><span><Star size={18} aria-hidden="true" /></span><span><strong>{track.title}</strong><small>Official Strimmer library</small></span><small>{selectedCommunityTrack?.id===track.id?"Selected":"Use track"}</small></button>)}</div><div className="status-library-results">{musicLibrary.filter(t=>[t.title,t.description,t.creator.display_name,t.creator.username??""].some(v=>v.toLowerCase().includes(librarySearch.toLowerCase()))).slice(0,6).map(track=><button type="button" key={track.id} className={selectedLibraryTrack?.id===track.id?"status-library-track selected":"status-library-track"} disabled={libraryBusy} onClick={async()=>{setLibraryBusy(true);setError("");try{if(!track.file_path)throw new Error("This track has no playable file.");const url=await getFreeCreationDownloadUrl(track.id,track.file_path);setMusicPreviewUrl(url);setSelectedLibraryTrack(track);setSelectedCommunityTrack(null);setMusicFile(null);setMusicDuration(0);setMusicStart(0);setMusicEnd(30);}catch(e){setError(e instanceof Error?e.message:"Could not preview this track.");}finally{setLibraryBusy(false);}}}><span><Music size={18} aria-hidden="true" /></span><span><strong>{track.title}</strong><small>{track.creator.display_name||track.creator.username||"Creator"}</small></span><small>{selectedLibraryTrack?.id===track.id?"Selected":"Preview"}</small></button>)}</div>{!musicLibrary.length&&<small>No free approved tracks are available in the library yet. You can upload your own audio below.</small>}{selectedLibraryTrack&&<button type="button" className="text-button" onClick={()=>{setSelectedLibraryTrack(null);setMusicPreviewUrl("");setMusicDuration(0);}}>Remove library track</button>}<label><Plus size={16} aria-hidden="true" /> Upload your own track (optional)<input type="file" accept="audio/*" onChange={e=>{setMusicFile(e.target.files?.[0]??null);setSelectedLibraryTrack(null);setSelectedCommunityTrack(null);setMusicDuration(0);setMusicStart(0);setMusicEnd(30);}}/></label>{(musicFile||selectedLibraryTrack||selectedCommunityTrack)&&<><strong>{selectedCommunityTrack?.title||selectedLibraryTrack?.title||musicFile?.name}</strong><audio src={musicPreviewUrl} controls onLoadedMetadata={e=>{const d=e.currentTarget.duration;setMusicDuration(d);setMusicEnd(Math.min(30,Math.floor(d)));}}/><div className="status-music-trim"><label>Start (sec)<input type="number" min="0" max={Math.max(0,musicDuration-1)} value={musicStart} onChange={e=>setMusicStart(Number(e.target.value))}/></label><label>End (sec)<input type="number" min="1" max={musicDuration} value={musicEnd} onChange={e=>setMusicEnd(Number(e.target.value))}/></label></div><small>Choose up to 30 seconds. {musicDuration?`Track length: ${Math.floor(musicDuration)} seconds`:"Loading track length…"}</small><button type="button" className="text-button" onClick={()=>{setMusicFile(null);setSelectedLibraryTrack(null);setSelectedCommunityTrack(null);setMusicPreviewUrl("");setMusicDuration(0);}}>Remove music</button></>}</div>}{activeTool==="audience"&&<><label className="status-audience-label">Who can see this status?<select value={visibility} onChange={e=>setVisibility(e.target.value as "everyone"|"followers"|"selected")}><option value="everyone">Everyone</option><option value="followers">My followers</option><option value="selected">Only selected people</option></select></label>{visibility==="selected"&&<div className="status-audience-picker"><input value={audienceSearch} onChange={e=>setAudienceSearch(e.target.value)} placeholder="Search members by name or username"/><div className="status-audience-results">{audienceResults.map(person=><label key={person.id}><input type="checkbox" checked={selectedAudience.includes(person.id)} onChange={e=>setSelectedAudience(ids=>e.target.checked?[...ids,person.id]:ids.filter(id=>id!==person.id))}/><span>{person.display_name||person.username||"Member"} {person.username&&<small>@{person.username}</small>}</span></label>)}</div><small>{selectedAudience.length} selected</small></div>}</>}<button className="button button-gold" type="button" disabled={busy||(visibility==="selected"&&!selectedAudience.length)} onClick={()=>void publish()}>{busy?"Posting…":"Share status"}</button><button className="text-button" type="button" onClick={()=>{setFile(null);setSelectedStickerAsset(null);setTextMode(false);}}>Cancel</button></div>}
    {error&&<p className="status-error" role="alert">{error}</p>}
    {!pageMode&&current&&viewer&&<div className="status-whatsapp-backdrop" onClick={()=>setViewer(null)}><section className={paused?"status-whatsapp-viewer is-paused":"status-whatsapp-viewer"} role="dialog" aria-modal="true" aria-label="Status viewer" onClick={e=>e.stopPropagation()}>
      <div className="status-progress-row">{currentGroup?.statuses.map((s,i)=><span key={s.id} className={i<viewer.index?"done":i===viewer.index?"current":""}/>) }</div>
      <header className="status-whatsapp-header"><Link to={"/discover?profile="+current.person.id}>{current.person.avatar_url?<img src={current.person.avatar_url} alt=""/>:null}<strong>{current.person.display_name||current.person.username||"Member"}</strong></Link><small>{new Date(current.created_at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</small><button type="button" onClick={()=>setViewer(null)} aria-label="Close">×</button></header>
      <div className="status-whatsapp-stage" onPointerDown={()=>setPaused(true)} onPointerUp={()=>setPaused(false)} onPointerCancel={()=>setPaused(false)}><button className="status-nav-hit previous" aria-label="Previous status" onClick={()=>move(-1)}/>{current.media_type==="text"?<div key={current.id} className="status-text-stage"><LinkifiedText text={current.caption} /></div>:current.media_type==="video"?<video key={current.id} src={urls[current.id]} autoPlay controls playsInline onEnded={()=>move(1)}/>:<img key={current.id} src={urls[current.id]} alt={current.caption||"Status"}/>}<button className="status-nav-hit next" aria-label="Next status" onClick={()=>move(1)}/>{current.caption&&<p className="status-whatsapp-caption"><LinkifiedText text={current.caption} /></p>}{(current.audio_path||current.audio_creation_id||current.audio_asset_id)&&audioUrls[current.id]&&<audio className="status-music-audio" ref={statusAudioRef} key={current.id} src={audioUrls[current.id]} autoPlay playsInline preload="auto" onLoadedMetadata={e=>{const a=e.currentTarget;a.currentTime=current.audio_start_seconds??0;void a.play().catch(()=>undefined);}} onCanPlay={e=>{const a=e.currentTarget;if(a.paused)void a.play().catch(()=>undefined);}} onTimeUpdate={e=>{const a=e.currentTarget;if(a.currentTime>=(current.audio_end_seconds??30)){a.pause();a.currentTime=current.audio_start_seconds??0;}}} /> }{floatingReaction&&<div key={floatingReaction.key} className="status-sticker-burst" aria-hidden="true">{[0,1,2,3,4,5,6].map((n)=><span key={n} style={{animationDelay:`${n*55}ms`}}>{floatingReaction.emoji}</span>)}</div>}</div>
      <div className="status-response-panel">{current.user_id===user?.id&&<div className="status-viewer-summary"><button type="button" onClick={()=>setShowViewers(v=>!v)}><Eye size={14} aria-hidden="true" /> {statusViewers.length} {statusViewers.length===1?"view":"views"} · {showViewers?"Hide viewers":"See viewers"}</button>{showViewers&&<div className="status-viewer-list">{statusViewers.length?statusViewers.map(v=><div key={v.viewer_id}><span className="status-viewer-avatar">{v.person?.avatar_url?<img src={v.person.avatar_url} alt=""/>:(v.person?.display_name||"M").slice(0,1).toUpperCase()}</span><strong>{v.person?.display_name||v.person?.username||"Strimmer member"}</strong><small>{new Date(v.viewed_at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</small></div>):<p>No views yet. Members who open this status will appear here.</p>}</div>}</div>}<div className="status-reaction-row">{["❤️","😂","😮","😢","🔥","👏"].map(x=><button type="button" key={x} className={reaction===x?"selected":""} onClick={()=>void react(x)}>{x}</button>)}<small>{Object.values(reactionCounts).reduce((a,b)=>a+b,0)} reactions</small></div>
        <div className="status-comments-list">{comments.map(c=><p key={c.id}><strong>{c.author?.display_name||c.author?.username||"Member"}</strong> {c.body}</p>)}</div>
        <form onSubmit={e=>{e.preventDefault();void sendComment();}}><input value={comment} onChange={e=>setComment(e.target.value)} placeholder={user?"Reply to status…":"Sign in to reply"} disabled={!user}/><button type="submit" disabled={!user||!comment.trim()}>Send</button></form>
      </div>
    </section></div>}
  </section>;
}