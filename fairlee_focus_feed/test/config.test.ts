import { describe, expect, it, vi } from "vitest";
import { loadConfig, parsePublicUrl } from "../src/config.js";

describe("parsePublicUrl", () => {
  it("treats an empty value as unset", () => {
    const warn = vi.fn();
    expect(parsePublicUrl("", warn)).toBeUndefined();
    expect(parsePublicUrl("  ", warn)).toBeUndefined();
    expect(parsePublicUrl(undefined, warn)).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
  });

  it("normalises a valid URL", () => {
    expect(parsePublicUrl(" http://homeassistant.local:8099/ ")).toBe(
      "http://homeassistant.local:8099",
    );
  });

  it("ignores something that isn't an http(s) URL, with a warning", () => {
    const warn = vi.fn();
    expect(parsePublicUrl("homeassistant.local:8099", warn)).toBeUndefined();
    expect(parsePublicUrl("ftp://example.com", warn)).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(2);
  });
});

describe("loadConfig", () => {
  it("uses defaults for an empty environment", () => {
    expect(loadConfig({ PUBLIC_URL: "" })).toMatchObject({
      site: "fairleetownvt",
      maxItems: 50,
      refreshIntervalMs: 15 * 60_000,
      port: 8099,
      publicUrl: undefined,
    });
  });
});
