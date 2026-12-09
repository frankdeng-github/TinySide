import { describe, expect, it } from 'vitest';
import { htmlToMarkdown, markdownToSafeHtml } from '../core';

describe('markdown-notes core', () => {
  it('renders Markdown to sanitized HTML stripping XSS', () => {
    const html = markdownToSafeHtml('# Hello\n\n<script>alert(1)</script>');
    expect(html).toContain('<h1>Hello</h1>');
    expect(html).not.toContain('<script');
  });

  it('converts HTML to Markdown', () => {
    expect(htmlToMarkdown('<h2>Title</h2><p><strong>Bold</strong></p>')).toContain('## Title');
  });
});
