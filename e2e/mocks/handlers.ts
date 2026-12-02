import { fail, ok } from "./envelope";
import type { Handlers } from "./server";

const ROOM_NOT_FOUND = fail(404, "ROOM_005", "방을 찾을 수 없습니다.");

/**
 * API별 목 핸들러예요. 흐름을 테스트하며 필요한 API를 여기에 더해요.
 * 쓰기 요청은 바뀌는 응답을 직접 고치고, 서버가 계산하는 값은 테스트가 정한 값을 써요.
 */
export const handlers: Handlers = {
  "POST /api/auth/login": () => ok({ accessToken: "e2e-token", expiresIn: 3600, isNewUser: false }),

  "GET /api/users/me": ({ state }) => ok(state.me),

  // 서버는 보낸 기록과 그 이전 기록을 모두 본 것으로 처리해요.
  "PUT /api/users/me/seen-nabal-loss": ({ state }) => {
    state.me.nabal.unseenFallenNumbers = [];
    return ok();
  },

  "GET /api/rooms/:roomId/today": ({ state, params }) => {
    const today = state.today[Number(params.roomId)];
    return today ? ok(today) : ROOM_NOT_FOUND;
  },

  "GET /api/store": ({ state }) => ok(state.store),
};
