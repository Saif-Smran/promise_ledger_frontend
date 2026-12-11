"use client";

import * as React from "react";
import Image from "next/image";
import { Check, Lock, Sparkles } from "lucide-react";
import { FadeIn } from "@/components/ui/motion";
import {
  LottiePlayer,
  type LottieAnimationName,
} from "@/components/ui/lottie-player";

export interface AuthShowcasePanelProps {
  badge: string;
  title: string;
  subtitle: string;
  lottie: LottieAnimationName;
  imageSrc: string;
  imageAlt: string;
  imageCaption: string;
  highlights: string[];
}

/**
 * Rich left-hand editorial showcase panel for split-screen auth pages (/login, /register).
 */
export function AuthShowcasePanel({
  badge,
  title,
  subtitle,
  lottie,
  imageSrc,
  imageAlt,
  imageCaption,
  highlights,
}: AuthShowcasePanelProps) {
  return (
    <FadeIn className="relative overflow-hidden rounded-2xl border border-ink/15 bg-gradient-to-br from-[#0F1B33] via-[#172850] to-[#14213D] p-6 text-white shadow-xl sm:p-8 lg:flex lg:h-full lg:flex-col lg:justify-between">
      {/* Subtle ambient glow accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#2F45C5]/35 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-[#1F7A4D]/25 blur-3xl"
      />

      <div className="relative z-10 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur-xs">
            <Sparkles className="h-3.5 w-3.5 text-[#7CC4FF]" aria-hidden="true" />
            <span>{badge}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
            <Lock className="h-3 w-3" aria-hidden="true" />
            <span>SHA-256 Verified</span>
          </span>
        </div>

        {/* Lottie animation stage + title */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 p-2 shadow-inner backdrop-blur-md">
            <LottiePlayer
              name={lottie}
              size={104}
              aria-label={`${title} animation`}
            />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
              {title}
            </h2>
            <p className="text-sm leading-relaxed text-white/75">{subtitle}</p>
          </div>
        </div>

        {/* Framed editorial illustration */}
        <div className="overflow-hidden rounded-xl border border-white/15 bg-white/95 p-2 shadow-lg">
          <div className="aspect-[16/10] overflow-hidden rounded-lg bg-page">
            <Image
              src={imageSrc}
              alt={imageAlt}
              width={1152}
              height={864}
              priority
              unoptimized
              className="h-full w-full object-cover"
            />
          </div>
          <p className="mt-2 px-1 text-[11px] font-medium text-muted">
            {imageCaption}
          </p>
        </div>
      </div>

      <ul className="relative z-10 mt-6 space-y-2.5 border-t border-white/10 pt-5">
        {highlights.map((item) => (
          <li
            key={item}
            className="flex items-start gap-2.5 text-xs sm:text-sm text-white/85"
          >
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
              <Check className="h-3 w-3" aria-hidden="true" />
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </FadeIn>
  );
}
