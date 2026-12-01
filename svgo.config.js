/**
 * SVG 최적화 설정이에요. `pnpm svgo`로 src 안의 SVG를 모두 최적화해요.
 * - preset-default: SVGO 기본 최적화예요. v4부터 viewBox를 지우지 않아 크기를 바꿔 그려도 잘리지 않아요.
 * - prefixIds: id 앞에 파일 이름을 붙여요. `?react`로 같은 화면에 넣은 아이콘끼리 id(`clipPath` 등)가 겹치지 않게 해요.
 */
export default {
  plugins: ["preset-default", "prefixIds"],
};
