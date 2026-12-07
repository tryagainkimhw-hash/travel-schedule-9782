import { afterEach, describe, expect, it, vi } from 'vitest';
import handler from '../../api/resolve';

function call(url: string) {
  return handler.fetch(new Request(`https://app.example/api/resolve?url=${encodeURIComponent(url)}`));
}

afterEach(() => vi.unstubAllGlobals());

describe('api/resolve', () => {
  it('허용되지 않은 주소는 거절', async () => {
    const res = await call('https://evil.com/x');
    expect(res.status).toBe(400);
  });

  it('네이버 짧은 링크 → 장소 페이지 제목', async () => {
    const fetchMock = vi.fn(async (input: URL | string) => {
      const u = String(input);
      if (u.startsWith('https://naver.me/')) {
        return new Response(null, { status: 302, headers: { location: 'https://map.naver.com/p/entry/place/123456' } });
      }
      return new Response('<meta property="og:title" content="협재해수욕장 : 네이버">', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    const body = await (await call('https://naver.me/5Ab3Cd9X')).json();
    expect(body.finalUrl).toBe('https://map.naver.com/p/entry/place/123456');
    expect(body.name).toBe('협재해수욕장');
    expect(body.lat).toBeNull();
  });

  it('구글 짧은 링크 → 최종 주소의 좌표와 이름', async () => {
    const long = 'https://www.google.com/maps/place/Meiji+Jingu/@35.67,139.69,17z/data=!3d35.6764!4d139.6993';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: URL | string) =>
        String(input).includes('goo.gl')
          ? new Response(null, { status: 302, headers: { location: long } })
          : new Response('', { status: 200, headers: { 'content-type': 'text/html' } }),
      ),
    );
    const body = await (await call('https://maps.app.goo.gl/x7Qp2LmN')).json();
    expect(body.lat).toBe(35.6764);
    expect(body.lng).toBe(139.6993);
    expect(body.name).toBe('Meiji Jingu');
  });

  it('허용 밖 사이트로 넘어가면 따라가지 않음', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 302, headers: { location: 'https://evil.com/steal' } }));
    vi.stubGlobal('fetch', fetchMock);
    const body = await (await call('https://naver.me/abc')).json();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(body.finalUrl).toBe('https://evil.com/steal');
  });
});
