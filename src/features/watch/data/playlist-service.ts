import { supabase } from "../../../core/lib/supabase";
import type { MarketplaceCreation } from "../../marketplace/domain/marketplace";

export type StrimmerPlaylist = {
  id: string; owner_id: string; name: string; description: string; is_public: boolean;
  created_at: string; owner_name: string; tracks: Array<{ id: string; creation_id: string; position: number; title: string; creator_id: string }>;
  follower_count: number; following: boolean;
};

async function requireUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error("Sign in to create or follow playlists.");
  return data.user;
}

export async function getStrimmerPlaylists(): Promise<StrimmerPlaylist[]> {
  const { data: userData } = await supabase.auth.getUser();
  const { data, error } = await (supabase as any).from("strimmer_music_playlists")
    .select("id,owner_id,name,description,is_public,created_at,strimmer_music_playlist_tracks(id,creation_id,position,creations(id,title,creator_id)),strimmer_music_playlist_follows(follower_id)")
    .order("created_at", { ascending: false }).limit(60);
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  const ownerIds: string[] = [...new Set<string>(rows.map((r: any) => String(r.owner_id)))];
  const { data: profiles, error: profileError } = await supabase.from("profiles").select("id,display_name,username").in("id", ownerIds);
  if (profileError) throw new Error(profileError.message);
  const names = new Map((profiles ?? []).map((p: any) => [p.id, p.display_name || p.username || "Strimmer member"]));
  return rows.map((r: any) => ({
    id:r.id, owner_id:r.owner_id, name:r.name, description:r.description || "", is_public:r.is_public, created_at:r.created_at,
    owner_name:names.get(r.owner_id) || "Strimmer member",
    tracks:(r.strimmer_music_playlist_tracks ?? []).map((t:any)=>({id:t.id,creation_id:t.creation_id,position:t.position,title:t.creations?.title || "Unavailable track",creator_id:t.creations?.creator_id || ""})).sort((a:any,b:any)=>a.position-b.position),
    follower_count:(r.strimmer_music_playlist_follows ?? []).length,
    following:(r.strimmer_music_playlist_follows ?? []).some((f:any)=>f.follower_id===userData.user?.id)
  }));
}

export async function createStrimmerPlaylist(name: string, description: string, isPublic: boolean): Promise<void> {
  const user = await requireUser();
  const cleanName = name.trim();
  if (cleanName.length < 2 || cleanName.length > 80) throw new Error("Playlist name must be 2–80 characters.");
  const { error } = await (supabase as any).from("strimmer_music_playlists").insert({owner_id:user.id,name:cleanName,description:description.trim().slice(0,300),is_public:isPublic});
  if (error) throw new Error(error.message);
}

export async function addTrackToStrimmerPlaylist(playlistId: string, creation: MarketplaceCreation): Promise<void> {
  await requireUser();
  if (!["Audio","Music"].includes(creation.category) || Number(creation.price)!==0 || !creation.file_path) throw new Error("Only free Music and Audio tracks can be added.");
  const { data, error } = await (supabase as any).from("strimmer_music_playlist_tracks").select("position").eq("playlist_id",playlistId).order("position",{ascending:false}).limit(1);
  if (error) throw new Error(error.message);
  const { error: insertError } = await (supabase as any).from("strimmer_music_playlist_tracks").insert({playlist_id:playlistId,creation_id:creation.id,position:(data?.[0]?.position ?? -1)+1});
  if (insertError) throw new Error(insertError.message);
}

export async function removePlaylistTrack(trackId: string): Promise<void> {
  const { error } = await (supabase as any).from("strimmer_music_playlist_tracks").delete().eq("id",trackId);
  if (error) throw new Error(error.message);
}

export async function movePlaylistTrack(playlistId: string, trackId: string, direction: -1 | 1): Promise<void> {
  const { data, error } = await (supabase as any).from("strimmer_music_playlist_tracks").select("id,position").eq("playlist_id",playlistId).order("position");
  if (error) throw new Error(error.message);
  const list = data ?? []; const index = list.findIndex((t:any)=>t.id===trackId); const target=index+direction;
  if(index<0 || target<0 || target>=list.length) return;
  const first=list[index], second=list[target];
  const { error: one } = await (supabase as any).from("strimmer_music_playlist_tracks").update({position:-1}).eq("id",first.id);
  if(one) throw new Error(one.message);
  const { error: two } = await (supabase as any).from("strimmer_music_playlist_tracks").update({position:first.position}).eq("id",second.id);
  if(two) throw new Error(two.message);
  const { error: three } = await (supabase as any).from("strimmer_music_playlist_tracks").update({position:second.position}).eq("id",first.id);
  if(three) throw new Error(three.message);
}

export async function followStrimmerPlaylist(playlistId: string, following: boolean): Promise<void> {
  const user = await requireUser();
  const query = (supabase as any).from("strimmer_music_playlist_follows");
  const result = following ? await query.delete().eq("playlist_id",playlistId).eq("follower_id",user.id) : await query.insert({playlist_id:playlistId,follower_id:user.id});
  if (result.error) throw new Error(result.error.message);
}
