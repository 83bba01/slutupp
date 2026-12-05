import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import sanitizeHtml from 'sanitize-html';
import { PrintFlyerButton } from '../../../../components/print-flyer-button';
import { db } from '../../../../lib/db';
import styles from './flyer.module.css';

function flyerExcerpt(body: string, isHtml: boolean) {
  const text = isHtml
    ? sanitizeHtml(body.replace(/<\/(?:p|h[34]|li)>|<br\s*\/?>/gi, '$& '), { allowedTags: [] })
      .replace(/&(amp|lt|gt);/g, (entity: string) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>' })[entity] ?? entity)
    : body;

  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= 340) return normalized;
  const excerpt = normalized.slice(0, 340);
  const lastSpace = excerpt.lastIndexOf(' ');
  return (lastSpace > 280 ? excerpt.slice(0, lastSpace) : excerpt) + '…';
}

export default async function CampaignFlyerPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ antal?: string }>;
}) {
  const [{ slug }, { antal }] = await Promise.all([params, searchParams]);
  const campaign = await db().campaign.findFirst({
    where: { slug, status: { in: ['published', 'closed'] } },
    select: { title: true, organizerName: true, recipient: true, shortCode: true, status: true,
      body: true, bodyIsHtml: true, image: { select: { campaignId: true } } },
  });
  if (!campaign) notFound();

  const campaignPath = '/kampanj/' + encodeURIComponent(slug);
  const url = new URL('/s/' + campaign.shortCode, process.env.APP_URL ?? 'https://tstv2.slutupp.se');
  const displayedUrl = new URL(url.pathname, 'https://www.slutupp.se');
  const qr = await QRCode.toDataURL(url.toString(), { width: 400, margin: 4 });
  const excerpt = flyerExcerpt(campaign.body, campaign.bodyIsHtml);
  const copies = antal === '2' ? 2 : 1;

  return <main className={styles.page} data-copies={copies}>
    <style>{copies === 2 ? '@page { size: A4 landscape; margin: 12mm; }' : '@page { size: A4 portrait; margin: 12mm; }'}</style>
    <div className={styles.toolbar}>
      <a href={campaignPath}>Till namninsamlingen</a>
      <div className={styles.printControls}>
        <nav className={styles.formats} aria-label="Utskriftsformat">
          <a href="?antal=1" aria-current={copies === 1 ? 'true' : undefined}>En flyer · stående A4</a>
          <a href="?antal=2" aria-current={copies === 2 ? 'true' : undefined}>Två flyers · liggande A4</a>
        </nav>
        <PrintFlyerButton />
      </div>
    </div>
    <div className={styles.sheet}>
      {Array.from({ length: copies }, (_, index) => <article className={styles.flyer} key={index}>
        <header>
          <p className={styles.eyebrow}>Namninsamling på SlutUpp</p>
          {index === 0 ? <h1 className={styles.title}>{campaign.title}</h1> : <h2 className={styles.title}>{campaign.title}</h2>}
        </header>
        <div className={campaign.image ? styles.media : styles.qrOnly}>
          {campaign.image && <img className={styles.cover} src={campaignPath + '/bild'} alt="" />}
          <div className={styles.scan}>
            <a href={qr} download="slutupp-kampanj-qr.png" aria-label="Ladda hem QR-koden">
              <img className={styles.qr} src={qr} width={112} height={112} alt="" />
            </a>
            <p>{campaign.status === 'published' ? 'Scanna med mobilen för att läsa mer och skriva under' : 'Scanna med mobilen för att läsa mer'}</p>
          </div>
        </div>
        <dl className={styles.meta}>
          <div><dt>Kampanj av</dt><dd>{campaign.organizerName}</dd></div>
          {campaign.recipient && <div><dt>Till</dt><dd>{campaign.recipient}</dd></div>}
        </dl>
        {excerpt && <p className={styles.excerpt}>{excerpt}</p>}
        <footer className={styles.invitation}>
          <a href={url.toString()}>Läs mer på {displayedUrl.host + displayedUrl.pathname}</a>
          <p className={styles.promotion}>Skapa en gratis kampanj med namninsamling och stöd för donationer på <a href="https://www.slutupp.se">www.slutupp.se</a></p>
        </footer>
      </article>)}
    </div>
  </main>;
}
