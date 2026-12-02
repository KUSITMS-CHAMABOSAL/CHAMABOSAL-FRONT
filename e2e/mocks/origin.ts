/**
 * e2e에서 앱이 부르는 API 서버 주소예요. 실제로 없는 주소라, 목에서 빠진 요청이 있어도 실서버로 나가지 않아요.
 * `playwright.config.ts`가 개발 서버의 `VITE_API_BASE_URL`로 넣고, 목이 이 주소로 가는 요청을 가로채요.
 */
export const API_ORIGIN = "https://api.chamabosal.test";

/** 사진을 올리는 저장소 주소예요. 서버가 주는 업로드 URL(presigned URL)은 API 서버가 아닌 이 주소로 가요. */
export const STORAGE_ORIGIN = "https://storage.chamabosal.test";
