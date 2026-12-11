const modePatterns = [['bike', /자전거/], ['moto', /오토바이|바이크|이륜차/], ['running', /러닝|달리기|달리고/], ['transit', /대중교통|버스|지하철/], ['yacht', /요트/], ['fish', /낚시/]];
const themePatterns = [['market', /시장/], ['festival', /축제|행사/], ['wellness', /웰니스|회복|리커버리|건강/], ['food', /맛집|미식|먹거리/]];

export function parseIntent(form) {
  const query = form.query.trim();
  const detectedMode = modePatterns.find(([, pattern]) => pattern.test(query))?.[0];
  const hour = query.match(/(오전|오후)?\s*(\d{1,2})\s*시(?!간)(?:\s*(\d{1,2})\s*분)?/);
  let exact = null;
  if (hour && Number(hour[2]) < 24 && Number(hour[3] || 0) < 60) {
    let hours = Number(hour[2]);
    if (hour[1] && hours >= 1 && hours <= 12) hours = hours % 12 + (hour[1] === '오후' ? 12 : 0);
    exact = `${String(hours).padStart(2, '0')}:${String(Number(hour[3] || 0)).padStart(2, '0')}`;
  }
  const weekend = /주말|토요일|일요일/.test(query);
  const evening = /저녁|밤|야간|노을/.test(query);
  const visitDate = query.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0] || query.match(/\d{1,2}월\s*\d{1,2}일/)?.[0];
  const themes = form.theme === 'auto' ? themePatterns.filter(([, pattern]) => pattern.test(query)).map(([key]) => key) : [form.theme];
  const lang = form.lang === 'auto' ? (/영어|English/i.test(query) ? 'en' : /일본어/.test(query) ? 'ja' : /중국어/.test(query) ? 'zh' : /외국어|통역/.test(query) ? 'foreign' : 'any') : form.lang;
  return { mode: form.mode === 'auto' ? (detectedMode || 'bike') : form.mode, time: form.time === 'auto' ? (weekend ? (evening ? 'both' : 'weekend') : (evening ? 'evening' : (/오늘/.test(query) ? 'today' : null))) : form.time, exact: form.time === 'auto' ? exact : null, visitDate: form.time === 'auto' ? visitDate : null, themes, lang, medical: /약국/.test(query) ? '약국' : /병원/.test(query) ? '병원' : '주변 의료' };
}

export function selectSample(intent, courses) {
  return courses.filter((course) => course.modes.includes(intent.mode)).map((item) => ({ item, score: item.theme.filter((theme) => intent.themes.includes(theme)).length })).sort((a, b) => b.score - a.score)[0]?.item;
}

export function checkConditions(intent, item, { themes, langs }) {
  const warnings = ['장소 운영시간은 방문 전에 확인하세요. 시연 데이터에는 실시간 운영 정보가 없습니다.'];
  if (intent.mode === 'moto') warnings.push('이륜차 통행 조건과 자동차전용도로 회피 여부를 확인해야 합니다.');
  if (intent.themes.includes('festival')) warnings.push('선택한 시간에 열리는 축제를 샘플에서 확인할 수 없습니다.');
  if (intent.lang !== 'any') warnings.push(`${langs[intent.lang]} 지원 여부를 확인해야 합니다.`);
  for (const theme of intent.themes.filter((theme) => theme !== 'festival' && !item.theme.includes(theme))) warnings.push(`${themes[theme]} 조건에 맞는 경유지는 샘플에 없습니다.`);
  return warnings;
}
