import assert from "node:assert/strict";
import { chromium, type Browser, type Page } from "playwright";

const baseURL = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:4038";
const chromePath = process.env.CHROME_BIN ?? "/usr/bin/google-chrome";

async function clickNav(page: Page, label: string) {
  const navItem = page.locator(".nav-subitem, .nav-item").filter({ hasText: label }).first();
  await navItem.click();
}

async function main() {
  const health = await fetch(`${baseURL}/api/bootstrap`);
  assert.equal(health.status, 200, "bootstrap endpoint should respond before browser tests");

  let browser: Browser | undefined;
  let contentTypeId = "";
  let createdEntryId = "";
  let createdReleaseId = "";
  const typeName = `Browser smoke ${Date.now()}`;
  const entryTitle = `${typeName} article`;
  const releaseName = `${typeName} release`;
  try {
    browser = await chromium.launch({
      executablePath: chromePath,
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto(baseURL, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Content", exact: true }).waitFor();

    await page.locator(".toolbar-tab").filter({ hasText: "Content types" }).click();
    await page.getByRole("button", { name: "Create content type" }).click();
    await page.locator(".modal-card form .form-grid input").nth(0).fill(typeName);
    await page.locator(".builder-row").nth(1).locator('input[type="checkbox"]').first().check();
    const typeResponsePromise = page.waitForResponse((response) =>
      response.url().endsWith("/api/content-types") && response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Create type" }).click();
    const typeResponse = await typeResponsePromise;
    assert.equal(typeResponse.status(), 201, "content type should be created successfully");
    const createdType = await typeResponse.json() as { _id: string; name: string };
    contentTypeId = createdType._id;
    await page.getByRole("heading", { name: "Content types", exact: true }).waitFor();
    await page.getByRole("dialog").waitFor({ state: "hidden" });

    assert.equal(createdType.name, typeName, "created content type name should be persisted");
    await page.locator(".type-card").filter({ hasText: typeName }).locator(".type-card-title").click();
    await page.locator(".modal-card form .form-grid input").nth(1).fill("Updated by the browser smoke test");
    const typeUpdatePromise = page.waitForResponse((response) =>
      response.url().endsWith(`/api/content-types/${contentTypeId}`) && response.request().method() === "PATCH",
    );
    await page.getByRole("button", { name: "Save changes" }).click();
    const updatedTypeResponse = await typeUpdatePromise;
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal(updatedTypeResponse.status(), 200, "content type should be editable");
    const updatedType = await updatedTypeResponse.json() as { description: string };
    assert.equal(updatedType.description, "Updated by the browser smoke test");

    await clickNav(page, "Entries");
    await page.locator(".type-menu-wrap > button").click();
    await page.locator(".type-popover button").filter({ hasText: typeName }).click();
    await page.getByRole("button", { name: "Create entry" }).first().click();
    await page.getByRole("heading", { name: "Entry editor" }).waitFor();
    await page.locator('input[aria-label="Entry title"]').fill(entryTitle);

    await page.getByRole("button", { name: "Publish changes" }).click();
    await page.getByText(/Complete required fields before publishing:.*Body/).waitFor();
    await page.locator("#field-body").fill("A useful draft body for the English locale.");
    await page.getByLabel("Locale").selectOption("fr-FR");
    await page.locator("#field-title").fill("Article de démonstration");
    await page.locator("#field-body").fill("Un texte de démonstration pour la locale française.");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.getByText("Changes saved").waitFor();

    await page.getByRole("button", { name: "Publish changes" }).click();
    await page.locator(".status-published").first().waitFor();
    await page.getByRole("button", { name: "Unpublish" }).first().click();
    await page.locator(".status-draft").first().waitFor();

    await page.getByRole("button", { name: "Entry actions" }).click();
    const duplicateResponsePromise = page.waitForResponse((response) =>
      response.url().includes("/duplicate") && response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Duplicate entry" }).click();
    await duplicateResponsePromise;
    const entriesResponse = await page.request.get(`${baseURL}/api/entries?type=${contentTypeId}`);
    const entries = await entriesResponse.json() as Array<{ _id: string; title: string; fields: Record<string, Record<string, unknown>> }>;
    const original = entries.find((entry) => entry.title === entryTitle);
    const duplicate = entries.find((entry) => entry.title === `${entryTitle} (copy)`);
    assert.ok(original, "original entry should persist");
    assert.ok(duplicate, "duplicate should be created as a separate draft");
    createdEntryId = original._id;
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Entry actions" }).click();
    await page.getByRole("button", { name: "Delete entry" }).click();
    await page.getByRole("heading", { name: "Content", exact: true }).waitFor();

    assert.equal(original.fields.title?.["en-US"], "Untitled", "entry name and localized title field remain distinct");
    assert.equal(original.fields.title?.["fr-FR"], "Article de démonstration", "French locale should persist independently");
    assert.equal(original.fields.body?.["fr-FR"], "Un texte de démonstration pour la locale française.", "French rich text should persist");
    await clickNav(page, "Releases");
    await page.getByRole("button", { name: "Schedule release" }).click();
    await page.locator(".modal-card input").first().fill(releaseName);
    await page.locator('input[type="datetime-local"]').fill("2026-12-30T12:00");
    await page.locator(".release-picker-row").filter({ hasText: entryTitle }).locator('input[type="checkbox"]').check();
    await page.getByRole("button", { name: "Schedule release" }).last().click();
    await page.getByText(releaseName, { exact: true }).waitFor();

    const releasesResponse = await page.request.get(`${baseURL}/api/releases`);
    const releases = await releasesResponse.json() as Array<{ _id: string; name: string }>;
    createdReleaseId = releases.find((release) => release.name === releaseName)?._id ?? "";
    assert.ok(createdReleaseId, "scheduled release should persist");
    const scheduledCard = page.locator(".release-card").filter({ hasText: releaseName });
    await scheduledCard.getByRole("button", { name: "Publish now" }).click();
    await scheduledCard.locator(".status-published").waitFor();

    await page.reload({ waitUntil: "networkidle" });
    const persistedEntries = await page.request.get(`${baseURL}/api/entries?type=${contentTypeId}`);
    const persistedEntry = (await persistedEntries.json() as Array<{ _id: string }>).find((entry) => entry._id === createdEntryId);
    assert.ok(persistedEntry, "entry should still exist after a browser reload");
    assert.deepEqual(pageErrors, [], `browser should not report runtime errors: ${pageErrors.join("; ")}`);
    console.log("Browser smoke passed: content type CRUD, required-field validation, locales, publish/unpublish, duplication, scheduled release, and reload persistence.");
  } finally {
    if (browser) await browser.close();
    if (createdReleaseId) await fetch(`${baseURL}/api/releases/${createdReleaseId}`, { method: "DELETE" }).catch(() => undefined);
    if (contentTypeId) {
      const response = await fetch(`${baseURL}/api/entries?type=${contentTypeId}`).catch(() => null);
      if (response?.ok) {
        const remaining = await response.json() as Array<{ _id: string }>;
        await Promise.all(remaining.map((entry) => fetch(`${baseURL}/api/entries/${entry._id}`, { method: "DELETE" }).catch(() => undefined)));
      }
      await fetch(`${baseURL}/api/content-types/${contentTypeId}`, { method: "DELETE" }).catch(() => undefined);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
