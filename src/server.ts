// Local development server. It keeps .env out of the static file tree.
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { createPlayMcpPlan } from './playmcp.js';

const root = process.cwd();
const port = Number(process.argv[2] || 8000);
const env = existsSync(join(root, '.env')) ? Object.fromEntries(readFileSync(join(root, '.env'), 'utf8').split(/\r?\n/).filter(Boolean).filter((line) => !line.startsWith('#')).map((line) => line.split(/=(.*)/s).slice(0, 2))) : {};
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp' };
createServer((request, response) => {
  if (request.url === '/api/pharmacies' && request.method === 'GET') {
    (async () => {
      try {
        const key = env.PUBLIC_DATA_API_KEY || env.DATA_GO_KR_SERVICE_KEY;
        if (!key) throw new Error('PUBLIC_DATA_API_KEY가 설정되지 않았습니다.');
        const query = new URLSearchParams({ serviceKey: key, Q0: '서울특별시', numOfRows: '30', pageNo: '1', _type: 'json' });
        const result = await fetch(`https://apis.data.go.kr/B552657/ErmctInsttInfoInqireService/getParmacyListInfoInqire?${query}`);
        if (!result.ok) throw new Error(`공공데이터 약국 API 오류 (${result.status})`);
        const payload = await result.json() as any;
        const raw = payload.response?.body?.items?.item || [];
        const pharmacies = (Array.isArray(raw) ? raw : [raw]).map((item: any) => ({ name: item.dutyName || '약국', address: item.dutyAddr || '', lat: Number(item.wgs84Lat), lng: Number(item.wgs84Lon) })).filter((item: any) => Number.isFinite(item.lat) && Number.isFinite(item.lng));
        response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        response.end(JSON.stringify({ pharmacies }));
      } catch (error) {
        response.writeHead(502, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ error: error instanceof Error ? error.message : '약국 정보를 불러오지 못했습니다.' }));
      }
    })();
    return;
  }
  if (request.url === '/api/playmcp/plan' && request.method === 'POST') {
    let body = '';
    request.on('data', (chunk) => { body += chunk; });
    request.on('end', async () => {
      try {
        const input = JSON.parse(body || '{}');
        const plan = await createPlayMcpPlan(env, input);
        response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        response.end(JSON.stringify(plan));
      } catch (error) {
        response.writeHead(502, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ error: error instanceof Error ? error.message : 'PlayMCP 조회에 실패했습니다.' }));
      }
    });
    return;
  }
  if (request.url === '/runtime-config.json') {
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return response.end(JSON.stringify({
      supabaseUrl: env.SUPABASE_URL,
      supabasePublishableKey: env.SUPABASE_PUBLISHABLE_KEY,
      googleMapsBrowserKey: env.GOOGLE_MAPS_BROWSER_KEY,
    }));
  }
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  if (relative.startsWith('.') || relative.includes('..')) return response.writeHead(404).end();
  const file = normalize(join(root, relative));
  if (!file.startsWith(root) || !existsSync(file)) return response.writeHead(404).end('Not found');
  response.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' });
  createReadStream(file).pipe(response);
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
