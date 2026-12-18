"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
import "./live-listen.css";

type LiveSession = {
  id: string; title: string | null; description: string | null; scheduled_at: string | null;
  cover_image_url: string | null; status: string; approved: boolean; host: string | null;
  host_name: string | null; host_user_id: string | null; emoji: string | null;
};
type Profile = { id: string; display_name?: string | null; username?: string | null; photo_url?: string | null };
type Notice = { message: string; type?: "error" | "success" | "" };
type Signal = { kind: string; session_id: string; from: string; to: string; sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };

const supabase = getSupabaseBrowser();
const ICE_SERVERS: RTCConfiguration = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };

function formatDate(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : `Scheduled: ${date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`;
}
function displayName(profile?: Profile) {
  return profile?.display_name?.trim() || (profile?.username ? `@${profile.username}` : "Mac & Talk member");
}

export default function LiveListenPage() {
  const [session, setSession] = useState<LiveSession | null>(null);
  const sessionRef = useRef<LiveSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("Loading session…");
  const [statusKind, setStatusKind] = useState("");
  const [notice, setNotice] = useState<Notice>({ message: "" });
  const [people, setPeople] = useState<{ profile: Profile; role: string }[]>([]);
  const [joining, setJoining] = useState(false);
  const [connected, setConnected] = useState(false);
  const [playerVisible, setPlayerVisible] = useState(false);
  const [playerTitle, setPlayerTitle] = useState("Connecting to the host");
  const [playerState, setPlayerState] = useState("Waiting for audio…");
  const [meterVisible, setMeterVisible] = useState(true);
  const [volume, setVolume] = useState(80);
  const [joinLabel, setJoinLabel] = useState("Join & listen");
  const audioRef = useRef<HTMLAudioElement>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const guestIdRef = useRef("");
  const sessionIdRef = useRef<string | null>(null);
  const connectedRef = useRef(false);
  const joiningRef = useRef(false);
  const endedRef = useRef(false);
  const remoteDescriptionSetRef = useRef(false);
  const queuedCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  useEffect(() => {
    guestIdRef.current = typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID() : `guest-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    sessionIdRef.current = new URLSearchParams(window.location.search).get("session");
  }, []);

  const setPlayer = useCallback((title: string, state: string, visible = true) => {
    setPlayerTitle(title); setPlayerState(state); setPlayerVisible(visible);
  }, []);

  const endConnection = useCallback(async (message = "Disconnected.", final = false) => {
    connectedRef.current = false; joiningRef.current = false;
    setConnected(false); setJoining(false);
    if (peerRef.current) { peerRef.current.ontrack = null; peerRef.current.close(); peerRef.current = null; }
    remoteDescriptionSetRef.current = false; queuedCandidatesRef.current = [];
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.srcObject = null; }
    if (channelRef.current) { try { await supabase.removeChannel(channelRef.current); } catch (error) { console.warn(error); } channelRef.current = null; }
    if (!final && sessionRef.current?.status === "live") {
      setJoinLabel("Join & listen"); setPlayer("Disconnected", message, true); setStatus("READY"); setStatusKind("");
    }
  }, [setPlayer]);

  const loadPeople = useCallback(async (row: LiveSession) => {
    try {
      const [hostResult, inviteeResult] = await Promise.all([
        supabase.from("live_session_hosts").select("user_id").eq("session_id", row.id),
        supabase.from("live_session_invitees").select("user_id").eq("session_id", row.id),
      ]);
      if (hostResult.error) console.warn("Could not load live hosts:", hostResult.error.message);
      if (inviteeResult.error) console.warn("Could not load live invitees:", inviteeResult.error.message);
      const hostIds = (hostResult.data || []).map((item) => item.user_id).filter(Boolean) as string[];
      if (row.host_user_id) hostIds.unshift(row.host_user_id);
      const uniqueHostIds = [...new Set(hostIds)];
      const inviteeIds = [...new Set((inviteeResult.data || []).map((item) => item.user_id).filter(Boolean) as string[])]
        .filter((id) => !uniqueHostIds.includes(id));
      const allIds = [...new Set([...uniqueHostIds, ...inviteeIds])];
      let profiles: Profile[] = [];
      if (allIds.length) {
        const result = await supabase.from("profiles").select("id,display_name,username,photo_url").in("id", allIds);
        if (result.error) console.warn("Could not load profile names:", result.error.message);
        profiles = (result.data || []) as Profile[];
      }
      const byId = new Map(profiles.map((profile) => [profile.id, profile]));
      setPeople([
        ...uniqueHostIds.map((id) => ({ profile: byId.get(id) || { id }, role: "Host" })),
        ...inviteeIds.map((id) => ({ profile: byId.get(id) || { id }, role: "Invited" })),
      ]);
    } catch (error) { console.warn("Could not load people for this live:", error); }
  }, []);

  const loadSession = useCallback(async () => {
    const id = sessionIdRef.current;
    if (!id) {
      setStatus("MISSING SESSION"); setSession(null); setLoading(false);
      setNotice({ message: "Open this page using a live session link that includes ?session=SESSION_ID.", type: "error" });
      return;
    }
    const { data, error } = await supabase.from("live_sessions")
      .select("id,title,description,scheduled_at,cover_image_url,status,approved,host,host_name,host_user_id,emoji")
      .eq("id", id).maybeSingle();
    if (error) {
      console.error("Could not load live session:", error); setStatus("UNAVAILABLE");
      setNotice({ message: "We couldn't load this session. Please refresh the page or try again later. If this continues, check the public read policy for approved live_sessions.", type: "error" });
      setLoading(false); return;
    }
    if (!data || data.approved !== true || !["scheduled", "live", "ended", "cancelled"].includes(data.status)) {
      setSession(null); setStatus("NOT FOUND"); setNotice({ message: "The session may not exist or may not be publicly available.", type: "error" }); setLoading(false); return;
    }
    const row = data as LiveSession;
    sessionRef.current = row; setSession(row); document.title = `${row.title || "Live session"} | Mac & Talk`;
    void loadPeople(row);
    if (row.status === "live") {
      setStatus(connectedRef.current ? "LISTENING LIVE" : "LIVE NOW"); setStatusKind(connectedRef.current ? "good" : "live");
      setJoinLabel(connectedRef.current ? "Listening live" : "Join & listen");
      if (!connectedRef.current) setNotice({ message: "This session is live. Join to hear the host." });
    } else if (row.status === "scheduled") {
      setStatus("SCHEDULED"); setStatusKind(""); setJoinLabel("Not live yet");
      setNotice({ message: "This session has not started yet. This page will check again automatically." });
    } else if (row.status === "ended") {
      setStatus("SESSION ENDED"); setStatusKind(""); setNotice({ message: "This live session has ended. Thanks for visiting Mac & Talk." });
      void endConnection("This session has ended.", true);
    } else {
      setStatus("CANCELLED"); setStatusKind(""); setNotice({ message: "This live session was cancelled." });
      void endConnection("This session was cancelled.", true);
    }
    setLoading(false);
  }, [endConnection, loadPeople]);

  const sendSignal = useCallback(async (payload: Record<string, unknown>) => {
    const channel = channelRef.current;
    if (!channel) throw new Error("The live room is not connected.");
    const result = await channel.send({ type: "broadcast", event: "signal", payload });
    if (result === "error") throw new Error("Could not send a signal to the live host.");
  }, []);

  const handleSignal = useCallback(async (payload: Signal) => {
    const sessionId = sessionIdRef.current; const guestId = guestIdRef.current;
    if (!payload || payload.session_id !== sessionId || payload.to !== guestId || payload.from === guestId) return;
    if (payload.kind === "offer" && payload.sdp) {
      if (!peerRef.current) {
        const peer = new RTCPeerConnection(ICE_SERVERS); peerRef.current = peer;
        peer.ontrack = async (event) => {
          const stream = event.streams?.[0]; if (!stream || !audioRef.current) return;
          audioRef.current.srcObject = stream;
          try {
            await audioRef.current.play(); connectedRef.current = true; joiningRef.current = false;
            setConnected(true); setJoining(false); setStatus("LISTENING LIVE"); setStatusKind("good");
            setPlayer("You're listening live", "Connected to the host's audio.", true); setMeterVisible(false);
            setNotice({ message: "You're connected. Enjoy the live session.", type: "success" });
          } catch {
            setPlayer("Connected — audio is ready", "Press play on the audio player if you can't hear the host.", true);
            if (audioRef.current) audioRef.current.controls = true;
          }
        };
        peer.onconnectionstatechange = () => {
          if (["failed", "disconnected"].includes(peer.connectionState)) {
            connectedRef.current = false; setConnected(false); setJoining(false); joiningRef.current = false;
            setStatus("CONNECTION INTERRUPTED"); setStatusKind(""); setPlayer("Connection interrupted", "Try reconnecting to the live host.", true);
            setJoinLabel("Reconnect"); setNotice({ message: "Your connection was interrupted. Try reconnecting.", type: "error" });
          }
        };
        peer.onicecandidate = (event) => {
          if (event.candidate) void sendSignal({ kind: "candidate", from: guestId, to: payload.from, candidate: event.candidate, session_id: sessionId });
        };
      }
      const peer = peerRef.current;
      await peer.setRemoteDescription(new RTCSessionDescription(payload.sdp)); remoteDescriptionSetRef.current = true;
      for (const candidate of queuedCandidatesRef.current) {
        try { await peer.addIceCandidate(new RTCIceCandidate(candidate)); } catch (error) { console.warn("Queued ICE candidate:", error); }
      }
      queuedCandidatesRef.current = [];
      const answer = await peer.createAnswer(); await peer.setLocalDescription(answer);
      await sendSignal({ kind: "answer", from: guestId, to: payload.from, sdp: peer.localDescription, session_id: sessionId });
      setPlayer("Connecting to the host…", "Setting up live audio.", true); setMeterVisible(true); return;
    }
    if (payload.kind === "candidate" && payload.candidate) {
      if (!peerRef.current || !remoteDescriptionSetRef.current) queuedCandidatesRef.current.push(payload.candidate);
      else { try { await peerRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate)); } catch (error) { console.warn("ICE candidate:", error); } }
    }
  }, [sendSignal, setPlayer]);

  const joinLive = useCallback(async () => {
    if (joiningRef.current || connectedRef.current || endedRef.current) return;
    if (!session || session.status !== "live") { setNotice({ message: "This session is not live yet." }); return; }
    joiningRef.current = true; setJoining(true); setJoinLabel("Connecting…"); setStatus("CONNECTING"); setStatusKind("");
    setPlayer("Connecting to the host…", "Joining the live audio room.", true); setMeterVisible(true);
    setNotice({ message: "Connecting to the live host…" });
    try {
      const sessionId = sessionIdRef.current; const guestId = guestIdRef.current;
      const channel = supabase.channel(`live-room-${sessionId}`, { config: { broadcast: { self: false } } }); channelRef.current = channel;
      channel.on("broadcast", { event: "signal" }, ({ payload }) => {
        void handleSignal(payload as Signal).catch((error) => {
          console.error("Live signal error:", error); setNotice({ message: "We received a live signal but could not complete the connection. Please reconnect.", type: "error" });
        });
      });
      const subscriptionStatus = await new Promise<string>((resolve) => {
        let settled = false;
        channel.subscribe((value) => {
          if (!settled && ["SUBSCRIBED", "CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(value)) { settled = true; resolve(value); }
        });
        window.setTimeout(() => { if (!settled) { settled = true; resolve("TIMED_OUT"); } }, 10000);
      });
      if (subscriptionStatus !== "SUBSCRIBED") throw new Error(`Could not connect to live signaling (${subscriptionStatus}).`);
      await sendSignal({ kind: "join", from: guestId, to: "*", session_id: sessionId });
      setPlayer("Waiting for the host…", "Request sent. Waiting for the audio connection.", true); setMeterVisible(true);
      window.setTimeout(() => {
        if (joiningRef.current && !connectedRef.current) {
          setNotice({ message: "Still waiting for the host. Make sure the host is live, then try reconnecting.", type: "error" });
          setJoinLabel("Try again"); setJoining(false); joiningRef.current = false;
          setPlayer("Waiting for the host", "No audio connection yet.", true); setMeterVisible(false);
        }
      }, 12000);
    } catch (error) {
      console.error(error); joiningRef.current = false; setJoining(false); setJoinLabel("Try again");
      setStatus("NOT CONNECTED"); setStatusKind(""); setPlayer("Unable to connect", "Please try again.", true); setMeterVisible(false);
      setNotice({ message: error instanceof Error ? error.message : "Could not join this live session.", type: "error" });
      if (channelRef.current) { try { await supabase.removeChannel(channelRef.current); } catch { /* ignore cleanup */ } channelRef.current = null; }
      if (peerRef.current) { peerRef.current.close(); peerRef.current = null; }
    }
  }, [handleSignal, sendSignal, session, setPlayer]);

  useEffect(() => {
    void loadSession();
    const poll = window.setInterval(() => { if (document.visibilityState === "visible") void loadSession(); }, 12000);
    const cleanup = () => {
      if (peerRef.current) peerRef.current.close();
      if (channelRef.current) void supabase.removeChannel(channelRef.current);
    };
    window.addEventListener("pagehide", cleanup);
    return () => { window.clearInterval(poll); window.removeEventListener("pagehide", cleanup); cleanup(); };
  }, [loadSession]);

  const leaveLive = async () => {
    await endConnection("You have left the live session.");
    setNotice({ message: "You've disconnected from the live session." });
  };
  const isTerminal = session?.status === "ended" || session?.status === "cancelled";
  const joinDisabled = joining || connected || !session || session.status !== "live";

  return (
    <div className="ll-page">
      <header className="ll-topbar"><div className="ll-topbar-inner">
        <Link className="ll-brand" href="/">Mac<span>&amp;</span>Talk</Link>
        <div className="ll-top-note">Live audio · Listen anywhere</div>
      </div></header>
      <main className="ll-main">
        <p className="ll-eyebrow">Mac &amp; Talk · Live room</p>
        <h1 className="ll-heading">{loading ? "Loading live session…" : session?.title || (status === "MISSING SESSION" ? "No live session selected" : "This live session is unavailable")}</h1>
        <p className="ll-intro">Tune in to real voices and open conversations, happening live. Listen as a visitor — no account, microphone, or camera needed.</p>
        <section className="ll-card" aria-live="polite">
          <div className="ll-cover">
            {session?.cover_image_url ? <img src={session.cover_image_url} alt="" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = "none"; }} /> : null}
            <span className="ll-cover-emoji" aria-hidden="true">{session?.emoji || "🎙️"}</span>
          </div>
          <div className="ll-card-content">
            <div className="ll-status-row"><span className="ll-status-pill"><span className={`ll-dot ${statusKind}`} />{status}</span><span className="ll-status-pill">🎧 Visitor listening</span></div>
            <p className="ll-host">Hosted by {session?.host_name || session?.host || "Mac & Talk host"}</p>
            {people.length > 0 && <section className="ll-people"><h3 className="ll-people-heading">People in this live</h3><div className="ll-people-list">
              {people.map(({ profile, role }) => <div className="ll-person-chip" key={`${role}-${profile.id}`}><span className="ll-person-avatar">{profile.photo_url ? <img src={profile.photo_url} alt="" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.remove(); }} /> : displayName(profile).slice(0, 1).toUpperCase()}</span><span>{displayName(profile)}<span className="ll-person-role">{role}</span></span></div>)}
            </div></section>}
            {session?.description && <p className="ll-description">{session.description}</p>}
            <div className="ll-meta"><span>{formatDate(session?.scheduled_at || null)}</span></div>
            <div className="ll-actions">
              {!isTerminal && <button className="ll-primary" type="button" onClick={() => void joinLive()} disabled={joinDisabled}>▶ <span>{joinLabel}</span></button>}
              {connected && <button className="ll-secondary" type="button" onClick={() => void leaveLive()}>Disconnect</button>}
              <Link className="ll-secondary" href="/">Back to Mac &amp; Talk</Link>
            </div>
            <p className="ll-helper">Your browser may require one click before audio can play. This page never requests microphone access.</p>
            {notice.message && <div className={`ll-notice ${notice.type || ""}`} role="status">{notice.message}</div>}
            {playerVisible && <div className="ll-player"><div className="ll-player-top"><div><div className="ll-player-title">{playerTitle}</div><div className="ll-player-state">{playerState}</div></div><span aria-hidden="true">🔊</span></div>
              {meterVisible && <div className="ll-meter"><span /></div>}
              <div className="ll-volume"><label htmlFor="ll-volume">🔊 Volume</label><input id="ll-volume" type="range" min="0" max="100" step="1" value={volume} onChange={(event) => { const value = Number(event.target.value); setVolume(value); if (audioRef.current) audioRef.current.volume = value / 100; }} /><output>{volume}%</output></div>
              <audio ref={audioRef} autoPlay playsInline controls />
            </div>}
          </div>
        </section>
      </main>
      <footer className="ll-footer">© {new Date().getFullYear()} Mac &amp; Talk · Made for conversations.</footer>
    </div>
  );
}
