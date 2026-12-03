/** 테스트의 지금 시각이에요. 브라우저 시계와 목 데이터의 시각이 모두 이 값을 기준으로 해요. */
export const NOW = new Date("2026-12-02T20:00:00+09:00");

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/**
 * 지금으로부터 `minutes`분 뒤를 서버 형식(시간대 없는 KST, `"2026-12-02T20:10:00"`)으로 돌려줘요.
 * 지난 시각은 음수로 넘겨요.
 */
export const kstAfter = (minutes: number) =>
  new Date(NOW.getTime() + minutes * 60_000 + KST_OFFSET_MS).toISOString().slice(0, 19);
