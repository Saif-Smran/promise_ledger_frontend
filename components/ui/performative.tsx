"use client";

import * as React from "react";
import {
  Aurora,
  BeforeAfter,
  BigBack,
  Button as PuiButton,
  ChatBubble,
  EyebrowPill,
  GlassCard,
  GradientText,
  NodeGraphBackground,
  Rotator,
  SlippyWords,
  Sparkle,
  StatCounter,
  StatusDot,
  StickyBanner,
  WibblingSpinner,
  WordRoll,
} from "performative-ui";

export {
  Aurora,
  BeforeAfter,
  BigBack,
  ChatBubble,
  EyebrowPill,
  GlassCard,
  GradientText,
  NodeGraphBackground,
  PuiButton,
  Rotator,
  SlippyWords,
  Sparkle,
  StatCounter,
  StatusDot,
  StickyBanner,
  WibblingSpinner,
  WordRoll,
};

export interface PerformativeBackdropProps {
  /** Render the subtle interactive node graph behind hero/auth surfaces. */
  withNodeGraph?: boolean;
  /** Subtlety level for background blobs. */
  intensity?: "subtle" | "medium";
}

const SUBTLE_BLOBS = [
  { color: "rgba(47, 69, 197, 0.12)", x: 18, y: 20, size: 42 },
  { color: "rgba(79, 70, 229, 0.10)", x: 80, y: 18, size: 38 },
  { color: "rgba(31, 122, 77, 0.09)", x: 52, y: 82, size: 44 },
];

const MEDIUM_BLOBS = [
  { color: "rgba(47, 69, 197, 0.18)", x: 16, y: 22, size: 46 },
  { color: "rgba(79, 70, 229, 0.14)", x: 84, y: 20, size: 42 },
  { color: "rgba(31, 122, 77, 0.12)", x: 54, y: 80, size: 46 },
];

/**
 * Ambient Performative UI backdrop tuned to PromiseLedger's editorial palette.
 */
export function PerformativeBackdrop({
  withNodeGraph = false,
  intensity = "subtle",
}: PerformativeBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <Aurora
        blobs={intensity === "medium" ? MEDIUM_BLOBS : SUBTLE_BLOBS}
        blur={64}
      />
      {withNodeGraph ? (
        <div className="pointer-events-none absolute inset-0 opacity-55">
          <NodeGraphBackground
            density={40}
            speed={0.28}
            linkDistance={135}
            colors={["#2F45C5", "#4F46E5", "#1F7A4D"]}
            linkColor="rgba(47, 69, 197, 0.22)"
            baseOpacity={0.32}
            hoverDistance={180}
            hoverGravity={0.002}
            hoverBrighten={0.55}
          />
        </div>
      ) : null}
    </div>
  );
}
