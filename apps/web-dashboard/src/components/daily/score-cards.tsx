/**
 * Score cards component for the daily review page.
 *
 * Displays 4 dimension score cards (focus, deepWork, switchRate, concentration)
 * plus a weighted overall score.
 * Color coding: <40 red, 40-70 amber, >70 green.
 *
 * Design: basalt L2 card (rounded-basalt-card bg-basalt-secondary), inner elements
 * step back to L1 (rounded-basalt-widget bg-basalt-card).
 */

"use client";

import { LayerCard } from "@nocoo/basalt/components/layer-card";

import type { DailyScores } from "@/services/daily-stats";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ScoreCardsProps {
  scores: DailyScores;
  className?: string;
}

interface ScoreDimension {
  key: keyof DailyScores;
  label: string;
  description: string;
  weight: number;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const SCORE_DIMENSIONS: ScoreDimension[] = [
  {
    key: "focus",
    label: "Focus",
    description: "Active time / total span",
    weight: 0.3,
  },
  {
    key: "deepWork",
    label: "Deep Work",
    description: "Extended sessions (30min+)",
    weight: 0.3,
  },
  {
    key: "switchRate",
    label: "Context Switches",
    description: "Deep app switches (≥5min dwell)",
    weight: 0.2,
  },
  {
    key: "concentration",
    label: "Concentration",
    description: "Top 3 apps % of total",
    weight: 0.2,
  },
];

// ---------------------------------------------------------------------------
// Color utilities
// ---------------------------------------------------------------------------

/** Get score color based on value: <40 red, 40-70 amber, >70 green. */
export function getScoreColor(score: number): {
  text: string;
  bg: string;
  ring: string;
  stroke: string;
} {
  if (score > 70) {
    return {
      text: "text-basalt-success",
      bg: "bg-basalt-success-tint",
      ring: "ring-basalt-success/30",
      stroke: "hsl(var(--basalt-success))",
    };
  }
  if (score >= 40) {
    return {
      text: "text-basalt-warning",
      bg: "bg-basalt-warning-tint",
      ring: "ring-basalt-warning/30",
      stroke: "hsl(var(--basalt-warning))",
    };
  }
  return {
    text: "text-basalt-danger",
    bg: "bg-basalt-danger-tint",
    ring: "ring-basalt-danger/30",
    stroke: "hsl(var(--basalt-danger))",
  };
}

/** Get score label based on value. */
export function getScoreLabel(score: number): string {
  if (score >= 85) return "Excellent";
  if (score >= 70) return "Good";
  if (score >= 55) return "Fair";
  if (score >= 40) return "Needs Work";
  return "Poor";
}

// ---------------------------------------------------------------------------
// SVG Ring (lightweight score visualization)
// ---------------------------------------------------------------------------

function ScoreRing({
  score,
  size = 72,
  strokeWidth = 5,
}: {
  score: number;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(100, score));
  const dashOffset = circumference - (progress / 100) * circumference;
  const color = getScoreColor(score);

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        {/* Background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-basalt-muted/20"
        />
        {/* Progress arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color.stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <span
        className={`absolute text-base font-semibold font-display tracking-tight tabular-nums ${color.text}`}
      >
        {score}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Components
// ---------------------------------------------------------------------------

function DimensionCard({ dimension, score }: { dimension: ScoreDimension; score: number }) {
  const color = getScoreColor(score);

  return (
    <div className="min-w-0 rounded-basalt-md bg-basalt-well p-3">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs text-basalt-muted-foreground">{dimension.label}</span>
        <span className="text-xs text-basalt-muted-foreground tabular-nums">
          {Math.round(dimension.weight * 100)}%
        </span>
      </div>
      <div className="flex items-baseline gap-2">
        <span
          className={`text-xl font-semibold font-display tracking-tight tabular-nums ${color.text}`}
        >
          {score}
        </span>
        <span className="text-xs text-basalt-muted-foreground">/ 100</span>
      </div>
      <p className="mt-1 text-xs text-basalt-muted-foreground">{dimension.description}</p>
    </div>
  );
}

export function ScoreCards({ scores, className }: ScoreCardsProps) {
  const overallColor = getScoreColor(scores.overall);

  return (
    <LayerCard className={className}>
      <LayerCard.Header>
        <LayerCard.Title>Productivity Score</LayerCard.Title>
      </LayerCard.Header>
      <LayerCard.Body>
        {/* Overall score */}
        <div className="flex items-center gap-4 mb-4">
          <ScoreRing score={scores.overall} size={72} strokeWidth={6} />
          <div className="min-w-0">
            <p
              className={`text-xl md:text-2xl font-semibold font-display tracking-tight ${overallColor.text}`}
            >
              {getScoreLabel(scores.overall)}
            </p>
            <p className="text-xs text-basalt-muted-foreground">Overall weighted score</p>
          </div>
        </div>

        {/* Dimension cards grid */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SCORE_DIMENSIONS.map((dim) => (
            <DimensionCard key={dim.key} dimension={dim} score={scores[dim.key]} />
          ))}
        </div>
      </LayerCard.Body>
    </LayerCard>
  );
}
