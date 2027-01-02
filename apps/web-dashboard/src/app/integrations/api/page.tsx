"use client";

import { Badge } from "@nocoo/basalt/components/badge";
import { Banner } from "@nocoo/basalt/components/banner";
import { Button } from "@nocoo/basalt/components/button";
import { Code } from "@nocoo/basalt/components/code";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@nocoo/basalt/components/collapsible";
import { Input } from "@nocoo/basalt/components/input";
import { Label } from "@nocoo/basalt/components/label";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { PageHeader } from "@nocoo/basalt/components/page-header";
import { Separator } from "@nocoo/basalt/components/separator";
import { Skeleton } from "@nocoo/basalt/components/skeleton";
import {
  AlertTriangle,
  Check,
  Copy,
  Globe,
  Key,
  Loader2,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "@nocoo/basalt/icons";
import { useCallback, useEffect, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/app-dialog";

// =============================================================================
// Types
// =============================================================================

interface ApiKey {
  id: string;
  name: string;
  deviceId: string;
  createdAt: string;
  lastUsed: string | null;
}

// =============================================================================
// Clipboard helper
// =============================================================================

function useCopyToClipboard() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copy = useCallback(async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }, []);

  return { copiedId, copy };
}

// =============================================================================
// API Endpoint Section
// =============================================================================

function EndpointSection() {
  const { copiedId, copy } = useCopyToClipboard();

  const [baseUrl, setBaseUrl] = useState("");
  useEffect(() => setBaseUrl(window.location.origin), []);

  const endpoints = [
    {
      id: "snapshot",
      method: "GET" as const,
      path: "/api/v1/snapshot?date=YYYY-MM-DD",
      label: "Daily Snapshot",
      description:
        "Returns the full daily snapshot including stats, focus score, and AI analysis for a given date.",
      response: `{
  "date": "2026-03-03",
  "timezone": "Asia/Shanghai",
  "stats": {
    "totalFocusMinutes": 312,
    "sessionCount": 47,
    "topApps": [{ "app": "Cursor", "minutes": 142 }, ...],
    "focusScore": 82,
    ...
  },
  "ai": { "summary": "...", "model": "..." } | null
}`,
    },
    {
      id: "sync",
      method: "POST" as const,
      path: "/api/sync",
      label: "Session Sync",
      description:
        "Upload focus sessions from the macOS app. Accepts up to 1,000 sessions per batch. Returns 202 Accepted immediately; sessions are persisted asynchronously.",
      response: `// Request body
{
  "sessions": [{
    "id": "uuid",
    "app_name": "Cursor",
    "window_title": "api/page.tsx",
    "start_time": 1709420400,
    "duration": 180,
    "url": null,
    "bundle_id": "com.todesktop.xxx",
    ...
  }]
}

// Response (202 Accepted)
{ "accepted": 12, "sync_id": "uuid" }`,
    },
  ];

  const methodColors: Record<string, string> = {
    GET: "bg-basalt-success-tint text-basalt-success",
    POST: "bg-basalt-info-tint text-basalt-info",
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Globe className="size-5 text-basalt-muted-foreground" strokeWidth={1.5} />
        <h2 className="text-lg font-semibold">Endpoints</h2>
      </div>

      <p className="text-sm text-basalt-muted-foreground">
        Gecko exposes two APIs. Both require a valid API key via the{" "}
        <Code>Authorization: Bearer gk_xxx</Code> header.
      </p>

      <div className="space-y-4">
        {endpoints.map((ep) => (
          <LayerCard key={ep.id}>
            <div className="space-y-3">
              <div className="space-y-2">
                <Label>{ep.label}</Label>
                <p className="text-xs text-basalt-muted-foreground">{ep.description}</p>
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1 flex items-center rounded-basalt-md bg-basalt-background ring-1 ring-basalt-border overflow-hidden">
                    <span
                      className={`shrink-0 px-3 py-2 text-xs font-mono font-semibold ${methodColors[ep.method]}`}
                    >
                      {ep.method}
                    </span>
                    <code className="min-w-0 flex-1 px-3 py-2 text-xs font-mono break-all select-all">
                      {baseUrl}
                      {ep.path}
                    </code>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Copy ${ep.label} endpoint`}
                    onClick={() => copy(`${baseUrl}${ep.path}`, ep.id)}
                  >
                    {copiedId === ep.id ? <Check /> : <Copy />}
                  </Button>
                </div>
              </div>

              {/* Collapsible response example */}
              <Collapsible>
                <CollapsibleTrigger>Example response</CollapsibleTrigger>
                <CollapsibleContent unstyled>
                  <pre className="mt-2 max-h-60 overflow-auto rounded-basalt-md bg-basalt-background p-3 text-xs font-mono ring-1 ring-basalt-border whitespace-pre-wrap">
                    {ep.response}
                  </pre>
                </CollapsibleContent>
              </Collapsible>
            </div>
          </LayerCard>
        ))}
      </div>
    </section>
  );
}

// =============================================================================
// API Keys Section
// =============================================================================

function ApiKeysSection({
  keys,
  loading,
  onRefresh,
}: {
  keys: ApiKey[];
  loading: boolean;
  onRefresh: () => void;
}) {
  const [creating, setCreating] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { copiedId, copy } = useCopyToClipboard();

  // Rename state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [renaming, setRenaming] = useState(false);

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState<ApiKey | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleCreate() {
    if (!newKeyName.trim()) return;
    setCreating(true);
    setError(null);

    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newKeyName.trim() }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to create key");
      }

      const data = await res.json();
      setRevealedKey(data.key);
      setNewKeyName("");
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create key");
    } finally {
      setCreating(false);
    }
  }

  async function handleRename(id: string) {
    if (!editName.trim()) return;
    setRenaming(true);

    try {
      const res = await fetch(`/api/keys/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName.trim() }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to rename key");
      }

      setEditingId(null);
      setEditName("");
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename key");
    } finally {
      setRenaming(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);

    try {
      const res = await fetch(`/api/keys/${deleteTarget.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to delete key");
      }

      setDeleteTarget(null);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete key");
    } finally {
      setDeleting(false);
    }
  }

  function startEditing(key: ApiKey) {
    setEditingId(key.id);
    setEditName(key.name);
  }

  function cancelEditing() {
    setEditingId(null);
    setEditName("");
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Key className="size-5 text-basalt-muted-foreground" strokeWidth={1.5} />
        <h2 className="text-lg font-semibold">API Keys</h2>
      </div>

      <p className="text-sm text-basalt-muted-foreground">
        Create and manage API keys for authenticating requests. Keys are shown only once when
        created — store them securely.
      </p>

      {error && (
        <Banner tone="danger" size="sm" icon={<AlertTriangle />}>
          {error}
        </Banner>
      )}

      {/* Create new key */}
      <LayerCard>
        <div className="space-y-4">
          <Label htmlFor="new-key-name">Create New Key</Label>
          <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
            <Input
              id="new-key-name"
              className="min-w-0 flex-1"
              placeholder="Key name (e.g. Shortcuts, n8n)"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              disabled={creating}
            />
            <Button onClick={handleCreate} disabled={creating || !newKeyName.trim()}>
              {creating ? <Loader2 className="animate-spin" /> : <Plus />}
              Create
            </Button>
          </div>
        </div>
      </LayerCard>

      {/* Key list */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <Skeleton key={i} variant="block" />
          ))}
        </div>
      ) : keys.length === 0 ? (
        <LayerCard>
          <LayerCard.Empty
            icon={<Key strokeWidth={1.5} />}
            title="No API keys yet"
            description="Create one to get started."
          />
        </LayerCard>
      ) : (
        <div className="space-y-2">
          {keys.map((k) => (
            <LayerCard key={k.id} padding="sm">
              <div className="flex items-center gap-3">
                <Key className="size-4 text-basalt-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  {editingId === k.id ? (
                    <div className="flex items-center gap-2">
                      <Input
                        className="min-w-0 flex-1"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleRename(k.id);
                          if (e.key === "Escape") cancelEditing();
                        }}
                        autoFocus
                        disabled={renaming}
                      />
                      <Button
                        aria-label="Save key name"
                        variant="outline"
                        size="icon"
                        onClick={() => handleRename(k.id)}
                        disabled={renaming || !editName.trim()}
                      >
                        {renaming ? <Loader2 className="animate-spin" /> : <Check />}
                      </Button>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm font-medium truncate">{k.name}</p>
                      <p className="text-xs text-basalt-muted-foreground">
                        Created {formatRelativeTime(k.createdAt)}
                        {k.lastUsed && (
                          <span className="ml-2">· Last used {formatRelativeTime(k.lastUsed)}</span>
                        )}
                      </p>
                    </>
                  )}
                </div>
                {editingId !== k.id && (
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => startEditing(k)}
                      title="Rename"
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget(k)}
                      title="Delete"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                )}
              </div>
            </LayerCard>
          ))}
        </div>
      )}

      {/* Revealed key dialog (shown once after creation) */}
      <Dialog open={!!revealedKey} onOpenChange={(open) => !open && setRevealedKey(null)}>
        <DialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            document.getElementById("new-key-name")?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>API Key Created</DialogTitle>
            <DialogDescription>
              Copy your API key now. You won&apos;t be able to see it again.
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 rounded-basalt-md bg-basalt-well px-3 py-2 text-xs font-mono break-all select-all">
              {revealedKey}
            </code>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Copy API key"
              onClick={() => revealedKey && copy(revealedKey, "revealed-key")}
            >
              {copiedId === "revealed-key" ? <Check /> : <Copy />}
            </Button>
          </div>

          <DialogFooter>
            <Button onClick={() => setRevealedKey(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete API Key</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{deleteTarget?.name}
              &rdquo;? Any integrations using this key will stop working.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

// =============================================================================
// API Test Section
// =============================================================================

function TestSection() {
  const [apiKey, setApiKey] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{
    status: number;
    body: unknown;
    durationMs: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { copiedId, copy } = useCopyToClipboard();

  async function handleTest() {
    if (!apiKey.trim()) {
      setError("Paste an API key to authenticate the request.");
      return;
    }

    setTesting(true);
    setResult(null);
    setError(null);

    try {
      const start = performance.now();
      const res = await fetch(`/api/v1/snapshot?date=${selectedDate}`, {
        headers: {
          Authorization: `Bearer ${apiKey.trim()}`,
        },
      });
      const durationMs = Math.round(performance.now() - start);

      const body = await res.json();
      setResult({ status: res.status, body, durationMs });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setTesting(false);
    }
  }

  const resultJson = result ? JSON.stringify(result.body, null, 2) : null;

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Play className="size-5 text-basalt-muted-foreground" strokeWidth={1.5} />
        <h2 className="text-lg font-semibold">Test API</h2>
      </div>

      <p className="text-sm text-basalt-muted-foreground">
        Send a test request to the snapshot endpoint. Paste one of your API keys below — it will be
        sent as the <Code>Authorization</Code> header.
      </p>

      {error && (
        <Banner tone="danger" size="sm" icon={<AlertTriangle />}>
          {error}
        </Banner>
      )}

      <LayerCard>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="test-api-key">API Key</Label>
            <Input
              id="test-api-key"
              type="password"
              placeholder="gk_..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </div>

          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-end">
            <div className="space-y-2 min-w-0 flex-1">
              <Label htmlFor="test-date">Date</Label>
              <Input
                id="test-date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>
            <Button onClick={handleTest} disabled={testing || !selectedDate || !apiKey.trim()}>
              {testing ? <Loader2 className="animate-spin" /> : <Play />}
              Send Request
            </Button>
          </div>

          {result && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <Badge tone={result.status >= 200 && result.status < 300 ? "success" : "danger"}>
                  <span className="font-mono">{result.status}</span>
                </Badge>
                <span className="text-xs text-basalt-muted-foreground tabular-nums">
                  {result.durationMs}ms
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => resultJson && copy(resultJson, "test-result")}
                  className="ml-auto"
                >
                  {copiedId === "test-result" ? <Check /> : <Copy />}
                  Copy
                </Button>
              </div>
              <pre className="max-h-80 overflow-auto rounded-basalt-md bg-basalt-background p-3 text-xs font-mono ring-1 ring-basalt-border">
                {resultJson}
              </pre>
            </div>
          )}
        </div>
      </LayerCard>
    </section>
  );
}

// =============================================================================
// Helpers
// =============================================================================

function formatRelativeTime(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const seconds = Math.floor(diff / 1000);

  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(isoString).toLocaleDateString();
}

// =============================================================================
// Main Page
// =============================================================================

export default function ApiPage() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchKeys = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/keys");
      if (res.ok) {
        const data = await res.json();
        setKeys(data.keys ?? []);
      }
    } catch {
      // Silently handle — UI will show empty state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchKeys();
  }, [fetchKeys]);

  return (
    <div className="space-y-8 max-w-2xl">
      <PageHeader
        title="API"
        description="Access your Gecko data programmatically. Manage API keys and test endpoints."
      />

      <EndpointSection />

      <Separator />

      <ApiKeysSection keys={keys} loading={loading} onRefresh={fetchKeys} />

      <Separator />

      <TestSection />
    </div>
  );
}
