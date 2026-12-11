"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  FileCheck2,
  FileText,
  Lock,
  Quote,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/status-badge";
import { SignatureBlock } from "@/components/ui/signature-block";
import { cn } from "@/components/ui/cn";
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

export default function HomePage() {
  const [showConflictDemo, setShowConflictDemo] = React.useState(false);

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
        {/* Hero section with Aurora + subtle interactive NodeGraphBackground */}
        <section className="relative overflow-hidden border-b border-border/70">
          <PerformativeBackdrop withNodeGraph intensity="medium" />

          <div className="relative z-10 mx-auto max-w-6xl px-4 pt-12 pb-12 sm:px-6 sm:pt-20 sm:pb-16">
            <div className="max-w-3xl space-y-5">
              <EyebrowPill statusColor="var(--signature)">
                <Sparkle />
                <span>Agreement &amp; Scope Ledger for Software Teams</span>
              </EyebrowPill>

              <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-5xl sm:leading-[1.12]">
                AI suggests, a person confirms, every{" "}
                <WordRoll
                  words={["requirement", "approval", "change", "deliverable"]}
                  gradient
                  intervalMs={2400}
                />{" "}
                traces to a{" "}
                <GradientText>signed source.</GradientText>
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
                Turn meeting transcripts, notes, and client messages into a clean
                request document, capture an immutable approval record, track
                delivery by requirement, and check new requests against what was
                signed.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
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

              {/* Metrics bar powered by StatCounter */}
              <div className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-surface/90 px-4 py-3.5 shadow-2xs backdrop-blur-xs">
                  <div className="flex items-baseline gap-1 text-2xl font-bold text-ink">
                    <StatCounter target={100} durationMs={900} />
                    <span className="text-signature">%</span>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Requirements tied to verbatim quotes or flagged manual checks
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-surface/90 px-4 py-3.5 shadow-2xs backdrop-blur-xs">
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

                <div className="rounded-xl border border-border bg-surface/90 px-4 py-3.5 shadow-2xs backdrop-blur-xs">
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
              </div>
            </div>
          </div>
        </section>

        {/* Centerpiece: One real client message transforming into an approved requirement */}
        <section
          aria-labelledby="ledger-trace-heading"
          className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="ledger-trace-heading"
                className="text-xs font-semibold uppercase tracking-wider text-signature"
              >
                How a promise enters the ledger
              </h2>
              <p className="mt-1 text-lg font-semibold text-ink">
                One real client message, traced from call note to signed record
              </p>
            </div>
            <EyebrowPill statusColor="var(--approved)">
              <span>1 source message &rarr; 1 requirement &rarr; 1 signed record</span>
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
                        Let&apos;s keep login email-only for v1, no Google login
                        yet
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
                      <strong className="font-semibold">R-1</strong> with exact
                      quote citation. Waiting for team review before sending.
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
                    authentication. Third-party OAuth providers, including Google
                    sign-in, are excluded from the initial release.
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

                  {showConflictDemo ? (
                    <div className="mt-3 rounded-md border border-danger/30 bg-danger-tint/60 p-3.5 text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                          <Sparkle />
                          <span>AI Scope Suggestion (for human decision)</span>
                        </span>
                        <StatusBadge status="CONFLICT" />
                      </div>
                      <p className="text-ink/90 leading-relaxed">
                        Conflicts with{" "}
                        <strong className="font-semibold">
                          R-1: Email-only authentication
                        </strong>{" "}
                        (Approved Rev 1). Adding Google login requires a change
                        request with cost and timeline approval before tasks can
                        be created.
                      </p>
                    </div>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          </div>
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
        </section>

        {/* 3-column GlassCard workflow */}
        <section className="border-t border-border bg-surface py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-6 sm:grid-cols-3">
              <GlassCard glowOnHover>
                <GlassCard.Icon>
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </GlassCard.Icon>
                <GlassCard.Title>01 &middot; Draft with traces</GlassCard.Title>
                <GlassCard.Body>
                  Upload transcripts, text notes, PDFs, or screenshots. Review
                  extracted items alongside exact quotes and open questions.
                </GlassCard.Body>
                <GlassCard.Link href="/login">
                  Explore team workspace
                </GlassCard.Link>
              </GlassCard>

              <GlassCard glowOnHover breathing>
                <GlassCard.Icon>
                  <FileCheck2 className="h-5 w-5" aria-hidden="true" />
                </GlassCard.Icon>
                <GlassCard.Title>02 &middot; Seal approval</GlassCard.Title>
                <GlassCard.Body>
                  Clients review clean serif agreements, approve or request
                  changes, and lock each revision with a SHA-256 hash and PDF.
                </GlassCard.Body>
                <GlassCard.Link href="/login">
                  Preview client portal
                </GlassCard.Link>
              </GlassCard>

              <GlassCard glowOnHover>
                <GlassCard.Icon>
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </GlassCard.Icon>
                <GlassCard.Title>
                  03 &middot; Deliver &amp; protect scope
                </GlassCard.Title>
                <GlassCard.Body>
                  Assign tasks per approved requirement, flag scope conflicts in
                  incoming messages, and approve BDT change orders first.
                </GlassCard.Body>
                <GlassCard.Link href="/register">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Create lead account</span>
                </GlassCard.Link>
              </GlassCard>
            </div>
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
        social={[
          { label: "Demo accounts ready", href: "/login" },
        ]}
      />
    </div>
  );
}
