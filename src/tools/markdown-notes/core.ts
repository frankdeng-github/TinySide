import DOMPurify from 'dompurify';
import { marked } from 'marked';
import TurndownService from 'turndown';

const turndown = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' });

export function markdownToSafeHtml(md: string): string {
  const rawHtml = marked.parse(md, { async: false });
  return DOMPurify.sanitize(typeof rawHtml === 'string' ? rawHtml : '');
}

export function htmlToMarkdown(html: string): string {
  return turndown.turndown(html);
}
