import { describe, expect, it } from 'vitest';
import apiClientPlugin from '../index';

describe('api-client detect', () => {
  const detect = apiClientPlugin.detect!;

  it('detects WebSocket and HTTP URLs', () => {
    expect(detect('wss://echo.websocket.events')?.preview).toBe('WebSocket');
    expect(detect('https://api.github.com/users')?.preview).toBe('HTTP');
  });

  it('rejects non-URLs', () => {
    expect(detect('not a url')).toBeNull();
  });
});
