"use client";

import {
  Activity, Archive, ArrowLeft, ArrowRight, Bell, BookOpen, Box, Braces, CalendarClock,
  Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Copy,
  FileImage, FilePlus2, Filter, Globe2, LayoutGrid, ListFilter, LoaderCircle, MoreHorizontal,
  PanelRight, Plus, Search, Settings2, Sparkles, Trash2, Upload, X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { AssetRecord, ContentField, ContentTypeRecord, EntryRecord, FieldKind, ReleaseRecord, SpaceRecord } from "@/lib/types";

type View = "entries" | "types" | "assets" | "releases" | "activity";
type Bundle = {
  space: SpaceRecord | null;
  contentTypes: ContentTypeRecord[];
  entries: EntryRecord[];
  assets: AssetRecord[];
  releases: ReleaseRecord[];
};

const kindLabels: Record<FieldKind, string> = {
  text: "Short text",
  richText: "Rich text",
  number: "Number",
  boolean: "Boolean",
  date: "Date & time",
  reference: "Reference",
};

const kindIcons: Record<FieldKind, ReactNode> = {
  text: <span className="kind-letter">T</span>,
  richText: <Braces size={15} />,
  number: <span className="kind-letter">#</span>,
  boolean: <Check size={15} />,
  date: <CalendarClock size={15} />,
  reference: <ArrowRight size={15} />,
};

function displayDate(value?: string) {
  if (!value) return "Just now";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? "Something went wrong. Please try again.");
  return body as T;
}

export default function Workspace() {
  const [view, setView] = useState<View>("entries");
  const [bundle, setBundle] = useState<Bundle>({ space: null, contentTypes: [], entries: [], assets: [], releases: [] });
  const [booting, setBooting] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [locale, setLocale] = useState("en-US");
  const [environment, setEnvironment] = useState("master");
  const [showPreview, setShowPreview] = useState(false);
  const [typeModal, setTypeModal] = useState<ContentTypeRecord | "new" | null>(null);
  const [assetModal, setAssetModal] = useState(false);
  const [releaseModal, setReleaseModal] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [showTypeMenu, setShowTypeMenu] = useState(false);
  const [typeFormError, setTypeFormError] = useState("");
  const [assetFormError, setAssetFormError] = useState("");
  const [releaseFormError, setReleaseFormError] = useState("");
  const [typeSaving, setTypeSaving] = useState(false);
  const [assetSaving, setAssetSaving] = useState(false);
  const [releaseSaving, setReleaseSaving] = useState(false);

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setBooting(true);
    setLoadError("");
    try {
      const data = await requestJson<Bundle>("/api/bootstrap");
      setBundle(data);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load content.");
    } finally {
      setBooting(false);
    }
  }, []);

  // Initial bootstrap synchronizes this client with the server workspace.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const selectedEntry = bundle.entries.find((entry) => entry._id === selectedId) ?? null;
  const selectedType = selectedEntry ? bundle.contentTypes.find((type) => type._id === selectedEntry.typeId) ?? null : null;
  const visibleEntries = useMemo(() => bundle.entries.filter((entry) => {
    const typeMatch = typeFilter === "all" || entry.typeId === typeFilter;
    const statusMatch = statusFilter === "all" || entry.status === statusFilter;
    const text = `${entry.title} ${entry._id}`.toLowerCase();
    return typeMatch && statusMatch && (!query || text.includes(query.toLowerCase()));
  }), [bundle.entries, typeFilter, statusFilter, query]);

  const perform = async <T,>(fn: () => Promise<T>, success?: string) => {
    setBusy(true);
    setNotice("");
    try {
      const result = await fn();
      await refresh(true);
      if (success) setNotice(success);
      return result;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The action failed. Try again.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const createEntry = async (typeId = typeFilter === "all" ? bundle.contentTypes[0]?._id : typeFilter) => {
    if (!typeId) {
      setNotice("Create a content type before adding an entry.");
      setView("types");
      return;
    }
    const type = bundle.contentTypes.find((item) => item._id === typeId);
    const titleField = type?.fields.find((field) => field.id === "title" || field.name.toLowerCase() === "title");
    const blankFields = titleField ? { [titleField.id]: { [locale]: "Untitled" } } : {};
    const result = await perform(
      () => requestJson<EntryRecord>("/api/entries", {
        method: "POST",
        body: JSON.stringify({ typeId, title: "Untitled", fields: blankFields }),
      }),
    );
    if (result) {
      setSelectedId(result._id);
      setView("entries");
      setShowPreview(false);
    }
  };

  const updateEntry = async (entry: EntryRecord, next: { title: string; fields: EntryRecord["fields"] }, success = "Changes saved") => {
    const result = await perform(
      () => requestJson<EntryRecord>(`/api/entries/${entry._id}`, { method: "PATCH", body: JSON.stringify(next) }),
      success,
    );
    if (result) setBundle((current) => ({ ...current, entries: current.entries.map((item) => item._id === result._id ? result : item) }));
    return result;
  };

  const entryAction = async (id: string, action: "publish" | "unpublish" | "duplicate" | "delete") => {
    if (action === "delete" && !window.confirm("Delete this entry permanently? This cannot be undone.")) return;
    const route = action === "delete" ? `/api/entries/${id}` : `/api/entries/${id}/${action}`;
    const method = action === "delete" ? "DELETE" : "POST";
    const result = await perform(() => requestJson<unknown>(route, { method, body: action === "publish" ? JSON.stringify({ locale }) : undefined }),
      action === "publish" ? "Entry published" : action === "unpublish" ? "Entry moved to draft" : action === "duplicate" ? "Draft copy created" : "Entry deleted");
    if (result && action === "duplicate") {
      const duplicate = result as EntryRecord;
      setSelectedId(duplicate._id);
    } else if (result && action === "delete") {
      setSelectedId("");
    }
  };

  const changeView = (next: View) => {
    setView(next);
    setSelectedId("");
    setMobileNav(false);
    setNotice("");
  };

  const nav = (
    <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""} ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <div className="sidebar-brand">
        <div className="contentful-logo">C</div>
        <span>Contentful</span>
        <button className="icon-btn sidebar-collapse" aria-label={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"} onClick={() => setSidebarCollapsed((value) => !value)}><PanelRight size={16} /></button>
      </div>
      <button className="space-switcher" onClick={() => setNotice("This demo has one local space: Acme Studio.")}>
        <span className="space-avatar">A</span>
        <span className="space-info"><strong>{bundle.space?.name ?? "Acme Studio"}</strong><small>Space</small></span>
        <ChevronDown size={16} />
      </button>
      <div className="sidebar-scroll">
        <div className="nav-section-label">Workspace</div>
        <button className={`nav-item ${view === "entries" ? "active" : ""}`} onClick={() => changeView("entries")}><BookOpen size={17} /><span>Content</span><ChevronDown className="nav-trailing" size={14} /></button>
        <button className={`nav-subitem ${view === "entries" ? "sub-active" : ""}`} onClick={() => changeView("entries")}><span className="subitem-dot" />Entries <span className="nav-count">{bundle.entries.length}</span></button>
        <button className={`nav-subitem ${view === "types" ? "sub-active" : ""}`} onClick={() => changeView("types")}><span className="subitem-dot" />Content types <span className="nav-count">{bundle.contentTypes.length}</span></button>
        <button className={`nav-item ${view === "assets" ? "active" : ""}`} onClick={() => changeView("assets")}><FileImage size={17} /><span>Media</span><ChevronDown className="nav-trailing" size={14} /></button>
        <div className="nav-section-label nav-label-spaced">Manage</div>
        <button className={`nav-item ${view === "releases" ? "active" : ""}`} onClick={() => changeView("releases")}><CalendarClock size={17} /><span>Releases</span><span className="nav-count nav-count-blue">{bundle.releases.filter((item) => item.status === "scheduled").length}</span></button>
        <button className={`nav-item ${view === "activity" ? "active" : ""}`} onClick={() => changeView("activity")}><Activity size={17} /><span>Activity</span></button>
      </div>
      <div className="sidebar-bottom">
        <button className="nav-item" onClick={() => setNotice("Space settings are managed locally in this reference demo.")}><Settings2 size={17} /><span>Settings</span></button>
        <button className="nav-item" onClick={() => setNotice("This local reference workspace does not connect to external help services.")}><CircleHelp size={17} /><span>Help center</span><ArrowRight className="nav-trailing" size={14} /></button>
        <div className="user-chip"><div className="user-avatar">JD</div><div><strong>Jamie Davis</strong><small>Content editor</small></div><MoreHorizontal size={17} /></div>
      </div>
    </aside>
  );

  if (booting) {
    return <main className="loading-screen"><div className="brand-mark">C</div><p>Opening your content workspace…</p></main>;
  }

  return (
    <div className="app-shell">
      {nav}
      {mobileNav && <button className="mobile-backdrop" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}
      <main className="workspace-main">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu icon-btn" aria-label="Open navigation" onClick={() => setMobileNav(true)}><LayoutGrid size={18} /></button>
            <div className="breadcrumbs"><span>{bundle.space?.name ?? "Acme Studio"}</span><ChevronRight size={14} /><strong>{viewTitle(view)}</strong>{selectedEntry && <><ChevronRight size={14} /><span className="breadcrumb-entry">{selectedEntry.title}</span></>}</div>
          </div>
          <div className="topbar-right">
            <label className="global-search"><Search size={16} /><input ref={searchInputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search content" /><kbd>⌘ K</kbd></label>
            <label className="environment-picker"><span className="env-dot" /><select value={environment} onChange={(event) => setEnvironment(event.target.value)} aria-label="Environment">{(bundle.space?.environments ?? ["master"]).map((env) => <option key={env}>{env}</option>)}</select><ChevronDown size={14} /></label>
            <button className="icon-btn notification-btn" aria-label="Notifications" onClick={() => setNotice("You’re all caught up in this demo space.")}><Bell size={17} /><i /></button>
            <div className="top-user-avatar">JD</div>
          </div>
        </header>

        {loadError && <div className="error-banner"><CircleHelp size={17} /><span>{loadError}</span><button onClick={() => void refresh()}>Retry</button></div>}
        {notice && <div className={`toast ${notice.includes("failed") || notice.includes("required") || notice.includes("could not") || notice.includes("Complete") ? "toast-error" : ""}`} role="status">{notice}</div>}

        {selectedEntry && selectedType && view === "entries" ? (
          <EntryEditor
            key={selectedEntry._id}
            entry={selectedEntry}
            contentType={selectedType}
            entries={bundle.entries}
            assets={bundle.assets}
            locale={locale}
            locales={bundle.space?.locales ?? ["en-US"]}
            showPreview={showPreview}
            busy={busy}
            onBack={() => setSelectedId("")}
            onLocale={setLocale}
            onPreview={() => setShowPreview((value) => !value)}
            onSave={(next) => updateEntry(selectedEntry, next)}
            onAction={(action) => void entryAction(selectedEntry._id, action)}
          />
        ) : view === "entries" ? (
          <EntriesView
            contentTypes={bundle.contentTypes}
            entries={visibleEntries}
            selectedType={typeFilter}
            status={statusFilter}
            query={query}
            onStatus={setStatusFilter}
            onSelect={(id) => { setSelectedId(id); setShowPreview(false); }}
            onCreate={() => void createEntry()}
            onCreateType={() => setTypeModal("new")}
            onShowTypes={() => changeView("types")}
            onTypeMenu={() => setShowTypeMenu((value) => !value)}
            typeMenuOpen={showTypeMenu}
            onPickType={(id) => { setTypeFilter(id); setShowTypeMenu(false); }}
          />
        ) : view === "types" ? (
          <ContentTypesView
            contentTypes={bundle.contentTypes}
            entries={bundle.entries}
            onNew={() => setTypeModal("new")}
            onEdit={(type) => setTypeModal(type)}
            onSelectEntries={(id) => { setTypeFilter(id); setView("entries"); setSelectedId(""); }}
            onDelete={async (type) => {
              if (!window.confirm(`Delete “${type.name}”? This cannot be undone.`)) return;
              await perform(() => requestJson(`/api/content-types/${type._id}`, { method: "DELETE" }), "Content type deleted");
            }}
          />
        ) : view === "assets" ? (
          <AssetsView assets={bundle.assets} query={query} onAdd={() => setAssetModal(true)} />
        ) : view === "releases" ? (
          <ReleasesView releases={bundle.releases} entries={bundle.entries} busy={busy} onCreate={() => setReleaseModal(true)} onPublish={(id) => void perform(() => requestJson(`/api/releases/${id}`, { method: "POST" }), "Release published locally")} onDelete={(id) => void perform(() => requestJson(`/api/releases/${id}`, { method: "DELETE" }), "Release removed")} />
        ) : (
          <ActivityView entries={bundle.entries} releases={bundle.releases} />
        )}
      </main>

      {typeModal && <ContentTypeModal
        initial={typeModal === "new" ? null : typeModal}
        saving={typeSaving}
        error={typeFormError}
        onClose={() => { setTypeModal(null); setTypeFormError(""); }}
        onSubmit={async (form) => {
          setTypeSaving(true); setTypeFormError("");
          try {
            const route = typeModal === "new" ? "/api/content-types" : `/api/content-types/${typeModal._id}`;
            const method = typeModal === "new" ? "POST" : "PATCH";
            await requestJson(route, { method, body: JSON.stringify(form) });
            await refresh(true); setTypeModal(null); setNotice(typeModal === "new" ? "Content type created" : "Content type updated");
          } catch (error) { setTypeFormError(error instanceof Error ? error.message : "Could not save this content type."); }
          finally { setTypeSaving(false); }
        }}
      />}
      {assetModal && <AssetModal
        saving={assetSaving}
        error={assetFormError}
        onClose={() => { setAssetModal(false); setAssetFormError(""); }}
        onSubmit={async (form) => {
          setAssetSaving(true); setAssetFormError("");
          try {
            await requestJson("/api/assets", { method: "POST", body: JSON.stringify(form) });
            await refresh(true); setAssetModal(false); setNotice("Asset added to your library");
          } catch (error) { setAssetFormError(error instanceof Error ? error.message : "Could not add this asset."); }
          finally { setAssetSaving(false); }
        }}
      />}
      {releaseModal && <ReleaseModal
        entries={bundle.entries}
        saving={releaseSaving}
        error={releaseFormError}
        onClose={() => { setReleaseModal(false); setReleaseFormError(""); }}
        onSubmit={async (form) => {
          setReleaseSaving(true); setReleaseFormError("");
          try {
            await requestJson("/api/releases", { method: "POST", body: JSON.stringify(form) });
            await refresh(true); setReleaseModal(false); setNotice("Release scheduled");
          } catch (error) { setReleaseFormError(error instanceof Error ? error.message : "Could not schedule this release."); }
          finally { setReleaseSaving(false); }
        }}
      />}
    </div>
  );
}

function viewTitle(view: View) {
  return ({ entries: "Content", types: "Content types", assets: "Media", releases: "Releases", activity: "Activity" })[view];
}

function EntriesView({
  contentTypes, entries, selectedType, status, query, onStatus, onSelect, onCreate, onCreateType, onShowTypes,
  onTypeMenu, typeMenuOpen, onPickType,
}: {
  contentTypes: ContentTypeRecord[]; entries: EntryRecord[]; selectedType: string; status: string; query: string;
  onStatus: (value: string) => void; onSelect: (id: string) => void;
  onCreate: () => void; onCreateType: () => void; onShowTypes: () => void; onTypeMenu: () => void; typeMenuOpen: boolean; onPickType: (id: string) => void;
}) {
  const [sort, setSort] = useState<"updatedAt" | "title">("updatedAt");
  const sortedEntries = [...entries].sort((a, b) => sort === "title" ? a.title.localeCompare(b.title) : b.updatedAt.localeCompare(a.updatedAt));
  return (
    <section className="page-content entries-page">
      <div className="page-heading">
        <div><div className="eyebrow"><span className="eyebrow-icon"><BookOpen size={14} /></span> CONTENT</div><h1>Content</h1><p>Create, edit, and publish content in one place.</p></div>
        <div className="heading-actions"><button className="button button-secondary" onClick={onCreateType}><Plus size={16} /> Content type</button><button className="button button-primary" onClick={onCreate}><Plus size={17} /> Create entry</button></div>
      </div>
      <div className="content-toolbar">
        <div className="toolbar-tabs"><span className="toolbar-tab active"><FilePlus2 size={15} /> Entries <span>{entries.length}</span></span><button className="toolbar-tab" onClick={onShowTypes}><Braces size={15} /> Content types</button></div>
        <div className="toolbar-filter-row">
          <div className="type-menu-wrap">
            <button className={`filter-button ${selectedType !== "all" ? "filter-selected" : ""}`} onClick={onTypeMenu}><Box size={15} />{selectedType === "all" ? "All content types" : contentTypes.find((type) => type._id === selectedType)?.name}<ChevronDown size={14} /></button>
            {typeMenuOpen && <div className="popover type-popover"><button onClick={() => onPickType("all")}>All content types</button>{contentTypes.map((type) => <button key={type._id} onClick={() => onPickType(type._id)}>{type.name}<span>{entries.filter((entry) => entry.typeId === type._id).length}</span></button>)}{contentTypes.length === 0 && <button onClick={onCreateType}>Create your first content type</button>}</div>}
          </div>
          <label className="filter-button status-select"><ListFilter size={15} /><select value={status} onChange={(event) => onStatus(event.target.value)}><option value="all">Any status</option><option value="draft">Draft</option><option value="published">Published</option></select><ChevronDown size={14} /></label>
        </div>
      </div>
      <div className="table-card">
        <div className="table-meta"><span>{query ? `${entries.length} matching entries` : `${entries.length} entries`}</span><span className="table-meta-hint">Updated recently</span></div>
        {entries.length === 0 ? <EmptyState title={query ? "No matching entries" : "No entries yet"} detail={query ? "Try a different search term or filter." : "Create an entry to start building your content library."} action={query ? undefined : onCreate} actionLabel="Create entry" /> :
          <div className="table-scroll"><table className="entry-table"><thead><tr><th><button onClick={() => setSort(sort === "title" ? "updatedAt" : "title")}>Title <span className="sort-caret">↕</span></button></th><th>Content type</th><th>Status</th><th>Updated</th></tr></thead>
            <tbody>{sortedEntries.map((entry) => {
              const type = contentTypes.find((item) => item._id === entry.typeId);
              return <tr key={entry._id} onClick={() => onSelect(entry._id)}><td><button className="entry-title-link" onClick={() => onSelect(entry._id)}><span className="entry-type-icon">{type?.name.slice(0, 1) ?? "C"}</span><span>{entry.title}</span></button></td><td><span className="type-chip">{type?.name ?? "Unknown"}</span></td><td><StatusBadge status={entry.status} /></td><td className="date-cell">{displayDate(entry.updatedAt)}</td></tr>;
            })}</tbody></table></div>}
        <div className="table-footer"><span>Showing <strong>{entries.length}</strong> {entries.length === 1 ? "entry" : "entries"}</span><div><button className="icon-btn" disabled><ChevronLeft size={15} /></button><span className="page-number">1</span><button className="icon-btn" disabled><ChevronRight size={15} /></button></div></div>
      </div>
      <div className="page-footnote"><Sparkles size={14} /> Your content is stored in this local demo space.</div>
    </section>
  );
}

function StatusBadge({ status }: { status: "draft" | "published" | "scheduled" }) {
  return <span className={`status-badge status-${status}`}><i />{status === "published" ? "Published" : status === "scheduled" ? "Scheduled" : "Draft"}</span>;
}

function EntryEditor({
  entry, contentType, entries, assets, locale, locales, showPreview, busy, onBack, onLocale, onPreview, onSave, onAction,
}: {
  entry: EntryRecord; contentType: ContentTypeRecord; entries: EntryRecord[]; assets: AssetRecord[]; locale: string; locales: string[];
  showPreview: boolean; busy: boolean; onBack: () => void; onLocale: (locale: string) => void; onPreview: () => void;
  onSave: (next: { title: string; fields: EntryRecord["fields"] }) => Promise<EntryRecord | null>;
  onAction: (action: "publish" | "unpublish" | "duplicate" | "delete") => void;
}) {
  const [title, setTitle] = useState(entry.title);
  const [fields, setFields] = useState<EntryRecord["fields"]>(entry.fields ?? {});
  const [dirty, setDirty] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [fieldError, setFieldError] = useState("");

  const setFieldValue = (field: ContentField, value: unknown) => {
    const fieldLocale = field.localized ? locale : "en-US";
    setFields((current) => ({ ...current, [field.id]: { ...(current[field.id] ?? {}), [fieldLocale]: value } }));
    setDirty(true);
    setFieldError("");
  };

  const save = async () => {
    if (!title.trim()) { setFieldError("Entry title is required."); return; }
    const result = await onSave({ title: title.trim(), fields });
    if (result) setDirty(false);
    return result;
  };
  const runAction = async (action: "publish" | "unpublish" | "duplicate" | "delete") => {
    if (dirty && action !== "delete") {
      const saved = await save();
      if (!saved) return;
      if (action === "unpublish") return;
    }
    onAction(action);
  };

  const valueFor = (field: ContentField) => {
    const localeValue = field.localized ? locale : "en-US";
    const raw = fields[field.id]?.[localeValue] ?? (field.localized ? fields[field.id]?.["en-US"] : undefined);
    return raw ?? (field.kind === "boolean" ? false : "");
  };

  const relatedValues = contentType.fields.filter((field) => field.kind === "reference").map((field) => {
    const id = valueFor(field);
    const target = entries.find((item) => item._id === id);
    const asset = assets.find((item) => item._id === id);
    return { field, target, asset };
  }).filter((row) => row.target || row.asset);

  return (
    <section className="editor-page">
      <div className="editor-topline">
        <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> All entries</button>
        <div className="editor-actions">
          <label className="locale-picker"><Globe2 size={15} /><select value={locale} onChange={(event) => onLocale(event.target.value)} aria-label="Locale">{locales.map((item) => <option value={item} key={item}>{item}</option>)}</select><ChevronDown size={14} /></label>
          <button className={`button button-secondary ${showPreview ? "button-active" : ""}`} onClick={onPreview}><PanelRight size={15} /> {showPreview ? "Hide preview" : "Preview"}</button>
          <button className="button button-primary" onClick={() => void save()} disabled={busy || !dirty}>{busy ? <LoaderCircle className="spin" size={15} /> : <Check size={15} />}{busy ? "Saving…" : dirty ? "Save changes" : "Saved"}</button>
          <div className="action-menu-wrap"><button className="button button-secondary square-button" onClick={() => setShowActions((value) => !value)} aria-label="Entry actions"><MoreHorizontal size={17} /></button>{showActions && <div className="popover action-popover">
            <button onClick={() => { setShowActions(false); void runAction("duplicate"); }}><Copy size={15} /> Duplicate entry</button>
            {entry.status === "published" ? <button onClick={() => { setShowActions(false); void runAction("unpublish"); }}><Archive size={15} /> Unpublish</button> : <button onClick={() => { setShowActions(false); void runAction("publish"); }}><CheckCircle2 size={15} /> Publish</button>}
            <button className="danger-menu" onClick={() => { setShowActions(false); void runAction("delete"); }}><Trash2 size={15} /> Delete entry</button>
          </div>}</div>
        </div>
      </div>
      <div className={`editor-workspace ${showPreview ? "with-preview" : ""}`}>
        <div className="editor-main-column">
          <div className="editor-title-row"><div><div className="eyebrow">{contentType.name.toUpperCase()} <span className="editor-id">{entry._id.slice(0, 18)}</span></div><h1>Entry editor</h1></div><StatusBadge status={entry.status} /></div>
          <div className="editor-document">
            <div className="document-header"><div><div className="document-overline">ENTRY NAME</div><label className="entry-name-input"><input value={title} onChange={(event) => { setTitle(event.target.value); setDirty(true); }} aria-label="Entry title" placeholder="Give this entry a name" /><span className="name-locale">{locale}</span></label></div><div className="document-meta"><Clock3 size={14} /> Updated {displayDate(entry.updatedAt)}</div></div>
            {fieldError && <div className="inline-error">{fieldError}</div>}
            <div className="field-list">
              {contentType.fields.map((field, index) => <FieldEditor
                key={`${entry._id}-${field.id}`}
                field={field}
                value={valueFor(field)}
                locale={locale}
                options={entries.filter((item) => item.typeId === field.referenceType)}
                assets={assets}
                onChange={(value) => setFieldValue(field, value)}
                index={index}
              />)}
            </div>
            {contentType.fields.length === 0 && <EmptyState title="This type has no fields" detail="Add fields to this content type to start editing." />}
            <div className="document-footer"><span><CheckCircle2 size={14} /> All changes saved locally</span><span>Version {entry.version}</span></div>
          </div>
        </div>
        <aside className="editor-inspector">
          <div className="inspector-card"><div className="inspector-heading"><h3>Publishing</h3></div><div className="publish-state"><StatusBadge status={entry.status} /><p>{entry.status === "published" ? `Published ${displayDate(entry.publishedAt)}` : "This entry is a draft and is not live."}</p></div><button className={`button ${entry.status === "published" ? "button-secondary full-button" : "button-primary full-button"}`} onClick={() => void runAction(entry.status === "published" ? "unpublish" : "publish")} disabled={busy}>{entry.status === "published" ? <><Archive size={15} /> Unpublish</> : <><CheckCircle2 size={15} /> Publish changes</>}</button></div>
          <div className="inspector-card"><div className="inspector-heading"><h3>Details</h3></div><dl className="detail-list"><div><dt>Content type</dt><dd><span className="tiny-type">{contentType.name.slice(0, 1)}</span>{contentType.name}</dd></div><div><dt>Entry ID</dt><dd className="mono">{entry._id.slice(0, 15)}…</dd></div><div><dt>Created</dt><dd>{displayDate(entry.createdAt)}</dd></div><div><dt>Locale</dt><dd><Globe2 size={13} /> {locale}</dd></div></dl></div>
          <div className="inspector-card"><div className="inspector-heading"><h3>References</h3><span className="reference-count">{relatedValues.length}</span></div>{relatedValues.length ? <div className="reference-list">{relatedValues.map(({ field, target, asset }) => <div className="reference-item" key={field.id}><span className="reference-icon">{asset ? <FileImage size={15} /> : <ArrowRight size={14} />}</span><span><small>{field.name}</small><strong>{target?.title ?? asset?.title}</strong></span></div>)}</div> : <p className="inspector-empty">Linked entries and assets will appear here.</p>}</div>
        </aside>
        {showPreview && <aside className="preview-pane"><div className="preview-header"><div><span className="preview-dot" /> Live preview <small>{locale}</small></div><button className="icon-btn" onClick={onPreview} aria-label="Close preview"><X size={16} /></button></div><article className="preview-article"><span className="preview-label">{contentType.name}</span><h2>{String(fields.title?.[locale] ?? title)}</h2><p className="preview-summary">{String(fields.summary?.[locale] ?? "")}</p><div className="preview-byline">By {String(entries.find((item) => item._id === fields.author?.["en-US"])?.title ?? "Editorial team")} · {displayDate(entry.publishedAt ?? entry.updatedAt)}</div><div className="preview-rule" /><p className="preview-body">{String(fields.body?.[locale] ?? "Your rich text content will appear here as a reader sees it.")}</p></article></aside>}
      </div>
    </section>
  );
}

function FieldEditor({
  field, value, locale, options, assets, onChange, index,
}: {
  field: ContentField; value: unknown; locale: string; options: EntryRecord[]; assets: AssetRecord[];
  onChange: (value: unknown) => void; index: number;
}) {
  const stringValue = typeof value === "string" ? value : value == null ? "" : String(value);
  const referenceOptions = field.referenceType === "asset" ? assets : options;
  const richTextRef = useRef<HTMLTextAreaElement>(null);
  const formatSelection = (prefix: string, suffix = prefix) => {
    const textarea = richTextRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = stringValue.slice(start, end) || "text";
    const next = `${stringValue.slice(0, start)}${prefix}${selected}${suffix}${stringValue.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    });
  };
  return (
    <div className="field-row">
      <div className="field-label-col"><label htmlFor={`field-${field.id}`}><span className="field-type-icon">{kindIcons[field.kind]}</span>{field.name}{field.required && <span className="required-star">*</span>}</label><span className="field-key">{field.id}</span>{field.helpText && <p className="field-help">{field.helpText}</p>}</div>
      <div className="field-input-col">
        {field.kind === "richText" ? <div className="rich-editor"><div className="rich-toolbar"><button type="button" aria-label="Bold" onClick={() => formatSelection("**")}><strong>B</strong></button><button type="button" aria-label="Italic" onClick={() => formatSelection("*")}><em>I</em></button><button type="button" aria-label="Heading" onClick={() => formatSelection("## ", "")}>H</button><span /><button type="button" aria-label="Bulleted list" onClick={() => formatSelection("- ", "")}>☷</button><button type="button" aria-label="Link" onClick={() => formatSelection("[", "](https://)")}>↗</button><small>Markdown blocks</small></div><textarea ref={richTextRef} id={`field-${field.id}`} rows={index === 0 ? 5 : 6} value={stringValue} onChange={(event) => onChange(event.target.value)} placeholder="Start writing…" /></div>
          : field.kind === "reference" ? <div className="reference-select-wrap"><select id={`field-${field.id}`} value={stringValue} onChange={(event) => onChange(event.target.value)}><option value="">Select {field.referenceType === "asset" ? "an asset" : "an entry"}</option>{referenceOptions.map((option) => <option key={option._id} value={option._id}>{option.title}</option>)}</select><ChevronDown size={15} /></div>
          : field.kind === "boolean" ? <label className="toggle-field" htmlFor={`field-${field.id}`}><input id={`field-${field.id}`} type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} /><span className="toggle-track"><i /></span><span>{Boolean(value) ? "Yes" : "No"}</span></label>
          : field.kind === "number" ? <input id={`field-${field.id}`} className="field-input" type="number" value={stringValue} onChange={(event) => onChange(event.target.value === "" ? "" : Number(event.target.value))} placeholder="Enter a number" />
          : field.kind === "date" ? <input id={`field-${field.id}`} className="field-input date-input" type="date" value={stringValue.slice(0, 10)} onChange={(event) => onChange(event.target.value)} />
          : <input id={`field-${field.id}`} className="field-input" type="text" value={stringValue} onChange={(event) => onChange(event.target.value)} placeholder={`Enter ${field.name.toLowerCase()}`} />}
        <div className="field-meta"><span>{field.localized ? <><Globe2 size={12} /> Localized · {locale}</> : <><Globe2 size={12} /> Not localized</>}</span></div>
      </div>
    </div>
  );
}

function ContentTypesView({
  contentTypes, entries, onNew, onEdit, onSelectEntries, onDelete,
}: {
  contentTypes: ContentTypeRecord[]; entries: EntryRecord[]; onNew: () => void;
  onEdit: (type: ContentTypeRecord) => void; onSelectEntries: (id: string) => void; onDelete: (type: ContentTypeRecord) => void;
}) {
  return <section className="page-content">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-icon"><Braces size={14} /></span> MODEL</div><h1>Content types</h1><p>Define the structure and relationships behind your content.</p></div><button className="button button-primary" onClick={onNew}><Plus size={17} /> Create content type</button></div>
    <div className="type-summary-row"><div className="summary-box"><span>Content types</span><strong>{contentTypes.length}</strong><small>In this space</small></div><div className="summary-box"><span>Fields</span><strong>{contentTypes.reduce((sum, type) => sum + type.fields.length, 0)}</strong><small>Across all types</small></div><div className="summary-box"><span>Entries</span><strong>{entries.length}</strong><small>Using these models</small></div></div>
    <div className="section-heading"><div><h2>Your models</h2><p>Reusable blueprints for your content.</p></div><button className="button button-secondary" onClick={onNew}><Plus size={15} /> New type</button></div>
    {contentTypes.length ? <div className="type-card-grid">{contentTypes.map((type) => {
      const count = entries.filter((entry) => entry.typeId === type._id).length;
      return <article className="type-card" key={type._id}><div className="type-card-top"><div className="type-symbol"><Braces size={18} /></div><button className="icon-btn" aria-label={`Edit ${type.name}`} onClick={() => onEdit(type)}><MoreHorizontal size={18} /></button></div><button className="type-card-title" onClick={() => onEdit(type)}>{type.name}<ArrowRight size={15} /></button><p>{type.description || "No description added."}</p><div className="type-fields-preview">{type.fields.slice(0, 4).map((field) => <span key={field.id}><i>{kindIcons[field.kind]}</i>{field.name}</span>)}{type.fields.length > 4 && <span className="more-fields">+{type.fields.length - 4} more</span>}</div><div className="type-card-footer"><span><Box size={14} /> {count} {count === 1 ? "entry" : "entries"}</span><div><button onClick={() => onSelectEntries(type._id)}>View entries</button><button aria-label={`Delete ${type.name}`} onClick={() => onDelete(type)}><Trash2 size={14} /></button></div></div></article>;
    })}</div> : <EmptyState title="No content types yet" detail="Create a type to define fields for your entries." action={onNew} actionLabel="Create content type" />}
  </section>;
}

function AssetsView({ assets, query, onAdd }: { assets: AssetRecord[]; query: string; onAdd: () => void }) {
  const [assetQuery, setAssetQuery] = useState("");
  const search = (query || assetQuery).toLowerCase();
  const filtered = assets.filter((asset) => `${asset.title} ${asset.fileName}`.toLowerCase().includes(search));
  return <section className="page-content">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-icon"><FileImage size={14} /></span> LIBRARY</div><h1>Media</h1><p>Organize and reuse visual assets across your content.</p></div><button className="button button-primary" onClick={onAdd}><Upload size={16} /> Add asset</button></div>
    <div className="media-toolbar"><div className="toolbar-tabs"><span className="toolbar-tab active"><LayoutGrid size={15} /> All assets <span>{assets.length}</span></span></div><label className="media-search"><Search size={15} /><input value={assetQuery} onChange={(event) => setAssetQuery(event.target.value)} placeholder="Search assets" /></label></div>
    {filtered.length ? <div className="asset-grid">{filtered.map((asset, index) => <article className="asset-card" key={asset._id}><div className="asset-art" style={{ backgroundColor: asset.color }}><div className={`asset-illustration asset-illustration-${index % 4}`}><div className="asset-sun" /><div className="asset-hill one" /><div className="asset-hill two" /><div className="asset-frame" /></div></div><div className="asset-details"><div><strong>{asset.title}</strong><span>{asset.fileName}</span></div><span className="asset-type-icon"><FileImage size={14} /></span></div><div className="asset-meta">{asset.dimensions} <span>·</span> SVG <span>·</span> {displayDate(asset.createdAt)}</div></article>)}</div> : <EmptyState title={search ? "No assets found" : "Your library is empty"} detail={search ? "Try a different search." : "Add a synthetic asset to your local media library."} action={search ? undefined : onAdd} actionLabel="Add asset" />}
  </section>;
}

function ReleasesView({ releases, entries, busy, onCreate, onPublish, onDelete }: {
  releases: ReleaseRecord[]; entries: EntryRecord[]; busy: boolean; onCreate: () => void;
  onPublish: (id: string) => void; onDelete: (id: string) => void;
}) {
  return <section className="page-content">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-icon"><CalendarClock size={14} /></span> DELIVERY</div><h1>Releases</h1><p>Group entries and schedule a coordinated local publish.</p></div><button className="button button-primary" onClick={onCreate}><Plus size={17} /> Schedule release</button></div>
    <div className="release-callout"><div className="release-callout-icon"><CalendarClock size={19} /></div><div><strong>Coordinate your next launch</strong><p>Bundle draft entries into a release. Publishing is simulated locally and never sends content to an external service.</p></div><span className="local-pill"><span /> Local only</span></div>
    <div className="section-heading"><div><h2>Scheduled releases</h2><p>{releases.length} release{releases.length === 1 ? "" : "s"} in this space</p></div><button className="button button-secondary" onClick={onCreate}><Plus size={15} /> New release</button></div>
    {releases.length ? <div className="release-list">{releases.map((release) => <article className="release-card" key={release._id}><div className={`release-calendar ${release.status}`}><span>{new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(new Date(release.scheduledAt)).toUpperCase()}</span><strong>{new Intl.DateTimeFormat("en", { day: "2-digit", timeZone: "UTC" }).format(new Date(release.scheduledAt))}</strong></div><div className="release-info"><div className="release-name-line"><h3>{release.name}</h3><StatusBadge status={release.status} /></div><p><Clock3 size={14} /> {new Date(release.scheduledAt).toLocaleString()} <span>·</span> {release.entryIds.length} {release.entryIds.length === 1 ? "entry" : "entries"}</p><div className="release-entry-chips">{release.entryIds.map((id) => <span key={id}><BookOpen size={12} />{entries.find((entry) => entry._id === id)?.title ?? "Missing entry"}</span>)}</div></div><div className="release-card-actions">{release.status === "scheduled" && <button className="button button-primary button-small" disabled={busy} onClick={() => onPublish(release._id)}><CheckCircle2 size={14} /> Publish now</button>}<button className="icon-btn" aria-label="Delete release" onClick={() => onDelete(release._id)}><Trash2 size={16} /></button></div></article>)}</div> : <EmptyState title="No releases planned" detail="Schedule a local release when your content is ready." action={onCreate} actionLabel="Schedule a release" />}
  </section>;
}

function ActivityView({ entries, releases }: { entries: EntryRecord[]; releases: ReleaseRecord[] }) {
  const events = [
    ...entries.map((entry) => ({ id: entry._id, label: entry.status === "published" ? "published" : "updated", subject: entry.title, time: entry.updatedAt, type: entry.status })),
    ...releases.map((release) => ({ id: release._id, label: release.status === "published" ? "published a release" : "scheduled a release", subject: release.name, time: release.createdAt, type: release.status === "published" ? "published" : "draft" })),
  ].sort((a, b) => b.time.localeCompare(a.time));
  return <section className="page-content">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-icon"><Activity size={14} /></span> HISTORY</div><h1>Activity</h1><p>A local timeline of recent content changes.</p></div><button className="button button-secondary" onClick={() => window.location.reload()}><Activity size={15} /> Refresh activity</button></div>
    <div className="activity-layout"><div className="activity-card"><div className="activity-card-heading"><div><h2>Recent activity</h2><p>Actions across this space</p></div><span className="filter-button"><Filter size={14} /> All activity</span></div>{events.length ? <div className="timeline">{events.map((event) => <div className="timeline-item" key={event.id}><div className={`timeline-marker ${event.type}`}><Activity size={14} /></div><div className="timeline-copy"><p><strong>Jamie Davis</strong> {event.label} <span className="activity-subject">{event.subject}</span></p><span>{displayDate(event.time)} · Acme Studio / master</span></div><MoreHorizontal size={17} className="timeline-more" /></div>)}</div> : <EmptyState title="Nothing here yet" detail="Changes to entries and releases will appear here." />}</div><aside className="activity-aside"><div className="activity-aside-icon"><Sparkles size={18} /></div><h3>Made for teams</h3><p>Keep track of the work happening across your content workspace.</p><div className="activity-aside-stat"><span>Content items</span><strong>{entries.length}</strong></div><div className="activity-aside-stat"><span>Scheduled releases</span><strong>{releases.filter((item) => item.status === "scheduled").length}</strong></div></aside></div>
  </section>;
}

function EmptyState({ title, detail, action, actionLabel }: { title: string; detail: string; action?: () => void; actionLabel?: string }) {
  return <div className="empty-state"><div className="empty-icon"><Box size={21} /></div><h3>{title}</h3><p>{detail}</p>{action && <button className="button button-primary button-small" onClick={action}><Plus size={15} /> {actionLabel ?? "Get started"}</button>}</div>;
}

function ContentTypeModal({
  initial, saving, error, onClose, onSubmit,
}: {
  initial: ContentTypeRecord | null; saving: boolean; error: string; onClose: () => void;
  onSubmit: (data: { name: string; description: string; fields: ContentField[] }) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [fields, setFields] = useState<ContentField[]>(initial?.fields.map((field) => ({ ...field })) ?? [
    { id: "title", name: "Title", kind: "text", required: true, localized: true },
    { id: "body", name: "Body", kind: "richText", required: false, localized: true },
  ]);
  const [localError, setLocalError] = useState("");

  const updateField = (index: number, patch: Partial<ContentField>) => {
    setFields((current) => current.map((field, i) => {
      if (i !== index) return field;
      const next = { ...field, ...patch };
      if (patch.name !== undefined) next.id = slugify(patch.name) || next.id;
      return next;
    }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim().length < 2) { setLocalError("Enter a content type name with at least two characters."); return; }
    if (!fields.length || fields.some((field) => !field.name.trim())) { setLocalError("Every field needs a name."); return; }
    if (new Set(fields.map((field) => field.id)).size !== fields.length) { setLocalError("Field names must be unique."); return; }
    onSubmit({ name: name.trim(), description: description.trim(), fields });
  };

  return <Modal title={initial ? "Edit content type" : "Create content type"} subtitle="Set up the fields your content team needs." onClose={onClose} wide>
    <form onSubmit={submit}>
      <div className="form-grid"><label className="form-label">Name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Product update" autoFocus /></label><label className="form-label">Description <span className="optional">Optional</span><input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What is this content type for?" /></label></div>
      <div className="modal-section-header"><div><h3>Fields <span>{fields.length}</span></h3><p>Choose the shape of your content.</p></div><button type="button" className="button button-secondary button-small" onClick={() => setFields((current) => [...current, { id: `field-${current.length + 1}`, name: "", kind: "text", required: false, localized: true }])}><Plus size={14} /> Add field</button></div>
      <div className="field-builder">{fields.map((field, index) => <div className="builder-row" key={`builder-${index}`}><div className="builder-drag">⋮⋮</div><label className="sr-only" htmlFor={`builder-name-${index}`}>Field name</label><input id={`builder-name-${index}`} value={field.name} onChange={(event) => updateField(index, { name: event.target.value })} placeholder="Field name" /><label className="builder-kind"><span className="kind-type-icon">{kindIcons[field.kind]}</span><select value={field.kind} onChange={(event) => updateField(index, { kind: event.target.value as FieldKind, referenceType: event.target.value === "reference" ? "blogPost" : "" })}>{Object.entries(kindLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><ChevronDown size={13} /></label>{field.kind === "reference" && <label className="builder-kind ref-kind"><select value={field.referenceType ?? ""} onChange={(event) => updateField(index, { referenceType: event.target.value })}><option value="blogPost">Blog post</option><option value="author">Author</option><option value="category">Category</option><option value="asset">Asset</option></select><ChevronDown size={13} /></label>}<label className="builder-check"><input type="checkbox" checked={field.required} onChange={(event) => updateField(index, { required: event.target.checked })} /> Required</label><label className="builder-check localized-check"><input type="checkbox" checked={field.localized} onChange={(event) => updateField(index, { localized: event.target.checked })} /> Localized</label><button type="button" className="icon-btn builder-delete" aria-label="Remove field" onClick={() => setFields((current) => current.filter((_, i) => i !== index))}><Trash2 size={15} /></button></div>)}</div>
      {(localError || error) && <div className="form-error"><CircleHelp size={15} /> {localError || error}</div>}
      <div className="modal-footer"><span>Changes are saved to your local workspace.</span><div><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}{saving ? "Saving…" : initial ? "Save changes" : "Create type"}</button></div></div>
    </form>
  </Modal>;
}

function AssetModal({ saving, error, onClose, onSubmit }: {
  saving: boolean; error: string; onClose: () => void;
  onSubmit: (data: { title: string; description: string; fileName: string; color: string; dimensions: string }) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("#dce8f3");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit({ title: title.trim(), description: description.trim(), fileName: `${slugify(title) || "new-asset"}.svg`, color, dimensions: "1200 × 800" });
  };
  return <Modal title="Add an asset" subtitle="Add a synthetic image record to your local media library." onClose={onClose}>
    <form onSubmit={submit}><label className="form-label">Asset name<input required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Product launch banner" autoFocus /></label><label className="form-label">Description <span className="optional">Optional</span><textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Add a helpful description…" /></label><label className="form-label">Thumbnail color<div className="color-control"><input type="color" value={color} onChange={(event) => setColor(event.target.value)} /><span>{color.toUpperCase()}</span><small>Used for the local preview tile</small></div></label><div className="synthetic-note"><Sparkles size={15} /><span>No file is uploaded. This creates a lightweight synthetic asset record for the demo.</span></div>{error && <div className="form-error"><CircleHelp size={15} /> {error}</div>}<div className="modal-footer"><span>Stored in MongoDB</span><div><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? <LoaderCircle size={15} className="spin" /> : <Upload size={15} />}{saving ? "Adding…" : "Add asset"}</button></div></div></form>
  </Modal>;
}

function ReleaseModal({ entries, saving, error, onClose, onSubmit }: {
  entries: EntryRecord[]; saving: boolean; error: string; onClose: () => void;
  onSubmit: (data: { name: string; entryIds: string[]; scheduledAt: string }) => void;
}) {
  const [name, setName] = useState("");
  const [entryIds, setEntryIds] = useState<string[]>([]);
  const [scheduledAt, setScheduledAt] = useState(() => {
    const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
    date.setMinutes(0, 0, 0);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit({ name: name.trim(), entryIds, scheduledAt: new Date(scheduledAt).toISOString() });
  };
  return <Modal title="Schedule a release" subtitle="Bundle entries into a coordinated local publishing event." onClose={onClose} wide>
    <form onSubmit={submit}><div className="form-grid"><label className="form-label">Release name<input required minLength={2} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Spring campaign" autoFocus /></label><label className="form-label">Schedule for<input required type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} /></label></div><div className="modal-section-header"><div><h3>Entries to include <span>{entryIds.length}</span></h3><p>Select one or more entries. Drafts are allowed; required fields are checked at publish time.</p></div></div><div className="release-entry-picker">{entries.map((entry) => <label className="release-picker-row" key={entry._id}><input type="checkbox" checked={entryIds.includes(entry._id)} onChange={(event) => setEntryIds((current) => event.target.checked ? [...current, entry._id] : current.filter((id) => id !== entry._id))} /><span className="entry-type-icon">C</span><span className="picker-entry-title">{entry.title}<small>{entry._id}</small></span><StatusBadge status={entry.status} /></label>)}{entries.length === 0 && <p className="picker-empty">Create an entry before scheduling a release.</p>}</div>{error && <div className="form-error"><CircleHelp size={15} /> {error}</div>}<div className="modal-footer"><span>Publishing is simulated. No external delivery occurs.</span><div><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={saving || !entryIds.length}>{saving ? <LoaderCircle size={15} className="spin" /> : <CalendarClock size={15} />}{saving ? "Scheduling…" : "Schedule release"}</button></div></div></form>
  </Modal>;
}

function Modal({ title, subtitle, onClose, children, wide = false }: { title: string; subtitle: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className={`modal-card ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div><button className="icon-btn" onClick={onClose} aria-label="Close dialog"><X size={18} /></button></div>{children}</div></div>;
}
