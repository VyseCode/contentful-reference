import { connectToDatabase } from "../src/lib/db";
import { Asset } from "../src/models/Asset";
import { ContentType } from "../src/models/ContentType";
import { Entry } from "../src/models/Entry";
import { Release } from "../src/models/Release";
import { Space } from "../src/models/Space";

const now = new Date().toISOString();
const types = [
  {
    _id: "blogPost",
    name: "Blog post",
    description: "Editorial articles for the company journal.",
    fields: [
      { id: "title", name: "Title", kind: "text", required: true, localized: true },
      { id: "slug", name: "Slug", kind: "text", required: true, localized: true },
      { id: "summary", name: "Summary", kind: "text", required: true, localized: true },
      { id: "body", name: "Body", kind: "richText", required: true, localized: true },
      { id: "author", name: "Author", kind: "reference", required: true, localized: false, referenceType: "author" },
      { id: "category", name: "Category", kind: "reference", required: false, localized: false, referenceType: "category" },
      { id: "featured", name: "Featured", kind: "boolean", required: false, localized: false },
      { id: "publishDate", name: "Publish date", kind: "date", required: false, localized: false },
    ],
    updatedAt: now,
  },
  {
    _id: "author",
    name: "Author",
    description: "People who write stories and updates.",
    fields: [
      { id: "name", name: "Name", kind: "text", required: true, localized: true },
      { id: "role", name: "Role", kind: "text", required: false, localized: true },
      { id: "bio", name: "Biography", kind: "richText", required: false, localized: true },
      { id: "avatar", name: "Portrait", kind: "reference", required: false, localized: false, referenceType: "asset" },
    ],
    updatedAt: now,
  },
  {
    _id: "category",
    name: "Category",
    description: "Topic labels for grouping articles.",
    fields: [
      { id: "name", name: "Name", kind: "text", required: true, localized: true },
      { id: "color", name: "Color", kind: "text", required: false, localized: false },
    ],
    updatedAt: now,
  },
];

const assets = [
  { _id: "asset-studio", title: "Studio portrait", description: "Editorial portrait in a bright studio.", fileName: "studio-portrait.svg", color: "#d9e8ef", dimensions: "1600 × 1200" },
  { _id: "asset-coast", title: "Coastal workspace", description: "A quiet place to think and write.", fileName: "coastal-workspace.svg", color: "#dce9e5", dimensions: "1800 × 1200" },
  { _id: "asset-notes", title: "Research notes", description: "Notebook and a morning coffee.", fileName: "research-notes.svg", color: "#f0e2d3", dimensions: "1200 × 900" },
  { _id: "asset-team", title: "Editorial team", description: "A candid team collaboration moment.", fileName: "editorial-team.svg", color: "#e5def1", dimensions: "1600 × 1000" },
];

const entries = [
  {
    _id: "entry-content-design",
    typeId: "blogPost",
    title: "Designing content that travels",
    fields: {
      title: { "en-US": "Designing content that travels", "fr-FR": "Créer du contenu qui voyage", "de-DE": "Inhalte, die weiterreisen" },
      slug: { "en-US": "designing-content-that-travels", "fr-FR": "contenu-qui-voyage", "de-DE": "inhalte-die-weiterreisen" },
      summary: { "en-US": "A practical guide to building a flexible content model for every channel.", "fr-FR": "Un guide pratique pour créer un modèle de contenu flexible." },
      body: { "en-US": "Great content systems make the right thing easy to publish. Start with the story, then give it a shape that can move between channels without losing its meaning.\n\nSmall, clear fields create room for editorial teams to work with confidence." },
      author: { "en-US": "entry-maya-chen" },
      category: { "en-US": "entry-product-notes" },
      featured: { "en-US": true },
      publishDate: { "en-US": "2026-11-18" },
    },
    status: "published",
    publishedAt: now,
    updatedAt: now,
    createdAt: now,
    version: 3,
  },
  {
    _id: "entry-maya-chen",
    typeId: "author",
    title: "Maya Chen",
    fields: {
      name: { "en-US": "Maya Chen", "fr-FR": "Maya Chen" },
      role: { "en-US": "Content strategist", "fr-FR": "Stratège de contenu" },
      bio: { "en-US": "Maya helps teams build digital experiences around thoughtful, useful content." },
      avatar: { "en-US": "asset-studio" },
    },
    status: "published",
    publishedAt: now,
    updatedAt: now,
    createdAt: now,
    version: 2,
  },
  {
    _id: "entry-product-notes",
    typeId: "category",
    title: "Product notes",
    fields: { name: { "en-US": "Product notes", "fr-FR": "Notes produit" }, color: { "en-US": "#5264c9" } },
    status: "published",
    publishedAt: now,
    updatedAt: now,
    createdAt: now,
    version: 1,
  },
  {
    _id: "entry-headless-guide",
    typeId: "blogPost",
    title: "A field guide to headless",
    fields: {
      title: { "en-US": "A field guide to headless" },
      slug: { "en-US": "field-guide-to-headless" },
      summary: { "en-US": "What a composable content platform makes possible for your team." },
      body: { "en-US": "A headless approach gives content its own home, independent from any single presentation layer." },
      author: { "en-US": "entry-maya-chen" },
      featured: { "en-US": false },
      publishDate: { "en-US": "2026-12-12" },
    },
    status: "draft",
    updatedAt: now,
    createdAt: now,
    version: 1,
  },
];

async function seed() {
  await connectToDatabase();
  await Space.updateOne(
    { _id: "space-contentful-demo" },
    { $setOnInsert: { _id: "space-contentful-demo", name: "Acme Studio", environments: ["master", "staging", "development"], locales: ["en-US", "fr-FR", "de-DE"], defaultLocale: "en-US" } },
    { upsert: true },
  );
  for (const item of types) await ContentType.updateOne({ _id: item._id }, { $setOnInsert: item }, { upsert: true });
  for (const item of assets) await Asset.updateOne({ _id: item._id }, { $setOnInsert: { ...item, mimeType: "image/svg+xml", createdAt: now } }, { upsert: true });
  for (const item of entries) await Entry.updateOne({ _id: item._id }, { $setOnInsert: item }, { upsert: true });
  await Release.updateOne(
    { _id: "release-winter-launch" },
    { $setOnInsert: { _id: "release-winter-launch", name: "Winter launch", entryIds: ["entry-headless-guide"], scheduledAt: "2026-12-20T14:00:00.000Z", status: "scheduled", createdAt: now } },
    { upsert: true },
  );
  const [typeCount, entryCount, assetCount, releaseCount] = await Promise.all([
    ContentType.countDocuments(),
    Entry.countDocuments(),
    Asset.countDocuments(),
    Release.countDocuments(),
  ]);
  console.log(`Seed complete: ${typeCount} content types, ${entryCount} entries, ${assetCount} assets, ${releaseCount} releases.`);
  await (await import("mongoose")).default.disconnect();
}

seed().catch(async (error) => {
  console.error(error);
  await (await import("mongoose")).default.disconnect().catch(() => undefined);
  process.exitCode = 1;
});
