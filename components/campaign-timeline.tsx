import { RichTextBody } from './rich-text-body';
import { elapsedTime } from '../lib/relative-time';

const milestoneIcons: Readonly<Record<number, string>> = {
  10: '🌱', 25: '💡', 50: '✨', 100: '🎯', 500: '🔥', 1000: '⭐',
  2500: '🤝', 5000: '📣', 7500: '🧭', 10000: '🚀', 15000: '🪁',
  20000: '🗺️', 25000: '🌊', 30000: '🏅', 40000: '🎖️', 50000: '🏆',
  60000: '🎉', 80000: '🎊', 100000: '💎', 150000: '⚡', 200000: '🌄',
  250000: '🌍', 300000: '🗻', 350000: '🪐', 400000: '☀️', 450000: '🌌', 500000: '👑',
};

const stockholmDate = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'medium', timeZone: 'Europe/Stockholm' });

export function CampaignTimeline({ milestones, updates, now }: {
  milestones: { threshold: number; reachedAt: Date }[];
  updates: { id: string; title: string; body: string; bodyIsHtml: boolean; createdAt: Date }[];
  now: number;
}) {
  const events = [
    ...milestones.map(milestone => ({ kind: 'milestone' as const, date: milestone.reachedAt, ...milestone })),
    ...updates.map(update => ({ kind: 'update' as const, date: update.createdAt, ...update })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  if (!events.length) return null;
  return <section aria-labelledby="campaign-timeline-title">
    <h2 id="campaign-timeline-title">Tidslinje</h2>
    <ol className="campaign-timeline" role="list">
      {events.map(event => {
        const isUpdate = event.kind === 'update';
        return <li key={isUpdate ? 'update-' + event.id : 'milestone-' + event.threshold}
          id={isUpdate ? 'uppdatering-' + event.id : undefined} className={isUpdate ? 'campaign-timeline-update' : undefined}>
          <span className="campaign-timeline-icon" aria-hidden="true">
            {isUpdate ? '📝' : milestoneIcons[event.threshold] ?? '🏁'}
          </span>
          <div>
            {isUpdate ? <h3>{event.title}</h3> : <strong>{event.threshold.toLocaleString('sv-SE')} underskrifter nådda</strong>}
            <time dateTime={event.date.toISOString()} title={stockholmDate.format(event.date)}>
              {isUpdate ? stockholmDate.format(event.date) : elapsedTime(event.date, now)}
            </time>
            {isUpdate && <RichTextBody body={event.body} bodyIsHtml={event.bodyIsHtml} />}
          </div>
        </li>;
      })}
    </ol>
  </section>;
}
