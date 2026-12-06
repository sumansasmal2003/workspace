"use client";

import React, { useEffect, useRef, useState } from "react";
import { MicOff, Volume2 } from "lucide-react";
import { RemotePeer as RemotePeerState } from "@/hooks/useWebRTCMeeting";

export function RemoteMediaTile({ peer }: { peer: RemotePeerState }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);

  const hasLiveVideo = Boolean(
    peer.stream &&
      peer.stream
        .getVideoTracks()
        .some((t: MediaStreamTrack) => t.readyState === "live" && t.enabled) &&
      (peer.camOn || peer.screenOn)
  );

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !peer.stream) return;

    if (el.srcObject !== peer.stream) {
      el.srcObject = peer.stream;
    }

    el.play()
      .then(() => setAudioBlocked(false))
      .catch(() => setAudioBlocked(true));
  }, [peer.stream, peer.camOn, peer.micOn, peer.screenOn]);

  const unlockAudio = () => {
    videoRef.current
      ?.play()
      .then(() => setAudioBlocked(false))
      .catch(() => {});
  };

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
      {/* Keep video element mounted even when camera is off so remote audio ALWAYS plays */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className={`h-full w-full object-cover ${hasLiveVideo ? "block" : "opacity-0 absolute"}`}
      />

      {!hasLiveVideo && (
        <div className="flex flex-col items-center gap-2">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-xl font-bold uppercase text-white">
            {peer.name[0] || "G"}
          </div>
          <span className="text-xs font-medium text-slate-300">{peer.name}</span>
        </div>
      )}

      {/* Autoplay Unlock Fallback */}
      {audioBlocked && (
        <button
          type="button"
          onClick={unlockAudio}
          className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1 text-[11px] font-semibold text-slate-950 shadow-lg cursor-pointer"
        >
          <Volume2 className="h-3.5 w-3.5" /> Tap to unmute audio
        </button>
      )}

      {/* Name & Mic Status Badge */}
      <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-lg bg-slate-950/75 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
        <span>{peer.name}</span>
        {peer.isHost && (
          <span className="rounded bg-blue-600/80 px-1.5 py-0.5 text-[10px]">Host</span>
        )}
        {!peer.micOn && <MicOff className="h-3.5 w-3.5 text-rose-400" />}
      </div>
    </div>
  );
}
