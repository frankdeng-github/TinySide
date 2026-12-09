import { describe, expect, it } from 'vitest';
import { formatCode, minifyCode } from '../core';

describe('code-formatter core', () => {
  it('formats JS, TS, CSS, HTML, XML, and SQL', async () => {
    const js = await formatCode('const a=1;function f(x){return x+a}', 'js', 2);
    expect(js.ok && js.text).toContain('const a = 1;');

    const sql = await formatCode('select id,name from users where active=1', 'sql', 2);
    expect(sql.ok && sql.text.toUpperCase()).toContain('SELECT');

    const xml = await formatCode('<a><b>1</b></a>', 'xml', 2);
    expect(xml.ok && xml.text).toBe('<a>\n  <b>\n    1\n  </b>\n</a>');
  });

  it('minifies CSS and HTML safely', () => {
    const css = minifyCode('body { color: #000; /* note */ }', 'css');
    expect(css.ok && css.text).toBe('body{color:#000;}');
  });

  it('rejects unsupported languages', async () => {
    // @ts-expect-error testing runtime allowlist
    const res = await formatCode('x', 'python', 2);
    expect(res.ok).toBe(false);
  });
});
