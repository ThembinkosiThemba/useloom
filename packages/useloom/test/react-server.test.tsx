// @vitest-environment node
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAgent } from "../src/react";

function Chat() {
  const { messages, threadId } = useAgent("support");
  return createElement("p", null, `${messages.length} messages, thread ${threadId}`);
}

afterEach(() => vi.restoreAllMocks());

describe("useAgent on the server", () => {
  it("renders without randomness, so prerendering (cacheComponents) accepts it", () => {
    const random = vi.spyOn(crypto, "getRandomValues");
    const mathRandom = vi.spyOn(Math, "random");

    const html = renderToString(createElement(Chat));

    expect(html).toContain("0 messages");
    expect(random).not.toHaveBeenCalled();
    expect(mathRandom).not.toHaveBeenCalled();
  });
});
