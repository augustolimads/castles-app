"use client";

import { Compass } from "lucide-react";
import Image from "next/image";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

/**
 * Barra dourada de progresso de leitura no topo da página + selo giratório
 * reagindo em tempo real ao scroll (60fps via ref, sem re-renders).
 */
export function ScrollProgressBar() {
  const barRef = useRef<HTMLDivElement>(null);
  const sealRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const progress =
        docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;

      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${progress})`;
      }
      if (sealRef.current && !reduced) {
        sealRef.current.style.transform = `rotate(${scrollTop * 0.35}deg)`;
      }
      if (badgeRef.current) {
        badgeRef.current.style.opacity = scrollTop > 120 ? "1" : "0";
        badgeRef.current.style.transform =
          scrollTop > 120 ? "translateY(0)" : "translateY(-8px)";
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-transparent"
      >
        <div
          ref={barRef}
          style={{ transform: "scaleX(0)" }}
          className="h-full w-full origin-left bg-gradient-to-r from-amber-500 via-amber-400 to-orange-400 shadow-[0_0_12px_rgba(245,158,11,0.75)] will-change-transform"
        />
      </div>

      {/* Bússola dourada giratória que acompanha o scroll no canto superior direito */}
      <div
        ref={badgeRef}
        aria-hidden="true"
        style={{ opacity: 0, transform: "translateY(-8px)" }}
        className="pointer-events-none fixed right-4 top-4 z-40 hidden sm:flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-card/85 backdrop-blur-md px-2.5 py-1.5 shadow-md transition-[opacity,transform] duration-300"
      >
        <div
          ref={sealRef}
          className="flex h-5 w-5 items-center justify-center text-amber-600 dark:text-amber-400 will-change-transform"
        >
          <Compass className="h-4 w-4" />
        </div>
        <span className="text-[10px] font-semibold tracking-wider uppercase text-muted-foreground">
          Explorar
        </span>
      </div>
    </>
  );
}

const EMBERS = [
  { left: "10%", bottom: "8%", size: 4, duration: "6.2s", delay: "0s" },
  { left: "22%", bottom: "14%", size: 3, duration: "7.5s", delay: "1.1s" },
  { left: "34%", bottom: "6%", size: 5, duration: "5.8s", delay: "2.3s" },
  { left: "48%", bottom: "12%", size: 3, duration: "8.1s", delay: "0.7s" },
  { left: "61%", bottom: "10%", size: 4, duration: "6.6s", delay: "1.9s" },
  { left: "74%", bottom: "16%", size: 3, duration: "7.2s", delay: "3.1s" },
  { left: "86%", bottom: "8%", size: 4, duration: "5.9s", delay: "0.4s" },
  { left: "92%", bottom: "18%", size: 3, duration: "6.9s", delay: "2.7s" },
] as const;

/**
 * Fundo do Hero com parallax suave vinculado ao scroll + brasas douradas flutuantes.
 */
export function HeroParallaxBackdrop({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const imgWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let rafId = 0;

    const update = () => {
      rafId = 0;
      if (!imgWrapRef.current) return;
      const clamped = Math.min(520, Math.max(0, window.scrollY));
      const offsetY = clamped * 0.16;
      imgWrapRef.current.style.transform = `translate3d(0, ${offsetY}px, 0) scale(1.1)`;
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <>
      <div
        ref={imgWrapRef}
        aria-hidden="true"
        style={{ transform: "translate3d(0, 0, 0) scale(1.1)" }}
        className="pointer-events-none absolute inset-0 will-change-transform"
      >
        <Image
          src={src}
          alt={alt}
          fill
          priority
          sizes="(max-width: 1280px) 100vw, 1152px"
          className="object-cover object-center"
        />
      </div>

      {/* Brasas/partículas douradas sutis flutuando no hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
      >
        {EMBERS.map((ember) => (
          <span
            key={`${ember.left}-${ember.delay}`}
            className="animate-ember absolute rounded-full bg-amber-300/90 shadow-[0_0_8px_rgba(251,191,36,0.9)]"
            style={
              {
                left: ember.left,
                bottom: ember.bottom,
                width: `${ember.size}px`,
                height: `${ember.size}px`,
                "--ember-duration": ember.duration,
                "--ember-delay": ember.delay,
              } as CSSProperties
            }
          />
        ))}
      </div>
    </>
  );
}

/**
 * Reveal suave disparado por scroll (IntersectionObserver), com stagger opcional
 * e compatibilidade total com SSR e prefers-reduced-motion.
 */
export function ScrollReveal({
  children,
  className,
  delayMs = 0,
  variant = "up",
}: {
  children: ReactNode;
  className?: string;
  delayMs?: number;
  variant?: "up" | "scale";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"idle" | "hidden" | "visible">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setState("visible");
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) {
      setState("visible");
      return;
    }

    setState("hidden");

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setState("visible");
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -36px 0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isHidden = state === "hidden";

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: state === "visible" ? `${delayMs}ms` : "0ms",
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className={cn(
        "transition-[opacity,transform] duration-700 will-change-[opacity,transform]",
        isHidden &&
          (variant === "scale"
            ? "opacity-0 translate-y-4 scale-[0.97]"
            : "opacity-0 translate-y-6"),
        !isHidden && "opacity-100 translate-y-0 scale-100",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Separador ornamental cujo losango central gira suavemente conforme o scroll.
 */
export function ScrollOrnamentDivider() {
  const containerRef = useRef<HTMLDivElement>(null);
  const diamondRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    let rafId = 0;

    const update = () => {
      rafId = 0;
      if (!containerRef.current || !diamondRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const ratio = 1 - rect.top / Math.max(1, window.innerHeight);
      const deg = 45 + ratio * 180;
      diamondRef.current.style.transform = `rotate(${deg}deg)`;
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="flex items-center justify-center gap-3 py-1"
    >
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-500/35 to-amber-500/45" />
      <div
        ref={diamondRef}
        style={{ transform: "rotate(45deg)" }}
        className="h-2.5 w-2.5 rounded-[2px] border border-amber-500/70 bg-amber-500/20 shadow-[0_0_8px_rgba(245,158,11,0.35)] will-change-transform"
      />
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-amber-500/35 to-amber-500/45" />
    </div>
  );
}
