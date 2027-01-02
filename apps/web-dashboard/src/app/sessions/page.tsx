"use client";

import { Banner } from "@nocoo/basalt/components/banner";
import { Button } from "@nocoo/basalt/components/button";
import { Code } from "@nocoo/basalt/components/code";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@nocoo/basalt/components/collapsible";
import { InputGroup } from "@nocoo/basalt/components/input-group";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { PageHeader } from "@nocoo/basalt/components/page-header";
import { Skeleton } from "@nocoo/basalt/components/skeleton";
import {
  ChevronDown,
  Clock,
  ExternalLink,
  Globe,
  List,
  Loader2,
  Maximize,
  Minimize,
  RefreshCw,
  Search,
  X,
} from "@nocoo/basalt/icons";
import { useCallback, useEffect, useRef, useState } from "react";

import { CHART_COLORS } from "@/lib/palette";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Session {
  id: string;
  appName: string;
  windowTitle: string;
  url: string | null;
  startTime: number;
  endTime: number;
  duration: number;
  bundleId: string | null;
  tabTitle: string | null;
  tabCount: number;
  documentPath: string | null;
  isFullScreen: boolean;
  isMinimized: boolean;
  deviceId: string;
  syncedAt: string;
}

// ---------------------------------------------------------------------------
// Sessions Page
// ---------------------------------------------------------------------------

const PAGE_SIZE = 50;

export default function SessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const offsetRef = useRef(0);

  const fetchSessions = useCallback(async (offset: number, append: boolean) => {
    try {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const res = await fetch(`/api/sessions?limit=${PAGE_SIZE}&offset=${offset}`);
      if (!res.ok) throw new Error("Failed to load sessions");

      const data = await res.json();
      const newSessions: Session[] = data.sessions ?? [];

      if (append) {
        setSessions((prev) => [...prev, ...newSessions]);
      } else {
        setSessions(newSessions);
      }

      setHasMore(newSessions.length === PAGE_SIZE);
      offsetRef.current = offset + newSessions.length;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions(0, false);
  }, [fetchSessions]);

  const refresh = () => {
    offsetRef.current = 0;
    fetchSessions(0, false);
  };

  const loadMore = () => {
    if (!loadingMore && hasMore) {
      fetchSessions(offsetRef.current, true);
    }
  };

  // Filter sessions by search term (client-side)
  const filtered = search.trim()
    ? sessions.filter((s) => {
        const q = search.toLowerCase();
        return (
          s.appName.toLowerCase().includes(q) ||
          s.windowTitle.toLowerCase().includes(q) ||
          s.url?.toLowerCase().includes(q) ||
          s.tabTitle?.toLowerCase().includes(q) ||
          s.documentPath?.toLowerCase().includes(q)
        );
      })
    : sessions;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Sessions"
        description="Browse all recorded focus sessions."
        actions={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Refresh sessions"
            onClick={refresh}
            disabled={loading}
          >
            <RefreshCw className={loading ? "animate-spin" : undefined} />
          </Button>
        }
        filters={
          <div className="min-w-0 flex-1 sm:w-60">
            <InputGroup>
              <InputGroup.Addon>
                <Search aria-hidden="true" />
              </InputGroup.Addon>
              <InputGroup.Input
                type="text"
                placeholder="Filter by app, title, URL..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Filter sessions"
              />
              {search && (
                <InputGroup.Button aria-label="Clear session filter" onClick={() => setSearch("")}>
                  <X />
                </InputGroup.Button>
              )}
            </InputGroup>
          </div>
        }
      />

      {error && (
        <Banner tone="danger" size="sm">
          {error}
        </Banner>
      )}

      {/* Sessions count */}
      {!loading && (
        <p className="text-xs text-basalt-muted-foreground">
          {search
            ? `${filtered.length} of ${sessions.length} sessions`
            : `${sessions.length} sessions loaded`}
          {hasMore && !search && " (scroll for more)"}
        </p>
      )}

      {/* Loading state — B-4 content-shaped skeleton */}
      {loading ? (
        <SessionsSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState search={search} total={sessions.length} />
      ) : (
        <div className="space-y-2">
          {filtered.map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              expanded={expandedId === session.id}
              onToggle={() => setExpandedId(expandedId === session.id ? null : session.id)}
            />
          ))}

          {/* Load more */}
          {hasMore && !search && (
            <div className="flex justify-center pt-2">
              <Button variant="ghost" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? <Loader2 className="animate-spin" /> : <ChevronDown />}
                Load more
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// =============================================================================
// Session Row (expandable)
// =============================================================================

/** Consistent color for an app name (hash-based). */
function appColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return CHART_COLORS[Math.abs(hash) % CHART_COLORS.length] ?? CHART_COLORS[0] ?? "#6366f1";
}

function SessionRow({
  session,
  expanded,
  onToggle,
}: {
  session: Session;
  expanded: boolean;
  onToggle: () => void;
}) {
  const startDate = new Date(session.startTime * 1000);
  const color = appColor(session.appName);

  return (
    <Collapsible open={expanded} onOpenChange={() => onToggle()}>
      <LayerCard>
        {/* Summary row */}
        <LayerCard.Header asChild>
          <CollapsibleTrigger
            aria-label={`Toggle details for ${session.appName}`}
            className="hover:bg-basalt-hover transition-colors [&>span:first-child]:flex-1"
          >
            <span className="flex min-w-0 flex-1 items-center gap-3">
              {/* App color dot */}
              <span
                className="size-3 rounded-basalt-full shrink-0"
                style={{ backgroundColor: color }}
              />

              {/* App name + window title */}
              <span className="flex-1 min-w-0">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-sm font-medium">{session.appName}</span>
                  {session.isFullScreen && (
                    <Maximize className="size-3 shrink-0 text-basalt-muted-foreground" />
                  )}
                  {session.isMinimized && (
                    <Minimize className="size-3 shrink-0 text-basalt-muted-foreground" />
                  )}
                </span>
                <span className="block text-xs text-basalt-muted-foreground truncate">
                  {session.windowTitle}
                </span>
              </span>

              {/* Duration */}
              <span className="text-right shrink-0 tabular-nums">
                <span className="block text-sm font-medium">
                  {formatDuration(session.duration)}
                </span>
                <span className="block text-xs text-basalt-muted-foreground">
                  {formatTime(startDate)}
                </span>
              </span>
            </span>
          </CollapsibleTrigger>
        </LayerCard.Header>

        {/* Detail panel */}
        <CollapsibleContent unstyled>
          <LayerCard.Body>
            <div className="space-y-2 text-sm">
              <DetailRow label="Time">
                <Clock className="size-3.5 shrink-0 mr-1" />
                {formatDateTime(new Date(session.startTime * 1000))}
                {" — "}
                {formatDateTime(new Date(session.endTime * 1000))}
              </DetailRow>

              <DetailRow label="Window">{session.windowTitle}</DetailRow>

              {session.url && (
                <DetailRow label="URL">
                  <a
                    href={session.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-w-0 max-w-full items-center gap-1 text-basalt-primary hover:underline sm:max-w-sm"
                  >
                    <Globe className="size-3.5 shrink-0" />
                    <span className="truncate">{session.url}</span>
                    <ExternalLink className="size-3 shrink-0" />
                  </a>
                </DetailRow>
              )}

              {session.tabTitle && <DetailRow label="Tab">{session.tabTitle}</DetailRow>}

              {session.tabCount > 0 && <DetailRow label="Tabs">{session.tabCount} open</DetailRow>}

              {session.documentPath && (
                <DetailRow label="File">
                  <Code className="break-all">{session.documentPath}</Code>
                </DetailRow>
              )}

              {session.bundleId && (
                <DetailRow label="Bundle ID">
                  <Code className="break-all">{session.bundleId}</Code>
                </DetailRow>
              )}

              <DetailRow label="Synced">{formatDateTime(new Date(session.syncedAt))}</DetailRow>
            </div>
          </LayerCard.Body>
        </CollapsibleContent>
      </LayerCard>
    </Collapsible>
  );
}

// =============================================================================
// Detail Row
// =============================================================================

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="text-xs leading-5 text-basalt-muted-foreground w-16 shrink-0 text-right">
        {label}
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center text-sm leading-5 break-words">
        {children}
      </div>
    </div>
  );
}

// =============================================================================
// Empty State
// =============================================================================

function EmptyState({ search, total }: { search: string; total: number }) {
  return (
    <LayerCard>
      <LayerCard.Empty
        icon={<List strokeWidth={1.5} />}
        title={search ? "No Matches" : "No Sessions Yet"}
        description={
          search
            ? `No sessions match "${search}" out of ${total} total.`
            : "No sessions have been synced. Enable sync in the Gecko mac app to start tracking."
        }
      />
    </LayerCard>
  );
}

// =============================================================================
// Helpers
// =============================================================================

function formatDuration(seconds: number): string {
  if (seconds === 0) return "0s";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.round(seconds % 60);

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  if (minutes > 0) {
    return secs > 0 ? `${minutes}m ${secs}s` : `${minutes}m`;
  }
  return `${secs}s`;
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDateTime(date: Date): string {
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();

  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  if (isToday) return `Today ${time}`;
  if (isYesterday) return `Yesterday ${time}`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

// =============================================================================
// Sessions Skeleton (B-4 per-page skeleton)
// =============================================================================

function SessionsSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 8 }).map((_, i) => (
        <LayerCard key={i} padding="sm">
          <div className="flex items-center gap-3">
            {/* Color dot */}
            <Skeleton variant="circle" width="0.75rem" height="0.75rem" />

            {/* Content */}
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton width="8rem" height="1rem" className="max-w-full" />
              <Skeleton width="12rem" height="0.75rem" className="max-w-full" />
            </div>

            {/* Duration */}
            <div className="space-y-2">
              <Skeleton width="3rem" height="1rem" className="ml-auto" />
              <Skeleton width="4rem" height="0.75rem" className="ml-auto" />
            </div>

            {/* Chevron */}
            <Skeleton width="1rem" height="1rem" />
          </div>
        </LayerCard>
      ))}
    </div>
  );
}
