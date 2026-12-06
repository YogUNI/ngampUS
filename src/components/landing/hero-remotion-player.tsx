"use client";

import React, { useEffect, useRef, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { PosterFallback } from "@/remotion/components/PosterFallback";
import { HeroStory } from "@/remotion/compositions/HeroStory";
import { TIMING } from "@/remotion/timing";
import type { PlayerRef } from "@remotion/player";
import { useIsMounted } from "@/lib/use-is-mounted";

const RemotionPlayer = dynamic(
  () => import("@remotion/player").then((mod) => mod.Player),
  {
    ssr: false,
    loading: () => <PosterFallback />,
  }
);

function subscribeReducedMotion(callback: () => void) {
  const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

export function HeroRemotionPlayer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<PlayerRef>(null);
  const mounted = useIsMounted();
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );

  // Pause when offscreen, resume loop when in viewport to conserve GPU & battery
  // Synchronized with splash screen 'ngampus:reveal' event
  useEffect(() => {
    if (!mounted || prefersReducedMotion || !containerRef.current) return;

    const handleReveal = () => {
      if (playerRef.current) {
        try {
          playerRef.current.seekTo(0);
          playerRef.current.play();
        } catch (e) {}
      }
    };

    window.addEventListener("ngampus:reveal", handleReveal);

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!playerRef.current) return;

        if (entry.isIntersecting) {
          // Play only if splash has revealed or already marked ready
          if (document.body.classList.contains("ready")) {
            playerRef.current.play();
          }
        } else {
          playerRef.current.pause();
        }
      },
      { threshold: 0.12 }
    );

    observer.observe(containerRef.current);
    return () => {
      window.removeEventListener("ngampus:reveal", handleReveal);
      observer.disconnect();
    };
  }, [mounted, prefersReducedMotion]);

  if (!mounted) {
    return <PosterFallback />;
  }

  if (prefersReducedMotion) {
    return (
      <div className="relative w-full max-w-[400px] sm:max-w-[440px] lg:max-w-[470px] xl:max-w-[500px] mx-auto lg:ml-auto lg:mr-0">
        <PosterFallback />
        <div className="mt-2 text-center font-mono text-xs text-white/40">
          Animasi dinonaktifkan (Mode Reduced Motion)
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="group relative w-full max-w-[400px] sm:max-w-[440px] lg:max-w-[470px] xl:max-w-[500px] mx-auto lg:ml-auto lg:mr-0 overflow-hidden rounded-2xl lg:rounded-b-none bg-transparent transition-all duration-300"
    >
      <div className="relative w-full aspect-[4/5] overflow-hidden pointer-events-none">
        <RemotionPlayer
          ref={playerRef}
          component={HeroStory}
          durationInFrames={TIMING.TOTAL_FRAMES}
          compositionWidth={TIMING.WIDTH_4_5}
          compositionHeight={TIMING.HEIGHT_4_5}
          fps={TIMING.FPS}
          style={{
            width: "100%",
            height: "100%",
          }}
          controls={false}
          autoPlay
          loop
          renderPoster={() => <PosterFallback />}
          showPosterWhenBuffering
        />
      </div>
    </div>
  );
}
