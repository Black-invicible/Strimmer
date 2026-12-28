import { supabase } from "../../../core/lib/supabase";

export interface PaidChapter {
 id:string; creation_id:string; chapter_number:number; title:string; preview_text:string;
 file_path:string; file_name:string; file_size:number; mime_type:string; price:number;
 status?:string; body_text?:string; purchased?:boolean;
}

export async function getCreationChapters(creationId:string):Promise<PaidChapter[]> {
 const {data,error}=await (supabase as any).from("strimmer_creation_chapters").select("id,creation_id,chapter_number,title,preview_text,file_path,file_name,file_size,mime_type,price,status,body_text").eq("creation_id",creationId).order("chapter_number");
 if(error) throw new Error(error.message);
 const rows=(data||[]) as PaidChapter[];
 const {data:session}=await supabase.auth.getSession();
 if(!session.session || !rows.length) return rows;
 const {data:orders}=await (supabase as any).from("strimmer_chapter_orders").select("chapter_id,status").eq("buyer_id",session.session.user.id).eq("status","paid").in("chapter_id",rows.map(x=>x.id));
 const paid=new Set((orders||[]).map((x:{chapter_id:string})=>x.chapter_id));
 return rows.map(ch=>({...ch,purchased:paid.has(ch.id)}));
}

export async function uploadCreationChapter(creatorId:string,creationId:string,title:string,previewText:string,file:File):Promise<void>{
 if(!title.trim()) throw new Error("Enter a chapter title.");
 if(!file || file.size<=0 || file.size>50*1024*1024) throw new Error("Choose a chapter file up to 50 MB.");
 const ext=file.name.split(".").pop()?.toLowerCase()||"";
 const allowed:Record<string,string>={pdf:"application/pdf",html:"text/html",htm:"text/html",epub:"application/epub+zip",txt:"text/plain",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"};
 if(!allowed[ext]) throw new Error("Supported chapter formats: PDF, HTML, EPUB, DOC, DOCX and TXT.");
 const {data:slots,error:loadError}=await (supabase as any).from("strimmer_creation_chapters").select("id,chapter_number").eq("creation_id",creationId).is("file_path",null).order("chapter_number").limit(1);
 if(loadError) throw new Error(loadError.message);
 const {data:existing,error:existingError}=await (supabase as any).from("strimmer_creation_chapters").select("chapter_number").eq("creation_id",creationId).order("chapter_number",{ascending:false}).limit(1);
 if(existingError) throw new Error(existingError.message);
 const chapterNumber=slots?.[0]?.chapter_number ?? Number(existing?.[0]?.chapter_number||0)+1;
 const safe=file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g,"-").slice(-90);
 const path=creatorId+"/"+creationId+"/chapters/"+crypto.randomUUID()+"-"+safe;
 const {error:uploadError}=await supabase.storage.from("strimmer-creations").upload(path,file,{contentType:allowed[ext],cacheControl:"3600",upsert:false});
 if(uploadError) throw new Error(uploadError.message);
 const payload={title:title.trim(),preview_text:previewText.trim(),file_path:path,file_name:file.name,file_size:file.size,mime_type:allowed[ext],price:250,body_text:"",status:"published"};
 const result=slots?.[0]
   ? await (supabase as any).from("strimmer_creation_chapters").update(payload).eq("id",slots[0].id)
   : await (supabase as any).from("strimmer_creation_chapters").insert({creation_id:creationId,creator_id:creatorId,chapter_number:chapterNumber,...payload});
 if(result.error){await supabase.storage.from("strimmer-creations").remove([path]);throw new Error(result.error.message);}
}

export async function initializeChapterCheckout(chapterId:string):Promise<{orderId:string;amount:number;alreadyPaid:boolean;checkoutUrl?:string}>{
 const {data,error}=await supabase.functions.invoke("strimmer-art-payments",{body:{action:"initialize_chapter",chapter_id:chapterId}});
 if(error) throw new Error(error.message);
 if(data?.error) throw new Error(String(data.error));
 if(!data?.order_id) throw new Error("Could not prepare this chapter purchase.");
 return {orderId:String(data.order_id),amount:Number(data.amount||250),alreadyPaid:Boolean(data?.already_paid),checkoutUrl:data.checkout_url?String(data.checkout_url):undefined};
}
export async function verifyChapterPayment(reference:string):Promise<void>{
 const {data,error}=await supabase.functions.invoke("strimmer-art-payments",{body:{action:"verify_chapter",reference}});
 if(error) throw new Error(error.message);
 if(data?.error) throw new Error(String(data.error));
 if(!data?.verified) throw new Error("Paystack has not confirmed this chapter payment yet.");
}
export async function getPaidChapterUrl(chapter:PaidChapter):Promise<string>{
 if(!chapter.file_path) throw new Error("This chapter has not been written yet.");
 const {data,error}=await supabase.storage.from("strimmer-creations").createSignedUrl(chapter.file_path,300,{download:chapter.file_name||true});
 if(error) throw new Error(error.message);
 return data.signedUrl;
}
