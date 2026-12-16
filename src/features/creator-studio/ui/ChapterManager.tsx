import { useEffect,useState } from "react";
import type { FormEvent } from "react";
import type { PaidChapter } from "../../marketplace/data/chapter-service";
import { getCreationChapters,uploadCreationChapter } from "../../marketplace/data/chapter-service";
import { formatFileSize } from "../domain/creation";

export function ChapterManager({creatorId,creationId}:{creatorId:string;creationId:string}){
 const [chapters,setChapters]=useState<PaidChapter[]>([]);
 const [title,setTitle]=useState(""); const [preview,setPreview]=useState(""); const [file,setFile]=useState<File|null>(null);
 const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [notice,setNotice]=useState("");
 async function refresh(){try{setChapters(await getCreationChapters(creationId));}catch(e){setError(e instanceof Error?e.message:"Could not load chapters.");}}
 useEffect(()=>{void refresh();},[creationId]);
 async function submit(e:FormEvent){e.preventDefault();if(!file)return;setBusy(true);setError("");setNotice("");try{await uploadCreationChapter(creatorId,creationId,title,preview,file);setTitle("");setPreview("");setFile(null);const input=document.getElementById("chapter-file-"+creationId) as HTMLInputElement|null;if(input)input.value="";await refresh();setNotice("Chapter uploaded. Readers pay ₦250 to unlock it.");}catch(err){setError(err instanceof Error?err.message:"Chapter upload failed.");}finally{setBusy(false);}}
 return <section className="creator-chapter-manager"><h4>Paid chapters · ₦250 each</h4><p className="creator-form-note">Upload each chapter separately. Readers see your preview text; the full chapter stays locked until payment is verified.</p>
 {chapters.map(ch=><div className="creator-sale-row" key={ch.id}><span><strong>Chapter {ch.chapter_number}: {ch.title}</strong><small>{ch.file_name} · ₦250</small></span></div>)}
 <form className="creator-form" onSubmit={submit}><label>Chapter title<input value={title} onChange={e=>setTitle(e.target.value)} required maxLength={180} placeholder="e.g. Chapter One — The Beginning"/></label>
 <label>Free preview<textarea rows={3} maxLength={5000} value={preview} onChange={e=>setPreview(e.target.value)} placeholder="Write a short preview. This is visible before purchase."/></label>
 <label className="creator-file-picker">Chapter file<input id={"chapter-file-"+creationId} type="file" accept=".pdf,.html,.htm,.epub,.doc,.docx,.txt" required onChange={e=>setFile(e.target.files?.[0]||null)}/><small>{file?file.name+" · "+formatFileSize(file.size):"PDF, HTML, EPUB, DOC, DOCX or TXT · up to 50 MB"}</small></label>
 <button className="button button-gold" type="submit" disabled={busy||!file}>{busy?"Uploading…":"Add next chapter · ₦250"}</button></form>
 {error&&<p className="global-error">{error}</p>}{notice&&<p className="social-notice">{notice}</p>}</section>;
}
