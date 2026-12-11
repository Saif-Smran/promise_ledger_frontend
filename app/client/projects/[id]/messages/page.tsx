"use client";

import * as React from "react";
import { Suspense } from "react";
import { useParams } from "next/navigation";
import { ProjectChatRoom } from "@/components/messaging/project-chat-room";
import { PageTransition } from "@/components/ui/motion";
import { Skeleton } from "@/components/ui/skeleton";

function ClientProjectMessagesContent() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";

  return (
    <PageTransition className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-ink sm:text-xl">
          Messages
        </h2>
        <p className="text-sm text-muted">
          Discuss deliverables, timelines, and clarifications directly with your
          project team in real time.
        </p>
      </div>

      <ProjectChatRoom projectId={projectId} allowTeamChannel={false} />
    </PageTransition>
  );
}

export default function ClientProjectMessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="space-y-2">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <Skeleton className="h-[540px] w-full rounded-lg" />
        </div>
      }
    >
      <ClientProjectMessagesContent />
    </Suspense>
  );
}
