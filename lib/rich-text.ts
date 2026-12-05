import sanitizeHtml from 'sanitize-html';

export function sanitizeRichText(html: string) {
  return sanitizeHtml(html, {
    allowedTags: ['p', 'br', 'h3', 'h4', 'strong', 'em', 'u', 'ul', 'ol', 'li', 'a'],
    allowedAttributes: { a: ['href'] },
    allowedSchemes: ['https', 'http', 'mailto'],
    allowProtocolRelative: false,
  });
}

export function richTextEditorHtml(body: string, bodyIsHtml: boolean) {
  if (bodyIsHtml) return sanitizeRichText(body);
  const escaped = body.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return escaped.split(/\r?\n/).map(line => '<p>' + line + '</p>').join('');
}

export function validateRichText(html: string, limit: number) {
  if (!html || html.length > limit * 4) return null;
  const body = sanitizeRichText(html);
  const text = sanitizeHtml(body, { allowedTags: [] })
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp);/gi, match => match.toLowerCase() === '&nbsp;' ? ' ' : 'x')
    .trim();
  return text && text.length <= limit && body.length <= limit * 4 ? body : null;
}
