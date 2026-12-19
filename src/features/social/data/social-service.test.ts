import { describe, expect, it, vi } from "vitest";
import { uploadPostMediaWithRetry } from "./social-service";

describe("uploadPostMediaWithRetry", () => {
  it("retries a browser network failure using the same upload path with upsert", async () => {
    const upload = vi.fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ error: null });
    const wait = vi.fn().mockResolvedValue(undefined);

    await uploadPostMediaWithRetry(upload, wait);

    expect(upload).toHaveBeenNthCalledWith(1, false);
    expect(upload).toHaveBeenNthCalledWith(2, true);
    expect(wait).toHaveBeenCalledWith(700);
  });

  it("retries fetch errors wrapped by the Storage SDK", async () => {
    const upload = vi.fn()
      .mockResolvedValueOnce({ error: new Error("Failed to fetch") })
      .mockResolvedValueOnce({ error: null });

    await uploadPostMediaWithRetry(upload, async () => undefined);

    expect(upload).toHaveBeenCalledTimes(2);
    expect(upload).toHaveBeenNthCalledWith(2, true);
  });

  it("retries temporary storage server errors", async () => {
    const upload = vi.fn()
      .mockResolvedValueOnce({ error: { statusCode: "503", message: "Storage unavailable" } })
      .mockResolvedValueOnce({ error: null });

    await uploadPostMediaWithRetry(upload, async () => undefined);

    expect(upload).toHaveBeenCalledTimes(2);
    expect(upload).toHaveBeenNthCalledWith(2, true);
  });

  it("does not retry permanent upload errors", async () => {
    const failure = { statusCode: "413", message: "File too large" };
    const upload = vi.fn().mockResolvedValue({ error: failure });

    await expect(uploadPostMediaWithRetry(upload, async () => undefined)).rejects.toBe(failure);
    expect(upload).toHaveBeenCalledTimes(1);
  });
});
