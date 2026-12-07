// @refresh reset
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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

interface IncomingSignal {
  id: string;
  from: string;
  to: string;
  type: "offer" | "answer" | "ice";
  renegotiate?: boolean;
  payload: unknown;
}

interface IncomingEvent {
  id: string;
  from: string;
  senderName: string;
  eventType: "reaction" | "caption";
  value: string;
}

interface QueuedIceSignal {
  to: string;
  type: "ice";
  payload: RTCIceCandidateInit;
}

interface PeerMeta {
  name: string;
  isPresenting: boolean;
  micOn: boolean;
  camOn: boolean;
  handRaised: boolean;
  isHost: boolean;
}

interface PeerStore {
  peerId: string;
  localStream: MediaStream | null;
  screenStream: MediaStream | null;
  isPresenting: boolean;
  micOn: boolean;
  camOn: boolean;
  handRaised: boolean;
  pcs: Map<string, RTCPeerConnection>;
  pcCreatedAt: Map<string, number>;
  remoteStreams: Map<string, MediaStream>;
  pendingIce: Map<string, RTCIceCandidateInit[]>;
  peerMeta: Map<string, PeerMeta>;
  outboundIceQueue: QueuedIceSignal[];
  iceFlushTimer: ReturnType<typeof setTimeout> | null;
  seenEventIds: Set<string>;
  pollInFlight: boolean;
  recorder: MediaRecorder | null;
  recordChunks: Blob[];
  recordStream: MediaStream | null;
  speechRec: { stop: () => void } | null;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun.cloudflare.com:3478" },
    ...(process.env.NEXT_PUBLIC_TURN_URL
      ? [
          {
            urls: process.env.NEXT_PUBLIC_TURN_URL,
            username: process.env.NEXT_PUBLIC_TURN_USERNAME || "",
            credential: process.env.NEXT_PUBLIC_TURN_PASSWORD || "",
          },
        ]
      : []),
  ],
  iceCandidatePoolSize: 4,
};

function createPeerStore(): PeerStore {
  const peerId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return {
    peerId,
    localStream: null,
    screenStream: null,
    isPresenting: false,
    micOn: true,
    camOn: true,
    handRaised: false,
    pcs: new Map(),
    pcCreatedAt: new Map(),
    remoteStreams: new Map(),
    pendingIce: new Map(),
    peerMeta: new Map(),
    outboundIceQueue: [],
    iceFlushTimer: null,
    seenEventIds: new Set(),
    pollInFlight: false,
    recorder: null,
    recordChunks: [],
    recordStream: null,
    speechRec: null,
  };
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
  const [store] = useState<PeerStore>(createPeerStore);

  const [localCameraStream, setLocalCameraStream] = useState<MediaStream | null>(null);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);
  const [remotePeers, setRemotePeers] = useState<RemotePeer[]>([]);
  const [messages, setMessages] = useState<MeetingMessage[]>([]);
  const [micOn, setMicOn] = useState(initialMicOn);
  const [camOn, setCamOn] = useState(initialCamOn);
  const [handRaised, setHandRaised] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [mediaReady, setMediaReady] = useState(false);
  const [isHost, setIsHost] = useState(false);
  const [accessDenied, setAccessDenied] = useState<MeetAccessDeniedState | null>(null);

  // Meet Extras States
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

  const sendSignal = useCallback(
    async (
      to: string,
      type: "offer" | "answer" | "ice",
      payload: unknown,
      renegotiate = false
    ): Promise<boolean> => {
      try {
        const res = await fetch(`/api/meetings/${encodeURIComponent(normalizedCode)}/signal`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "signal",
            peerId: store.peerId,
            to,
            type,
            renegotiate,
            payload,
          }),
        });
        return res.ok;
      } catch {
        return false;
      }
    },
    [normalizedCode, store]
  );

  const pushHeartbeatNow = useCallback(async () => {
    try {
      await fetch(`/api/meetings/${encodeURIComponent(normalizedCode)}/signal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "heartbeat",
          peerId: store.peerId,
          name: displayName,
          isPresenting: store.isPresenting,
          micOn: store.micOn,
          camOn: store.camOn,
          handRaised: store.handRaised,
        }),
      });
    } catch {
      // Ignore transient network errors
    }
  }, [normalizedCode, displayName, store]);

  const queueIceCandidate = useCallback(
    (to: string, candidate: RTCIceCandidateInit) => {
      store.outboundIceQueue.push({ to, type: "ice", payload: candidate });
      if (store.iceFlushTimer) return;

      store.iceFlushTimer = setTimeout(async () => {
        store.iceFlushTimer = null;
        if (store.outboundIceQueue.length === 0) return;
        const batch = store.outboundIceQueue.splice(0, store.outboundIceQueue.length);

        try {
          await fetch(`/api/meetings/${encodeURIComponent(normalizedCode)}/signal`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "signal",
              peerId: store.peerId,
              signals: batch,
            }),
          });
        } catch {
          // Ignore
        }
      }, 100);
    },
    [normalizedCode, store]
  );

  const syncRemotePeersState = useCallback(() => {
  const list: RemotePeer[] = [];
  store.peerMeta.forEach((meta, rId) => {
    const pc = store.pcs.get(rId);
    const existing = store.remoteStreams.get(rId) ?? null;
    list.push({
      peerId: rId,
      name: meta.name || "Participant",
      isPresenting: Boolean(meta.isPresenting),
      micOn: meta.micOn,
      camOn: meta.camOn,
      handRaised: Boolean(meta.handRaised),
      isHost: Boolean(meta.isHost),
      stream: existing,
      connectionState: pc ? pc.connectionState : "connecting",
      trackCount: existing ? existing.getTracks().length : 0,
    });
  });
  setRemotePeers(list);
}, [store]);

  const closePeer = useCallback(
    (remoteId: string) => {
      const pc = store.pcs.get(remoteId);
      if (pc) {
        pc.ontrack = null;
        pc.onicecandidate = null;
        pc.onconnectionstatechange = null;
        pc.oniceconnectionstatechange = null;
        pc.close();
        store.pcs.delete(remoteId);
      }
      store.pcCreatedAt.delete(remoteId);
      store.remoteStreams.delete(remoteId);
      store.pendingIce.delete(remoteId);
      syncRemotePeersState();
    },
    [store, syncRemotePeersState]
  );

  const createBasePeerConnection = useCallback(
    (remoteId: string, meta?: Partial<PeerMeta>, forceNew = false): RTCPeerConnection => {
      const prev = store.peerMeta.get(remoteId);
      store.peerMeta.set(remoteId, {
        name: meta?.name || prev?.name || "Participant",
        isPresenting: meta?.isPresenting ?? prev?.isPresenting ?? false,
        micOn: meta?.micOn ?? prev?.micOn ?? true,
        camOn: meta?.camOn ?? prev?.camOn ?? false,
        handRaised: meta?.handRaised ?? prev?.handRaised ?? false,
        isHost: meta?.isHost ?? prev?.isHost ?? false,
      });

      const existing = store.pcs.get(remoteId);
      if (existing && !forceNew && existing.connectionState !== "closed" && existing.connectionState !== "failed") {
        return existing;
      }

      if (existing) {
        existing.ontrack = null;
        existing.onicecandidate = null;
        existing.onconnectionstatechange = null;
        existing.oniceconnectionstatechange = null;
        existing.close();
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      const remoteMedia = new MediaStream();
      store.remoteStreams.set(remoteId, remoteMedia);
      // store.pendingIce.delete(remoteId);
      store.pcCreatedAt.set(remoteId, Date.now());

      const publishFreshRemoteStream = () => {
        const liveTracks = remoteMedia
          .getTracks()
          .filter((t) => t.readyState !== "ended");
        // Always assign a fresh MediaStream instance so React <video>/<audio> effects re-run & play
        store.remoteStreams.set(remoteId, new MediaStream(liveTracks));
        syncRemotePeersState();
      };

      pc.ontrack = (event) => {
        const incomingTracks =
          event.streams && event.streams[0]
            ? event.streams[0].getTracks()
            : [event.track];

        incomingTracks.forEach((track) => {
          if (!remoteMedia.getTracks().some((t) => t.id === track.id)) {
            remoteMedia.addTrack(track);
          }
          track.onunmute = publishFreshRemoteStream;
          track.onended = publishFreshRemoteStream;
        });

        publishFreshRemoteStream();
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          queueIceCandidate(remoteId, event.candidate.toJSON());
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === "failed") {
          pc.restartIce();
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          closePeer(remoteId);
        } else {
          syncRemotePeersState();
        }
      };

      store.pcs.set(remoteId, pc);
      syncRemotePeersState();
      return pc;
    },
    [store, closePeer, queueIceCandidate, syncRemotePeersState]
  );

  const attachTracksForOfferer = useCallback(
    (pc: RTCPeerConnection) => {
      const camStream = store.localStream;
      const activeScreenTrack = store.screenStream?.getVideoTracks()[0];
      const audioTrack = camStream?.getAudioTracks()[0];
      const videoTrack = activeScreenTrack || camStream?.getVideoTracks()[0];

      if (audioTrack && camStream) {
        pc.addTrack(audioTrack, camStream);
      } else {
        pc.addTransceiver("audio", { direction: "recvonly" });
      }

      if (videoTrack) {
        const ownerStream = activeScreenTrack ? store.screenStream! : camStream!;
        pc.addTrack(videoTrack, ownerStream);
      } else {
        pc.addTransceiver("video", { direction: "recvonly" });
      }
    },
    [store]
  );

  const attachTracksForAnswerer = useCallback(
    async (pc: RTCPeerConnection) => {
      const camStream = store.localStream;
      const activeScreenTrack = store.screenStream?.getVideoTracks()[0];
      const audioTrack = camStream?.getAudioTracks()[0];
      const videoTrack = activeScreenTrack || camStream?.getVideoTracks()[0];

      for (const transceiver of pc.getTransceivers()) {
        const kind = transceiver.receiver.track?.kind;

        if (kind === "audio") {
          if (audioTrack) {
            if (transceiver.sender.track !== audioTrack) {
              await transceiver.sender.replaceTrack(audioTrack);
            }
            if (camStream && typeof transceiver.sender.setStreams === "function") {
              transceiver.sender.setStreams(camStream);
            }
            transceiver.direction = "sendrecv";
          } else {
            transceiver.direction = "recvonly";
          }
        } else if (kind === "video") {
          if (videoTrack) {
            const ownerStream = activeScreenTrack ? store.screenStream! : camStream!;
            if (transceiver.sender.track !== videoTrack) {
              await transceiver.sender.replaceTrack(videoTrack);
            }
            if (ownerStream && typeof transceiver.sender.setStreams === "function") {
              transceiver.sender.setStreams(ownerStream);
            }
            transceiver.direction = "sendrecv";
          } else {
            transceiver.direction = "recvonly";
          }
        }
      }
    },
    [store]
  );

  const refreshDeviceList = useCallback(async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      setAudioDevices(devices.filter((d) => d.kind === "audioinput"));
      setVideoDevices(devices.filter((d) => d.kind === "videoinput"));
    } catch {
      // Ignore
    }
  }, []);

  // 1. Capture local media respecting lobby choices
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setMediaReady(false);
    setMediaError("");
    setAccessDenied(null);

    async function initMedia() {
      const audioConstraints: MediaTrackConstraints | boolean = initialAudioDeviceId
        ? {
            deviceId: { exact: initialAudioDeviceId },
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          }
        : { echoCancellation: true, noiseSuppression: true, autoGainControl: true };

      const videoConstraints: MediaTrackConstraints | boolean = initialVideoDeviceId
        ? { deviceId: { exact: initialVideoDeviceId } }
        : true;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: audioConstraints,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.getAudioTracks().forEach((t) => {
          t.enabled = initialMicOn;
        });
        stream.getVideoTracks().forEach((t) => {
          t.enabled = initialCamOn;
        });
        store.localStream = stream;
        store.micOn = initialMicOn;
        store.camOn = initialCamOn;
        setLocalCameraStream(stream);
        setMicOn(initialMicOn);
        setCamOn(initialCamOn);
        void refreshDeviceList();
      } catch {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: audioConstraints,
          });
          if (!active) {
            audioOnly.getTracks().forEach((t) => t.stop());
            return;
          }
          audioOnly.getAudioTracks().forEach((t) => {
            t.enabled = initialMicOn;
          });
          store.localStream = audioOnly;
          store.micOn = initialMicOn;
          store.camOn = false;
          setLocalCameraStream(audioOnly);
          setMicOn(initialMicOn);
          setCamOn(false);
          setMediaError("Camera busy or unavailable — joined with audio only.");
          void refreshDeviceList();
        } catch {
          store.micOn = false;
          store.camOn = false;
          setMicOn(false);
          setCamOn(false);
          setMediaError("Mic/camera unavailable — joined in listen-only mode.");
        }
      } finally {
        if (active) setMediaReady(true);
      }
    }

    void initMedia();

    return () => {
      active = false;
      store.isPresenting = false;
      store.handRaised = false;
      store.pollInFlight = false;
      store.speechRec?.stop();
      store.speechRec = null;
      if (store.recorder && store.recorder.state !== "inactive") {
        store.recorder.stop();
      }
      store.recordStream?.getTracks().forEach((t) => t.stop());
      if (store.iceFlushTimer) {
        clearTimeout(store.iceFlushTimer);
        store.iceFlushTimer = null;
      }
      store.outboundIceQueue = [];
      store.localStream?.getTracks().forEach((t) => t.stop());
      store.localStream = null;
      store.screenStream?.getTracks().forEach((t) => t.stop());
      store.screenStream = null;
      setLocalCameraStream(null);
      setLocalScreenStream(null);
      setScreenSharing(false);
      setHandRaised(false);
      setCaptionsEnabled(false);
      setIsRecording(false);

      store.pcs.forEach((pc) => pc.close());
      store.pcs.clear();
      store.pcCreatedAt.clear();
      store.remoteStreams.clear();
      store.pendingIce.clear();
      store.peerMeta.clear();
      setRemotePeers([]);
    };
  }, [
    enabled,
    store,
    initialMicOn,
    initialCamOn,
    initialAudioDeviceId,
    initialVideoDeviceId,
    refreshDeviceList,
  ]);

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

  // 2. Heartbeat, Signaling, Reactions, Captions & Polls Loop
  useEffect(() => {
    if (!enabled || !mediaReady) return;
    const myId = store.peerId;
    let cancelled = false;

    const flushIce = async (remoteId: string, pc: RTCPeerConnection) => {
      const queued = store.pendingIce.get(remoteId) ?? [];
      store.pendingIce.delete(remoteId);
      for (const cand of queued) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch {
          // Ignore stale candidates
        }
      }
    };

    const poll = async () => {
      if (cancelled || store.pollInFlight) return;
      store.pollInFlight = true;

      try {
        const res = await fetch(`/api/meetings/${encodeURIComponent(normalizedCode)}/signal`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "heartbeat",
            peerId: myId,
            name: displayName,
            isPresenting: store.isPresenting,
            micOn: store.micOn,
            camOn: store.camOn,
            handRaised: store.handRaised,
          }),
        });

        if (cancelled) return;

        // Enforce Public / Protected room access gate
        if (res.status === 401 || res.status === 403 || res.status === 404) {
          const errData = await res.json().catch(() => ({}));
          setAccessDenied({
            status: res.status as 401 | 403 | 404,
            reason: errData.reason || (res.status === 404 ? "not_found" : "auth_required"),
            meetingTitle: errData.meetingTitle,
            currentEmail: errData.currentEmail,
          });
          return;
        }

        if (!res.ok) return;

        const data = await res.json();
        if (typeof data.isHost === "boolean") setIsHost(data.isHost);
        if (Array.isArray(data.messages)) setMessages(data.messages);
        if (Array.isArray(data.polls)) setPolls(data.polls);

        // Process ephemeral room events (reactions & live captions)
        const events: IncomingEvent[] = data.events ?? [];
        for (const ev of events) {
          if (store.seenEventIds.has(ev.id)) continue;
          store.seenEventIds.add(ev.id);
          if (ev.eventType === "reaction") {
            spawnReactionLocally(ev.id, ev.senderName, ev.value);
          } else if (ev.eventType === "caption") {
            pushCaptionLocally(ev.id, ev.senderName, ev.value);
          }
        }

        const activeList: {
          peerId: string;
          name: string;
          isPresenting?: boolean;
          micOn?: boolean;
          camOn?: boolean;
          handRaised?: boolean;
          isHost?: boolean;
        }[] = data.participants ?? [];
        const activeIds = new Set(activeList.map((p) => p.peerId));

        // Remove disconnected peers who left
        Array.from(store.peerMeta.keys()).forEach((existingId) => {
          if (!activeIds.has(existingId)) {
            store.peerMeta.delete(existingId);
            closePeer(existingId);
            metaChanged = true;
          }
        });

        let metaChanged = false;
        const now = Date.now();

        for (const p of activeList) {
          if (p.peerId === myId) continue;
          const prev = store.peerMeta.get(p.peerId);
          const nextMeta: PeerMeta = {
            name: p.name || "Participant",
            isPresenting: Boolean(p.isPresenting),
            micOn: p.micOn !== false,
            camOn: Boolean(p.camOn),
            handRaised: Boolean(p.handRaised),
            isHost: Boolean(p.isHost),
          };

          if (
            !prev ||
            prev.name !== nextMeta.name ||
            prev.isPresenting !== nextMeta.isPresenting ||
            prev.micOn !== nextMeta.micOn ||
            prev.camOn !== nextMeta.camOn ||
            prev.handRaised !== nextMeta.handRaised ||
            prev.isHost !== nextMeta.isHost
          ) {
            store.peerMeta.set(p.peerId, nextMeta);
            metaChanged = true;
          }

          // Deterministic Offerer (myId < p.peerId) + 9-second stalled handshake watchdog
          if (myId < p.peerId) {
            const existingPc = store.pcs.get(p.peerId);
            const createdAt = store.pcCreatedAt.get(p.peerId) ?? 0;
            const isStalled =
              existingPc &&
              existingPc.connectionState !== "connected" &&
              now - createdAt > 9_000;

            if (!existingPc || isStalled) {
              const pc = createBasePeerConnection(p.peerId, nextMeta, Boolean(isStalled));
              attachTracksForOfferer(pc);
              try {
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                const sent = await sendSignal(p.peerId, "offer", offer, false);
                if (!sent) closePeer(p.peerId);
              } catch {
                closePeer(p.peerId);
              }
            }
          }
        }
        if (metaChanged) syncRemotePeersState();

        // Process WebRTC signals in strict arrival order
        const incoming: IncomingSignal[] = data.signals ?? [];
        for (const sig of incoming) {
          const meta = store.peerMeta.get(sig.from);

          if (sig.type === "offer") {
            // If this is a fresh connection offer (not mid-call renegotiation), reset any stale PC first
            const forceReset = !sig.renegotiate;
            const pc = createBasePeerConnection(sig.from, meta, forceReset);
            try {
              await pc.setRemoteDescription(
                new RTCSessionDescription(sig.payload as RTCSessionDescriptionInit)
              );
              await attachTracksForAnswerer(pc);
              await flushIce(sig.from, pc);
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              await sendSignal(sig.from, "answer", answer, Boolean(sig.renegotiate));
            } catch {
              closePeer(sig.from);
            }
          } else if (sig.type === "answer") {
            const pc = store.pcs.get(sig.from);
            if (pc && pc.signalingState === "have-local-offer") {
              try {
                await pc.setRemoteDescription(
                  new RTCSessionDescription(sig.payload as RTCSessionDescriptionInit)
                );
                await flushIce(sig.from, pc);
              } catch {
                closePeer(sig.from);
              }
            }
          } else if (sig.type === "ice") {
            const pc = store.pcs.get(sig.from);
            const cand = sig.payload as RTCIceCandidateInit;
            if (pc && pc.remoteDescription && pc.remoteDescription.type) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(cand));
              } catch {
                // Ignore stale ICE
              }
            } else {
              const queue = store.pendingIce.get(sig.from) ?? [];
              queue.push(cand);
              store.pendingIce.set(sig.from, queue);
            }
          }
        }
      } catch {
        // Ignore transient network errors
      } finally {
        store.pollInFlight = false;
      }
    };

    void poll();
    const interval = setInterval(() => void poll(), 1100);

    const notifyLeave = () => {
      const payload = JSON.stringify({ action: "leave", peerId: myId });
      if (navigator.sendBeacon) {
        navigator.sendBeacon(
          `/api/meetings/${encodeURIComponent(normalizedCode)}/signal`,
          new Blob([payload], { type: "application/json" })
        );
      }
    };
    window.addEventListener("beforeunload", notifyLeave);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("beforeunload", notifyLeave);
      notifyLeave();
    };
  }, [
    enabled,
    mediaReady,
    normalizedCode,
    displayName,
    store,
    closePeer,
    createBasePeerConnection,
    attachTracksForOfferer,
    attachTracksForAnswerer,
    sendSignal,
    syncRemotePeersState,
    spawnReactionLocally,
    pushCaptionLocally,
  ]);

  // 3. Active Speaker Audio Level Detector (re-runs whenever remote tracks arrive)
  const remoteTrackSignature = useMemo(
    () => remotePeers.map((p) => `${p.peerId}:${p.trackCount}`).join("|"),
    [remotePeers]
  );

  useEffect(() => {
    if (!enabled || !mediaReady) return;
    let ctx: AudioContext | null = null;
    const analysers = new Map<string, { analyser: AnalyserNode; data: Uint8Array<ArrayBuffer> }>();

    const registerStream = (id: string, stream: MediaStream | null) => {
      if (!ctx || !stream || stream.getAudioTracks().length === 0) return;
      try {
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        analysers.set(id, { analyser, data: new Uint8Array(analyser.frequencyBinCount) });
      } catch {
        // Ignore unsupported audio tracks
      }
    };

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AudioCtx();
      registerStream("self", store.localStream);
      remotePeers.forEach((p) => registerStream(p.peerId, p.stream));
    } catch {
      return;
    }

    const timer = setInterval(() => {
      const loud: string[] = [];
      analysers.forEach(({ analyser, data }, id) => {
        if (id === "self" && !store.micOn) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        if (sum / data.length > 18) loud.push(id);
      });
      setSpeakingPeers((prev) =>
        prev.length === loud.length && prev.every((v, i) => v === loud[i]) ? prev : loud
      );
    }, 260);

    return () => {
      clearInterval(timer);
      ctx?.close().catch(() => {});
    };
  }, [enabled, mediaReady, localCameraStream, remoteTrackSignature, store]);

  // 4. Recording Duration Counter
  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }
    const t = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isRecording]);

  const toggleMic = useCallback(() => {
    const next = !micOn;
    store.micOn = next;
    setMicOn(next);
    store.localStream?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    void pushHeartbeatNow();
  }, [micOn, store, pushHeartbeatNow]);

  const toggleCam = useCallback(() => {
    const next = !camOn;
    store.camOn = next;
    setCamOn(next);
    store.localStream?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    void pushHeartbeatNow();
  }, [camOn, store, pushHeartbeatNow]);

  const toggleHand = useCallback(() => {
    const next = !handRaised;
    store.handRaised = next;
    setHandRaised(next);
    void pushHeartbeatNow();
  }, [handRaised, store, pushHeartbeatNow]);

  const sendReaction = useCallback(
    async (emoji: string) => {
      try {
        const res = await fetch(`/api/meetings/${encodeURIComponent(normalizedCode)}/signal`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "event",
            peerId: store.peerId,
            senderName: displayName,
            eventType: "reaction",
            value: emoji,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const evId = data.event?.id || crypto.randomUUID();
          store.seenEventIds.add(evId);
          spawnReactionLocally(evId, displayName, emoji);
        }
      } catch {
        // Ignore
      }
    },
    [normalizedCode, displayName, store, spawnReactionLocally]
  );

  // Live Captions via Web Speech API synced to all peers
  const toggleCaptions = useCallback(() => {
    if (captionsEnabled) {
      store.speechRec?.stop();
      store.speechRec = null;
      setCaptionsEnabled(false);
      return;
    }

    const SpeechRec =
      (
        window as unknown as {
          SpeechRecognition?: new () => unknown;
          webkitSpeechRecognition?: new () => unknown;
        }
      ).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      setMediaError("Live captions require Chrome or Edge speech recognition.");
      return;
    }

    const rec = new SpeechRec() as {
      continuous: boolean;
      interimResults: boolean;
      lang: string;
      onresult: (ev: {
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = "en-US";
    rec.onresult = (ev) => {
      const last = ev.results[ev.results.length - 1];
      const text = last?.[0]?.transcript?.trim();
      if (last?.isFinal && text) {
        void fetch(`/api/meetings/${encodeURIComponent(normalizedCode)}/signal`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "event",
            peerId: store.peerId,
            senderName: displayName,
            eventType: "caption",
            value: text,
          }),
        })
          .then((r) => r.json())
          .then((data) => {
            const id = data.event?.id || crypto.randomUUID();
            store.seenEventIds.add(id);
            pushCaptionLocally(id, displayName, text);
          })
          .catch(() => {});
      }
    };
    rec.onend = () => {
      if (store.speechRec === rec) {
        try {
          rec.start();
        } catch {
          setCaptionsEnabled(false);
        }
      }
    };

    try {
      rec.start();
      store.speechRec = rec;
      setCaptionsEnabled(true);
    } catch {
      setCaptionsEnabled(false);
    }
  }, [captionsEnabled, normalizedCode, displayName, store, pushCaptionLocally]);

  const replaceOutboundVideoTrack = useCallback(
    async (newTrack: MediaStreamTrack | null, ownerStream: MediaStream | null) => {
      for (const [remoteId, pc] of store.pcs.entries()) {
        const videoTransceiver = pc
          .getTransceivers()
          .find(
            (t) => t.receiver.track?.kind === "video" || t.sender.track?.kind === "video"
          );

        if (videoTransceiver) {
          const needsRenegotiation =
            Boolean(newTrack) &&
            videoTransceiver.direction !== "sendrecv" &&
            videoTransceiver.direction !== "sendonly";

          await videoTransceiver.sender.replaceTrack(newTrack).catch(() => {});
          if (ownerStream && typeof videoTransceiver.sender.setStreams === "function") {
            videoTransceiver.sender.setStreams(ownerStream);
          }

          if (needsRenegotiation) {
            videoTransceiver.direction = "sendrecv";
            try {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              await sendSignal(remoteId, "offer", offer, true);
            } catch {
              // Ignore
            }
          }
        }
      }
    },
    [store, sendSignal]
  );

  const switchDevice = useCallback(
    async (kind: "audio" | "video", deviceId: string) => {
      try {
        const newMedia = await navigator.mediaDevices.getUserMedia(
          kind === "audio"
            ? { audio: { deviceId: { exact: deviceId }, echoCancellation: true } }
            : { video: { deviceId: { exact: deviceId } } }
        );

        const newTrack =
          kind === "audio" ? newMedia.getAudioTracks()[0] : newMedia.getVideoTracks()[0];
        if (!newTrack) return;

        const current = store.localStream ?? new MediaStream();
        if (kind === "audio") {
          newTrack.enabled = store.micOn;
          current.getAudioTracks().forEach((old) => {
            old.stop();
            current.removeTrack(old);
          });
          current.addTrack(newTrack);
          setSelectedAudioId(deviceId);

          store.pcs.forEach((pc) => {
            const sender = pc.getSenders().find((s) => s.track?.kind === "audio");
            sender?.replaceTrack(newTrack).catch(() => {});
          });
        } else {
          newTrack.enabled = store.camOn;
          current.getVideoTracks().forEach((old) => {
            old.stop();
            current.removeTrack(old);
          });
          current.addTrack(newTrack);
          setSelectedVideoId(deviceId);

          if (!store.isPresenting) {
            await replaceOutboundVideoTrack(newTrack, current);
          }
        }

        store.localStream = current;
        setLocalCameraStream(new MediaStream(current.getTracks()));
      } catch {
        setMediaError(`Could not switch ${kind} device.`);
      }
    },
    [store, replaceOutboundVideoTrack]
  );

  const stopScreenShare = useCallback(async () => {
    store.screenStream?.getTracks().forEach((t) => t.stop());
    store.screenStream = null;
    store.isPresenting = false;
    setLocalScreenStream(null);
    setScreenSharing(false);

    const camTrack = store.localStream?.getVideoTracks()[0] ?? null;
    await replaceOutboundVideoTrack(camTrack, store.localStream);
    void pushHeartbeatNow();
  }, [store, replaceOutboundVideoTrack, pushHeartbeatNow]);

  const toggleScreenShare = useCallback(async () => {
  if (screenSharing) {
    await stopScreenShare();
    return;
  }

  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getDisplayMedia !== "function"
  ) {
    setMediaError("Screen sharing isn't supported in mobile browsers. Use a desktop browser to present.");
    return;
  }

  try {
    const screen = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: false,
    });
    const screenTrack = screen.getVideoTracks()[0];
    store.screenStream = screen;
    store.isPresenting = true;
    setLocalScreenStream(screen);
    setScreenSharing(true);

    await replaceOutboundVideoTrack(screenTrack, screen);
    void pushHeartbeatNow();

    screenTrack.onended = () => {
      void stopScreenShare();
    };
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    if (name !== "NotAllowedError" && name !== "AbortError") {
      setMediaError("Screen sharing is not supported on this device or browser.");
    }
  }
}, [screenSharing, store, replaceOutboundVideoTrack, pushHeartbeatNow, stopScreenShare]);

  const toggleRecording = useCallback(async () => {
    if (isRecording && store.recorder) {
      store.recorder.stop();
      setIsRecording(false);
      return;
    }

    try {
      const capture = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });

      const combinedTracks: MediaStreamTrack[] = [...capture.getVideoTracks()];
      const audioTracks = [
        ...capture.getAudioTracks(),
        ...(store.localStream?.getAudioTracks() ?? []),
      ];
      if (audioTracks.length > 0) combinedTracks.push(audioTracks[0]);

      const mixedStream = new MediaStream(combinedTracks);
      store.recordStream = capture;
      store.recordChunks = [];

      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";
      const rec = new MediaRecorder(mixedStream, { mimeType: mime });

      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) store.recordChunks.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(store.recordChunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `worksuite-meet-${normalizedCode}-${Date.now()}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        capture.getTracks().forEach((t) => t.stop());
        store.recordStream = null;
        store.recorder = null;
        setIsRecording(false);
      };

      capture.getVideoTracks()[0].onended = () => {
        if (rec.state !== "inactive") rec.stop();
      };

      rec.start(1000);
      store.recorder = rec;
      setIsRecording(true);
    } catch {
      // User cancelled
    }
  }, [isRecording, normalizedCode, store]);

  const createPoll = useCallback(
    async (question: string, options: string[]) => {
      const res = await fetch(`/api/meetings/${encodeURIComponent(normalizedCode)}/signal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "poll_create",
          peerId: store.peerId,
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
    [normalizedCode, displayName, store]
  );

  const votePoll = useCallback(
    async (pollId: string, optionId: string) => {
      setPolls((prev) =>
        prev.map((poll) =>
          poll.id !== pollId
            ? poll
            : {
                ...poll,
                options: poll.options.map((opt) => ({
                  ...opt,
                  voters:
                    opt.id === optionId
                      ? Array.from(new Set([...opt.voters, store.peerId]))
                      : opt.voters.filter((v) => v !== store.peerId),
                })),
              }
        )
      );

      await fetch(`/api/meetings/${encodeURIComponent(normalizedCode)}/signal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "poll_vote",
          peerId: store.peerId,
          pollId,
          optionId,
        }),
      });
    },
    [normalizedCode, store]
  );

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
        if (data.meeting?.messages) setMessages(data.meeting.messages);
      }
    },
    [normalizedCode, displayName]
  );

  const leaveRoom = useCallback(async () => {
    store.isPresenting = false;
    store.handRaised = false;
    store.speechRec?.stop();
    store.speechRec = null;
    if (store.recorder && store.recorder.state !== "inactive") {
      store.recorder.stop();
    }
    if (store.iceFlushTimer) {
      clearTimeout(store.iceFlushTimer);
      store.iceFlushTimer = null;
    }
    try {
      await fetch(`/api/meetings/${encodeURIComponent(normalizedCode)}/signal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "leave", peerId: store.peerId }),
      });
    } catch {
      // Ignore
    }
    store.localStream?.getTracks().forEach((t) => t.stop());
    store.screenStream?.getTracks().forEach((t) => t.stop());
    store.pcs.forEach((pc) => pc.close());
    store.pcs.clear();
    store.pcCreatedAt.clear();
  }, [normalizedCode, store]);

  return {
    myPeerId: store.peerId,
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
