"use client";

import { Banner } from "@nocoo/basalt/components/banner";
import { Button } from "@nocoo/basalt/components/button";
import { Input } from "@nocoo/basalt/components/input";
import { Label } from "@nocoo/basalt/components/label";
import { LayerCard } from "@nocoo/basalt/components/layer-card";
import { PageHeader } from "@nocoo/basalt/components/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@nocoo/basalt/components/select";
import { Separator } from "@nocoo/basalt/components/separator";
import { Skeleton } from "@nocoo/basalt/components/skeleton";
import { Switch } from "@nocoo/basalt/components/switch";
import {
  AlertTriangle,
  Bell,
  Check,
  Globe,
  Loader2,
  Mail,
  Sparkles,
  User,
} from "@nocoo/basalt/icons";
import { useEffect, useState } from "react";

import { type MeUser, useMe } from "@/hooks/use-me";

// ---------------------------------------------------------------------------
// Settings Page
// ---------------------------------------------------------------------------

export default function SettingsPage() {
  const { user } = useMe();

  return (
    <div className="space-y-8 max-w-2xl">
      <PageHeader title="Settings" description="Manage your profile and preferences." />

      {/* Profile section */}
      <ProfileSection user={user} />

      <Separator />

      {/* Timezone section */}
      <TimezoneSection />

      <Separator />

      {/* Notifications section */}
      <NotificationsSection />
    </div>
  );
}

// =============================================================================
// Profile Section (read-only, data from Google OAuth)
// =============================================================================

function ProfileSection({ user }: { user: MeUser | null }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <User className="size-5 text-basalt-muted-foreground" strokeWidth={1.5} />
        <h2 className="text-lg font-semibold">Profile</h2>
      </div>

      <LayerCard>
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="size-14 shrink-0 rounded-basalt-full bg-basalt-well flex items-center justify-center ring-2 ring-basalt-border">
              <User className="size-6 text-basalt-muted-foreground" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium">{user?.name ?? "—"}</p>
              <p className="text-sm text-basalt-muted-foreground">Managed by Cloudflare Access</p>
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InfoField icon={<User className="size-4" />} label="Name" value={user?.name ?? "—"} />
            <InfoField
              icon={<Mail className="size-4" />}
              label="Email"
              value={user?.email ?? "—"}
            />
          </div>
        </div>
      </LayerCard>
    </section>
  );
}

function InfoField({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex items-center gap-2 text-basalt-muted-foreground">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <p className="text-sm font-medium truncate">{value}</p>
    </div>
  );
}

// =============================================================================
// Timezone Section
// =============================================================================

/** Common IANA timezones — mirrored from lib/timezone.ts for client use. */
const COMMON_TIMEZONES = [
  { value: "Asia/Shanghai", label: "China Standard Time (UTC+8)" },
  { value: "Asia/Tokyo", label: "Japan Standard Time (UTC+9)" },
  { value: "Asia/Seoul", label: "Korea Standard Time (UTC+9)" },
  { value: "Asia/Taipei", label: "Taipei Standard Time (UTC+8)" },
  { value: "Asia/Hong_Kong", label: "Hong Kong Time (UTC+8)" },
  { value: "Asia/Singapore", label: "Singapore Time (UTC+8)" },
  { value: "Asia/Kolkata", label: "India Standard Time (UTC+5:30)" },
  { value: "Asia/Dubai", label: "Gulf Standard Time (UTC+4)" },
  { value: "Europe/London", label: "Greenwich Mean Time (UTC+0/+1)" },
  { value: "Europe/Paris", label: "Central European Time (UTC+1/+2)" },
  { value: "Europe/Berlin", label: "Central European Time (UTC+1/+2)" },
  { value: "Europe/Moscow", label: "Moscow Standard Time (UTC+3)" },
  { value: "America/New_York", label: "Eastern Time (UTC-5/-4)" },
  { value: "America/Chicago", label: "Central Time (UTC-6/-5)" },
  { value: "America/Denver", label: "Mountain Time (UTC-7/-6)" },
  { value: "America/Los_Angeles", label: "Pacific Time (UTC-8/-7)" },
  { value: "America/Anchorage", label: "Alaska Time (UTC-9/-8)" },
  { value: "Pacific/Honolulu", label: "Hawaii Time (UTC-10)" },
  { value: "Pacific/Auckland", label: "New Zealand Time (UTC+12/+13)" },
  { value: "Australia/Sydney", label: "Australian Eastern Time (UTC+10/+11)" },
];

function TimezoneSection() {
  const [timezone, setTimezone] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch current timezone on mount
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/settings/timezone");
        if (res.ok) {
          const data = await res.json();
          setTimezone(data.timezone);
        }
      } catch {
        // Fall back to default
        setTimezone("Asia/Shanghai");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function handleChange(newTz: string) {
    setTimezone(newTz);
    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      const res = await fetch("/api/settings/timezone", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timezone: newTz }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to save timezone");
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save timezone");
    } finally {
      setSaving(false);
    }
  }

  function handleDetect() {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (detected && detected !== timezone) {
      handleChange(detected);
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Globe className="size-5 text-basalt-muted-foreground" strokeWidth={1.5} />
        <h2 className="text-lg font-semibold">Timezone</h2>
      </div>

      <p className="text-sm text-basalt-muted-foreground">
        Your timezone determines how daily boundaries are calculated for stats, charts, and AI
        analysis.
      </p>

      {error && (
        <Banner tone="danger" size="sm" icon={<AlertTriangle />}>
          {error}
        </Banner>
      )}

      <LayerCard>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="timezone-select">Timezone</Label>
            {loading ? (
              <Skeleton variant="block" height="2.5rem" />
            ) : (
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <Select value={timezone} onValueChange={handleChange} disabled={saving}>
                    <SelectTrigger id="timezone-select" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {/* If the current timezone isn't in COMMON_TIMEZONES, show it as a custom option */}
                      {!COMMON_TIMEZONES.some((t) => t.value === timezone) && timezone && (
                        <SelectItem value={timezone}>{timezone}</SelectItem>
                      )}
                      {COMMON_TIMEZONES.map((tz) => (
                        <SelectItem key={tz.value} value={tz.value}>
                          {tz.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button variant="outline" onClick={handleDetect} disabled={saving}>
                  Detect
                </Button>
              </div>
            )}
          </div>

          {/* Status */}
          <div className="flex items-center gap-2 text-xs text-basalt-muted-foreground">
            {saving && <span>Saving...</span>}
            {saved && (
              <span className="flex items-center gap-1 text-basalt-success">
                <Check className="size-3" /> Saved
              </span>
            )}
          </div>
        </div>
      </LayerCard>
    </section>
  );
}

// =============================================================================
// Notifications Section
// =============================================================================

interface NotificationSettings {
  autoSummarize: boolean;
  emailEnabled: boolean;
  emailAddress: string;
}

function NotificationsSection() {
  const [settings, setSettings] = useState<NotificationSettings>({
    autoSummarize: false,
    emailEnabled: false,
    emailAddress: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Load settings on mount
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/settings/notifications");
        if (res.ok) {
          const data = await res.json();
          setSettings({
            autoSummarize: data.autoSummarize ?? false,
            emailEnabled: data.emailEnabled ?? false,
            emailAddress: data.emailAddress ?? "",
          });
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function handleSave(updates: Partial<NotificationSettings>) {
    const newSettings = { ...settings, ...updates };
    setSettings(newSettings);
    setSaving(true);
    setSaved(false);

    try {
      const res = await fetch("/api/settings/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newSettings),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Bell className="size-5 text-basalt-muted-foreground" strokeWidth={1.5} />
          <h2 className="text-lg font-semibold">Notifications</h2>
        </div>
        <LayerCard>
          <div className="flex items-center justify-center py-4">
            <Loader2 className="size-5 animate-spin text-basalt-muted-foreground" />
          </div>
        </LayerCard>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Bell className="size-5 text-basalt-muted-foreground" strokeWidth={1.5} />
        <h2 className="text-lg font-semibold">Notifications</h2>
      </div>

      <p className="text-sm text-basalt-muted-foreground">
        Configure automatic analysis and email notifications for your daily reports.
      </p>

      <LayerCard>
        <div className="space-y-4">
          {/* Auto-summarize toggle */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-basalt-md bg-basalt-well">
                <Sparkles className="size-5 text-basalt-muted-foreground" strokeWidth={1.5} />
              </div>
              <div className="min-w-0">
                <Label htmlFor="auto-summarize">Auto-summarize</Label>
                <p className="mt-1 text-xs text-basalt-muted-foreground">
                  Automatically generate AI summaries for your daily screen time.
                </p>
              </div>
            </div>
            <Switch
              id="auto-summarize"
              checked={settings.autoSummarize}
              onCheckedChange={(checked) => handleSave({ autoSummarize: checked })}
              disabled={saving}
            />
          </div>

          <Separator />

          {/* Email notifications */}
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-basalt-md bg-basalt-well">
                  <Mail className="size-5 text-basalt-muted-foreground" strokeWidth={1.5} />
                </div>
                <div className="min-w-0">
                  <Label htmlFor="email-notifications">Email notifications</Label>
                  <p className="mt-1 text-xs text-basalt-muted-foreground">
                    Receive daily analysis reports via email.
                  </p>
                </div>
              </div>
              <Switch
                id="email-notifications"
                checked={settings.emailEnabled}
                onCheckedChange={(checked) => handleSave({ emailEnabled: checked })}
                disabled={saving}
              />
            </div>

            {/* Email address input - only show when enabled */}
            {settings.emailEnabled && (
              <div className="space-y-2 sm:ml-12">
                <Label htmlFor="email-address">Email address</Label>
                <Input
                  id="email-address"
                  type="email"
                  placeholder="your@email.com"
                  value={settings.emailAddress}
                  onChange={(e) => setSettings((s) => ({ ...s, emailAddress: e.target.value }))}
                  onBlur={() => handleSave({ emailAddress: settings.emailAddress })}
                  disabled={saving}
                  className="w-full max-w-sm"
                />
              </div>
            )}
          </div>

          {/* Status */}
          {(saving || saved) && (
            <div className="flex items-center gap-2 text-xs text-basalt-muted-foreground">
              {saving && <span>Saving...</span>}
              {saved && (
                <span className="flex items-center gap-1 text-basalt-success">
                  <Check className="size-3" /> Saved
                </span>
              )}
            </div>
          )}
        </div>
      </LayerCard>
    </section>
  );
}
