"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowser } from "@/lib/supabase-browser";

type PodcastItem = {
  id: string;
  key: string;
  kind: "show" | "episode";
  slug?: string;
  title: string;
  description: string | null;
  topic: string | null;
  cover_image_url: string | null;
  host_name: string | null;
  participants: string[];
  creator_name: string | null;
  accent_color: string | null;
  live_session_id: string | null;
  audio_url: string | null;
  audio_path?: string | null;
  created_at: string;
  owner_id?: string | null;
  duration_seconds?: number | null;
};
type Person = { id: string; name: string; avatar_url?: string | null; role: "Host" | "Co-host" | "Invited" };
type LiveSession = { id: string; title?: string; status?: string; scheduled_at?: string; join_url?: string; description?: string };

export default function PodcastExplorer({ initialSlug }: { initialSlug?: string }) {
  const router = useRouter();
  const [items, setItems] = useState<PodcastItem[]>([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [sessions, setSessions] = useState<Record<string, LiveSession>>({});
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [view, setView] = useState<"library" | "discover">("library");
  const [peopleBySession, setPeopleBySession] = useState<Record<string, Person[]>>({});
  const [activePlaylist, setActivePlaylist] = useState<string>("all");
  const [favoriteKeys, setFavoriteKeys] = useState<string[]>([]);
  const [displayTheme, setDisplayTheme] = useState<"dark" | "light">("dark");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [feedbackUserId, setFeedbackUserId] = useState<string | null>(null);
  const [likeCount, setLikeCount] = useState(0);
  const [hasLiked, setHasLiked] = useState(false);
  const [ratingAverage, setRatingAverage] = useState(0);
  const [ratingCount, setRatingCount] = useState(0);
  const [myRating, setMyRating] = useState(0);
  const [comments, setComments] = useState<Array<{ id: string | number; user_id: string; display_name?: string; comment: string; created_at: string }>>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isSeekingRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const supabase = getSupabaseBrowser();

    const [showsResult, episodesResult, podcastsResult] = await Promise.all([
      supabase.from("podcast_shows").select("id,slug,title,description,topic,cover_image_url,host_name,participants,creator_name,accent_color,live_session_id,is_published,created_at").eq("is_published", true).order("created_at", { ascending: false }),
      supabase.from("podcast_episodes").select("id,host_user_id,host_name,title,description,audio_path,audio_url,published,created_at,episode_type,approval_status,cover_image_url").eq("published", true).eq("approval_status", "approved").order("created_at", { ascending: false }),
      supabase.from("podcasts").select("id,owner_id,title,description,audio_url,cover_image_url,category,duration_seconds,status,approved,created_at").eq("approved", true).eq("status", "published").order("created_at", { ascending: false }),
    ]);

    const errors = [showsResult.error, episodesResult.error, podcastsResult.error].filter(Boolean);
    if (errors.length === 3) {
      setError(errors.map((item) => item?.message).join(" · "));
      setItems([]);
      setLoading(false);
      return;
    }

    const shows: PodcastItem[] = (showsResult.data || []).map((row: any) => ({
      id: row.id, key: `show:${row.id}`, kind: "show", slug: row.slug,
      title: row.title, description: row.description, topic: row.topic,
      cover_image_url: row.cover_image_url, host_name: row.host_name,
      participants: row.participants || [], creator_name: row.creator_name,
      accent_color: row.accent_color, live_session_id: row.live_session_id,
      audio_url: null, created_at: row.created_at,
    }));

    const episodeRows: any[] = episodesResult.data || [];
    const episodes: PodcastItem[] = await Promise.all(episodeRows.map(async (row) => {
      let audioUrl: string | null = null;
      // Prefer a fresh signed URL for private Storage objects; database audio_url
      // values may be expired signed URLs from an earlier upload/session.
      if (row.audio_path) {
        const { data, error: signedUrlError } = await supabase.storage
          .from("podcasts")
          .createSignedUrl(String(row.audio_path).replace(/^\/+/, ""), 60 * 60);
        audioUrl = signedUrlError ? null : data?.signedUrl || null;
      }
      if (!audioUrl && row.audio_url) audioUrl = row.audio_url;
      return {
        id: row.id, key: `episode:${row.id}`, kind: "episode",
        title: row.title, description: row.description, topic: row.episode_type === "live_replay" ? "Live replay" : "Podcast episode",
        cover_image_url: row.cover_image_url, host_name: row.host_name,
        participants: [], creator_name: null, accent_color: "#253149",
        live_session_id: null, audio_url: audioUrl, audio_path: row.audio_path || null, created_at: row.created_at, owner_id: row.host_user_id || null,
      };
    }));

    const podcastRows: any[] = podcastsResult.data || [];
    const podcasts: PodcastItem[] = podcastRows.map((row) => ({
      id: row.id, key: `podcast:${row.id}`, kind: "episode",
      title: row.title, description: row.description, topic: row.category || "Podcast",
      cover_image_url: row.cover_image_url, host_name: null, participants: [],
      creator_name: null, accent_color: "#253149", live_session_id: null,
      audio_url: row.audio_url, created_at: row.created_at, owner_id: row.owner_id || null, duration_seconds: Number(row.duration_seconds) || null,
    }));

    const combined = [...shows, ...episodes, ...podcasts].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    setItems(combined);
    const wanted = combined.find((item) => item.slug === initialSlug) || combined[0];
    setSelectedKey(wanted?.key || "");

    const ids = [...new Set(shows.map((item) => item.live_session_id).filter(Boolean) as string[])];
    if (ids.length) {
      const [{ data: liveRows }, { data: hostRows }, { data: inviteRows }] = await Promise.all([
        supabase.from("live_sessions").select("id,title,status,scheduled_at,join_url,description,owner_id,host_user_id,host_name,host").in("id", ids),
        supabase.from("live_session_hosts").select("session_id,user_id").in("session_id", ids),
        supabase.from("live_session_invitees").select("session_id,user_id").in("session_id", ids),
      ]);
      const map: Record<string, LiveSession> = {};
      (liveRows || []).forEach((session: any) => { map[session.id] = session; });
      setSessions(map);
      const userIds = [...new Set([...(hostRows || []), ...(inviteRows || [])].map((row: any) => row.user_id).filter(Boolean))];
      const profileMap = new Map<string, any>();
      if (userIds.length) {
        // Use the same public invitee-name lookup as the homepage:
        // profiles.id joined to live_session_invitees.user_id.
        const profileResult = await supabase
          .from("profiles")
          .select("id,display_name,username")
          .in("id", userIds);
        const profileRows: any[] = profileResult.data || [];
        profileRows.forEach((profile: any) => {
          if (profile.id) profileMap.set(String(profile.id), profile);
        });
      }
      const peopleMap: Record<string, Person[]> = {};
      ids.forEach((sessionId) => {
        const hostIds = [...new Set((hostRows || []).filter((r: any) => r.session_id === sessionId).map((r: any) => String(r.user_id)))];
        const invitedIds = [...new Set((inviteRows || []).filter((r: any) => r.session_id === sessionId).map((r: any) => String(r.user_id)))];
        const session: any = map[sessionId];
        const primaryId = session?.host_user_id || session?.owner_id;
        const allHostIds = [...new Set([...(primaryId ? [String(primaryId)] : []), ...hostIds])];
        const people: Person[] = [];
        allHostIds.forEach((id, index) => {
          const profile = profileMap.get(id);
          people.push({ id, name: profile?.display_name || profile?.username || profile?.full_name || profile?.name || (id === primaryId ? session?.host_name || session?.host : null) || "Mac&Talk member", avatar_url: profile?.avatar_url || profile?.avatar || null, role: index === 0 ? "Host" : "Co-host" });
        });
        invitedIds.filter((id) => !allHostIds.includes(id)).forEach((id) => {
          const profile = profileMap.get(id);
          people.push({ id, name: profile?.display_name || profile?.username || profile?.full_name || profile?.name || "Mac&Talk member", avatar_url: profile?.avatar_url || profile?.avatar || null, role: "Invited" });
        });
        peopleMap[sessionId] = people;
      });
      setPeopleBySession(peopleMap);
    } else {
      setSessions({});
      setPeopleBySession({});
    }
    setLoading(false);
  }, [initialSlug]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const supabase = getSupabaseBrowser();
    void supabase.auth.getUser().then(({ data }) => setFeedbackUserId(data.user?.id || null));
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setFeedbackUserId(session?.user?.id || null);
    });
    return () => authListener.subscription.unsubscribe();
  }, []);

  // Load this signed-in user's liked podcast IDs so the Favorites playlist
  // is available after refresh and remains private to that account.
  useEffect(() => {
    let cancelled = false;
    async function loadFavorites() {
      if (!feedbackUserId) { setFavoriteKeys([]); return; }
      const supabase = getSupabaseBrowser();
      const { data, error } = await supabase
        .from("content_likes")
        .select("content_id")
        .eq("content_type", "podcast")
        .eq("user_id", feedbackUserId);
      if (cancelled) return;
      if (error) { setFavoriteKeys([]); return; }
      const likedIds = new Set((data || []).map((row: any) => String(row.content_id)));
      setFavoriteKeys(items.filter((item) => likedIds.has(String(item.id))).map((item) => item.key));
    }
    void loadFavorites();
    return () => { cancelled = true; };
  }, [feedbackUserId, items]);


  async function toggleLike() {
    if (!selected) return;
    if (!feedbackUserId) { router.push("/?account=login"); return; }
    const supabase = getSupabaseBrowser();
    setFeedbackMessage("");
    if (hasLiked) {
      const { error } = await supabase.from("content_likes").delete().eq("content_type", "podcast").eq("content_id", selected.id).eq("user_id", feedbackUserId);
      if (error) { setFeedbackMessage(error.message); return; }
      setHasLiked(false); setLikeCount((count) => Math.max(0, count - 1)); setFavoriteKeys((keys) => keys.filter((key) => key !== selected.key));
    } else {
      const { error } = await supabase.from("content_likes").insert({ content_type: "podcast", content_id: selected.id, user_id: feedbackUserId });
      if (error && error.code !== "23505") { setFeedbackMessage(error.message); return; }
      setHasLiked(true); setFavoriteKeys((keys) => keys.includes(selected.key) ? keys : [...keys, selected.key]); if (!error) setLikeCount((count) => count + 1);
    }
  }

  async function saveRating(value: number) {
    if (!selected) return;
    if (!feedbackUserId) { router.push("/?account=login"); return; }
    const supabase = getSupabaseBrowser();
    const existing = await supabase.from("content_feedback").select("id").eq("content_type", "podcast").eq("content_id", selected.id).eq("user_id", feedbackUserId).maybeSingle();
    if (existing.error) { setFeedbackMessage(existing.error.message); return; }
    const saved = existing.data
      ? await supabase.from("content_feedback").update({ rating: value }).eq("id", existing.data.id)
      : await supabase.from("content_feedback").insert({ content_type: "podcast", content_id: selected.id, user_id: feedbackUserId, rating: value });
    if (saved.error) { setFeedbackMessage(saved.error.message); return; }
    setMyRating(value);
    const { data } = await supabase.from("content_feedback").select("rating").eq("content_type", "podcast").eq("content_id", selected.id).eq("approved", true);
    const rows = data || [];
    setRatingCount(rows.length);
    setRatingAverage(rows.length ? rows.reduce((sum: number, row: any) => sum + Number(row.rating || 0), 0) / rows.length : 0);
  }

  async function submitComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    if (!feedbackUserId) { router.push("/?account=login"); return; }
    const body = commentDraft.trim();
    if (!body) return;
    const supabase = getSupabaseBrowser();
    const { data: authData } = await supabase.auth.getUser();
    const user = authData.user;
    const displayName = user?.user_metadata?.display_name || user?.user_metadata?.full_name || user?.user_metadata?.name || "Mac&Talk member";
    const { error } = await supabase.from("content_comments").insert({ content_type: "podcast", content_id: String(selected.id), user_id: feedbackUserId, display_name: displayName, comment: body });
    if (error) { setFeedbackMessage(error.message); return; }
    setCommentDraft("");
    setFeedbackMessage("Your comment was submitted and will appear after approval.");
  }

  const topics = useMemo(() => ["all", ...Array.from(new Set(items.map((item) => item.topic).filter(Boolean) as string[])).sort()], [items]);
  const filtered = useMemo(() => items.filter((item) => {
    const q = search.trim().toLowerCase();
    const matchesText = !q || [item.title, item.description, item.topic, item.host_name, ...item.participants].some((value) => String(value || "").toLowerCase().includes(q));
    return matchesText && (topic === "all" || item.topic === topic);
  }), [items, search, topic]);
  const selected = items.find((item) => item.key === selectedKey) || items.find((item) => item.slug === initialSlug) || items[0];
  const live = selected?.live_session_id ? sessions[selected.live_session_id] : undefined;
  const liveStatus = String(live?.status || "").toLowerCase();
  const isLive = liveStatus === "live";
  const isUpcoming = ["scheduled", "upcoming"].includes(liveStatus);
  const hostPlaylists = useMemo(() => {
    const groups = new Map<string, { label: string; items: PodcastItem[] }>();
    items.forEach((item) => {
      const hostId = item.owner_id || (item.live_session_id ? (sessions[item.live_session_id] as any)?.host_user_id || (sessions[item.live_session_id] as any)?.owner_id : null) || item.host_name || item.creator_name || "community";
      const profileLabel = item.host_name || item.creator_name || (item.live_session_id ? (sessions[item.live_session_id] as any)?.host_name : null) || "Mac&Talk Community";
      const key = String(hostId);
      if (!groups.has(key)) groups.set(key, { label: profileLabel, items: [] });
      groups.get(key)!.items.push(item);
    });
    return [...groups.entries()].map(([id, group]) => ({ id, ...group }));
  }, [items, sessions]);
  const favoriteItems = useMemo(() => items.filter((item) => favoriteKeys.includes(item.key)), [items, favoriteKeys]);
  const episodeItems = useMemo(() => items.filter((item) => item.kind === "episode"), [items]);
  const discoverGroups = useMemo(() => {
    if (activePlaylist === "favorites") {
      return [{ id: "favorites", label: "Favorite Podcasts", items: favoriteItems }];
    }
    if (activePlaylist === "episodes") {
      return [{ id: "episodes", label: "Episodes", items: episodeItems }];
    }
    if (activePlaylist !== "all") {
      return hostPlaylists.filter((group) => group.id === activePlaylist);
    }
    return hostPlaylists;
  }, [activePlaylist, episodeItems, favoriteItems, hostPlaylists]);
  const playlistFiltered = activePlaylist === "all"
    ? filtered
    : activePlaylist === "favorites"
      ? filtered.filter((item) => favoriteKeys.includes(item.key))
      : activePlaylist === "episodes"
        ? filtered.filter((item) => item.kind === "episode")
        : filtered.filter((item) => {
          const group = hostPlaylists.find((entry) => entry.id === activePlaylist);
          return !!group?.items.some((candidate) => candidate.key === item.key);
        });
  const selectedPeople = selected?.live_session_id ? peopleBySession[selected.live_session_id] || [] : [];

  useEffect(() => {
    if (!selected?.key) return;
    let cancelled = false;
    const fetchFeedback = async () => {
      setFeedbackLoading(true);
      setFeedbackMessage("");
      const supabase = getSupabaseBrowser();
      const [likesResult, myLikeResult, ratingsResult, myRatingResult, commentsResult] = await Promise.all([
        supabase.from("content_likes").select("id", { count: "exact", head: true }).eq("content_type", "podcast").eq("content_id", selected.id),
        feedbackUserId ? supabase.from("content_likes").select("id").eq("content_type", "podcast").eq("content_id", selected.id).eq("user_id", feedbackUserId).maybeSingle() : Promise.resolve({ data: null, error: null }),
        supabase.from("content_feedback").select("rating").eq("content_type", "podcast").eq("content_id", selected.id).eq("approved", true),
        feedbackUserId ? supabase.from("content_feedback").select("rating").eq("content_type", "podcast").eq("content_id", selected.id).eq("user_id", feedbackUserId).maybeSingle() : Promise.resolve({ data: null, error: null }),
        supabase.from("content_comments").select("id,user_id,display_name,comment,created_at").eq("content_type", "podcast").eq("content_id", String(selected.id)).eq("approved", true).order("created_at", { ascending: false }).limit(50),
      ]);
      if (cancelled) return;
      if (likesResult.error || ratingsResult.error || commentsResult.error) {
        setFeedbackMessage([likesResult.error, ratingsResult.error, commentsResult.error].filter(Boolean).map((item: any) => item.message).join(" · "));
      }
      setLikeCount(likesResult.count || 0);
      setHasLiked(!!myLikeResult.data);
      const ratingRows = ratingsResult.data || [];
      setRatingCount(ratingRows.length);
      setRatingAverage(ratingRows.length ? ratingRows.reduce((sum: number, row: any) => sum + Number(row.rating || 0), 0) / ratingRows.length : 0);
      setMyRating(Number(myRatingResult.data?.rating || 0));
      setComments(commentsResult.data || []);
      setFeedbackLoading(false);
    };
    void fetchFeedback();
    return () => { cancelled = true; };
  }, [selected?.key, feedbackUserId]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.pause();
    setIsPlaying(false); setCurrentTime(0); setDuration(0);
  }, [selectedKey]);
  async function toggleAudio() {
    const supabase = getSupabaseBrowser();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) {
      router.push("/?account=login");
      return;
    }

    const audio = audioRef.current;
    if (!audio || !selected) return;

    if (!audio.paused) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    try {
      // Retry creating a fresh signed URL when an episode's URL was unavailable
      // or expired when the library first loaded.
      if (selected.audio_path) {
        const { data, error: signedUrlError } = await supabase.storage
          .from("podcasts")
          .createSignedUrl(String(selected.audio_path).replace(/^\/+/, ""), 60 * 60);
        if (!signedUrlError && data?.signedUrl) {
          audio.src = data.signedUrl;
          audio.load();
        }
      }
      if ((!audio.src || audio.src === window.location.href) && selected.audio_url) {
        audio.src = selected.audio_url;
        audio.load();
      }
      if (!audio.src) return;
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
      // Keep the player controls visible without displaying a storage error panel.
    }
  }
  const timeLabel = (value: number) => `${Math.floor((value || 0) / 60)}:${String(Math.floor((value || 0) % 60)).padStart(2, "0")}`;

  function choose(item: PodcastItem) {
    setSelectedKey(item.key);
    if (item.slug) router.push(`/podcasts/${encodeURIComponent(item.slug)}`);
  }

  return (
    <main className="px-shell" data-px-theme={displayTheme}>
      <style jsx global>{`
        .px-shell[data-px-theme="light"] { background:#f4f7fb !important; color:#10243e !important; color-scheme:light; }
        .px-shell[data-px-theme="light"] .px-topbar,
        .px-shell[data-px-theme="light"] .px-feature-body,
        .px-shell[data-px-theme="light"] .px-sidebar,
        .px-shell[data-px-theme="light"] .px-shell aside { background:#fff !important; color:#10243e !important; border-color:#dce4ef !important; }
        .px-shell[data-px-theme="light"] .px-heading,
        .px-shell[data-px-theme="light"] .px-heading h1,
        .px-shell[data-px-theme="light"] .px-heading p,
        .px-shell[data-px-theme="light"] .px-sidebar-head,
        .px-shell[data-px-theme="light"] .px-description,
        .px-shell[data-px-theme="light"] .px-footer,
        .px-shell[data-px-theme="light"] .px-shell h2,
        .px-shell[data-px-theme="light"] .px-shell h3,
        .px-shell[data-px-theme="light"] .px-shell p { color:#10243e; }
        .px-shell[data-px-theme="light"] .px-list-item,
        .px-shell[data-px-theme="light"] .px-shell button.px-list-item { background:#fff !important; color:#10243e !important; border-color:#dce4ef !important; }
        .px-shell[data-px-theme="light"] .px-list-info span,
        .px-shell[data-px-theme="light"] .px-list-info small { color:#53647b; }
        .px-shell[data-px-theme="light"] .px-filters button { color:#263b56; }
        .px-shell[data-px-theme="light"] .px-filters button.active { background:#ffc629 !important; color:#10243e !important; }
        .px-shell[data-px-theme="light"] .px-search { background:#fff !important; color:#10243e !important; border-color:#dce4ef !important; }
        /* Remove the colored panels behind host details and the ABOUT heading. */
        .px-shell .px-person { background:transparent !important; color:#ffffff !important; border:0 !important; box-shadow:none !important; }
        .px-shell .px-person small { color:#ffffff !important; text-shadow:0 1px 4px rgba(0,0,0,.85); }
        .px-shell .px-person strong { color:#ffffff !important; text-shadow:0 1px 5px rgba(0,0,0,.9); }
        .px-shell .px-person .px-avatar { color:#10243e !important; }
        /* Podcast titles remain white; the ABOUT heading has no colored box. */
        .px-shell .px-cover-bottom h2 { color:#ffffff !important; text-shadow:0 2px 12px rgba(0,0,0,.9) !important; }
        .px-shell .px-feature-title { background:transparent !important; color:#ffffff !important; border:0 !important; border-radius:0 !important; padding:0 !important; box-shadow:none !important; }
        .px-shell .px-feature-title h2 { color:#ffffff !important; text-shadow:0 1px 5px rgba(0,0,0,.85); }
        .px-shell .px-feature-title .px-eyebrow { color:#ffffff !important; text-shadow:0 1px 4px rgba(0,0,0,.85); }
        .px-shell[data-px-theme="dark"] .px-feature-body { color:#edf2fa; }
        .px-shell[data-px-theme="light"] .px-feature-body { color:#10243e !important; }
        .px-shell[data-px-theme="light"] .px-description { color:#263b56 !important; }
        .px-shell[data-px-theme="light"] .px-eyebrow { color:#344b68 !important; }
        .px-shell[data-px-theme="light"] .px-audio-player { color:#10243e; }
        .px-shell[data-px-theme="light"] .px-topbar a,
        .px-shell[data-px-theme="light"] .px-topbar button { color:#10243e; }
        .px-shell[data-px-theme="light"] .px-breadcrumb,
        .px-shell[data-px-theme="light"] .px-breadcrumb a,
        .px-shell[data-px-theme="light"] .px-breadcrumb span,
        .px-shell[data-px-theme="light"] .px-breadcrumb strong { color:#000000 !important; }
        /* Use one consistent Mac&Talk placeholder cover whenever artwork is missing. */
        .px-shell .px-cover-art,
        .px-shell .px-list-cover:not([style*="background-image"]) { background:#10243e !important; }
        .px-shell .px-cover-art { color:#ffc629 !important; }
        .px-shell .px-cover-art span,
        .px-shell .px-cover-art b,
        .px-shell .px-list-cover:not([style*="background-image"]) b { color:#ffc629 !important; }
        .px-shell[data-px-theme="light"] .px-topbar button { border-color:#dce4ef; }
        .px-shell .px-topbar { display:flex; align-items:center; gap:16px; }
        .px-shell .px-topbar-actions { display:flex; align-items:center; justify-content:flex-start; gap:8px; flex-wrap:wrap; }
        .px-shell .px-topbar-login { margin-left:auto; flex:0 0 auto; }
        .px-shell .px-audio-progress { appearance:none; -webkit-appearance:none; height:5px !important; padding:0; border:0; border-radius:99px; outline:none; background:linear-gradient(to right,#ffc629 var(--audio-progress,0%),rgba(255,255,255,.35) var(--audio-progress,0%)); }
        .px-shell .px-audio-progress::-webkit-slider-thumb { -webkit-appearance:none; appearance:none; width:14px; height:14px; border-radius:50%; background:#ffc629; border:2px solid #10243e; }
        .px-shell .px-audio-progress::-moz-range-thumb { width:12px; height:12px; border-radius:50%; background:#ffc629; border:2px solid #10243e; }
        .px-shell[data-px-theme="light"] .px-audio-progress { background:linear-gradient(to right,#b87900 var(--audio-progress,0%),#aab8ca var(--audio-progress,0%)); }
        .px-shell[data-px-theme="light"] .px-audio-progress::-webkit-slider-thumb { background:#9a6500; border-color:#ffffff; }
        .px-shell[data-px-theme="light"] .px-audio-progress::-moz-range-thumb { background:#9a6500; border-color:#ffffff; }
        .px-shell[data-px-theme="light"] .px-cover-bottom h2,
        .px-shell[data-px-theme="dark"] .px-cover-bottom h2,
        .px-shell[data-px-theme="light"] .px-feature-title h2,
        .px-shell[data-px-theme="dark"] .px-feature-title h2 { color:#ffffff !important; }
        /* In light mode, all text outside the artwork is black; cover text stays white. */
        .px-shell[data-px-theme="light"] .px-shell,
        .px-shell[data-px-theme="light"] .px-heading,
        .px-shell[data-px-theme="light"] .px-heading h1,
        .px-shell[data-px-theme="light"] .px-heading p,
        .px-shell[data-px-theme="light"] .px-sidebar-head,
        .px-shell[data-px-theme="light"] .px-description,
        .px-shell[data-px-theme="light"] .px-footer,
        .px-shell[data-px-theme="light"] .px-shell h1,
        .px-shell[data-px-theme="light"] .px-shell h2,
        .px-shell[data-px-theme="light"] .px-shell h3,
        .px-shell[data-px-theme="light"] .px-shell p,
        .px-shell[data-px-theme="light"] .px-shell span,
        .px-shell[data-px-theme="light"] .px-shell strong,
        .px-shell[data-px-theme="light"] .px-shell small,
        .px-shell[data-px-theme="light"] .px-shell label,
        .px-shell[data-px-theme="light"] .px-shell a,
        .px-shell[data-px-theme="light"] .px-shell button,
        .px-shell[data-px-theme="light"] .px-person,
        .px-shell[data-px-theme="light"] .px-person small,
        .px-shell[data-px-theme="light"] .px-person strong,
        .px-shell[data-px-theme="light"] .px-feature-title,
        .px-shell[data-px-theme="light"] .px-feature-title h2,
        .px-shell[data-px-theme="light"] .px-feature-title .px-eyebrow,
        .px-shell[data-px-theme="light"] .px-feature-body { color:#000000 !important; text-shadow:none !important; }
        .px-shell[data-px-theme="light"] .px-cover,
        .px-shell[data-px-theme="light"] .px-cover * { color:#ffffff !important; }
        /* Podcast titles in the library list are black in light mode; cover artwork text stays white. */
        .px-shell[data-px-theme="light"] .px-list-item .px-list-info strong,
        .px-shell[data-px-theme="light"] .px-list-info strong { color:#000000 !important; text-shadow:none !important; }

        /* Responsive layout: keep every control readable and reachable on phones. */
        .px-shell { width:100%; max-width:100%; min-width:0; overflow-x:clip; }
        .px-shell *, .px-shell *::before, .px-shell *::after { box-sizing:border-box; }
        .px-shell .px-topbar { flex-wrap:wrap; }
        .px-shell .px-heading { min-width:0; }
        .px-shell .px-layout { min-width:0; }
        .px-shell .px-feature, .px-shell .px-sidebar { min-width:0; }
        .px-shell .px-cover { background-size:cover; background-position:center; }
        .px-shell .px-description,
        .px-shell .px-person strong,
        .px-shell .px-list-info strong { overflow-wrap:anywhere; }
        .px-shell .px-search { min-width:0; }
        .px-shell .px-search input { min-width:0; width:100%; }
        .px-shell .px-list-item { min-width:0; }
        .px-shell button, .px-shell a { -webkit-tap-highlight-color:transparent; }
        @media (max-width: 900px) {
          .px-shell .px-layout { grid-template-columns:minmax(0,1fr) !important; }
          .px-shell .px-sidebar { position:static !important; width:100%; }
          .px-shell .px-sidebar .px-list { max-height:520px; overflow-y:auto; }
          .px-shell section[aria-label="Discover podcasts"] { grid-template-columns:minmax(0,1fr) !important; }
          .px-shell section[aria-label="Discover podcasts"] > aside { position:static !important; width:100%; }
        }
        @media (max-width: 600px) {
          .px-shell { padding-left:14px !important; padding-right:14px !important; }
          .px-shell .px-topbar { align-items:flex-start; gap:10px; padding-top:12px; }
          .px-shell .px-brand { flex:0 0 auto; font-size:23px; }
          .px-shell .px-breadcrumb { order:3; flex:1 0 100%; font-size:12px; }
          .px-shell .px-topbar-actions { order:4; width:100%; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
          .px-shell .px-topbar-actions button { min-width:0; min-height:42px; padding:9px 10px; font-size:12px; white-space:normal; }
          .px-shell .px-topbar-login { margin-left:auto; min-height:40px; padding:9px 13px; }
          .px-shell .px-heading { display:flex; flex-direction:column; align-items:flex-start; gap:12px; margin-top:22px; }
          .px-shell .px-heading h1 { font-size:clamp(30px,9vw,43px); line-height:1.08; }
          .px-shell .px-heading p { font-size:14px; line-height:1.5; }
          .px-shell .px-count { display:flex; align-items:baseline; gap:7px; }
          .px-shell .px-cover { min-height:340px; height: min(112vw, 460px) !important; border-radius:16px; }
          .px-shell .px-cover-top { left:12px !important; right:12px !important; top:12px !important; gap:7px; flex-wrap:wrap; }
          .px-shell .px-cover-top .px-pill,
          .px-shell .px-cover-top .px-live-state { font-size:10px; max-width:100%; }
          .px-shell .px-cover-bottom { left:15px !important; right:15px !important; bottom:104px !important; }
          .px-shell .px-cover-bottom h2 { font-size:clamp(23px,7vw,34px); line-height:1.12; overflow-wrap:anywhere; }
          .px-shell .px-cover > button { width:62px !important; height:62px !important; font-size:24px !important; }
          .px-shell .px-cover > div[style*="rgba(8,10,16"] { left:10px !important; right:10px !important; bottom:10px !important; padding:9px 11px !important; }
          .px-shell .px-feature-body { padding:17px 13px !important; }
          .px-shell .px-feature-title { align-items:flex-start !important; flex-direction:column !important; gap:9px !important; }
          .px-shell .px-feature-title h2 { font-size:23px !important; line-height:1.2; overflow-wrap:anywhere; }
          .px-shell .px-people { display:grid !important; grid-template-columns:minmax(0,1fr) !important; gap:12px !important; }
          .px-shell .px-live-panel { align-items:flex-start !important; flex-wrap:wrap !important; gap:10px !important; }
          .px-shell .px-live-copy { flex:1 1 calc(100% - 55px); min-width:0; }
          .px-shell .px-join, .px-shell .px-not-live { margin-left:48px; }
          .px-shell .px-sidebar { padding:15px !important; border-radius:15px; }
          .px-shell .px-sidebar-head h2 { font-size:20px; }
          .px-shell .px-filters { grid-template-columns:repeat(2,minmax(0,1fr)) !important; gap:7px !important; }
          .px-shell .px-filters button { min-width:0; text-align:left; white-space:normal; overflow-wrap:anywhere; padding:10px !important; font-size:12px; line-height:1.35; }
          .px-shell .px-search { display:flex; align-items:center; gap:7px; width:100%; padding:10px 11px; }
          .px-shell .px-search kbd { display:none; }
          .px-shell .px-list { display:grid; gap:8px; }
          .px-shell .px-list-item { display:grid !important; grid-template-columns:58px minmax(0,1fr) 18px !important; gap:10px !important; padding:9px !important; }
          .px-shell .px-list-cover { width:58px !important; height:58px !important; }
          .px-shell .px-list-info { min-width:0; }
          .px-shell .px-list-info strong { font-size:13px; line-height:1.3; }
          .px-shell .px-list-info small, .px-shell .px-list-info > span { font-size:10px; line-height:1.35; }
          .px-shell section[aria-label="Discover podcasts"] > div { min-width:0; }
          .px-shell section[aria-label="Discover podcasts"] > div > div:first-child { align-items:stretch !important; }
          .px-shell section[aria-label="Discover podcasts"] h2 { font-size:25px !important; }
          .px-shell section[aria-label="Discover podcasts"] input.px-search { max-width:none !important; width:100%; }
          .px-shell section[aria-label="Discover podcasts"] div[style*="repeat(auto-fill"] { grid-template-columns:repeat(2,minmax(0,1fr)) !important; gap:10px !important; }
          .px-shell section[aria-label="Discover podcasts"] div[style*="repeat(auto-fill"] > button { padding:8px !important; }
          .px-shell section[aria-label="Discover podcasts"] div[style*="repeat(auto-fill"] strong { font-size:12px !important; overflow-wrap:anywhere; }
          .px-shell [aria-label="Podcast ratings and comments"] h3 { font-size:19px !important; }
          .px-shell [aria-label="Podcast ratings and comments"] textarea { font-size:14px; }
          .px-shell .px-footer { display:flex; flex-wrap:wrap; gap:9px 14px; font-size:11px; }
          .px-shell .px-footer > * { min-width:0; }
        }
        @media (max-width: 360px) {
          .px-shell .px-topbar-actions { grid-template-columns:1fr; }
          .px-shell .px-filters { grid-template-columns:1fr !important; }
          .px-shell section[aria-label="Discover podcasts"] div[style*="repeat(auto-fill"] { grid-template-columns:1fr !important; }
        }
      `}</style>
      <header className="px-topbar">
        <a href="/" className="px-brand">Mac<span>&</span>Talk<span className="px-dot">.</span></a>
        <div className="px-breadcrumb"><a href="/">Home</a><span>/</span><strong>Podcasts</strong></div>
        <div className="px-topbar-actions">
          <button type="button" className="px-all-link" onClick={() => setDisplayTheme((theme) => theme === "dark" ? "light" : "dark")} aria-label={`Switch to ${displayTheme === "dark" ? "light" : "dark"} mode`} aria-pressed={displayTheme === "light"}>{displayTheme === "dark" ? "☀ Light mode" : "☾ Dark mode"}</button>
          <button type="button" className="px-all-link" onClick={() => setView("library")} aria-pressed={view === "library"}>Your Library</button>
          <button type="button" className="px-all-link" onClick={() => { setView("discover"); setActivePlaylist("all"); }} aria-pressed={view === "discover"}>Discover Podcasts ↗</button>
        </div>
        <a className="px-all-link px-topbar-login" href="/?account=login">Log in</a>
      </header>
      <div className="px-heading">
        <div><span className="px-eyebrow">STUDENT VOICES · REAL CONVERSATIONS</span><h1>Discover <em>Podcasts</em></h1><p>Explore the people, ideas, and live conversations behind Mac&amp;Talk.</p></div>
        <div className="px-count"><strong>{items.length.toString().padStart(2, "0")}</strong><span>podcasts</span></div>
      </div>
      {view === "discover" ? (
        <section aria-label="Discover podcasts" style={{ display: "grid", gridTemplateColumns: "minmax(220px, 260px) minmax(0,1fr)", gap: 24, alignItems: "start" }}>
          <aside style={{ background: "#101a2b", border: "1px solid #26364d", borderRadius: 18, padding: 18, color: "#fff", position: "sticky", top: 20 }}>
            <div className="px-eyebrow">YOUR LIBRARY</div><h2 style={{ margin: "8px 0 16px" }}>Playlists</h2>
            <button type="button" onClick={() => setActivePlaylist("all")} style={{ display: "block", width: "100%", textAlign: "left", padding: 11, borderRadius: 9, border: 0, background: activePlaylist === "all" ? "#ffc629" : "transparent", color: activePlaylist === "all" ? "#10243e" : "#e6edf7", cursor: "pointer", fontWeight: 700 }}>♫ All Podcasts</button>
            <button type="button" onClick={() => setActivePlaylist("episodes")} style={{ display: "block", width: "100%", textAlign: "left", padding: 11, borderRadius: 9, border: 0, background: activePlaylist === "episodes" ? "#ffc629" : "transparent", color: activePlaylist === "episodes" ? "#10243e" : "#e6edf7", cursor: "pointer", fontWeight: 700 }}>♫ Episodes ({episodeItems.length})</button>
            <button type="button" onClick={() => setActivePlaylist("favorites")} style={{ display: "block", width: "100%", textAlign: "left", padding: 11, borderRadius: 9, border: 0, background: activePlaylist === "favorites" ? "#ffc629" : "transparent", color: activePlaylist === "favorites" ? "#10243e" : "#e6edf7", cursor: "pointer", fontWeight: 700 }}>♥ Favorite Podcasts ({favoriteItems.length})</button>
            {hostPlaylists.map((group) => <button key={group.id} type="button" onClick={() => setActivePlaylist(group.id)} style={{ display: "block", width: "100%", textAlign: "left", padding: 11, marginTop: 5, borderRadius: 9, border: 0, background: activePlaylist === group.id ? "#ffc629" : "transparent", color: activePlaylist === group.id ? "#10243e" : "#e6edf7", cursor: "pointer" }}>▤ {group.label} <small>({group.items.length})</small></button>)}
          </aside>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "end", justifyContent: "space-between", gap: 16, marginBottom: 24, flexWrap: "wrap" }}><div><span className="px-eyebrow">MAC&TALK AUDIO</span><h2 style={{ fontSize: 30, marginTop: 6 }}>Discover Podcasts</h2><p style={{ opacity: .7, marginTop: 5 }}>Explore conversations, series and student-created playlists.</p></div><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search podcasts…" aria-label="Search podcasts" className="px-search" style={{ maxWidth: 300, padding: 12, borderRadius: 24 }} /></div>
            {loading ? <div className="px-loading">Loading podcasts…</div> : error ? <div className="px-empty">{error}</div> : discoverGroups.map((group) => {
              const rowItems = group.items.filter((item) => { const q = search.trim().toLowerCase(); return !q || [item.title,item.description,item.topic,item.host_name,group.label].some((v) => String(v || "").toLowerCase().includes(q)); });
              if (!rowItems.length) return null;
              return <section key={group.id} style={{ marginBottom: 30 }}><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 13 }}><div><h3 style={{ fontSize: 19 }}>{group.label}</h3><small style={{ opacity: .65 }}>Playlist by this host · {rowItems.length} podcast{rowItems.length === 1 ? "" : "s"}</small></div></div><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(145px,1fr))", gap: 14 }}>{rowItems.map((item) => <button key={item.key} type="button" onClick={() => { choose(item); setView("library"); }} style={{ textAlign: "left", border: "1px solid #27364b", borderRadius: 13, padding: 10, background: "#111b2a", color: "white", cursor: "pointer", minWidth: 0 }}><span style={{ display: "block", aspectRatio: "1", borderRadius: 9, backgroundColor: item.accent_color || "#253149", backgroundImage: item.cover_image_url ? `url("${item.cover_image_url}")` : undefined, backgroundSize: "cover", backgroundPosition: "center", position: "relative", marginBottom: 10 }}><span style={{ position: "absolute", right: 9, bottom: 9, width: 36, height: 36, display: "grid", placeItems: "center", borderRadius: "50%", background: "#ffc629", color: "#10243e", fontSize: 17 }}>▶</span></span><strong style={{ display: "block", fontSize: 13, lineHeight: 1.35 }}>{item.title}</strong><small style={{ display: "block", opacity: .65, marginTop: 5 }}>{item.topic || "Mac&Talk Podcast"}</small></button>)}</div></section>;
            })}
          </div>
        </section>
      ) : <section className="px-layout" aria-label="Podcast library">
        <div className="px-feature">
          {loading ? <div className="px-loading"><span className="px-spinner"/>Loading podcasts…</div> : error ? <div className="px-empty"><span className="px-empty-icon">!</span><h2>Podcast library needs setup</h2><p>Could not load the podcast tables. Check that the three tables and their public-read policies are available in Supabase.</p><small>{error}</small></div> : !selected ? <div className="px-empty"><span className="px-empty-icon">🎙</span><h2>Your next conversation starts here.</h2><p>No approved and published podcasts are available yet.</p></div> : <>
            <div className="px-cover" style={{ backgroundImage: selected.cover_image_url ? `linear-gradient(180deg, transparent 40%, rgba(8,10,16,.78)), url("${selected.cover_image_url}")` : undefined, backgroundColor: selected.cover_image_url ? (selected.accent_color || "#253149") : "#10243e" }}>
              {!selected.cover_image_url && <div className="px-cover-art" style={{ background: "#10243e", color: "#ffc629" }}><span style={{ color: "#ffc629" }}> M&amp;T </span><b style={{ color: "#ffc629" }}>🎙</b></div>}
              <div className="px-cover-top"><span className="px-pill">{selected.topic || "Mac&Talk Original"}</span><span className="px-live-state">{selected.kind === "episode" ? "AUDIO EPISODE" : isLive ? <><i className="px-pulse"/> LIVE NOW</> : isUpcoming ? "UPCOMING LIVE" : "LIVE AUDIO PODCAST"}</span></div>
              <>
                <button type="button" onClick={() => void toggleAudio()} aria-label={isPlaying ? "Pause podcast" : "Play podcast"} style={{ position: "absolute", zIndex: 5, left: "50%", top: "43%", transform: "translate(-50%,-50%)", width: 76, height: 76, border: 0, borderRadius: "50%", background: "#ffc629", color: "#10243e", fontSize: 30, fontWeight: 900, cursor: "pointer", boxShadow: "0 8px 28px #0009" }}>{isPlaying ? "Ⅱ" : "▶"}</button>
                <div style={{ position: "absolute", zIndex: 6, left: 18, right: 18, bottom: 14, padding: "12px 15px 10px", borderRadius: 13, background: "rgba(8,10,16,.94)", border: "1px solid rgba(255,255,255,.24)", boxShadow: "0 5px 20px #0008", backdropFilter: "blur(10px)" }}>
                  <input
                    id="podcast-progress"
                    className="px-audio-progress"
                    type="range"
                    min={0}
                    max={duration > 0 && Number.isFinite(duration) ? duration : 1}
                    step="0.01"
                    value={Math.min(currentTime, duration > 0 ? duration : 0)}
                    disabled={!Number.isFinite(duration) || duration <= 0}
                    onPointerDown={() => { isSeekingRef.current = true; }}
                    onPointerUp={() => { isSeekingRef.current = false; }}
                    onPointerCancel={() => { isSeekingRef.current = false; }}
                    onInput={(e) => {
                      const audio = audioRef.current;
                      const nextTime = Number(e.currentTarget.value);
                      if (audio && Number.isFinite(nextTime) && Number.isFinite(audio.duration)) {
                        audio.currentTime = Math.max(0, Math.min(nextTime, audio.duration));
                        setCurrentTime(audio.currentTime);
                      }
                    }}
                    onChange={(e) => {
                      const audio = audioRef.current;
                      const nextTime = Number(e.currentTarget.value);
                      if (audio && Number.isFinite(nextTime) && Number.isFinite(audio.duration)) {
                        audio.currentTime = Math.max(0, Math.min(nextTime, audio.duration));
                        setCurrentTime(audio.currentTime);
                      }
                    }}
                    aria-label="Seek through podcast audio"
                    style={{ display: "block", width: "100%", height: 18, margin: "5px 0 9px", cursor: duration > 0 ? "pointer" : "wait", touchAction: "pan-y", "--audio-progress": `${duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0}%` } as React.CSSProperties}
                  />
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, color: "#fff", fontSize: 13, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                    <span>{timeLabel(currentTime)}</span>
                    <span>{duration > 0 && Number.isFinite(duration) ? timeLabel(duration) : "0:00"}</span>
                  </div>
                </div>
                <audio
                  ref={audioRef}
                  src={selected.audio_url || undefined}
                  preload="metadata"
                  onLoadedMetadata={(e) => {
                    const d = e.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0) setDuration(d);
                  }}
                  onDurationChange={(e) => {
                    const d = e.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0) setDuration(d);
                  }}
                  onCanPlay={(e) => {
                    const d = e.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0) setDuration(d);
                  }}
                  onTimeUpdate={(e) => {
                    const t = e.currentTarget.currentTime;
                    if (Number.isFinite(t) && !isSeekingRef.current) setCurrentTime(t);
                    const d = e.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0) setDuration(d);
                  }}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => { setIsPlaying(false); setCurrentTime(Number.isFinite(audioRef.current?.duration) ? Number(audioRef.current?.duration) : currentTime); isSeekingRef.current = false; }}
                  onError={() => setIsPlaying(false)}
                  style={{ display: "none" }}
                />
              </>
              <div className="px-cover-bottom" style={{ position: "absolute", left: 24, right: 24, bottom: 94, zIndex: 2, pointerEvents: "none" }}><span>MAC&amp;TALK · {selected.kind === "episode" ? "PUBLISHED EPISODE" : "PODCAST SERIES"}</span><h2>{selected.title}</h2></div>
            </div>
            <div className="px-feature-body">
              <div className="px-feature-title"><div><span className="px-eyebrow">{selected.kind === "episode" ? "ABOUT THIS EPISODE" : "ABOUT THIS PODCAST"}</span><h2>{selected.title}</h2></div><span className="px-topic-tag">{selected.topic || "General"}</span></div>
              <p className="px-description">{selected.description || "A Mac&Talk conversation bringing students together to share ideas and perspectives."}</p>
              {(selected.host_name || selectedPeople.length > 0) && <div className="px-people">
                {(selectedPeople.length ? selectedPeople : selected.host_name ? [{ id: "legacy-host", name: selected.host_name, role: "Host" as const }] : []).map((person) => <div className="px-person" key={`${person.id}-${person.role}`}><span className="px-avatar">{person.name.slice(0,1).toUpperCase()}</span><div><small>{person.role === "Invited" ? "INVITED PARTICIPANT" : person.role.toUpperCase()}</small><strong>{person.name}</strong></div></div>)}
              </div>}
              {selected.kind === "episode" ? null : <>
                <div className="px-people">
                  <div className="px-person"><span className="px-avatar px-avatar-guest">♧</span><div><small>GUESTS & PARTICIPANTS</small><strong>{selected.participants.length ? selected.participants.join(", ") : "Open conversation"}</strong></div></div>
                  {selected.creator_name && <div className="px-person"><span className="px-avatar px-avatar-creator">✦</span><div><small>CREATED BY</small><strong>{selected.creator_name}</strong></div></div>}
                </div>
                <div className="px-live-panel">
                  <div className="px-live-icon">{isLive ? "●" : "◷"}</div><div className="px-live-copy"><strong>{isLive ? "This podcast is live" : isUpcoming ? "A live session is scheduled" : "Live audio sessions"}</strong><span>{isLive ? "Join the conversation while it is happening." : isUpcoming ? `Scheduled ${live?.scheduled_at ? new Date(live.scheduled_at).toLocaleString() : "soon"}.` : "Check back for the next live conversation."}</span></div>
                  {live?.id && (isLive || isUpcoming) ? <a className="px-join" href={`/live-listen?session=${encodeURIComponent(live.id)}`} target="_blank" rel="noreferrer">{isLive ? "Join Live" : "View Session"} <span>↗</span></a> : <span className="px-not-live">{isLive ? "Join link unavailable" : "Not live"}</span>}
                </div>
              </>}
              <section aria-label="Podcast ratings and comments" style={{ marginTop: 28, paddingTop: 22, borderTop: "1px solid rgba(127,145,170,.25)" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap", marginBottom: 18 }}>
                  <div>
                    <span className="px-eyebrow">COMMUNITY FEEDBACK</span>
                    <h3 style={{ margin: "5px 0", fontSize: 22 }}>Ratings & comments</h3>
                    <div style={{ fontSize: 14, opacity: .78 }}>★ {ratingAverage ? ratingAverage.toFixed(1) : "0.0"} / 5 · {ratingCount} rating{ratingCount === 1 ? "" : "s"}</div>
                  </div>
                  <button type="button" onClick={() => void toggleLike()} aria-pressed={hasLiked} style={{ border: "1px solid rgba(127,145,170,.4)", borderRadius: 999, padding: "11px 17px", background: hasLiked ? "#ffc629" : "transparent", color: hasLiked ? "#10243e" : "inherit", fontWeight: 800, cursor: "pointer" }}>
                    {hasLiked ? "♥ Liked" : "♡ Like"} · {likeCount.toLocaleString()}
                  </button>
                </div>
                <div style={{ marginBottom: 20 }}>
                  <strong style={{ display: "block", marginBottom: 8 }}>Rate this podcast</strong>
                  <div role="group" aria-label="Rate from one to five stars" style={{ display: "flex", gap: 7, alignItems: "center" }}>
                    {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" onClick={() => void saveRating(value)} aria-label={`${value} star${value === 1 ? "" : "s"}`} aria-pressed={myRating === value} style={{ border: 0, background: "transparent", padding: 2, fontSize: 30, color: value <= myRating ? "#ffc629" : "#8a96a8", cursor: "pointer" }}>★</button>)}
                    <span style={{ fontSize: 13, opacity: .7 }}>{myRating ? `Your rating: ${myRating}/5` : feedbackUserId ? "Choose a rating" : "Log in to rate"}</span>
                  </div>
                </div>
                <form onSubmit={submitComment} style={{ display: "grid", gap: 9, marginBottom: 20 }}>
                  <label htmlFor="podcast-comment" style={{ fontWeight: 800 }}>Leave a comment</label>
                  <textarea id="podcast-comment" value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} maxLength={1000} rows={3} placeholder={feedbackUserId ? "Share your thoughts about this podcast…" : "Log in to leave a comment…"} style={{ width: "100%", resize: "vertical", padding: 13, borderRadius: 12, border: "1px solid rgba(127,145,170,.4)", background: "transparent", color: "inherit", font: "inherit" }} />
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                    <small style={{ opacity: .65 }}>{commentDraft.length}/1000 characters</small>
                    <button type="submit" disabled={!commentDraft.trim()} style={{ border: 0, borderRadius: 999, padding: "11px 18px", background: "#ffc629", color: "#10243e", fontWeight: 800, cursor: commentDraft.trim() ? "pointer" : "not-allowed", opacity: commentDraft.trim() ? 1 : .6 }}>Post comment</button>
                  </div>
                </form>
                {feedbackMessage && <p role="status" style={{ fontSize: 13, marginBottom: 12, color: "#d18b24" }}>{feedbackMessage}</p>}
                <div style={{ display: "grid", gap: 12 }}>
                  <strong>Comments ({comments.length})</strong>
                  {feedbackLoading ? <p style={{ opacity: .65 }}>Loading feedback…</p> : comments.length ? comments.map((comment) => <article key={comment.id} style={{ padding: 13, borderRadius: 12, border: "1px solid rgba(127,145,170,.25)" }}><div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 6, flexWrap: "wrap" }}><strong style={{ fontSize: 13 }}>{comment.display_name || "Mac&Talk member"}</strong><time style={{ fontSize: 12, opacity: .6 }}>{new Date(comment.created_at).toLocaleDateString()}</time></div><p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: 0, lineHeight: 1.55 }}>{comment.comment}</p></article>) : <p style={{ opacity: .65 }}>No comments yet. Be the first to share your thoughts.</p>}
                </div>
              </section>
            </div>
          </>}
        </div>
        <aside className="px-sidebar">
          <div className="px-sidebar-head"><div><span className="px-eyebrow">THE LIBRARY</span><h2>Playlists</h2></div><span className="px-total">{hostPlaylists.length}</span></div>
          <div className="px-filters" style={{ display: "grid", gap: 7 }}>
            <button type="button" className={activePlaylist === "all" ? "active" : ""} onClick={() => setActivePlaylist("all")}>♫ All Podcasts</button>
            <button type="button" className={activePlaylist === "episodes" ? "active" : ""} onClick={() => setActivePlaylist("episodes")}>♫ Episodes <span style={{ opacity: .65 }}>({episodeItems.length})</span></button>
            <button type="button" className={activePlaylist === "favorites" ? "active" : ""} onClick={() => setActivePlaylist("favorites")}>♥ Favorite Podcasts <span style={{ opacity: .65 }}>({favoriteItems.length})</span></button>
            {hostPlaylists.map((group) => <button key={group.id} type="button" className={activePlaylist === group.id ? "active" : ""} onClick={() => setActivePlaylist(group.id)}>▤ {group.label} <span style={{ opacity: .65 }}>({group.items.length})</span></button>)}
          </div>
<div className="px-sidebar-head" style={{ marginTop: 18 }}><div><span className="px-eyebrow">BROWSE</span><h2>All Podcasts</h2></div><span className="px-total">{playlistFiltered.length}</span></div>
          <label className="px-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, topic, host…" aria-label="Search podcasts"/><kbd>⌘ K</kbd></label>
          <div className="px-filters" aria-label="Filter by topic">{topics.map((value) => <button key={value} type="button" className={topic === value ? "active" : ""} onClick={() => setTopic(value)}>{value === "all" ? "All topics" : value}</button>)}</div>
          <div className="px-list">{playlistFiltered.map((item) => <button type="button" key={item.key} onClick={() => choose(item)} className={`px-list-item ${selected?.key === item.key ? "selected" : ""}`}>
            <span className="px-list-cover" style={{ backgroundImage: item.cover_image_url ? `url("${item.cover_image_url}")` : undefined, backgroundColor: item.cover_image_url ? (item.accent_color || "#253149") : "#10243e" }}>{!item.cover_image_url && <b style={{ color: "#ffc629" }}>🎙</b>}</span>
            <span className="px-list-info"><small>{item.topic || "MAC&TALK PODCAST"}</small><strong>{item.title}</strong><span>{item.host_name ? `Hosted by ${item.host_name}` : item.kind === "episode" ? "Published audio episode" : "Mac&Talk community"}</span></span>
            <span className="px-list-arrow">{selected?.key === item.key ? "●" : "↗"}</span>
          </button>)}{!loading && !error && playlistFiltered.length === 0 && <div className="px-list-empty">No podcasts match your search.</div>}</div>
          <div className="px-sidebar-foot"><span>✦</span><p><strong>Every voice has a story.</strong><br/>Discover a new point of view.</p></div>
        </aside>
      </section>}
      <footer className="px-footer"><span>© {new Date().getFullYear()} Mac&amp;Talk</span><span>OUR VOICES, BETTER IDEAS.</span><a href="/">Back to homepage ↑</a></footer>
    </main>
  );
}
