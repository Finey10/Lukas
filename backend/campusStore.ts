import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { STARTER_CAMPUS_FACILITIES } from "@backend/seedCampusData";
import type {
  AccessibilityReport,
  CampusFacility,
  CampusStoreData,
  FacilityCategory,
  IssueCategory,
  ReportStatus,
} from "@backend/types";

const PRIMARY_STORE_PATH = path.join(process.cwd(), "data", "campus-store.json");
const FALLBACK_STORE_PATH = path.join(os.tmpdir(), "lukas-campus-store.json");

let activeStorePath: string | null = null;
let memoryFallbackStore: CampusStoreData | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function createInitialStore(): CampusStoreData {
  return {
    facilities: STARTER_CAMPUS_FACILITIES.map((f) => ({ ...f })),
    reports: [],
  };
}

async function ensureStoreFile(): Promise<CampusStoreData> {
  if (memoryFallbackStore) {
    return memoryFallbackStore;
  }

  const candidatePaths = activeStorePath
    ? [activeStorePath]
    : [PRIMARY_STORE_PATH, FALLBACK_STORE_PATH];

  for (const filePath of candidatePaths) {
    try {
      const raw = await fs.readFile(filePath, "utf8");
      const parsed = JSON.parse(raw) as Partial<CampusStoreData>;
      if (Array.isArray(parsed.facilities) && Array.isArray(parsed.reports)) {
        activeStorePath = filePath;
        return {
          facilities: parsed.facilities,
          reports: parsed.reports,
        };
      }
    } catch {
      // File may not exist yet; try creating it
    }
  }

  const initial = createInitialStore();
  for (const filePath of candidatePaths) {
    try {
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, JSON.stringify(initial, null, 2), "utf8");
      activeStorePath = filePath;
      return initial;
    } catch {
      // Read-only filesystem fallback (e.g., serverless bundle path)
    }
  }

  memoryFallbackStore = initial;
  return initial;
}

async function persistStore(data: CampusStoreData): Promise<void> {
  if (memoryFallbackStore) {
    memoryFallbackStore = data;
    return;
  }

  const targetPath = activeStorePath ?? PRIMARY_STORE_PATH;
  try {
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, JSON.stringify(data, null, 2), "utf8");
  } catch {
    try {
      await fs.writeFile(
        FALLBACK_STORE_PATH,
        JSON.stringify(data, null, 2),
        "utf8"
      );
      activeStorePath = FALLBACK_STORE_PATH;
    } catch {
      memoryFallbackStore = data;
    }
  }
}

function withStoreLock<T>(fn: (store: CampusStoreData) => Promise<T>): Promise<T> {
  const next = writeQueue.then(async () => {
    const store = await ensureStoreFile();
    return fn(store);
  });
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export async function listFacilities(): Promise<CampusFacility[]> {
  return withStoreLock(async (store) => store.facilities);
}

export async function upsertFacility(input: {
  id?: string;
  name: string;
  category: FacilityCategory;
  building: string;
  floor: string;
  landmark: string;
  description: string;
  accessibilityInfo: string;
  verified: boolean;
}): Promise<CampusFacility> {
  return withStoreLock(async (store) => {
    const nowDate = new Date().toISOString().slice(0, 10);
    if (input.id) {
      const idx = store.facilities.findIndex((f) => f.id === input.id);
      if (idx !== -1) {
        const updated: CampusFacility = {
          ...store.facilities[idx],
          name: input.name.trim(),
          category: input.category,
          building: input.building.trim(),
          floor: input.floor.trim(),
          landmark: input.landmark.trim(),
          description: input.description.trim(),
          accessibilityInfo: input.accessibilityInfo.trim(),
          verified: input.verified,
          lastVerifiedDate: input.verified
            ? nowDate
            : store.facilities[idx].lastVerifiedDate,
          isDemoSeed: false,
        };
        store.facilities[idx] = updated;
        await persistStore(store);
        return updated;
      }
    }

    const created: CampusFacility = {
      id: `fac-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: input.name.trim(),
      category: input.category,
      building: input.building.trim(),
      floor: input.floor.trim(),
      landmark: input.landmark.trim(),
      description: input.description.trim(),
      accessibilityInfo: input.accessibilityInfo.trim(),
      verified: input.verified,
      lastVerifiedDate: input.verified ? nowDate : null,
      isDemoSeed: false,
    };
    store.facilities.unshift(created);
    await persistStore(store);
    return created;
  });
}

export async function setFacilityVerification(
  id: string,
  verified: boolean
): Promise<CampusFacility | null> {
  return withStoreLock(async (store) => {
    const idx = store.facilities.findIndex((f) => f.id === id);
    if (idx === -1) return null;

    const updated: CampusFacility = {
      ...store.facilities[idx],
      verified,
      lastVerifiedDate: verified ? new Date().toISOString().slice(0, 10) : null,
    };
    store.facilities[idx] = updated;
    await persistStore(store);
    return updated;
  });
}

export async function listReports(
  statusFilter?: ReportStatus
): Promise<AccessibilityReport[]> {
  return withStoreLock(async (store) => {
    const sorted = [...store.reports].sort((a, b) =>
      b.reportedAt.localeCompare(a.reportedAt)
    );
    if (!statusFilter) return sorted;
    return sorted.filter((r) => r.status === statusFilter);
  });
}

export async function createAccessibilityReport(input: {
  location: string;
  category: IssueCategory;
  description: string;
  imageDataUrl?: string;
}): Promise<AccessibilityReport> {
  return withStoreLock(async (store) => {
    const id = `RPT-${Date.now().toString(36).toUpperCase()}`;
    const report: AccessibilityReport = {
      id,
      location: input.location.trim(),
      category: input.category,
      description: input.description.trim(),
      reportedAt: new Date().toISOString(),
      imageDataUrl: input.imageDataUrl,
      status: "Pending",
    };
    store.reports.unshift(report);
    await persistStore(store);
    return report;
  });
}

export async function updateReportStatus(
  id: string,
  status: ReportStatus,
  adminNote?: string
): Promise<AccessibilityReport | null> {
  return withStoreLock(async (store) => {
    const idx = store.reports.findIndex((r) => r.id === id);
    if (idx === -1) return null;

    const updated: AccessibilityReport = {
      ...store.reports[idx],
      status,
      adminNote:
        typeof adminNote === "string" && adminNote.trim().length > 0
          ? adminNote.trim()
          : store.reports[idx].adminNote,
      updatedAt: new Date().toISOString(),
    };
    store.reports[idx] = updated;
    await persistStore(store);
    return updated;
  });
}

const STOP_WORDS = new Set([
  "where",
  "is",
  "the",
  "a",
  "an",
  "in",
  "on",
  "at",
  "to",
  "for",
  "of",
  "can",
  "i",
  "find",
  "there",
  "this",
  "building",
  "campus",
  "please",
  "tell",
  "me",
  "about",
  "how",
  "do",
  "get",
  "locate",
  "near",
  "any",
  "are",
]);

const SYNONYMS: Record<string, string[]> = {
  washroom: ["restroom", "toilet", "bathroom", "wc"],
  restroom: ["washroom", "toilet", "bathroom"],
  toilet: ["washroom", "restroom", "bathroom"],
  lift: ["elevator"],
  elevator: ["lift"],
  examination: ["exam", "exams"],
  exam: ["examination"],
  administrative: ["admin"],
  admin: ["administrative"],
  cse: ["computer", "engineering"],
  ramp: ["wheelchair", "slope", "accessible"],
};

function tokenizeQuery(query: string): string[] {
  const words = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));

  const expanded = new Set<string>(words);
  for (const w of words) {
    const syns = SYNONYMS[w];
    if (syns) {
      syns.forEach((s) => expanded.add(s));
    }
  }
  return Array.from(expanded);
}

export async function searchCampusFacilities(
  query: string
): Promise<CampusFacility[]> {
  const facilities = await listFacilities();
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return [];

  const scored = facilities
    .map((fac) => {
      const nameLower = fac.name.toLowerCase();
      const catLower = fac.category.toLowerCase();
      const bldgLower = fac.building.toLowerCase();
      const fullText = [
        nameLower,
        catLower,
        bldgLower,
        fac.floor.toLowerCase(),
        fac.landmark.toLowerCase(),
        fac.description.toLowerCase(),
        fac.accessibilityInfo.toLowerCase(),
      ].join(" ");

      let score = 0;
      for (const token of tokens) {
        if (nameLower.includes(token)) score += 5;
        else if (bldgLower.includes(token) || catLower.includes(token)) score += 3;
        else if (fullText.includes(token)) score += 1;
      }

      return { fac, score };
    })
    .filter((entry) => entry.score >= 3)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.fac.verified !== b.fac.verified) return a.fac.verified ? -1 : 1;
      return 0;
    });

  return scored.slice(0, 3).map((s) => s.fac);
}
