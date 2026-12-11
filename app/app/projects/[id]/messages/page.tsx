"use client";

import * as React from "react";
import { Suspense } from "react";
import { useParams } from "next/navigation";
import { ProjectChatRoom } from "@/components/messaging/project-chat-room";
import { PageTransition } from "@/components/ui/motion";
import { Skeleton } from "@/components/ui/skeleton";

function ProjectMessagesContent() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";

  return (
    <PageTransition className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
          Project Messages
        </h1>
        <p className="text-sm text-muted">
          Collaborate live with your team and clients, or switch to the internal
          channel for team-only discussions.
        </p>
      </div>

      <ProjectChatRoom projectId={projectId} allowTeamChannel={true} />
    </PageTransition>
  );
}

export default function AppProjectMessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          <Skeleton className="h-[540px] w-full rounded-lg" />
        </div>
      }
    >
      <ProjectMessagesContent />
    </Suspense>
  );
}
