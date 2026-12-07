"use client";

import React, { useEffect, useRef, useState } from "react";
import { Hand, MicOff, MonitorUp, Pin, Volume2 } from "lucide-react";
import { RemotePeer } from "@/hooks/useWebRTCMeeting";

interface RemoteMediaTileProps {
  peer: RemotePeer;
  isPinned?: boolean;
  onTogglePin?: () => void;
  compact?: boolean;
}

export function RemoteMediaTile({
  peer,
  isPinned = false,
  onTogglePin,
  compact = false,
}: RemoteMediaTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [trackTick, setTrackTick] = useState(0);

  // Re-evaluate whenever a remote track is added, unmuted, or ended
  useEffect(() => {
    const stream = peer.stream;
    if (!stream) return;

    const bump = () => setTrackTick((n) => n + 1);
    stream.addEventListener("addtrack", bump);
    stream.addEventListener("removetrack", bump);
    stream.getTracks().forEach((t) => {
      t.addEventListener("unmute", bump);
      t.addEventListener("mute", bump);
      t.addEventListener("ended", bump);
    });

    return () => {
      stream.removeEventListener("addtrack", bump);
      stream.removeEventListener("removetrack", bump);
      stream.getTracks().forEach((t) => {
        t.removeEventListener("unmute", bump);
        t.removeEventListener("mute", bump);
        t.removeEventListener("ended", bump);
      });
    };
  }, [peer.stream]);

  const isPresenting = Boolean(peer.isPresenting || peer.screenOn);
  const hasLiveVideo = Boolean(
    peer.stream &&
      peer.stream
        .getVideoTracks()
        .some((t: MediaStreamTrack) => t.readyState === "live" && t.enabled && !t.muted) &&
      (peer.camOn || isPresenting)
  );

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !peer.stream) return;

    if (el.srcObject !== peer.stream) {
      el.srcObject = peer.stream;
    }

    const playPromise = el.play();
    if (playPromise) {
      playPromise
        .then(() => setAudioBlocked(false))
        .catch(() => setAudioBlocked(true));
    }
  }, [peer.stream, peer.camOn, peer.micOn, isPresenting, trackTick]);

  const unlockAudio = () => {
    videoRef.current
      ?.play()
      .then(() => setAudioBlocked(false))
      .catch(() => {});
  };

  return (
    <div
      className={`group relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-[#202124] transition-all ${
        isPinned
          ? "ring-2 ring-blue-500"
          : "ring-1 ring-white/10"
      }`}
    >
      {/* Keep video mounted so remote audio plays even when camera is off */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className={`h-full w-full ${
          isPresenting ? "object-contain bg-black" : "object-cover"
        } ${hasLiveVideo ? "opacity-100" : "opacity-0 absolute pointer-events-none"}`}
      />

      {!hasLiveVideo && (
        <div className="flex flex-col items-center gap-2.5 px-3 text-center">
          <div
            className={`flex items-center justify-center rounded-full bg-blue-600 font-semibold uppercase text-white shadow-md ${
              compact ? "h-12 w-12 text-base" : "h-16 w-16 sm:h-20 sm:w-20 text-xl sm:text-2xl"
            }`}
          >
            {(peer.name || "G")[0]}
          </div>
          {!compact && (
            <span className="max-w-[160px] truncate text-xs font-medium text-slate-300">
              {peer.name}
            </span>
          )}
        </div>
      )}

      {/* Top-Left: Autoplay Unlock or Hand Raised */}
      <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
        {audioBlocked && (
          <button
            type="button"
            onClick={unlockAudio}
            className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-semibold text-slate-950 shadow-lg cursor-pointer"
          >
            <Volume2 className="h-3.5 w-3.5" /> Tap for audio
          </button>
        )}
        {peer.handRaised && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/95 px-2.5 py-1 text-[11px] font-semibold text-slate-950 shadow">
            <Hand className="h-3 w-3" /> Raised
          </span>
        )}
      </div>

      {/* Top-Right: Pin Tile Button */}
      {onTogglePin && (
        <button
          type="button"
          onClick={onTogglePin}
          title={isPinned ? "Unpin" : "Pin to main stage"}
          className={`absolute right-2.5 top-2.5 rounded-full bg-black/55 p-1.5 text-white backdrop-blur-xs transition-opacity cursor-pointer ${
            isPinned ? "opacity-100 bg-blue-600" : "opacity-0 group-hover:opacity-100 sm:opacity-0"
          }`}
        >
          <Pin className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Bottom-Left: Google Meet Name Pill */}
      <div className="absolute bottom-2.5 left-2.5 flex max-w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-lg bg-black/60 px-2.5 py-1 text-[11px] sm:text-xs font-medium text-white backdrop-blur-xs">
        {isPresenting && <MonitorUp className="h-3.5 w-3.5 shrink-0 text-blue-400" />}
        <span className="truncate">{peer.name}</span>
        {peer.isHost && (
          <span className="shrink-0 rounded bg-blue-600/90 px-1.5 py-0.2 text-[9px] font-semibold">
            Host
          </span>
        )}
        {!peer.micOn && <MicOff className="h-3.5 w-3.5 shrink-0 text-rose-400" />}
      </div>
    </div>
  );
}
