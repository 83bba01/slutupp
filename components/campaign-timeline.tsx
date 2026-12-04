import { elapsedTime } from '../lib/relative-time';

const milestoneIcons: Readonly<Record<number, string>> = {
  10: '🌱', 25: '💡', 50: '✨', 100: '🎯', 500: '🔥', 1000: '⭐',
  2500: '🤝', 5000: '📣', 7500: '🧭', 10000: '🚀', 15000: '🪁',
  20000: '🗺️', 25000: '🌊', 30000: '🏅', 40000: '🎖️', 50000: '🏆',
  60000: '🎉', 80000: '🎊', 100000: '💎', 150000: '⚡', 200000: '🌄',
  250000: '🌍', 300000: '🗻', 350000: '🪐', 400000: '☀️', 450000: '🌌', 500000: '👑',
};

export function CampaignTimeline({ milestones, now }: {
  milestones: { threshold: number; reachedAt: Date }[];
  now: number;
}) {
  if (!milestones.length) return null;
  return <section aria-labelledby="campaign-timeline-title">
    <h2 id="campaign-timeline-title">Tidslinje</h2>
    <ol className="campaign-timeline" role="list">
      {milestones.map(({ threshold, reachedAt }) => <li key={threshold}>
        <span className="campaign-timeline-icon" aria-hidden="true">{milestoneIcons[threshold] ?? '🏁'}</span>
        <div>
          <strong>{threshold.toLocaleString('sv-SE')} underskrifter nådda</strong>
          <time dateTime={reachedAt.toISOString()}
            title={reachedAt.toLocaleString('sv-SE', { timeZone: 'Europe/Stockholm' })}>{elapsedTime(reachedAt, now)}</time>
        </div>
      </li>)}
    </ol>
  </section>;
}
