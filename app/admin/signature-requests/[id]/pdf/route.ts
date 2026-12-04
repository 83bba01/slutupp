import PDFDocument from 'pdfkit';
import { Readable } from 'node:stream';
import { adminAccess } from '../../../../../lib/campaign-tools';
import { db } from '../../../../../lib/db';

export const dynamic = 'force-dynamic';

const date = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'medium', timeZone: 'Europe/Stockholm' });
const column = { number: 44, name: 90, postcode: 322, country: 412, signed: 467 };

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await adminAccess()) return new Response('Sign in as an administrator.', { status: 401 });
  const record = await db().signatureRequest.findUnique({
    where: { id: (await params).id },
    select: { campaign: { select: { id: true, slug: true, title: true, organizerName: true, recipient: true, confirmedSignatureCount: true } } },
  });
  if (!record) return new Response('Signature request not found.', { status: 404 });

  const campaign = record.campaign;
  const pdf = new PDFDocument({ size: 'A4', margin: 44, autoFirstPage: false, info: { Title: 'Underskrifter – ' + campaign.title } });
  const stream = Readable.toWeb(pdf) as ReadableStream<Uint8Array>;
  const inline = new URL(request.url).searchParams.get('download') !== '1';

  async function render() {
    let line = 0;
    let page = 0;
    let cursor: string | undefined;
    function header() {
      pdf.addPage();
      pdf.fillColor('#174334').font('Helvetica-Bold').fontSize(18).text(campaign.title, 44, 44, { width: 505 });
      pdf.fillColor('#374151').font('Helvetica').fontSize(10)
        .text('Namninsamling · ' + campaign.confirmedSignatureCount.toLocaleString('sv-SE') + ' bekräftade underskrifter')
        .text('Kampanjansvarig: ' + campaign.organizerName).text('Mottagare: ' + campaign.recipient);
      const y = pdf.y + 14;
      pdf.rect(40, y - 5, 517, 20).fill('#eaf1ed');
      pdf.fillColor('#174334').font('Helvetica-Bold');
      pdf.text('#', column.number, y).text('Namn', column.name, y)
        .text('Postnummer', column.postcode, y).text('Land', column.country, y).text('Datum', column.signed, y);
      pdf.fillColor('#374151').font('Helvetica').fontSize(9).text('SlutUpp · Sida ' + ++page, 44, 800, { lineBreak: false });
      pdf.y = y + 22;
    }
    header();

    for (;;) {
      if (request.signal.aborted || pdf.destroyed) break;
      const batch = await db().signature.findMany({
        where: { campaignId: campaign.id, status: 'confirmed', ...(cursor ? { id: { gt: cursor } } : {}) },
        orderBy: { id: 'asc' }, take: 500,
        select: { id: true, firstName: true, lastName: true, postalCode: true, countryCode: true, confirmedAt: true },
      });
      if (!batch.length) break;
      for (const signature of batch) {
        const name = signature.firstName + ' ' + signature.lastName;
        const height = Math.max(19, pdf.heightOfString(name, { width: 224 }) + 8);
        if (pdf.y + height > 775) header();
        const y = pdf.y;
        if (++line % 2 === 0) pdf.rect(40, y - 3, 517, height).fill('#f5f7f5');
        pdf.fillColor('#17241d').text(String(line), column.number, y, { width: 40, lineBreak: false })
          .text(name, column.name, y, { width: 224 })
          .text(signature.postalCode, column.postcode, y, { width: 85, lineBreak: false })
          .text(signature.countryCode ?? '', column.country, y, { width: 48, lineBreak: false })
          .text(signature.confirmedAt ? date.format(signature.confirmedAt) : '', column.signed, y, { width: 84, lineBreak: false });
        pdf.y = y + height;
      }
      cursor = batch.at(-1)?.id;
      if (batch.length < 500) break;
    }
    if (!line && !pdf.destroyed) pdf.text('Inga bekräftade underskrifter.', 44, pdf.y + 8);
    if (!pdf.destroyed) pdf.end();
  }
  void render().catch(error => pdf.destroy(error instanceof Error ? error : new Error('PDF generation failed')));

  return new Response(stream, { headers: {
    'Content-Type': 'application/pdf', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': (inline ? 'inline' : 'attachment') + '; filename="underskrifter-' + campaign.slug.replace(/[^a-z0-9-]/g, '') + '.pdf"',
  } });
}
