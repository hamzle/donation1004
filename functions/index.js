const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');

const dataGoServiceKey = defineSecret('DATA_GO_KR_SERVICE_KEY');
const TOURISM_BASE_URL = 'https://apis.data.go.kr/B551011/KorService2';
const PHARMACY_BASE_URL = 'https://apis.data.go.kr/B552657/ErmctInsttInfoInqireService';
// Both values are browser-publishable Supabase settings. They are only used to ask
// Supabase Auth to validate the bearer token; the public-data key stays secret.
const SUPABASE_URL = 'https://tqhctqlottvoluqmdvzi.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_6Xb4p2Pri6OyYeBbw05LXQ_wj22Rp-Y';

function asList(value) { return Array.isArray(value) ? value : value ? [value] : []; }
function serviceKey() {
  const key = dataGoServiceKey.value();
  if (!key) throw new Error('DATA_GO_KR_SERVICE_KEY 시크릿이 설정되지 않았습니다.');
  try { return decodeURIComponent(key); } catch { return key; }
}
async function tourism(path, parameters) {
  const query = new URLSearchParams({ serviceKey: serviceKey(), MobileOS: 'ETC', MobileApp: 'SeoulRideLocalCare', _type: 'json', numOfRows: '6', ...parameters });
  const result = await fetch(`${TOURISM_BASE_URL}/${path}?${query}`);
  if (!result.ok) throw new Error(`공공데이터 관광 API 오류 (${result.status})`);
  const payload = await result.json();
  const header = payload.response?.header;
  if (header?.resultCode && header.resultCode !== '0000') throw new Error(header.resultMsg || '공공데이터 관광 API 요청이 거부되었습니다.');
  return asList(payload.response?.body?.items?.item);
}
async function authenticatedUser(request) {
  const authorization = request.get('authorization') || '';
  if (!authorization.startsWith('Bearer ')) return null;
  const result = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { authorization, apikey: SUPABASE_PUBLISHABLE_KEY } });
  if (!result.ok) return null;
  return result.json();
}

exports.playmcpPlan = onRequest({ region: 'asia-northeast3', secrets: [dataGoServiceKey], cors: false }, async (request, response) => {
  if (request.method !== 'POST') return response.status(405).json({ error: 'POST만 지원합니다.' });
  try {
    if (!await authenticatedUser(request)) return response.status(401).json({ error: '로그인이 필요한 요청입니다.' });
    const keyword = String(request.body?.prompt || request.body?.query || '').trim();
    if (!keyword) return response.status(400).json({ error: '검색어를 입력해 주세요.' });
    const today = new Date().toISOString().slice(0, 10).replaceAll('-', '');
    const [places, festivals] = await Promise.all([
      tourism('searchKeyword2', { keyword, areaCode: '1' }),
      tourism('searchFestival2', { eventStartDate: today, areaCode: '1' }),
    ]);
    const primary = places[0];
    const poi = primary?.title || keyword;
    const toEvent = (item) => ({ title: item.title, place: item.addr1 || item.addr2 || '', period: [item.eventstartdate, item.eventenddate].filter(Boolean).join(' ~ '), category: item.contenttypeid, image: item.firstimage || '' });
    const routePoints = [...places, ...festivals].filter((item) => item.mapy && item.mapx).slice(0, 4).map((item) => ({ name: item.title, lat: Number(item.mapy), lng: Number(item.mapx) }));
    if (!routePoints.length && primary?.mapy && primary?.mapx) routePoints.push({ name: poi, lat: Number(primary.mapy), lng: Number(primary.mapx) });
    response.json({ poi, events: [...places, ...festivals].slice(0, 6).map(toEvent), tourism: places.map(toEvent), routePoints, subway: [], bikes: [], parking: [], source: '공공데이터포털 · 한국관광공사 국문 관광정보 서비스_GW', queriedAt: new Date().toISOString() });
  } catch (error) {
    response.status(502).json({ error: error instanceof Error ? error.message : '공공데이터 조회에 실패했습니다.' });
  }
});

exports.pharmacies = onRequest({ region: 'asia-northeast3', secrets: [dataGoServiceKey], cors: false }, async (request, response) => {
  if (request.method !== 'GET') return response.status(405).json({ error: 'GET만 지원합니다.' });
  try {
    const query = new URLSearchParams({ serviceKey: serviceKey(), Q0: '서울특별시', numOfRows: '30', pageNo: '1', _type: 'json' });
    const result = await fetch(`${PHARMACY_BASE_URL}/getParmacyListInfoInqire?${query}`);
    if (!result.ok) throw new Error(`공공데이터 약국 API 오류 (${result.status})`);
    const payload = await result.json();
    const items = asList(payload.response?.body?.items?.item);
    const pharmacies = items.map((item) => ({ name: item.dutyName || item.name || '약국', address: item.dutyAddr || item.addr || '', lat: Number(item.wgs84Lat || item.latitude), lng: Number(item.wgs84Lon || item.longitude) })).filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));
    response.json({ pharmacies, queriedAt: new Date().toISOString(), source: '공공데이터포털 응급의료기관 정보' });
  } catch (error) {
    response.status(502).json({ error: error instanceof Error ? error.message : '약국 정보를 불러오지 못했습니다.' });
  }
});
