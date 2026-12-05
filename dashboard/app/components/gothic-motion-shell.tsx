"use client";

import { MotionConfig } from "framer-motion";
import Lenis from "lenis";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import CursorTrail from "./cursor-trail.tsx";

type GothicEffectsContextValue = {
  cursorEnabled: boolean;
  setCursorEnabled: (next: boolean) => void;
  smoothScrollEnabled: boolean;
  setSmoothScrollEnabled: (next: boolean) => void;
  consoleOpen: boolean;
  setConsoleOpen: (next: boolean) => void;
  reducedMotion: boolean;
};

const GothicEffectsContext = createContext<GothicEffectsContextValue>({
  cursorEnabled: true,
  setCursorEnabled: () => undefined,
  smoothScrollEnabled: true,
  setSmoothScrollEnabled: () => undefined,
  consoleOpen: false,
  setConsoleOpen: () => undefined,
  reducedMotion: false,
});

export function useGothicEffects() {
  return useContext(GothicEffectsContext);
}

export default function GothicMotionShell({
  nonce,
  children,
}: {
  nonce?: string;
  children: React.ReactNode;
}) {
  const [cursorEnabled, setCursorEnabled] = useState(true);
  const [smoothScrollEnabled, setSmoothScrollEnabled] = useState(true);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  // Lenis smooth scroll lifecycle — automatically respects prefers-reduced-motion.
  useEffect(() => {
    if (!smoothScrollEnabled || reducedMotion) return;
    const lenis = new Lenis({
      lerp: 0.1,
      duration: 1.15,
      smoothWheel: true,
      autoRaf: false,
    });
    let rafId = 0;
    const frame = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(frame);
    };
    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [smoothScrollEnabled, reducedMotion]);

  // Global keyboard shortcut (Ctrl+K / Cmd+K) for the Gothic System Console window.
  const toggleConsole = useCallback((event: KeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      setConsoleOpen((current) => !current);
    }
  }, []);

  useEffect(() => {
    window.addEventListener("keydown", toggleConsole);
    return () => window.removeEventListener("keydown", toggleConsole);
  }, [toggleConsole]);

  const value = useMemo(
    () => ({
      cursorEnabled: cursorEnabled && !reducedMotion,
      setCursorEnabled,
      smoothScrollEnabled: smoothScrollEnabled && !reducedMotion,
      setSmoothScrollEnabled,
      consoleOpen,
      setConsoleOpen,
      reducedMotion,
    }),
    [cursorEnabled, smoothScrollEnabled, consoleOpen, reducedMotion],
  );

  return (
    <MotionConfig nonce={nonce} reducedMotion="user">
      <GothicEffectsContext.Provider value={value}>
        <div className="gothic-atmosphere" aria-hidden="true" />
        <CursorTrail enabled={cursorEnabled && !reducedMotion} />
        {children}
      </GothicEffectsContext.Provider>
    </MotionConfig>
  );
}
