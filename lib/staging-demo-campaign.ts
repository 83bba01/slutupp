import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomInt } from 'node:crypto';
import { publishCampaign } from './campaigns';
import { db } from './db';

const slug = 'parker-for-alla-test';
const total = 30000;
const names = ['Alva', 'Noah', 'Fatima', 'Elin', 'Viktor', 'Mira', 'Amir', 'Sofia', 'Liv', 'Johan', 'Leila', 'Nils', 'Linn', 'Hugo', 'Maja', 'Samir'];
const familyNames = ['Lind', 'Holm', 'Berg', 'Abdi', 'Lund', 'Sjöberg', 'Åström', 'Ali', 'Ek', 'Norén', 'Larsson', 'Said'];
const comments = [
  'En grön plats i närheten gör det lättare att komma ut varje dag.',
  'Vi behöver fler trygga gångvägar och bättre belysning i parkerna.',
  'Barn och ungdomar behöver ytor där de kan leka och träffas gratis.',
  'Satsa på fler sittplatser längs gångvägarna så att fler kan ta en promenad.',
  'Parkerna binder ihop stadsdelarna och ger plats åt både människor och natur.',
  'Bevara de gamla träden och plantera fler där det saknas skugga.',
  'Låt boende vara med när kommunen planerar nästa steg.',
  'Gör entréer och stigar tillgängliga för alla, året runt.',
];
const additions = [
  'Jag hoppas att kommunen lyssnar.', 'Det skulle märkas i min vardag.', 'Det är en investering för nästa generation.',
  'Fler bänkar och skugga skulle göra stor skillnad.', 'Det gäller särskilt för de minsta parkerna.',
  'Jag ser gärna att förslaget tas upp vid nästa möte.', 'Det borde gå att börja redan den här säsongen.',
];

export async function seedStagingCampaign(categoryId: number) {
  if (process.env.SLUTUPP_STAGING !== '1') throw new Error('Staging only');
  const campaign = await db().campaign.findUnique({ where: { slug } }) ?? await publishCampaign({
    slug, title: 'Parker för alla', organizerName: 'SlutUpps testmiljö', recipient: 'Kommunens parkförvaltning',
    body: 'Våra parker ska vara öppna, trygga och tillgängliga för alla. Vi vill att kommunen rustar upp gångvägarna, förbättrar belysningen och gör plats för både lek och vila.\n\nStöd förslaget om du vill se gröna mötesplatser som fungerar året runt. Den här kampanjen visar hur SlutUpp fungerar med en större namninsamling.',
    categoryIds: [categoryId], visibility: 'public',
  });
  const cover = await readFile(join(process.cwd(), 'public', 'demo', 'tantolunden.webp'));
  await db().campaignImage.createMany({ data: [{ campaignId: campaign.id, content: cover }], skipDuplicates: true });
  const demo = { campaignId: campaign.id, email: { startsWith: 'demo-park-', endsWith: '@example.invalid' } };
  const existing = await db().signature.count({ where: { ...demo, commentVisible: true, status: 'confirmed' } });
  if (existing === total && campaign.confirmedSignatureCount >= total) return existing;
  if (existing < total) {
    for (let start = 0; start < total; start += 750) {
      const now = Date.now();
      await db().$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM Campaign WHERE id = ${campaign.id} FOR UPDATE`;
        const inserted = await tx.signature.createMany({
          skipDuplicates: true,
          data: Array.from({ length: Math.min(750, total - start) }, (_, index) => {
            const countryCode = ['SE', 'SE', 'SE', 'SE', 'NO', 'DK', 'FI'][randomInt(7)];
            const createdAt = new Date(now - randomInt(35 * 86400000));
            return {
              campaignId: campaign.id, firstName: names[randomInt(names.length)], lastName: familyNames[randomInt(familyNames.length)],
              email: `demo-park-${start + index}@example.invalid`, countryCode,
              postalCode: String(randomInt(countryCode === 'NO' || countryCode === 'DK' ? 1000 : 10000,
                countryCode === 'NO' || countryCode === 'DK' ? 10000 : 100000)),
              comment: comments[randomInt(comments.length)] + ' ' + additions[randomInt(additions.length)],
              commentVisible: true, emailUpdatesOptIn: false, status: 'confirmed', createdAt, confirmedAt: createdAt,
            };
          }),
        });
        if (inserted.count) await tx.campaign.update({
          where: { id: campaign.id },
          data: { publicCommentCount: { increment: inserted.count } },
        });
      });
    }
  }
  await db().$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM Campaign WHERE id = ${campaign.id} FOR UPDATE`;
    const confirmedSignatureCount = await tx.signature.count({ where: { campaignId: campaign.id, status: 'confirmed' } });
    await tx.campaign.update({ where: { id: campaign.id }, data: { confirmedSignatureCount } });
    const definitions = await tx.milestoneDefinition.findMany({
      where: { enabled: true, threshold: { lte: confirmedSignatureCount } }, select: { threshold: true },
    });
    for (const { threshold } of definitions) {
      const signature = await tx.signature.findFirst({
        where: { campaignId: campaign.id, status: 'confirmed' },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], skip: threshold - 1, select: { confirmedAt: true },
      });
      if (signature?.confirmedAt) await tx.campaignMilestone.createMany({
        data: [{ campaignId: campaign.id, threshold, reachedAt: signature.confirmedAt }], skipDuplicates: true,
      });
    }
  });
  const count = await db().signature.count({ where: { ...demo, commentVisible: true, status: 'confirmed' } });
  if (count !== total) throw new Error('The staging fixture must contain 30000 signatures with comments');
  return count;
}
