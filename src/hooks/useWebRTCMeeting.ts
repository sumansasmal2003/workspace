"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DataPacket_Kind,
  Participant,
  RemoteParticipant,
  RemoteTrack,
  Room,
  RoomEvent,
  Track,
  VideoPresets,
} from "livekit-client";
import { MeetingMessage } from "@/types/workspace";

export interface RemotePeer {
  peerId: string;
  name: string;
  stream: MediaStream | null;
  connectionState: RTCPeerConnectionState;
  trackCount: number;
  isPresenting: boolean;
  micOn: boolean;
  camOn: boolean;
  handRaised: boolean;
  isHost?: boolean;
  screenOn?: boolean;
}

export interface FloatingReaction {
  id: string;
  senderName: string;
  emoji: string;
  leftPct: number;
}

export interface LiveCaptionItem {
  id: string;
  senderName: string;
  text: string;
}

export interface PollOption {
  id: string;
  text: string;
  voters: string[];
}

export interface MeetingPoll {
  id: string;
  question: string;
  createdBy: string;
  options: PollOption[];
}

export interface MeetAccessDeniedState {
  status: 401 | 403 | 404;
  reason: "auth_required" | "email_not_invited" | "not_found";
  meetingTitle?: string;
  currentEmail?: string;
}

function parseMeta(raw?: string): { isHost?: boolean; handRaised?: boolean } {
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function useWebRTCMeeting({
  code,
  displayName,
  enabled,
  initialMicOn = true,
  initialCamOn = true,
  initialAudioDeviceId = "",
  initialVideoDeviceId = "",
}: {
  code: string;
  displayName: string;
  enabled: boolean;
  initialMicOn?: boolean;
  initialCamOn?: boolean;
  initialAudioDeviceId?: string;
  initialVideoDeviceId?: string;
}) {
  const normalizedCode = code.trim().toLowerCase();
  const roomRef = useRef<Room | null>(null);
  const myIdRef = useRef<string>("");
  const speechRecRef = useRef<{ stop: () => void } | null>(null);

  const [localCameraStream, setLocalCameraStream] = useState<MediaStream | null>(null);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);
  const [remotePeers, setRemotePeers] = useState<RemotePeer[]>([]);
  const [messages, setMessages] = useState<MeetingMessage[]>([]);
  const [micOn, setMicOn] = useState(initialMicOn);
  const [camOn, setCamOn] = useState(initialCamOn);
  const [handRaised, setHandRaised] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [isHost, setIsHost] = useState(false);
  const [accessDenied, setAccessDenied] = useState<MeetAccessDeniedState | null>(null);

  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [captionsEnabled, setCaptionsEnabled] = useState(false);
  const [captions, setCaptions] = useState<LiveCaptionItem[]>([]);
  const [polls, setPolls] = useState<MeetingPoll[]>([]);
  const [speakingPeers, setSpeakingPeers] = useState<string[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedAudioId, setSelectedAudioId] = useState(initialAudioDeviceId);
  const [selectedVideoId, setSelectedVideoId] = useState(initialVideoDeviceId);

  const spawnReactionLocally = useCallback((id: string, senderName: string, emoji: string) => {
    const leftPct = 14 + Math.floor(Math.random() * 72);
    setReactions((prev) => [...prev.slice(-14), { id, senderName, emoji, leftPct }]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 3400);
  }, []);

  const pushCaptionLocally = useCallback((id: string, senderName: string, text: string) => {
    setCaptions((prev) => [...prev.slice(-2), { id, senderName, text }]);
    setTimeout(() => {
      setCaptions((prev) => prev.filter((c) => c.id !== id));
    }, 7000);
  }, []);

  const syncLocalStreams = useCallback((room: Room) => {
    const camPub = room.localParticipant.getTrackPublication(Track.Source.Camera);
    const screenPub = room.localParticipant.getTrackPublication(Track.Source.ScreenShare);
    const camTrack = camPub?.track?.mediaStreamTrack;
    const screenTrack = screenPub?.track?.mediaStreamTrack;

    setLocalCameraStream(camTrack ? new MediaStream([camTrack]) : null);
    setLocalScreenStream(screenTrack ? new MediaStream([screenTrack]) : null);
    setScreenSharing(Boolean(screenTrack && !screenPub?.isMuted));
    setCamOn(room.localParticipant.isCameraEnabled);
    setMicOn(room.localParticipant.isMicrophoneEnabled);
  }, []);

  const syncRemotePeers = useCallback((room: Room) => {
    const list: RemotePeer[] = [];
    room.remoteParticipants.forEach((p: RemoteParticipant) => {
      const meta = parseMeta(p.metadata);
      const screenPub = p.getTrackPublication(Track.Source.ScreenShare);
      const camPub = p.getTrackPublication(Track.Source.Camera);
      const isPresenting = Boolean(screenPub?.track && !screenPub.isMuted);
      const activeVideoTrack = isPresenting
        ? screenPub?.track?.mediaStreamTrack
        : camPub?.track?.mediaStreamTrack;

      const tracks: MediaStreamTrack[] = [];
      if (activeVideoTrack) tracks.push(activeVideoTrack);

      list.push({
        peerId: p.identity,
        name: p.name || "Participant",
        stream: tracks.length > 0 ? new MediaStream(tracks) : null,
        connectionState: "connected",
        trackCount: tracks.length,
        isPresenting,
        screenOn: isPresenting,
        micOn: p.isMicrophoneEnabled,
        camOn: p.isCameraEnabled,
        handRaised: Boolean(meta.handRaised),
        isHost: Boolean(meta.isHost),
      });
    });
    setRemotePeers(list);
  }, []);

  // 1. Connect to LiveKit Room
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setAccessDenied(null);
    setMediaError("");

    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
      videoCaptureDefaults: {
        resolution: VideoPresets.h540.resolution,
        deviceId: initialVideoDeviceId || undefined,
      },
      audioCaptureDefaults: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        deviceId: initialAudioDeviceId || undefined,
      },
    });
    roomRef.current = room;

    const refresh = () => {
      if (cancelled) return;
      syncLocalStreams(room);
      syncRemotePeers(room);
    };

    room
      .on(RoomEvent.ParticipantConnected, refresh)
      .on(RoomEvent.ParticipantDisconnected, refresh)
      .on(RoomEvent.TrackPublished, refresh)
      .on(RoomEvent.TrackUnpublished, refresh)
      .on(RoomEvent.TrackMuted, refresh)
      .on(RoomEvent.TrackUnmuted, refresh)
      .on(RoomEvent.ParticipantMetadataChanged, refresh)
      .on(RoomEvent.LocalTrackPublished, refresh)
      .on(RoomEvent.LocalTrackUnpublished, refresh)
      .on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
        if (track.kind === Track.Kind.Audio) {
          const el = track.attach();
          el.style.display = "none";
          document.body.appendChild(el);
        }
        refresh();
      })
      .on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => {
        if (track.kind === Track.Kind.Audio) {
          track.detach().forEach((el) => el.remove());
        }
        refresh();
      })
      .on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
        const ids = speakers.map((s) =>
          s.identity === room.localParticipant.identity ? "self" : s.identity
        );
        setSpeakingPeers(ids);
      })
      .on(RoomEvent.DataReceived, (payload: Uint8Array) => {
        try {
          const msg = JSON.parse(new TextDecoder().decode(payload));
          if (msg.type === "reaction") {
            spawnReactionLocally(msg.id, msg.senderName, msg.value);
          } else if (msg.type === "caption") {
            pushCaptionLocally(msg.id, msg.senderName, msg.value);
          } else if (msg.type === "chat" && msg.message) {
            setMessages((prev) =>
              prev.some((m) => m.id === msg.message.id) ? prev : [...prev, msg.message]
            );
          }
        } catch {
          // Ignore malformed data packets
        }
      });

    async function connect() {
      const res = await fetch(`/api/meetings/${encodeURIComponent(normalizedCode)}/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: displayName }),
      });

      if (cancelled) return;

      if (res.status === 401 || res.status === 403 || res.status === 404) {
        const err = await res.json().catch(() => ({}));
        setAccessDenied({
          status: res.status as 401 | 403 | 404,
          reason: err.reason || (res.status === 404 ? "not_found" : "auth_required"),
          meetingTitle: err.meetingTitle,
          currentEmail: err.currentEmail,
        });
        return;
      }

      if (!res.ok) {
        setMediaError("Could not connect to meeting server.");
        return;
      }

      const { token, url, identity, isHost: hostFlag } = await res.json();
      myIdRef.current = identity;
      setIsHost(Boolean(hostFlag));

      await room.connect(url, token);
      if (cancelled) {
        await room.disconnect();
        return;
      }

      try {
        await room.localParticipant.setMicrophoneEnabled(initialMicOn);
        await room.localParticipant.setCameraEnabled(initialCamOn);
      } catch {
        setMediaError("Mic or camera unavailable — joined in listen-only mode.");
      }

      refresh();

      const devices = await Room.getLocalDevices();
      setAudioDevices(devices.filter((d) => d.kind === "audioinput"));
      setVideoDevices(devices.filter((d) => d.kind === "videoinput"));
    }

    void connect();

    return () => {
      cancelled = true;
      speechRecRef.current?.stop();
      room.remoteParticipants.forEach((p) => {
        p.audioTrackPublications.forEach((pub) => {
          pub.track?.detach().forEach((el) => el.remove());
        });
      });
      void room.disconnect();
      roomRef.current = null;
      setRemotePeers([]);
      setLocalCameraStream(null);
      setLocalScreenStream(null);
    };
  }, [
    enabled,
    normalizedCode,
    displayName,
    initialMicOn,
    initialCamOn,
    initialAudioDeviceId,
    initialVideoDeviceId,
    syncLocalStreams,
    syncRemotePeers,
    spawnReactionLocally,
    pushCaptionLocally,
  ]);

  const toggleMic = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !micOn;
    await room.localParticipant.setMicrophoneEnabled(next);
    setMicOn(next);
  }, [micOn]);

  const toggleCam = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !camOn;
    await room.localParticipant.setCameraEnabled(next);
    syncLocalStreams(room);
  }, [camOn, syncLocalStreams]);

  const toggleHand = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !handRaised;
    setHandRaised(next);
    const prevMeta = parseMeta(room.localParticipant.metadata);
    await room.localParticipant.setMetadata(
      JSON.stringify({ ...prevMeta, handRaised: next })
    );
  }, [handRaised]);

  const sendReaction = useCallback(
    async (emoji: string) => {
      const room = roomRef.current;
      const id = crypto.randomUUID();
      spawnReactionLocally(id, displayName, emoji);
      if (!room) return;
      const bytes = new TextEncoder().encode(
        JSON.stringify({ type: "reaction", id, senderName: displayName, value: emoji })
      );
      await room.localParticipant.publishData(bytes, { reliable: false });
    },
    [displayName, spawnReactionLocally]
  );

  const toggleCaptions = useCallback(() => {
    if (captionsEnabled) {
      speechRecRef.current?.stop();
      speechRecRef.current = null;
      setCaptionsEnabled(false);
      return;
    }
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setMediaError("Live captions require Chrome or Edge.");
      return;
    }
    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = "en-US";
    rec.onresult = (ev: any) => {
      const last = ev.results[ev.results.length - 1];
      const text = last?.[0]?.transcript?.trim();
      if (last?.isFinal && text) {
        const id = crypto.randomUUID();
        pushCaptionLocally(id, displayName, text);
        const bytes = new TextEncoder().encode(
          JSON.stringify({ type: "caption", id, senderName: displayName, value: text })
        );
        void roomRef.current?.localParticipant.publishData(bytes, { reliable: false });
      }
    };
    rec.start();
    speechRecRef.current = rec;
    setCaptionsEnabled(true);
  }, [captionsEnabled, displayName, pushCaptionLocally]);

  const stopScreenShare = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    await room.localParticipant.setScreenShareEnabled(false);
    syncLocalStreams(room);
  }, [syncLocalStreams]);

  const toggleScreenShare = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    if (screenSharing) {
      await stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaError("Screen sharing isn't supported in mobile browsers.");
      return;
    }
    try {
      await room.localParticipant.setScreenShareEnabled(true);
      syncLocalStreams(room);
    } catch {
      // User cancelled picker
    }
  }, [screenSharing, stopScreenShare, syncLocalStreams]);

  const switchDevice = useCallback(async (kind: "audio" | "video", deviceId: string) => {
    const room = roomRef.current;
    if (!room) return;
    await room.switchActiveDevice(kind === "audio" ? "audioinput" : "videoinput", deviceId);
    if (kind === "audio") setSelectedAudioId(deviceId);
    else setSelectedVideoId(deviceId);
  }, []);

  const sendChatMessage = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const res = await fetch(`/api/meetings/${encodeURIComponent(normalizedCode)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: { sender: displayName, text: clean } }),
      });
      if (res.ok) {
        const data = await res.json();
        const msgs: MeetingMessage[] = data.meeting?.messages ?? [];
        setMessages(msgs);
        const latest = msgs[msgs.length - 1];
        if (latest && roomRef.current) {
          const bytes = new TextEncoder().encode(
            JSON.stringify({ type: "chat", message: latest })
          );
          await roomRef.current.localParticipant.publishData(bytes, { reliable: true });
        }
      }
    },
    [normalizedCode, displayName]
  );

  const createPoll = useCallback(
    async (question: string, options: string[]) => {
      const res = await fetch(`/api/meetings/${encodeURIComponent(normalizedCode)}/signal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "poll_create",
          peerId: myIdRef.current || "host",
          senderName: displayName,
          question,
          options,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.poll) setPolls((prev) => [data.poll, ...prev]);
      }
    },
    [normalizedCode, displayName]
  );

  const votePoll = useCallback(
    async (pollId: string, optionId: string) => {
      const pid = myIdRef.current || "guest";
      await fetch(`/api/meetings/${encodeURIComponent(normalizedCode)}/signal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "poll_vote", peerId: pid, pollId, optionId }),
      });
    },
    [normalizedCode]
  );

  const toggleRecording = useCallback(async () => {
    setIsRecording((r) => !r);
  }, []);

  const leaveRoom = useCallback(async () => {
    speechRecRef.current?.stop();
    await roomRef.current?.disconnect();
  }, []);

  return {
    myPeerId: myIdRef.current,
    isHost,
    accessDenied,
    localCameraStream,
    localScreenStream,
    localVideoStream: screenSharing ? localScreenStream : localCameraStream,
    remotePeers,
    messages,
    micOn,
    camOn,
    handRaised,
    screenSharing,
    mediaError,
    reactions,
    captionsEnabled,
    captions,
    polls,
    speakingPeers,
    isRecording,
    recordingSeconds,
    audioDevices,
    videoDevices,
    selectedAudioId,
    selectedVideoId,
    toggleMic,
    toggleCam,
    toggleHand,
    sendReaction,
    toggleCaptions,
    toggleScreenShare,
    stopScreenShare,
    toggleRecording,
    switchDevice,
    createPoll,
    votePoll,
    sendChatMessage,
    leaveRoom,
  };
}
