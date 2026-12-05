# Contentful Reference

A Contentful-inspired, single-user headless CMS workspace for local product and workflow demos. It uses synthetic content and a local MongoDB database; it does not connect to Contentful or publish to an external API/CDN.

## Run locally

Requirements: Node.js 22+, npm, and MongoDB running on `127.0.0.1:27017`.

```bash
npm install
cp .env.example .env.local
npm run seed
npm run dev
```

Open [http://127.0.0.1:4038](http://127.0.0.1:4038). The default connection is `mongodb://127.0.0.1:27017/contentful_ref`; the app pins the database name to `contentful_ref`. The seed uses deterministic IDs and upserts only missing records, so running it repeatedly does not reset or delete user data.

## Workspace features

- Space and environment selectors, global search, entry filters, and activity history.
- Content type creation/editing with text, rich text, number, boolean, date, and reference fields.
- Draft entry creation, editing, validation, duplication, publishing, and unpublishing.
- Per-field locale values for `en-US`, `fr-FR`, and `de-DE`; required fields are checked in the selected locale on publish.
- Reference selectors and a reference inspector for linked entries and assets.
- A media library with synthetic asset records and a local preview tile (no file upload).
- Scheduled release records with a manual “Publish now” simulation.
- Preview pane, empty/error/loading states, and a responsive workspace layout.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server on `127.0.0.1:4038`. |
| `npm run build` | Create the optimized production build. |
| `npm run start` | Serve the production build on `127.0.0.1:4038`. |
| `npm run seed` | Idempotently seed the local demo space. |
| `npm run lint` | Run ESLint. |
| `npm run typecheck` | Run TypeScript checks. |
| `npm test` | Run validation unit tests. |
| `npm run smoke:browser` | Exercise browser CRUD, validation, locale, publish, release, and reload flows against a running server. |

## API overview

- `GET /api/bootstrap` — load the space, models, entries, assets, and releases.
- `/api/content-types` — list and create content types; `PATCH` and `DELETE /api/content-types/:id` edit or safely remove an unused type.
- `/api/entries` — search/filter and create entries; `/api/entries/:id` reads, updates, or deletes one entry.
- `POST /api/entries/:id/publish`, `/unpublish`, and `/duplicate` — entry lifecycle actions.
- `/api/assets` — list and create synthetic asset records.
- `/api/releases` — list and schedule local releases; `POST /api/releases/:id` simulates publishing the release.

## Demo limitations

This app is unauthenticated and intended for a trusted local machine. Content, assets, and release actions are demo data and local simulations. There is no real file upload, external content delivery, scheduled background worker, production authentication, or multi-user collaboration.
