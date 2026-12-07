/**
 * Vercel 서버 함수: GET /api/resolve?url=<지도 공유 링크>
 *
 * 브라우저는 보안 정책(CORS) 때문에 naver.me, maps.app.goo.gl 같은 짧은 링크를
 * 직접 열어볼 수 없어서, 이 함수가 대신 따라가 최종 주소·제목·좌표를 돌려줍니다.
 * 네이버/구글 지도 주소만 따라갑니다.
 */
import { cleanPageTitle, isAllowedResolveHost, metaContent, parseCoordsFromUrl, parseNameFromGoogleUrl } from '../src/lib/linkParse';

const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const target = new URL(request.url).searchParams.get('url') ?? '';
    let current: URL;
    try {
      current = new URL(target);
    } catch {
      return json({ error: 'bad_url' }, 400);
    }
    if (!/^https?:$/.test(current.protocol) || !isAllowedResolveHost(current.hostname)) {
      return json({ error: 'host_not_allowed' }, 400);
    }

    let html = '';
    try {
      for (let hop = 0; hop < 6; hop++) {
        const res = await fetch(current, {
          redirect: 'manual',
          headers: { 'user-agent': UA, 'accept-language': 'ko-KR,ko;q=0.9,en;q=0.8' },
          signal: AbortSignal.timeout(6000),
        });
        if (res.status >= 300 && res.status < 400) {
          const location = res.headers.get('location');
          if (!location) break;
          const next = new URL(location, current);
          current = next;
          if (!isAllowedResolveHost(next.hostname)) break; // 다른 사이트로 가면 주소만 기록하고 멈춤
          continue;
        }
        if (res.ok && (res.headers.get('content-type') ?? '').includes('text/html')) {
          html = (await res.text()).slice(0, 400_000);
        }
        break;
      }
    } catch {
      // 네트워크 오류여도 지금까지 알아낸 주소는 돌려줍니다.
    }

    const finalUrl = current.toString();
    const coords = parseCoordsFromUrl(finalUrl);
    const title = cleanPageTitle(metaContent(html, 'og:title'));
    const description = metaContent(html, 'og:description');
    return json({
      finalUrl,
      name: parseNameFromGoogleUrl(finalUrl) || title,
      title,
      description,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
    });
  },
};
