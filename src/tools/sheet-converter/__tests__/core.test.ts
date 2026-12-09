import { describe, expect, it } from 'vitest';
import { convertRows, parseCsvText } from '../core';

describe('sheet-converter core', () => {
  it('parses CSV and converts to JSON, XML, MySQL, and TypeScript', () => {
    const rows = parseCsvText('id,name,active\n1,TinySide,true');
    expect(rows).toEqual([{ id: 1, name: 'TinySide', active: true }]);

    expect(convertRows(rows, 'xml')).toContain('<name>TinySide</name>');
    expect(convertRows(rows, 'mysql', 'users')).toContain('INSERT INTO `users`');
    expect(convertRows(rows, 'ts', 'User')).toContain('id: number;');
  });
});
