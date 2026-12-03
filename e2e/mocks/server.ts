import type { BrowserContext } from "@playwright/test";

import { createState, type MockState } from "./data";
import { fail, type MockResponse } from "./envelope";
import { handlers } from "./handlers";
import { API_ORIGIN, STORAGE_ORIGIN } from "./origin";

export interface HandlerContext {
  state: MockState;
  /** 경로의 `:이름` 자리 값 */
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
}

/** `"GET /api/rooms/:roomId/today"` 같은 키로 등록해요. */
export type Handlers = Record<string, (ctx: HandlerContext) => MockResponse>;

/** 목이 받은 요청이에요. `route`는 맞은 핸들러 키이고, 맞는 게 없으면 `null`이에요. */
export interface RecordedRequest {
  route: string | null;
  method: string;
  path: string;
  body: unknown;
}

const compile = (key: string) => {
  const [method, pattern] = key.split(" ");
  const names: string[] = [];
  const source = pattern.replace(/:(\w+)/g, (_, name: string) => {
    names.push(name);
    return "([^/]+)";
  });
  return { key, method, regex: new RegExp(`^${source}$`), names };
};

/**
 * API 목 서버예요. 응답 단위 상태(`state`)를 들고, 요청이 오면 핸들러가 상태를 읽거나 바꿔 응답해요.
 * 서버가 계산하는 값은 따라 계산하지 않고, 테스트가 상태에 직접 넣어요.
 * 핸들러가 없는 요청은 501로 돌려주고 `unhandled`에 남겨, 테스트가 끝날 때 실패시켜요.
 */
export class MockServer {
  readonly state: MockState = createState();
  readonly log: RecordedRequest[] = [];
  // `/members/me`와 `/members/:memberId`처럼 둘 다 맞으면 변수가 적은 쪽(더 구체적인 경로)을 먼저 맞춰요.
  private readonly routes = Object.keys(handlers)
    .map(compile)
    .sort((a, b) => a.names.length - b.names.length);

  /** 핸들러가 없어 501로 돌려준 요청이에요. */
  get unhandled() {
    return this.log.filter(request => request.route === null).map(r => `${r.method} ${r.path}`);
  }

  /** 핸들러 키가 같은 요청만 골라요. 예: `server.requests("POST /api/rounds/:roundId/taps")` */
  requests(route: string) {
    return this.log.filter(request => request.route === route);
  }

  /** API 서버와 사진 저장소로 가는 요청을 가로채요. */
  async attach(context: BrowserContext) {
    for (const origin of [API_ORIGIN, STORAGE_ORIGIN])
      await context.route(`${origin}/**`, this.handle);
  }

  private handle: Parameters<BrowserContext["route"]>[1] = async route => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const body = parseBody(request.postData());
    const matched = this.routes
      .filter(r => r.method === method)
      .map(r => ({ r, match: r.regex.exec(url.pathname) }))
      .find(({ match }) => match !== null);

    this.log.push({ route: matched?.r.key ?? null, method, path: url.pathname, body });
    const response = matched
      ? handlers[matched.r.key]({
          state: this.state,
          params: Object.fromEntries(
            matched.r.names.map((name, i) => [name, matched.match![i + 1]]),
          ),
          query: url.searchParams,
          body,
        })
      : fail(501, "E2E_UNHANDLED", `목에 없는 요청이에요: ${method} ${url.pathname}`);

    await route.fulfill({
      status: response.status,
      headers: { "Access-Control-Allow-Origin": "*" },
      ...(response.body === undefined ? { body: "" } : { json: response.body }),
    });
  };
}

/** 요청 본문이에요. 사진처럼 JSON이 아니면 `null`로 남겨요. */
const parseBody = (data: string | null): unknown => {
  if (data === null) return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
};
