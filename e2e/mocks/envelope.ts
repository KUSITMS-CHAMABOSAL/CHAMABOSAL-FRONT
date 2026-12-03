/** 목이 돌려줄 응답이에요. `body`는 서버와 같은 `{ success, code, message, data }` 껍질이에요. */
export interface MockResponse {
  status: number;
  body: unknown;
}

export const ok = (data?: unknown, status = 200): MockResponse => ({
  status,
  body: { success: true, code: String(status), message: "요청이 성공했습니다.", data },
});

/** 실패 응답이에요. `code`는 API 문서의 에러 코드(예: `ROOM_005`)를 써요. */
export const fail = (status: number, code: string, message: string): MockResponse => ({
  status,
  body: { success: false, code, message },
});
