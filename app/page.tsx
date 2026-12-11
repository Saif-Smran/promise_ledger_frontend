"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  FileCheck2,
  FileText,
  Lock,
  Quote,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/status-badge";
import { SignatureBlock } from "@/components/ui/signature-block";
import { cn } from "@/components/ui/cn";
import {
  LottiePlayer,
  type LottieAnimationName,
} from "@/components/ui/lottie-player";
import {
  AnimatePresence,
  FadeIn,
  HoverLift,
  StaggerItem,
  StaggerList,
} from "@/components/ui/motion";
import {
  BeforeAfter,
  BigBack,
  ChatBubble,
  EyebrowPill,
  GlassCard,
  GradientText,
  PerformativeBackdrop,
  PuiButton,
  SlippyWords,
  Sparkle,
  StatCounter,
  StatusDot,
  StickyBanner,
  WordRoll,
} from "@/components/ui/performative";

const SAMPLE_HASH =
  "a4f89c2e10b49d81f02a3c7e5b119d04e8a7c6b3f2019d8e7a6b5c4d3e2f1a09";

interface WorkflowStep {
  id: "extract" | "seal" | "guard";
  stepNumber: string;
  tabLabel: string;
  eyebrow: string;
  title: string;
  description: string;
  lottie: LottieAnimationName;
  image: string;
  imageWidth: number;
  imageHeight: number;
  imageAlt: string;
  imageCaption: string;
  bullets: string[];
  ctaLabel: string;
  ctaHref: string;
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    id: "extract",
    stepNumber: "01",
    tabLabel: "1. Upload & AI Extract",
    eyebrow: "Source-cited drafting",
    title: "Turn messy client notes into structured, quoted requirements",
    description:
      "Drop in meeting transcripts, voice-note summaries, PDFs, or screenshots. PromiseLedger extracts clean draft items while anchoring every promise to its exact source quote.",
    lottie: "ai-extract",
    image: "/images/workflow-ai-extraction.png",
    imageWidth: 1344,
    imageHeight: 756,
    imageAlt:
      "Unstructured client chats and PDFs flowing through an AI prism into verified requirement cards",
    imageCaption: "AI Extractor · Verbatim quote links + open questions",
    bullets: [
      "Supports Bangla + English transcripts, pasted chat notes, PDFs, and images",
      "Every extracted requirement carries a verbatim quote or flags a manual check",
      "Highlights ambiguous client statements as open questions before send-off",
    ],
    ctaLabel: "Try extraction in workspace",
    ctaHref: "/login",
  },
  {
    id: "seal",
    stepNumber: "02",
    tabLabel: "2. Review & Seal with SHA-256",
    eyebrow: "Cryptographic client sign-off",
    title: "Send a clean serif agreement and seal approval with SHA-256",
    description:
      "Your team edits and finalizes the draft before the client ever sees it. Clients review an uncluttered request document in their own portal and lock each revision with a hash.",
    lottie: "seal-approve",
    image: "/images/hero-ledger.png",
    imageWidth: 1152,
    imageHeight: 864,
    imageAlt:
      "Verified ledger agreement row linked to a source quote and green approval seal",
    imageCaption: "Client Sign-Off · Immutable Rev 1 + PDF export",
    bullets: [
      "Isolated client portal shows only reviewed, finalized agreement drafts",
      "One-click approval generates a SHA-256 content hash and exportable PDF",
      "Editing an approved requirement later auto-flags linked dev tasks Needs Review",
    ],
    ctaLabel: "Preview client approval flow",
    ctaHref: "/login",
  },
  {
    id: "guard",
    stepNumber: "03",
    tabLabel: "3. Message & Guard Scope",
    eyebrow: "Real-time delivery & change control",
    title: "Collaborate in project chat and catch scope creep automatically",
    description:
      "Keep developers, leads, and clients aligned in live project channels. When a new message contradicts what was signed, PromiseLedger flags the conflict and prepares a BDT change request.",
    lottie: "realtime-chat",
    image: "/images/workflow-team-messaging.png",
    imageWidth: 1152,
    imageHeight: 864,
    imageAlt:
      "Team chat messages connected to an approved scope badge and tracked requirement card",
    imageCaption: "Scope Guard · Real-time channels + conflict alerts",
    bullets: [
      "Real-time project channels separated cleanly for internal team and clients",
      "AI scope check compares incoming requests against every approved revision",
      "Requires explicit BDT cost & timeline change approval before dev work begins",
    ],
    ctaLabel: "Create your team lead account",
    ctaHref: "/register",
  },
];

export default function HomePage() {
  const prefersReducedMotion = useReducedMotion();
  const [showConflictDemo, setShowConflictDemo] = React.useState(false);
  const [activeStepIndex, setActiveStepIndex] = React.useState(0);

  const activeStep = WORKFLOW_STEPS[activeStepIndex] ?? WORKFLOW_STEPS[0];

  return (
    <div className="min-h-screen flex flex-col bg-page text-ink">
      {/* Performative UI Sticky Announcement Banner */}
      <StickyBanner
        trailing={
          <Link
            href="/login"
            className="inline-flex items-center gap-1 font-semibold text-signature hover:underline"
          >
            <span>Try live demo</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      >
        <StatusDot className="mr-0.5" />
        <span>
          PromiseLedger &middot; Every client promise traced to a source &amp;
          sealed with SHA-256
        </span>
      </StickyBanner>

      {/* Top navigation bar */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-semibold tracking-tight text-ink"
          >
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-md bg-ink text-xs font-bold text-white shadow-xs"
            >
              PL
            </span>
            <span className="text-base">PromiseLedger</span>
          </Link>

          <nav
            aria-label="Account navigation"
            className="flex items-center gap-2 sm:gap-3"
          >
            <a
              href="#how-it-works"
              className="hidden sm:inline-flex items-center px-2.5 py-1.5 text-sm font-medium text-muted transition-colors hover:text-ink"
            >
              How it works
            </a>
            <Link
              href="/login"
              className={buttonVariants({ variant: "ghost", size: "md" })}
            >
              Sign in
            </Link>
            <PuiButton as={Link} href="/register" variant="solid" size="md" sparkle>
              Create lead account
            </PuiButton>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero split grid with Aurora + interactive NodeGraphBackground */}
        <section className="relative overflow-hidden border-b border-border/70">
          <PerformativeBackdrop withNodeGraph intensity="medium" />

          <div className="relative z-10 mx-auto max-w-6xl px-4 pt-12 pb-14 sm:px-6 sm:pt-18 sm:pb-20">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-10">
              {/* Left column: Headline, CTAs, and StatCounter strip */}
              <div className="lg:col-span-6 space-y-5">
                <FadeIn>
                  <EyebrowPill statusColor="var(--signature)">
                    <Sparkle />
                    <span>Agreement &amp; Scope Ledger for Software Teams</span>
                  </EyebrowPill>
                </FadeIn>

                <FadeIn delay={0.05}>
                  <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-5xl sm:leading-[1.1]">
                    AI suggests, a person confirms, every{" "}
                    <WordRoll
                      words={["requirement", "approval", "change", "deliverable"]}
                      gradient
                      intervalMs={2400}
                    />{" "}
                    traces to a{" "}
                    <GradientText>signed source.</GradientText>
                  </h1>
                </FadeIn>

                <FadeIn delay={0.1}>
                  <p className="max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
                    Turn meeting transcripts, notes, and client messages into a
                    clean request document, capture an immutable approval record,
                    track delivery by requirement, and check new requests against
                    what was signed.
                  </p>
                </FadeIn>

                <FadeIn delay={0.14}>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <PuiButton
                      as={Link}
                      href="/register"
                      variant="solid"
                      size="lg"
                      sparkle
                    >
                      <span>Create lead account</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </PuiButton>
                    <PuiButton
                      as={Link}
                      href="/login"
                      variant="shimmer"
                      size="lg"
                    >
                      <span>Sign in or try demo accounts</span>
                    </PuiButton>
                  </div>
                </FadeIn>

                {/* Metrics bar powered by StatCounter */}
                <StaggerList className="grid grid-cols-1 gap-3.5 pt-4 sm:grid-cols-3">
                  <StaggerItem>
                    <div className="h-full rounded-xl border border-border bg-surface/90 px-4 py-3.5 shadow-2xs backdrop-blur-xs">
                      <div className="flex items-baseline gap-1 text-2xl font-bold text-ink">
                        <StatCounter target={100} durationMs={900} />
                        <span className="text-signature">%</span>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        Requirements tied to verbatim quotes or manual checks
                      </p>
                    </div>
                  </StaggerItem>

                  <StaggerItem>
                    <div className="h-full rounded-xl border border-border bg-surface/90 px-4 py-3.5 shadow-2xs backdrop-blur-xs">
                      <div className="flex items-baseline gap-1 text-2xl font-bold text-ink">
                        <StatCounter target={256} durationMs={950} />
                        <span className="text-sm font-semibold text-approved">
                          -bit SHA
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        Immutable content hash verified before client sign-off
                      </p>
                    </div>
                  </StaggerItem>

                  <StaggerItem>
                    <div className="h-full rounded-xl border border-border bg-surface/90 px-4 py-3.5 shadow-2xs backdrop-blur-xs">
                      <div className="flex items-baseline gap-1.5 text-2xl font-bold text-ink">
                        <StatCounter target={4} durationMs={700} />
                        <span className="text-sm font-semibold text-muted">
                          strict roles
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        Isolated portals for Admin, Lead, Developer &amp; Client
                      </p>
                    </div>
                  </StaggerItem>
                </StaggerList>
              </div>

              {/* Right column: Editorial ledger showcase frame */}
              <FadeIn delay={0.12} y={16} className="lg:col-span-6">
                <div className="relative">
                  <div className="overflow-hidden rounded-2xl border border-border-strong/80 bg-surface/95 p-3 shadow-2xl backdrop-blur-sm">
                    <div className="mb-2.5 flex items-center justify-between px-2 pt-1">
                      <div className="flex items-center gap-1.5" aria-hidden="true">
                        <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                        <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                        <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                      </div>
                      <span className="text-[11px] font-medium text-muted">
                        ledger-v1.agreement
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-approved-tint px-2.5 py-0.5 text-[10px] font-semibold text-approved">
                        <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>Rev 1 Locked</span>
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-border/70 bg-page">
                      <Image
                        src="/images/hero-ledger.png"
                        alt="PromiseLedger agreement ledger linking a verbatim client quote to a verified requirement row"
                        width={1152}
                        height={864}
                        priority
                        unoptimized
                        className="block h-auto w-full object-cover"
                      />
                    </div>
                  </div>

                  {/* Floating verified status chip with prominent Lottie seal */}
                  <div className="mt-3 sm:mt-0 sm:absolute sm:-bottom-5 sm:-left-5 inline-flex items-center gap-2.5 rounded-2xl border border-approved/30 bg-surface/95 px-3.5 py-2 shadow-lg backdrop-blur-md">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-approved-tint">
                      <LottiePlayer
                        name="seal-approve"
                        size={48}
                        aria-label="Verified SHA-256 seal animation"
                      />
                    </div>
                    <div className="text-left">
                      <p className="text-xs font-semibold text-ink">
                        Verified SHA-256 Seal
                      </p>
                      <p className="text-[11px] text-muted">
                        R-1 traced to Kickoff Call &middot; Line 14
                      </p>
                    </div>
                  </div>
                </div>
              </FadeIn>
            </div>

            {/* All 3 Visual Product Gallery cards visible at a glance */}
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {WORKFLOW_STEPS.map((step, index) => (
                <HoverLift key={step.id} liftY={-3}>
                  <button
                    type="button"
                    onClick={() => setActiveStepIndex(index)}
                    className={cn(
                      "group flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-surface text-left transition-all cursor-pointer",
                      index === activeStepIndex
                        ? "border-signature/50 shadow-md ring-1 ring-signature/20"
                        : "border-border shadow-xs hover:border-border-strong"
                    )}
                  >
                    <div className="relative overflow-hidden border-b border-border bg-page p-2">
                      <div className="aspect-[16/10] overflow-hidden rounded-xl border border-border/70 bg-surface">
                        <Image
                          src={step.image}
                          alt={step.imageAlt}
                          width={step.imageWidth}
                          height={step.imageHeight}
                          unoptimized
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="absolute right-4 bottom-4 flex h-14 w-14 items-center justify-center rounded-xl border border-border bg-surface/95 shadow-md backdrop-blur-xs">
                        <LottiePlayer name={step.lottie} size={46} />
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-signature">
                          Step {step.stepNumber} &middot; {step.eyebrow}
                        </p>
                        <h3 className="mt-1 text-sm font-semibold text-ink">
                          {step.tabLabel}
                        </h3>
                      </div>
                      <p className="mt-2 text-xs text-muted line-clamp-2">
                        {step.description}
                      </p>
                    </div>
                  </button>
                </HoverLift>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive 3-step visual walkthrough: How PromiseLedger Works */}
        <section
          id="how-it-works"
          aria-labelledby="how-it-works-heading"
          className="border-b border-border bg-surface py-14 sm:py-18"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <FadeIn inView className="mx-auto max-w-2xl text-center space-y-2.5">
              <EyebrowPill statusColor="var(--signature)" className="mx-auto">
                <Sparkles className="h-3.5 w-3.5 text-signature" aria-hidden="true" />
                <span>Interactive walkthrough</span>
              </EyebrowPill>
              <h2
                id="how-it-works-heading"
                className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
              >
                How PromiseLedger works in 3 clear steps
              </h2>
              <p className="text-sm leading-relaxed text-muted sm:text-base">
                Click through each stage to see how unstructured client promises
                become signed agreements, tracked tasks, and guarded scope.
              </p>
            </FadeIn>

            {/* Step selector tabs */}
            <div
              role="tablist"
              aria-label="PromiseLedger workflow steps"
              className="mt-8 grid gap-3 sm:grid-cols-3"
            >
              {WORKFLOW_STEPS.map((step, index) => {
                const isActive = index === activeStepIndex;
                return (
                  <button
                    key={step.id}
                    type="button"
                    role="tab"
                    id={`workflow-tab-${step.id}`}
                    aria-selected={isActive}
                    aria-controls={`workflow-panel-${step.id}`}
                    onClick={() => setActiveStepIndex(index)}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all cursor-pointer",
                      isActive
                        ? "border-signature/50 bg-signature-tint/55 shadow-sm ring-1 ring-signature/20"
                        : "border-border bg-page/70 hover:border-border-strong hover:bg-surface"
                    )}
                  >
                    <div
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition-colors",
                        isActive
                          ? "border-signature/25 bg-surface"
                          : "border-border bg-surface"
                      )}
                    >
                      <LottiePlayer name={step.lottie} size={36} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "text-[11px] font-semibold uppercase tracking-wider",
                          isActive ? "text-signature" : "text-muted"
                        )}
                      >
                        Step {step.stepNumber}
                      </p>
                      <p className="truncate text-sm font-semibold text-ink">
                        {step.tabLabel}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active step detail showcase */}
            <div className="mt-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeStep.id}
                  role="tabpanel"
                  id={`workflow-panel-${activeStep.id}`}
                  aria-labelledby={`workflow-tab-${activeStep.id}`}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden rounded-2xl border border-border-strong/80 bg-page/70 shadow-sm"
                >
                  <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
                    {/* Left: Prominent 112px Lottie badge, plain-English bullets, and CTA */}
                    <div className="lg:col-span-6 space-y-5">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                        <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl border border-signature/25 bg-surface shadow-sm">
                          <LottiePlayer
                            name={activeStep.lottie}
                            size={104}
                            aria-label={`${activeStep.tabLabel} animation`}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Badge variant="signature">{activeStep.eyebrow}</Badge>
                          <h3 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
                            {activeStep.title}
                          </h3>
                        </div>
                      </div>

                      <p className="text-sm leading-relaxed text-muted sm:text-base">
                        {activeStep.description}
                      </p>

                      <ul className="space-y-2.5 pt-1">
                        {activeStep.bullets.map((bullet) => (
                          <li
                            key={bullet}
                            className="flex items-start gap-2.5 text-sm text-ink/90"
                          >
                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-approved-tint text-approved">
                              <Check className="h-3 w-3" aria-hidden="true" />
                            </span>
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="pt-2 flex flex-wrap items-center gap-3">
                        <Link
                          href={activeStep.ctaHref}
                          className={buttonVariants({
                            variant: "primary",
                            size: "md",
                          })}
                        >
                          <span>{activeStep.ctaLabel}</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>

                        <div className="flex items-center gap-1.5 text-xs text-muted">
                          {WORKFLOW_STEPS.map((s, idx) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setActiveStepIndex(idx)}
                              aria-label={`View ${s.tabLabel}`}
                              className={cn(
                                "h-2 rounded-full transition-all cursor-pointer",
                                idx === activeStepIndex
                                  ? "w-6 bg-signature"
                                  : "w-2 bg-border-strong hover:bg-muted"
                              )}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Right: Editorial illustration frame */}
                    <div className="lg:col-span-6">
                      <div className="overflow-hidden rounded-xl border border-border-strong/70 bg-surface p-2.5 shadow-md">
                        <div className="overflow-hidden rounded-lg border border-border/60 bg-page">
                          <Image
                            src={activeStep.image}
                            alt={activeStep.imageAlt}
                            width={activeStep.imageWidth}
                            height={activeStep.imageHeight}
                            unoptimized
                            className="block h-auto w-full object-cover"
                          />
                        </div>
                        <div className="mt-2.5 flex items-center justify-between px-1.5 text-xs text-muted">
                          <span className="font-medium text-ink">
                            {activeStep.imageCaption}
                          </span>
                          <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium">
                            Step {activeStep.stepNumber} of 03
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* All 3 Visual Product Gallery cards visible at a glance */}
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {WORKFLOW_STEPS.map((step, index) => (
                <HoverLift key={step.id} liftY={-3}>
                  <button
                    type="button"
                    onClick={() => setActiveStepIndex(index)}
                    className={cn(
                      "group flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-surface text-left transition-all cursor-pointer",
                      index === activeStepIndex
                        ? "border-signature/50 shadow-md ring-1 ring-signature/20"
                        : "border-border shadow-xs hover:border-border-strong"
                    )}
                  >
                    <div className="relative overflow-hidden border-b border-border bg-page p-2">
                      <div className="aspect-[16/10] overflow-hidden rounded-xl border border-border/70 bg-surface">
                        <Image
                          src={step.image}
                          alt={step.imageAlt}
                          width={step.imageWidth}
                          height={step.imageHeight}
                          unoptimized
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="absolute right-4 bottom-4 flex h-14 w-14 items-center justify-center rounded-xl border border-border bg-surface/95 shadow-md backdrop-blur-xs">
                        <LottiePlayer name={step.lottie} size={46} />
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-signature">
                          Step {step.stepNumber} &middot; {step.eyebrow}
                        </p>
                        <h3 className="mt-1 text-sm font-semibold text-ink">
                          {step.tabLabel}
                        </h3>
                      </div>
                      <p className="mt-2 text-xs text-muted line-clamp-2">
                        {step.description}
                      </p>
                    </div>
                  </button>
                </HoverLift>
              ))}
            </div>
          </div>
        </section>

        {/* Centerpiece: One real client message transforming into an approved requirement */}
        <section
          aria-labelledby="ledger-trace-heading"
          className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16"
        >
          <FadeIn inView>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="ledger-trace-heading"
                  className="text-xs font-semibold uppercase tracking-wider text-signature"
                >
                  How a promise enters the ledger
                </h2>
                <p className="mt-1 text-lg font-semibold text-ink">
                  One real client message, traced from call note to signed
                  record
                </p>
              </div>
              <EyebrowPill statusColor="var(--approved)">
                <span>
                  1 source message &rarr; 1 requirement &rarr; 1 signed record
                </span>
              </EyebrowPill>
            </div>

            <div className="grid gap-5 lg:grid-cols-12 lg:items-stretch">
              {/* Left: Source client message with ChatBubble */}
              <Card className="lg:col-span-5 flex flex-col justify-between shadow-sm">
                <CardContent className="p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                      <Quote
                        className="h-3.5 w-3.5 text-signature"
                        aria-hidden="true"
                      />
                      <span>1. Client Message Source</span>
                    </div>
                    <StatusBadge status="READY" />
                  </div>

                  <div className="space-y-3">
                    <ChatBubble role="user" className="max-w-full">
                      <p className="text-[11px] font-medium text-muted mb-1">
                        Kickoff call note &middot; Line 14
                      </p>
                      <p className="text-sm leading-relaxed text-ink">
                        &ldquo;
                        <mark className="rounded bg-signature-tint px-1 py-0.5 font-medium text-ink">
                          Let&apos;s keep login email-only for v1, no Google
                          login yet
                        </mark>
                        , and export monthly invoices as PDF.&rdquo;
                      </p>
                    </ChatBubble>

                    <ChatBubble
                      role="ai"
                      agent="PromiseLedger Extractor"
                      thinking="quote verified"
                      className="max-w-full"
                    >
                      <p className="text-xs leading-relaxed text-ink/90">
                        Suggested draft requirement{" "}
                        <strong className="font-semibold">R-1</strong> with
                        exact quote citation. Waiting for team review before
                        sending.
                      </p>
                    </ChatBubble>
                  </div>

                  <div className="space-y-2 border-t border-border pt-4 text-xs text-muted">
                    <div className="flex items-center gap-2">
                      <Check
                        className="h-3.5 w-3.5 text-approved"
                        aria-hidden="true"
                      />
                      <span>
                        AI extracts draft requirements with exact source quotes.
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Check
                        className="h-3.5 w-3.5 text-approved"
                        aria-hidden="true"
                      />
                      <span>
                        Team reviews wording before sending to the client.
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Right: Approved requirement document + SignatureBlock */}
              <Card className="lg:col-span-7 border-border-strong shadow-sm">
                <CardContent className="p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
                    <div className="flex items-center gap-2">
                      <FileText
                        className="h-4 w-4 text-signature"
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                        2. Approved Request Document &middot; Rev 1
                      </span>
                    </div>
                    <StatusBadge status="APPROVED" />
                  </div>

                  <div className="font-document space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <span className="font-sans text-xs font-semibold uppercase tracking-wider text-signature">
                          R-1
                        </span>
                        <h3 className="text-lg font-semibold text-ink">
                          R-1: Email-only authentication
                        </h3>
                      </div>
                      <Badge variant="neutral" className="font-sans">
                        v1 Scope
                      </Badge>
                    </div>

                    <p className="text-sm leading-relaxed text-ink/90">
                      User sign-in for v1 is restricted to email and password
                      authentication. Third-party OAuth providers, including
                      Google sign-in, are excluded from the initial release.
                    </p>

                    <div className="font-sans rounded-md border-l-2 border-signature bg-page px-3.5 py-2.5 text-xs text-muted">
                      <span className="font-semibold text-ink">
                        Source trace:{" "}
                      </span>
                      &ldquo;Let&apos;s keep login email-only for v1, no Google
                      login yet&rdquo; (Kickoff call note, Line 14)
                    </div>
                  </div>

                  <SignatureBlock
                    approverName="Sarah Karim"
                    approvedAt="2026-03-14T10:30:00Z"
                    revision={1}
                    hash={SAMPLE_HASH}
                  />

                  {/* Interactive scope check preview */}
                  <div className="border-t border-border pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-muted">
                        Later, if someone asks to &ldquo;add Google login&rdquo;:
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowConflictDemo((prev) => !prev)}
                        aria-expanded={showConflictDemo}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" })
                        )}
                      >
                        <ShieldAlert
                          className="h-3.5 w-3.5 text-attention"
                          aria-hidden="true"
                        />
                        <span>
                          {showConflictDemo
                            ? "Hide scope check"
                            : "Run scope check preview"}
                        </span>
                      </button>
                    </div>

                    <AnimatePresence initial={false}>
                      {showConflictDemo ? (
                        <motion.div
                          initial={
                            prefersReducedMotion
                              ? false
                              : { opacity: 0, height: 0 }
                          }
                          animate={{ opacity: 1, height: "auto" }}
                          exit={
                            prefersReducedMotion
                              ? undefined
                              : { opacity: 0, height: 0 }
                          }
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-3 rounded-md border border-danger/30 bg-danger-tint/60 p-3.5 text-xs space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                                <Sparkle />
                                <span>
                                  AI Scope Suggestion (for human decision)
                                </span>
                              </span>
                              <StatusBadge status="CONFLICT" />
                            </div>
                            <p className="text-ink/90 leading-relaxed">
                              Conflicts with{" "}
                              <strong className="font-semibold">
                                R-1: Email-only authentication
                              </strong>{" "}
                              (Approved Rev 1). Adding Google login requires a
                              change request with cost and timeline approval
                              before tasks can be created.
                            </p>
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </div>
                </CardContent>
              </Card>
            </div>
          </FadeIn>
        </section>

        {/* Kinetic capability marquee strip */}
        <section
          aria-label="Core ledger capabilities"
          className="border-y border-border bg-surface py-10"
        >
          <SlippyWords
            fade
            intensity={80}
            rows={[
              [
                "Verbatim Source Quotes",
                { label: "SHA-256 Hash Sign-Off", gradient: true },
                "Immutable Approved Versions",
                "Bangla + English Inputs",
                "PDF Agreement Export",
              ],
              [
                "Client Status Assistant",
                { label: "Scope Conflict Guardrails", gradient: true },
                "Task Needs-Review Flags",
                "BDT Cost Change Orders",
                "Role-Isolated Portals",
              ],
            ]}
          />
        </section>

        {/* Before / After comparison */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <FadeIn inView>
            <div className="mb-6 text-center space-y-2">
              <EyebrowPill statusColor="var(--signature)">
                <span>Why teams switch</span>
              </EyebrowPill>
              <h2 className="text-2xl font-semibold tracking-tight text-ink">
                Replace scattered chat promises with an auditable ledger
              </h2>
            </div>

            <BeforeAfter
              brand="PromiseLedger"
              beforeLabel="Without a promise ledger"
              afterLabel="With PromiseLedger"
              before={[
                "Scope decisions buried across voice notes and chat threads",
                "Silent feature creep accepted without cost or timeline review",
                "Developers building from outdated PDFs after client changes",
                "Disputes over who approved what and when",
              ]}
              after={[
                "Every requirement linked to its exact meeting quote or file",
                "Automatic AI conflict detection before work begins",
                "Linked tasks flagged Needs Review on approved scope edits",
                "Immutable revision history with SHA-256 signature block",
              ]}
            />
          </FadeIn>
        </section>

        {/* 3-column GlassCard workflow */}
        <section className="border-t border-border bg-surface py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <FadeIn inView>
              <div className="grid gap-6 sm:grid-cols-3">
                <HoverLift>
                  <GlassCard glowOnHover className="h-full">
                    <GlassCard.Icon>
                      <FileText className="h-5 w-5" aria-hidden="true" />
                    </GlassCard.Icon>
                    <GlassCard.Title>
                      01 &middot; Draft with traces
                    </GlassCard.Title>
                    <GlassCard.Body>
                      Upload transcripts, text notes, PDFs, or screenshots.
                      Review extracted items alongside exact quotes and open
                      questions.
                    </GlassCard.Body>
                    <GlassCard.Link href="/login">
                      Explore team workspace
                    </GlassCard.Link>
                  </GlassCard>
                </HoverLift>

                <HoverLift>
                  <GlassCard glowOnHover breathing className="h-full">
                    <GlassCard.Icon>
                      <FileCheck2 className="h-5 w-5" aria-hidden="true" />
                    </GlassCard.Icon>
                    <GlassCard.Title>
                      02 &middot; Seal approval
                    </GlassCard.Title>
                    <GlassCard.Body>
                      Clients review clean serif agreements, approve or request
                      changes, and lock each revision with a SHA-256 hash and
                      PDF.
                    </GlassCard.Body>
                    <GlassCard.Link href="/login">
                      Preview client portal
                    </GlassCard.Link>
                  </GlassCard>
                </HoverLift>

                <HoverLift>
                  <GlassCard glowOnHover className="h-full">
                    <GlassCard.Icon>
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </GlassCard.Icon>
                    <GlassCard.Title>
                      03 &middot; Deliver &amp; protect scope
                    </GlassCard.Title>
                    <GlassCard.Body>
                      Assign tasks per approved requirement, flag scope
                      conflicts in incoming messages, and approve BDT change
                      orders first.
                    </GlassCard.Body>
                    <GlassCard.Link href="/register">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Create lead account</span>
                    </GlassCard.Link>
                  </GlassCard>
                </HoverLift>
              </div>
            </FadeIn>
          </div>
        </section>
      </main>

      {/* Editorial wall-sized footer via Performative UI BigBack */}
      <BigBack
        company="PromiseLedger"
        gradient
        copyright="PromiseLedger · Agreement & scope ledger"
        columns={[
          {
            heading: "Access",
            links: [
              { label: "Sign in", href: "/login" },
              { label: "Create lead account", href: "/register" },
            ],
          },
          {
            heading: "Portals",
            links: [
              { label: "Team workspace", href: "/app/projects" },
              { label: "Client portal", href: "/client/projects" },
              { label: "Platform admin", href: "/admin/users" },
            ],
          },
        ]}
        social={[{ label: "Demo accounts ready", href: "/login" }]}
      />
    </div>
  );
}
