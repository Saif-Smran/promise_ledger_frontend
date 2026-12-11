"use client";

import * as React from "react";
import { Lottie } from "lottie-react";
import { useReducedMotion } from "framer-motion";
import { cn } from "./cn";

export type LottieAnimationName =
  | "ai-extract"
  | "seal-approve"
  | "realtime-chat"
  | "auth-welcome";

export interface LottiePlayerProps {
  name: LottieAnimationName;
  className?: string;
  size?: number;
  loop?: boolean;
  autoplay?: boolean;
  "aria-label"?: string;
}

const animationCache = new Map<LottieAnimationName, Record<string, unknown>>();

/**
 * Client-side Lottie player that dynamically fetches `/lottie/${name}.json`
 * after mount so SSR renders a clean placeholder box without bundling JSON
 * or touching browser globals during server rendering.
 */
export function LottiePlayer({
  name,
  className,
  size = 48,
  loop = true,
  autoplay = true,
  "aria-label": ariaLabel,
}: LottiePlayerProps) {
  const prefersReducedMotion = useReducedMotion();
  const [loaded, setLoaded] = React.useState<{
    name: LottieAnimationName;
    data: Record<string, unknown>;
  } | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function loadAnimation() {
      const cached = animationCache.get(name);
      if (cached) {
        await Promise.resolve();
        if (!cancelled) {
          setLoaded({ name, data: cached });
        }
        return;
      }

      try {
        const res = await fetch(`/lottie/${name}.json`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = (await res.json()) as Record<string, unknown>;
        animationCache.set(name, json);
        if (!cancelled) {
          setLoaded({ name, data: json });
        }
      } catch {
        // Keep clean placeholder box if aborted or offline.
      }
    }

    void loadAnimation();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [name]);

  const animationData = loaded?.name === name ? loaded.data : null;
  const shouldAnimate = !prefersReducedMotion;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden",
        className
      )}
      style={{ width: size, height: size }}
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
    >
      {animationData ? (
        <Lottie
          src={animationData}
          loop={shouldAnimate && loop}
          autoplay={shouldAnimate && autoplay}
          style={{ width: size, height: size }}
        />
      ) : (
        <span
          className="block rounded-full bg-signature-tint/70"
          style={{
            width: Math.round(size * 0.72),
            height: Math.round(size * 0.72),
          }}
        />
      )}
    </span>
  );
}
