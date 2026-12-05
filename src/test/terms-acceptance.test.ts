import { describe, expect, it } from "vitest";
import { hasAcceptedCurrentTerms, TERMS_VERSION } from "@/lib/validators";

describe("explicit acceptance after the MILI rebrand", () => {
  it("requires users who accepted the old terms to accept again", () => {
    expect(hasAcceptedCurrentTerms({ terms_version: "2026-07-17", terms_accepted_at: "2026-08-01T00:00:00Z" })).toBe(false);
  });
  it("does not treat an unread version or missing profile as acceptance", () => {
    expect(hasAcceptedCurrentTerms({ terms_version: TERMS_VERSION, terms_accepted_at: null })).toBe(false);
    expect(hasAcceptedCurrentTerms(null)).toBe(false);
  });
  it("unlocks only after the new version has a saved acceptance", () => {
    expect(TERMS_VERSION).toBe("2026-12-05");
    expect(hasAcceptedCurrentTerms({ terms_version: "2026-12-05", terms_accepted_at: "2026-12-05T16:20:00Z" })).toBe(true);
  });
});