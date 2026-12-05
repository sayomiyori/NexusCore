"use client";

import { useEffect, useRef } from "react";

type TrailPoint = {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  vx: number;
  vy: number;
  size: number;
  kind: "ribbon" | "spark";
  hue: "cyan" | "orchid";
};

const INTERACTIVE_SELECTOR =
  "button, a, input, select, textarea, label, [role='button']";

export default function CursorTrail({ enabled }: { enabled: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(pointer: coarse)").matches
    ) {
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const points: TrailPoint[] = [];
    let pointerX = -100;
    let pointerY = -100;
    let pointerVisible = false;
    let hoveringInteractive = false;
    let rafId = 0;
    let lastTime = performance.now();
    let sparkTick = 0;

    const schedule = () => {
      if (!rafId && !document.hidden) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const draw = (now: number) => {
      rafId = 0;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = points.length - 1; i >= 0; i -= 1) {
        const p = points[i];
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.age >= p.maxAge) {
          points.splice(i, 1);
        }
      }

      // Tapered cyber-cyan Gothic filament trail
      const ribbon = points.filter((p) => p.kind === "ribbon");
      if (ribbon.length > 1) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let i = 1; i < ribbon.length; i += 1) {
          const prev = ribbon[i - 1];
          const curr = ribbon[i];
          const life = Math.max(0, 1 - curr.age / curr.maxAge);
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.strokeStyle =
            curr.hue === "orchid"
              ? `rgba(217, 140, 179, ${(life * 0.42).toFixed(3)})`
              : `rgba(41, 199, 217, ${(life * 0.55).toFixed(3)})`;
          ctx.lineWidth = Math.max(
            0.75,
            life * (hoveringInteractive ? 3.2 : 2.2),
          );
          ctx.stroke();
        }
      }

      // Fine gothic diamond sparks
      for (const p of points) {
        if (p.kind !== "spark") continue;
        const life = Math.max(0, 1 - p.age / p.maxAge);
        const radius = p.size * (0.4 + life * 0.6);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle =
          p.hue === "orchid"
            ? `rgba(242, 194, 218, ${(life * 0.72).toFixed(3)})`
            : `rgba(93, 226, 240, ${(life * 0.78).toFixed(3)})`;
        ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
        ctx.restore();
      }

      // Precision cyber-gothic crosshair reticle around active pointer
      if (pointerVisible) {
        const ringRadius = hoveringInteractive ? 15 : 10;
        ctx.beginPath();
        ctx.arc(pointerX, pointerY, ringRadius, 0, Math.PI * 2);
        ctx.strokeStyle = hoveringInteractive
          ? "rgba(217, 140, 179, 0.75)"
          : "rgba(93, 226, 240, 0.52)";
        ctx.lineWidth = hoveringInteractive ? 1.4 : 1;
        ctx.stroke();

        // Corner blueprint ticks
        const tick = hoveringInteractive ? 5 : 3.5;
        ctx.strokeStyle = "rgba(155, 166, 184, 0.65)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pointerX - ringRadius - tick, pointerY);
        ctx.lineTo(pointerX - ringRadius + 1, pointerY);
        ctx.moveTo(pointerX + ringRadius - 1, pointerY);
        ctx.lineTo(pointerX + ringRadius + tick, pointerY);
        ctx.moveTo(pointerX, pointerY - ringRadius - tick);
        ctx.lineTo(pointerX, pointerY - ringRadius + 1);
        ctx.moveTo(pointerX, pointerY + ringRadius - 1);
        ctx.lineTo(pointerX, pointerY + ringRadius + tick);
        ctx.stroke();
      }

      if (points.length > 0) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      pointerVisible = true;
      const target = event.target as Element | null;
      hoveringInteractive = Boolean(target?.closest(INTERACTIVE_SELECTOR));

      points.push({
        x: pointerX,
        y: pointerY,
        age: 0,
        maxAge: 0.34,
        vx: 0,
        vy: 0,
        size: 2,
        kind: "ribbon",
        hue: hoveringInteractive ? "orchid" : "cyan",
      });

      sparkTick += 1;
      if (sparkTick % 3 === 0) {
        const angle = (sparkTick * 1.618) % (Math.PI * 2);
        const speed = 14 + (sparkTick % 5) * 6;
        points.push({
          x: pointerX,
          y: pointerY,
          age: 0,
          maxAge: 0.45,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 8,
          size: hoveringInteractive ? 2.4 : 1.7,
          kind: "spark",
          hue: sparkTick % 6 === 0 ? "orchid" : "cyan",
        });
      }

      if (points.length > 90) {
        points.splice(0, points.length - 90);
      }
      schedule();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      for (let i = 0; i < 8; i += 1) {
        const angle = (Math.PI * 2 * i) / 8;
        points.push({
          x: event.clientX,
          y: event.clientY,
          age: 0,
          maxAge: 0.52,
          vx: Math.cos(angle) * 46,
          vy: Math.sin(angle) * 46,
          size: 2.3,
          kind: "spark",
          hue: i % 2 === 0 ? "cyan" : "orchid",
        });
      }
      schedule();
    };

    const onPointerLeave = () => {
      pointerVisible = false;
      schedule();
    };

    const onVisibility = () => {
      if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && points.length > 0) {
        schedule();
      }
    };

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("mouseleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      ctx.clearRect(0, 0, width, height);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <div aria-hidden="true">
      <canvas ref={canvasRef} className="cursor-trail-canvas" />
    </div>
  );
}
