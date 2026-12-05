import { describe, expect, it } from "vitest";
import {
  contentTypeInputSchema,
  entryInputSchema,
  releaseInputSchema,
  validateRequiredFields,
} from "../src/lib/validation";

describe("content model validation", () => {
  it("accepts supported field kinds and applies field defaults", () => {
    const parsed = contentTypeInputSchema.parse({
      name: "Article",
      fields: [{ id: "title", name: "Title", kind: "text" }],
    });

    expect(parsed.fields[0]).toMatchObject({
      required: false,
      localized: true,
      helpText: "",
      referenceType: "",
    });
  });

  it("rejects duplicate field identifiers", () => {
    const result = contentTypeInputSchema.safeParse({
      name: "Article",
      fields: [
        { id: "title", name: "Title", kind: "text" },
        { id: "title", name: "Headline", kind: "text" },
      ],
    });

    expect(result.success).toBe(false);
  });

  it("allows incomplete entries to be saved as drafts", () => {
    expect(entryInputSchema.parse({ typeId: "article", title: "Working draft" }).fields).toEqual({});
  });
});

describe("publish validation", () => {
  const contentType = {
    fields: [
      { id: "title", name: "Title", required: true, localized: true },
      { id: "featured", name: "Featured", required: true, localized: false },
      { id: "rank", name: "Rank", required: true, localized: false },
    ],
  };

  it("reports missing required fields for the active locale", () => {
    expect(validateRequiredFields(contentType, { title: { "en-US": "Hello" } }, "fr-FR")).toEqual([
      "Title",
      "Featured",
      "Rank",
    ]);
  });

  it("treats false and zero as valid field values", () => {
    expect(validateRequiredFields(contentType, {
      title: { "en-US": "Hello" },
      featured: { "en-US": false },
      rank: { "en-US": 0 },
    }, "en-US")).toEqual([]);
  });

  it("requires a scheduled release to be in the future", () => {
    const result = releaseInputSchema.safeParse({
      name: "Release",
      entryIds: ["entry-one"],
      scheduledAt: new Date(Date.now() - 60_000).toISOString(),
    });

    expect(result.success).toBe(false);
  });
});
