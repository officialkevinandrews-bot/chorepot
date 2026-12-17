import { Copy, Flame, MessageCircle, Share2, Sparkles, Star, Target, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  SITE_ORIGIN,
  childWeeklySummary,
  currentWeekKey,
  money,
  tryNativeAndroidShare,
  type Family,
} from "./model";

export type WeeklyRecapStats = {
  approvedChoresThisWeek: number;
  earnedPenceThisWeek: number;
  starsEarnedThisWeek: number;
  topStreakDays: number;
  goalsReachedCount: number;
  activeGoalsCount: number;
};

export function computeWeeklyRecapStats(family: Family): WeeklyRecapStats {
  const thisWeek = currentWeekKey();
  const children = family.members.filter((m) => m.role === "child");

  let earnedPenceThisWeek = 0;
  for (const child of children) {
    earnedPenceThisWeek += childWeeklySummary(family.state, child.id).earnedThisWeek;
  }

  const approvedChoresThisWeek = family.state.chores.filter((c) => {
    if (c.status !== "approved") return false;
    const wk = c.weekKey ?? (c.submittedAt ? currentWeekKey(new Date(c.submittedAt)) : thisWeek);
    return wk === thisWeek;
  }).length;

  let starsEarnedThisWeek = 0;
  for (const ev of family.config?.buddyEvents ?? []) {
    if (ev.kind === "chore_approved" && ev.weekKey === thisWeek) {
      starsEarnedThisWeek += (ev.stars ?? 0) + (ev.bonusStars ?? 0);
    }
  }

  let topStreakDays = 0;
  for (const child of children) {
    const streak = family.buddies?.[child.id]?.streakDays ?? 0;
    if (streak > topStreakDays) topStreakDays = streak;
  }

  const goalsReachedCount = family.state.goals.filter(
    (g) => g.achieved || g.saved >= g.target,
  ).length;

  return {
    approvedChoresThisWeek,
    earnedPenceThisWeek,
    starsEarnedThisWeek,
    topStreakDays,
    goalsReachedCount,
    activeGoalsCount: family.state.goals.length,
  };
}

export function WeeklyFamilyRecapCard({
  family,
  paydayLabel,
  onOpenPayday,
}: {
  family: Family;
  paydayLabel: string;
  onOpenPayday: () => void;
}) {
  const stats = computeWeeklyRecapStats(family);
  const hasWins =
    stats.approvedChoresThisWeek > 0 ||
    stats.earnedPenceThisWeek > 0 ||
    stats.starsEarnedThisWeek > 0 ||
    stats.topStreakDays > 0;

  const shareMessage =
    "We’ve been using Chorepot for our kids’ chores and pocket money—it’s made mornings and payday so much calmer! Free 14-day UK trial here: " +
    SITE_ORIGIN;

  function handleShare(channel: "whatsapp" | "native" | "copy") {
    if (channel === "whatsapp") {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(shareMessage)}`,
        "_blank",
        "noopener,noreferrer",
      );
      return;
    }
    if (channel === "native") {
      if (tryNativeAndroidShare("Try Chorepot for family chores", shareMessage, SITE_ORIGIN)) {
        return;
      }
      if (typeof navigator !== "undefined" && navigator.share) {
        void navigator
          .share({
            title: "Chorepot — Family chores & pocket money",
            text: shareMessage,
            url: SITE_ORIGIN,
          })
          .catch(() => undefined);
        return;
      }
    }
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard
        .writeText(shareMessage)
        .then(() => toast.success("Recommendation copied — ready to share with another parent!"));
    }
  }

  return (
    <section className="weekly-recap-card" aria-label="Weekly family recap">
      <div className="weekly-recap-head">
        <div>
          <span className="eyebrow flex items-center gap-1">
            <Sparkles size={12} className="text-primary" /> WEEKLY FAMILY RECAP
          </span>
          <h2>{hasWins ? "Look at this week’s teamwork!" : "Ready for a brilliant week"}</h2>
          <p className="m-0 text-xs text-muted-foreground">{paydayLabel}</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onOpenPayday}>
          <Trophy size={14} /> Payday summary
        </Button>
      </div>

      <div className="weekly-recap-stats">
        <div className="weekly-recap-stat">
          <span className="weekly-recap-icon mint">
            <Trophy size={16} />
          </span>
          <div>
            <strong>{stats.approvedChoresThisWeek}</strong>
            <span>Chores approved</span>
          </div>
        </div>
        <div className="weekly-recap-stat">
          <span className="weekly-recap-icon amber">
            <Star size={16} />
          </span>
          <div>
            <strong>+{stats.starsEarnedThisWeek}⭐</strong>
            <span>Care Stars earned</span>
          </div>
        </div>
        <div className="weekly-recap-stat">
          <span className="weekly-recap-icon peach">
            <Flame size={16} />
          </span>
          <div>
            <strong>
              {stats.topStreakDays} {stats.topStreakDays === 1 ? "day" : "days"}
            </strong>
            <span>Top Buddy streak</span>
          </div>
        </div>
        <div className="weekly-recap-stat">
          <span className="weekly-recap-icon lavender">
            <Target size={16} />
          </span>
          <div>
            <strong>
              {stats.goalsReachedCount > 0
                ? `${stats.goalsReachedCount} reached`
                : money(stats.earnedPenceThisWeek)}
            </strong>
            <span>{stats.goalsReachedCount > 0 ? "Savings milestones" : "Earned this week"}</span>
          </div>
        </div>
      </div>

      <div className="weekly-recap-share">
        <div className="min-w-0 flex-1">
          <strong className="block text-xs font-extrabold text-foreground">
            Loving calmer chore days?
          </strong>
          <span className="text-[11px] text-muted-foreground">
            Share Chorepot with another parent—no private family details are ever included.
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleShare("whatsapp")}
          >
            <MessageCircle size={13} /> WhatsApp
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleShare("native")}
          >
            <Share2 size={13} /> Share
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Copy Chorepot share link"
            onClick={() => handleShare("copy")}
          >
            <Copy size={13} />
          </Button>
        </div>
      </div>
    </section>
  );
}
