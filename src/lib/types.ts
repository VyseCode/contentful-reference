export type FieldKind = "text" | "richText" | "number" | "boolean" | "date" | "reference";

export type ContentField = {
  id: string;
  name: string;
  kind: FieldKind;
  required: boolean;
  localized: boolean;
  helpText?: string;
  referenceType?: string;
};

export type ContentTypeRecord = {
  _id: string;
  name: string;
  description: string;
  fields: ContentField[];
  updatedAt: string;
};

export type EntryRecord = {
  _id: string;
  typeId: string;
  title: string;
  fields: Record<string, Record<string, unknown>>;
  status: "draft" | "published";
  publishedAt?: string;
  updatedAt: string;
  createdAt: string;
  version: number;
};

export type SpaceRecord = {
  _id: string;
  name: string;
  environments: string[];
  locales: string[];
  defaultLocale: string;
};

export type AssetRecord = {
  _id: string;
  title: string;
  description: string;
  fileName: string;
  mimeType: string;
  dimensions: string;
  color: string;
  createdAt: string;
};

export type ReleaseRecord = {
  _id: string;
  name: string;
  entryIds: string[];
  scheduledAt: string;
  status: "scheduled" | "published";
  createdAt: string;
};
