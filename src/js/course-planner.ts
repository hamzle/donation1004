export function parseIntent(form) {
  // Controls are optional. The prompt is passed to the AI/backend untouched.
  return { mode: form.mode || null, time: form.time || null, exact: null, visitDate: null, themes: form.theme ? [form.theme] : [], lang: form.lang || null, medical: '주변 의료' };
}

export function selectSample(intent, courses) {
  return courses.filter((course) => course.modes.includes(intent.mode)).map((item) => ({ item, score: item.theme.filter((theme) => intent.themes.includes(theme)).length })).sort((a, b) => b.score - a.score)[0]?.item;
}

export function checkConditions(intent, item, { themes, langs }) {
  const warnings = ['장소 운영시간은 방문 전에 확인하세요. 시연 데이터에는 실시간 운영 정보가 없습니다.'];
  if (intent.mode === 'moto') warnings.push('이륜차 통행 조건과 자동차전용도로 회피 여부를 확인해야 합니다.');
  if (intent.themes.includes('festival')) warnings.push('선택한 시간에 열리는 축제를 샘플에서 확인할 수 없습니다.');
  if (intent.lang) warnings.push(`${langs[intent.lang]} 지원 여부를 확인해야 합니다.`);
  for (const theme of intent.themes.filter((theme) => theme !== 'festival' && !item.theme.includes(theme))) warnings.push(`${themes[theme]} 조건에 맞는 경유지는 샘플에 없습니다.`);
  return warnings;
}
