import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAccessToken } from "./auth.js";

const msal = vi.hoisted(() => ({
  silent: vi.fn(),
  device: vi.fn(),
}));

vi.mock("@azure/msal-node", () => ({
  LogLevel: { Error: 0 },
  PublicClientApplication: class {
    getTokenCache() {
      return { getAllAccounts: async () => [{ homeAccountId: "test" }] };
    }
    acquireTokenSilent = msal.silent;
    acquireTokenByDeviceCode = msal.device;
  },
}));

describe("getAccessToken", () => {
  beforeEach(() => {
    msal.silent.mockReset().mockResolvedValue({ accessToken: "silent" });
    msal.device.mockReset().mockResolvedValue({ accessToken: "device" });
  });

  it("allows cache hits on normal requests", async () => {
    await expect(getAccessToken()).resolves.toBe("silent");
    expect(msal.silent).toHaveBeenCalledWith(expect.objectContaining({ forceRefresh: false }));
    expect(msal.device).not.toHaveBeenCalled();
  });

  it("forces a silent refresh after a 401", async () => {
    await expect(getAccessToken("refresh")).resolves.toBe("silent");
    expect(msal.silent).toHaveBeenCalledWith(expect.objectContaining({ forceRefresh: true }));
    expect(msal.device).not.toHaveBeenCalled();
  });

  it("falls back to device login when silent refresh fails", async () => {
    msal.silent.mockRejectedValueOnce(new Error("interaction required"));
    await expect(getAccessToken("refresh")).resolves.toBe("device");
    expect(msal.device).toHaveBeenCalledTimes(1);
  });

  it("keeps explicit sign-in interactive", async () => {
    await expect(getAccessToken("interactive")).resolves.toBe("device");
    expect(msal.silent).not.toHaveBeenCalled();
  });
});
