import { useEffect, useState, type CSSProperties } from "react";
import { Room, RoomEvent } from "livekit-client";
import { MessageCircle, X } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import "./live-studio.css";

type LiveMember = {
  id: string;
  display_name: string;
  username: string | null;
  avatar_url: string | null;
  bio: string | null;
};

type Props = { room: Room; hostUserId: string };

function initials(value: string) {
  return value.trim().slice(0, 1).toUpperCase() || "S";
}

export function LiveAttendeeRing({ room, hostUserId }: Props) {
  const [host, setHost] = useState<LiveMember | null>(null);
  const [attendees, setAttendees] = useState<LiveMember[]>([]);
  const [selected, setSelected] = useState<LiveMember | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const remote = Array.from(room.remoteParticipants.values()).filter((participant) => participant.identity !== hostUserId);
      const ids = [hostUserId, ...remote.map((participant) => participant.identity)];
      const { data } = await supabase.from("profiles")
        .select("id,display_name,username,avatar_url,bio")
        .in("id", ids);
      if (!active) return;
      const byId = new Map<string, LiveMember>((data ?? []).map((profile) => [profile.id, profile as LiveMember] as const));
      setHost(byId.get(hostUserId) ?? { id: hostUserId, display_name: "Live host", username: null, avatar_url: null, bio: null });
      setAttendees(remote.map((participant) => byId.get(participant.identity) ?? ({
        id: participant.identity,
        display_name: participant.name || "Strimmer member",
        username: null,
        avatar_url: null,
        bio: null,
      })));
    };
    const refreshFromRoom = () => { void refresh(); };
    room.on(RoomEvent.ParticipantConnected, refreshFromRoom);
    room.on(RoomEvent.ParticipantDisconnected, refreshFromRoom);
    void refresh();
    return () => {
      active = false;
      room.off(RoomEvent.ParticipantConnected, refreshFromRoom);
      room.off(RoomEvent.ParticipantDisconnected, refreshFromRoom);
    };
  }, [room, hostUserId]);

  const visible = attendees.slice(0, 8);
  const hostName = host?.display_name || "Live host";

  return <div className="live-attendee-layer" aria-label="People in this live room">
    {(host || visible.length > 0) && <div className="live-attendee-ring">
      <button type="button" className="live-attendee-host" onClick={() => host && setSelected(host)} aria-label={"View " + hostName}>
        {host?.avatar_url ? <img src={host.avatar_url} alt="" /> : <span>{initials(hostName)}</span>}
        <small>HOST</small>
      </button>
      {visible.map((person, index) => {
        const angle = (360 * index) / Math.max(visible.length, 1);
        const style = { transform: `translate(-50%,-50%) rotate(${angle}deg) translateY(-79px) rotate(-${angle}deg)` } as CSSProperties;
        return <button type="button" key={person.id} className="live-attendee-bubble" style={style} onClick={() => setSelected(person)} aria-label={"View " + person.display_name}>
          {person.avatar_url ? <img src={person.avatar_url} alt="" /> : <span>{initials(person.display_name)}</span>}
        </button>;
      })}
      <span className="live-attendee-count">{attendees.length} here</span>
    </div>}
    {selected && <div className="live-attendee-profile-backdrop" role="presentation" onClick={() => setSelected(null)}>
      <section className="live-attendee-profile" role="dialog" aria-modal="true" aria-label="Member profile" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="live-attendee-profile-close" onClick={() => setSelected(null)} aria-label="Close profile"><X size={18} /></button>
        <div className="live-attendee-profile-avatar">{selected.avatar_url ? <img src={selected.avatar_url} alt="" /> : initials(selected.display_name)}</div>
        <strong>{selected.display_name}</strong>
        {selected.username && <small>@{selected.username}</small>}
        {selected.bio && <p>{selected.bio}</p>}
        <button type="button" className="live-attendee-message" onClick={() => { window.location.href = "/messages?to=" + encodeURIComponent(selected.id); }}>
          <MessageCircle size={17} /> Message privately
        </button>
      </section>
    </div>}
  </div>;
}
