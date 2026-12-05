import sanitizeHtml from 'sanitize-html';

export function sanitizeUpdateHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags: ['p', 'br', 'h3', 'h4', 'strong', 'em', 'ul', 'ol', 'li', 'a'],
    allowedAttributes: { a: ['href'] },
    allowedSchemes: ['https', 'http', 'mailto'],
    allowProtocolRelative: false,
  });
}

export function updateEditorHtml(body: string, bodyIsHtml: boolean) {
  if (bodyIsHtml) return sanitizeUpdateHtml(body);
  const escaped = body.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return escaped.split(/\r?\n/).map(line => '<p>' + line + '</p>').join('');
}
