import { sanitizeRichText } from '../lib/rich-text';

export function RichTextBody({ body, bodyIsHtml }: { body: string; bodyIsHtml: boolean }) {
  return bodyIsHtml
    ? <div className="campaign-body rich-text-body" dangerouslySetInnerHTML={{ __html: sanitizeRichText(body) }} />
    : <p className="campaign-body">{body}</p>;
}
