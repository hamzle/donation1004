type Env = Record<string, string | undefined>;

type McpReply = { result?: { content?: Array<{ type?: string; text?: string }> }; error?: { message?: string } };

function toolText(reply: McpReply) {
  if (reply.error) throw new Error(reply.error.message || 'PlayMCP 도구 호출에 실패했습니다.');
  const text = reply.result?.content?.filter((item) => item.type === 'text').map((item) => item.text || '').join('\n') || '';
  try { return JSON.parse(text); } catch { return text; }
}

async function jsonRpc(url: string, headers: Record<string, string>, body: unknown) {
  const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`PlayMCP 연결 오류 (${response.status})`);
  const raw = await response.text();
  if (!raw.trim()) return { reply: {} as McpReply, sessionId: response.headers.get('mcp-session-id') };
  const payload = raw.startsWith('event:') || raw.includes('\ndata:')
    ? raw.split(/\r?\n/).find((line) => line.startsWith('data:'))?.slice(5).trim() || '{}'
    : raw;
  return { reply: JSON.parse(payload) as McpReply, sessionId: response.headers.get('mcp-session-id') };
}

export async function createPlayMcpPlan(env: Env, request: { prompt?: string; query?: string; theme?: string; time?: string }) {
  const clientId = env.PLAYMCP_CLIENT_ID;
  const clientSecret = env.PLAYMCP_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error('PLAYMCP_CLIENT_ID와 PLAYMCP_CLIENT_SECRET이 설정되지 않았습니다.');
  const tokenResponse = await fetch('https://playauth.kakao.com/playmcp/oauth2/token', { method: 'POST', headers: { authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials&scope=default' });
  if (!tokenResponse.ok) throw new Error(`PlayMCP OAuth 토큰 발급 오류 (${tokenResponse.status})`);
  const token = await tokenResponse.json() as { access_token?: string };
  if (!token.access_token) throw new Error('PlayMCP OAuth 액세스 토큰이 없습니다.');
  const url = 'https://playmcp.kakao.com/mcp';
  const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${token.access_token}` };
  const initialized = await jsonRpc(url, headers, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'seoul-ride-local-care', version: '1.0.0' } } });
  if (initialized.sessionId) headers['mcp-session-id'] = initialized.sessionId;
  headers['mcp-protocol-version'] = '2025-03-26';
  await jsonRpc(url, headers, { jsonrpc: '2.0', method: 'notifications/initialized', params: {} });
  let id = 10;
  const call = async (name: string, arguments_: Record<string, unknown>) => toolText((await jsonRpc(url, headers, { jsonrpc: '2.0', id: id++, method: 'tools/call', params: { name, arguments: arguments_ } })).reply);

  // The POI lookup makes the rest of the calls use the exact name accepted by PlayMCP.
  const prompt = request.prompt || request.query || '';
  const queriedPlaces = await call('seoulmcp_list_pois', { keyword: prompt || undefined });
  // list_pois accepts a place fragment, whereas the UI accepts a natural-language request.
  // If the full prompt is not a valid fragment, compare it with the complete supported POI list.
  const allPlaces = Array.isArray(queriedPlaces) && queriedPlaces.length ? queriedPlaces : await call('seoulmcp_list_pois', {});
  const normalizedQuery = prompt.replace(/\s/g, '');
  const poi = (Array.isArray(allPlaces) ? allPlaces : []).filter((item) => normalizedQuery.includes(String(item.poiName || '').replace(/\s/g, ''))).sort((a, b) => String(b.poiName || '').length - String(a.poiName || '').length)[0] || (Array.isArray(queriedPlaces) ? queriedPlaces[0] : null);
  if (!poi?.poiName && !poi?.poiId) throw new Error('요청과 일치하는 서울 실시간 데이터 장소를 찾지 못했습니다. 장소명을 더 구체적으로 입력해 주세요.');
  const poiName = poi.poiName || poi.poiId;
  const [population, weather, air, events, subway, bikes, parking] = await Promise.all([
    call('seoulmcp_get_population', { poi_name: poiName }), call('seoulmcp_get_weather', { poi_name: poiName }),
    call('seoulmcp_get_air_quality', { poi_name: poiName }), call('seoulmcp_list_events', { poi_name: poiName }),
    call('seoulmcp_list_subway_stations', { poi_name: poiName }), call('seoulmcp_list_bike_stations', { poi_name: poiName }),
    call('seoulmcp_list_parking_lots', { poi_name: poiName }),
  ]);
  return { poi: poiName, population, weather, air, events, subway, bikes, parking, queriedAt: new Date().toISOString() };
}
