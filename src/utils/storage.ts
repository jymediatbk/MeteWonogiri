import {
  UserProfile,
  LaporanHarian,
  DevDriveLog,
  DokumenKepegawaian,
  ChatMessage,
  SuperadminConfig,
  PhotoAlbum,
  GalleryPhoto,
} from "../types";
import { db, auth } from "../lib/firebase";
import { doc, setDoc, deleteDoc, collection, getDocs, getDoc } from "firebase/firestore";
import { uploadFileToCloud } from "./storageClient";

const BASE64_KEYS = [
  "fotoProfile",
  "fotoData",
  "dokumenData",
  "fileData",
  "avatar",
  "logo",
  "fileAttachment",
  "file",
  "checkInPhoto",
  "checkOutPhoto",
  "dokumentasi",
  "sertifikatData",
  "fileUrl",
  "thumbnailUrl",
  "coverUrl"
];

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function isFirestoreQuotaExceeded(): boolean {
  try {
    const isExceeded =
      localStorage.getItem("firestore_quota_exceeded") === "true";
    if (!isExceeded) return false;

    const savedTime = localStorage.getItem("firestore_quota_exceeded_time");
    if (savedTime) {
      const elapsed = Date.now() - new Date(savedTime).getTime();
      if (elapsed > 4 * 60 * 60 * 1000) {
        // 4 hours expiry for quota retry
        localStorage.removeItem("firestore_quota_exceeded");
        localStorage.removeItem("firestore_quota_exceeded_time");
        return false;
      }
    }
    return true;
  } catch (e) {
    return false;
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
) {
  const errMsg = error instanceof Error ? error.message : String(error);

  if (
    errMsg.toLowerCase().includes("quota") ||
    errMsg.toLowerCase().includes("resource_exhausted") ||
    errMsg.toLowerCase().includes("exhausted") ||
    errMsg.toLowerCase().includes("limit")
  ) {
    try {
      localStorage.setItem("firestore_quota_exceeded", "true");
      localStorage.setItem(
        "firestore_quota_exceeded_time",
        new Date().toISOString(),
      );
      window.dispatchEvent(new Event("firestore-quota-exceeded"));
    } catch (e) {
      console.warn("Telemetry logging failed", e);
    }
  }

  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: auth?.currentUser?.uid || null,
      email: auth?.currentUser?.email || null,
      emailVerified: auth?.currentUser?.emailVerified || null,
      isAnonymous: auth?.currentUser?.isAnonymous || null,
      tenantId: auth?.currentUser?.tenantId || null,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("[Firestore Sync Error]: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Helper to strip large data fields and undefined properties for Firestore (Text-only metadata)
const sanitizeForFirestore = (data: any): any => {
  if (data === undefined) return null;
  if (typeof data !== "object" || data === null) return data;

  if (Array.isArray(data)) {
    return data.map(sanitizeForFirestore).filter((v) => v !== undefined);
  }

  const sanitized: any = {};
  const base64Keys = BASE64_KEYS;

  for (const key in data) {
    if (Object.prototype.hasOwnProperty.call(data, key)) {
      const val = data[key];
      if (val === undefined) {
        continue; // Skip undefined keys entirely to satisfy Firestore Requirements
      }
      if (
        base64Keys.includes(key) &&
        typeof val === "string" &&
        (val.startsWith("data:") || val.length > 1000)
      ) {
        sanitized[key] = "[See GCS Backup for File]";
      } else {
        sanitized[key] = sanitizeForFirestore(val);
      }
    }
  }
  return sanitized;
};

const saveToFirestore = async (collection: string, data: any) => {
  if (isFirestoreQuotaExceeded()) {
    console.warn(
      `[Firestore Sync] Skipping setDoc for collection '${collection}' because Firestore quota limit has been exceeded.`,
    );
    return;
  }
  try {
    // Load signature cache to optimize Firestore writes
    let signatures: Record<string, string> = {};
    try {
      const cachedSig = localStorage.getItem(
        "mete_wonogiri_firestore_signatures",
      );
      if (cachedSig) signatures = JSON.parse(cachedSig);
    } catch (e) {
      console.warn("Failed to load firestore signatures cache", e);
    }

    let signaturesChanged = false;

    if (Array.isArray(data)) {
      const hasIds = data.length > 0 && data.every((item) => item && typeof item === "object" && "id" in item);
      if (hasIds) {
        const BATCH_SIZE = 50;
        for (let i = 0; i < data.length; i += BATCH_SIZE) {
          const batch = data.slice(i, i + BATCH_SIZE);
          await Promise.all(
            batch.map(async (item) => {
              if (item && item.id) {
                const sanitized = sanitizeForFirestore(item);
                const serialized = JSON.stringify(sanitized);
                const cacheKey = `${collection}/${item.id}`;

                // Only perform setDoc if there's no cached signature OR the payload has actually changed!
                if (signatures[cacheKey] !== serialized) {
                  try {
                    await setDoc(doc(db, collection, item.id), sanitized);
                    signatures[cacheKey] = serialized;
                    signaturesChanged = true;
                  } catch (e) {
                    handleFirestoreError(e, OperationType.WRITE, cacheKey);
                  }
                }
              }
            }),
          );
        }
      } else {
        const sanitized = sanitizeForFirestore(data);
        const serialized = JSON.stringify(sanitized);
        const cacheKey = `${collection}/doc`;

        if (signatures[cacheKey] !== serialized) {
          try {
            await setDoc(doc(db, collection, "doc"), { items: sanitized, __isArrayOfPrimitives: true });
            signatures[cacheKey] = serialized;
            signaturesChanged = true;
          } catch (e) {
            handleFirestoreError(e, OperationType.WRITE, cacheKey);
          }
        }
      }
    } else if (typeof data === "string") {
      const serialized = JSON.stringify(data);
      const cacheKey = `${collection}/doc`;

      if (signatures[cacheKey] !== serialized) {
        try {
          await setDoc(doc(db, collection, "doc"), { value: data, __isPrimitiveString: true });
          signatures[cacheKey] = serialized;
          signaturesChanged = true;
        } catch (e) {
          handleFirestoreError(e, OperationType.WRITE, cacheKey);
        }
      }
    } else if (data && typeof data === "object") {
      const sanitized = sanitizeForFirestore(data);
      const serialized = JSON.stringify(sanitized);
      const cacheKey = `${collection}/doc`;

      if (signatures[cacheKey] !== serialized) {
        try {
          await setDoc(doc(db, collection, "doc"), sanitized);
          signatures[cacheKey] = serialized;
          signaturesChanged = true;
        } catch (e) {
          handleFirestoreError(e, OperationType.WRITE, cacheKey);
        }
      }
    }

    if (signaturesChanged) {
      try {
        safeSetItem(
          "mete_wonogiri_firestore_signatures",
          JSON.stringify(signatures),
        );
      } catch (e) {
        console.warn("Failed to save firestore signatures cache", e);
      }
    }
  } catch (e) {
    console.error(`[Firestore Sync] Failed to save to '${collection}':`, e);
    throw e;
  }
};

export const fetchFromFirestore = async (collectionName: string): Promise<any> => {
  try {
    const token = safeGetItem("mete_wonogiri_session_token");
    const headers: Record<string, string> = {};
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    const response = await fetch(`/api/db/load?collection=${collectionName}`, { headers });
    if (response.ok) {
      const result = await response.json();
      if (result && result.data !== null && result.data !== undefined) {
        return result.data;
      }
    }
    return null;
  } catch (error) {
    console.warn(`[API Fetch Error] Failed for '${collectionName}':`, error);
    return null;
  }
};

export const savePresensiRecords = async (
  records: import("../types").PresensiRecord[],
): Promise<void> => {
  // 1. Immediately save to local storage as fail-safe baseline.
  // This guarantees that even if a network timeout or upload error occurs next,
  // the user's check-in timestamp and data are instantly preserved locally!
  safeSetItem(
    "mete_wonogiri_presensi_records",
    JSON.stringify(records),
  );

  // 2. Perform background uploading of base64 photos to GCS safely
  const processedRecords = await Promise.all(
    records.map(async (r) => {
      const updated = { ...r };
      if (updated.checkInPhoto && updated.checkInPhoto.startsWith("data:")) {
        try {
          updated.checkInPhoto = await uploadBase64IfLarge(
            updated.checkInPhoto,
            `PresensiIn_${updated.id}`,
          );
        } catch (err) {
          console.warn("Soft handling: check-in photo upload to GCS failed, retaining local base64.", err);
        }
      }
      if (updated.checkOutPhoto && updated.checkOutPhoto.startsWith("data:")) {
        try {
          updated.checkOutPhoto = await uploadBase64IfLarge(
            updated.checkOutPhoto,
            `PresensiOut_${updated.id}`,
          );
        } catch (err) {
          console.warn("Soft handling: check-out photo upload to GCS failed, retaining local base64.", err);
        }
      }
      return updated;
    }),
  );

  // 3. Save the final records (either with direct URLs or base64) back to LocalStorage
  safeSetItem(
    "mete_wonogiri_presensi_records",
    JSON.stringify(processedRecords),
  );

  // 4. Sync the data with the Express server and Firestore backup safely
  await syncToApi("presensi_records", processedRecords);
};

export const loadTugasKhususLaporan =
  (): import("../types").TugasKhususLaporan[] => {
    try {
      const raw = safeGetItem("mete_wonogiri_tugas_khusus_laporan");
      return raw ? filterDeletedItems(JSON.parse(raw)) : [];
    } catch {
      return [];
    }
  };

export const saveTugasKhususLaporan = async (
  reports: import("../types").TugasKhususLaporan[],
): Promise<void> => {
  const processedReports = await Promise.all(
    reports.map(async (r) => {
      if (r.dokumentasi) {
        r.dokumentasi = await uploadBase64IfLarge(
          r.dokumentasi,
          `TugasKhusus_${r.id}`,
        );
      }
      return r;
    }),
  );
  safeSetItem(
    "mete_wonogiri_tugas_khusus_laporan",
    JSON.stringify(processedReports),
  );
  await syncToApi("tugas_khusus_laporan", processedReports);
};

export const loadJagatSaksanaShifts =
  (): import("../types").JagatSaksanaShift[] => {
    try {
      const data = safeGetItem("mete_wonogiri_jagat_saksana_shifts");
      if (!data) return [];
      return filterDeletedItems(JSON.parse(data));
    } catch (e) {
      console.error("Failed to load Jagat Saksana shifts:", e);
      return [];
    }
  };

export const saveJagatSaksanaShifts = async (
  shifts: import("../types").JagatSaksanaShift[],
): Promise<void> => {
  try {
    safeSetItem("mete_wonogiri_jagat_saksana_shifts", JSON.stringify(shifts));
    if (navigator.onLine) {
      await syncToApi("jagat_saksana_shifts", shifts);
    }
  } catch (e) {
    console.error("Failed to save Jagat Saksana shifts:", e);
  }
};

export const loadHistoryKompetensi =
  (): import("../types").HistoryKompetensi[] => {
    try {
      const raw = safeGetItem("mete_wonogiri_history_kompetensi");
      return raw ? filterDeletedItems(JSON.parse(raw)) : [];
    } catch {
      return [];
    }
  };

export const saveHistoryKompetensi = async (
  records: import("../types").HistoryKompetensi[],
): Promise<void> => {
  const processedRecords = await Promise.all(
    records.map(async (r) => {
      if (r.sertifikatData) {
        r.sertifikatData = await uploadBase64IfLarge(
          r.sertifikatData,
          `Sertifikat_${r.id}`,
        );
      }
      return r;
    }),
  );
  safeSetItem(
    "mete_wonogiri_history_kompetensi",
    JSON.stringify(processedRecords),
  );
  await syncToApi("history_kompetensi", processedRecords);
};

export const loadRecycleBin = (): import("../types").RecycleBinItem[] => {
  try {
    const raw = safeGetItem("mete_wonogiri_recycle_bin");
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
};

export const saveRecycleBin = async (
  items: import("../types").RecycleBinItem[],
): Promise<void> => {
  safeSetItem("mete_wonogiri_recycle_bin", JSON.stringify(items));
};

export const appendToRecycleBin = async (
  newItems: import("../types").RecycleBinItem[],
): Promise<void> => {
  const current = loadRecycleBin();
  await saveRecycleBin([...current, ...newItems]);
};

export const loadArsipLinks = (): import("../types").LinkArsip[] => {
  try {
    const raw = safeGetItem("mete_wonogiri_arsip_links");
    return raw ? filterDeletedItems(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
};

export const saveArsipLinks = async (
  links: import("../types").LinkArsip[],
): Promise<void> => {
  safeSetItem("mete_wonogiri_arsip_links", JSON.stringify(links));
  await syncToApi("arsip_links", links);
};

export const getAvatarSvg = (initial: string, bgColor: string): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><rect width="100" height="100" fill="${bgColor}"/><text x="50" y="50" font-family="sans-serif" font-size="50" font-weight="bold" fill="white" text-anchor="middle" dominant-baseline="central">${initial}</text></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
};

export const DEFAULT_APP_LOGO = "default_logo";
export const removeCustomLogo = async () => {
  localStorage.removeItem("mete_wonogiri_custom_logo");
  await fetch("/api/db/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ collection: "active_logo", data: null }),
  }).catch(() => {});
};

export const safeGetItem = (key: string): string | null => {
  try { return localStorage.getItem(key); } catch { return null; }
};

export const safeSetItem = (key: string, value: string): void => {
  try { localStorage.setItem(key, value); } catch {}
};

export const filterDeletedItems = (items: any[]) => items.filter(i => !i._deleted);

export const syncToApi = async (collection: string, data: any) => {
  try {
    const token = safeGetItem("mete_wonogiri_session_token");
    const headers: Record<string, string> = {
      "Content-Type": "application/json"
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    const res = await fetch("/api/db/save", { 
      method: "POST", 
      headers, 
      body: JSON.stringify({ collection, data }) 
    });
    if (!res.ok) {
      console.warn(`[syncToApi] Server returned status ${res.status} for collection ${collection}`);
    }
  } catch (e) { console.error(e); }
};

export const uploadBase64IfLarge = async (data: string, name: string) => data;
export const compressBase64Image = async (data: string) => data;
export const compressToWebP = async (file: File | Blob, maxWidth = 1024, maxHeight = 1024, quality = 0.7): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        let scale = 1;
        if (width > maxWidth) { scale = maxWidth / width; }
        if (height * scale > maxHeight) { scale = maxHeight / height; }
        width = Math.round(width * scale);
        height = Math.round(height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) { return reject(new Error("Cannot get canvas context")); }
        ctx.drawImage(img, 0, 0, width, height);
        const webp = canvas.toDataURL("image/webp", quality);
        resolve(webp);
      };
      img.onerror = () => reject(new Error("Image load error"));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error("File read error"));
    reader.readAsDataURL(file);
  });
};

export const loadUsers = (): any[] => { try { const d = safeGetItem("mete_wonogiri_users"); return d ? filterDeletedItems(JSON.parse(d)) : []; } catch { return []; } };
export const saveUsers = async (data: any[]) => { safeSetItem("mete_wonogiri_users", JSON.stringify(data)); await syncToApi("users", data); };

export const loadReports = (): any[] => { try { const d = safeGetItem("mete_wonogiri_reports"); return d ? filterDeletedItems(JSON.parse(d)) : []; } catch { return []; } };
export const saveReports = async (data: any[]) => { safeSetItem("mete_wonogiri_reports", JSON.stringify(data)); await syncToApi("reports", data); };

export const loadKepegawaianDocs = (): any[] => { try { const d = safeGetItem("mete_wonogiri_kepegawaian"); return d ? filterDeletedItems(JSON.parse(d)) : []; } catch { return []; } };
export const saveKepegawaianDocs = async (data: any[]) => { safeSetItem("mete_wonogiri_kepegawaian", JSON.stringify(data)); await syncToApi("kepegawaian", data); };

export const loadChatMessages = (): any[] => { try { const d = safeGetItem("mete_wonogiri_chats"); return d ? JSON.parse(d) : []; } catch { return []; } };
export const saveChatMessages = async (data: any[]) => { safeSetItem("mete_wonogiri_chats", JSON.stringify(data)); await syncToApi("chats", data); };

export const loadDeletedChatMessages = (): any[] => { try { const d = safeGetItem("mete_wonogiri_chats_deleted"); return d ? JSON.parse(d) : []; } catch { return []; } };
export const saveDeletedChatMessages = async (data: any[]) => { safeSetItem("mete_wonogiri_chats_deleted", JSON.stringify(data)); await syncToApi("chats_deleted", data); };

export const loadGalleryPhotos = (): any[] => { try { const d = safeGetItem("mete_wonogiri_gallery_photos"); return d ? filterDeletedItems(JSON.parse(d)) : []; } catch { return []; } };
export const saveGalleryPhotos = async (data: any[]) => { safeSetItem("mete_wonogiri_gallery_photos", JSON.stringify(data)); await syncToApi("gallery_photos", data); };

export const loadPhotoAlbums = (): any[] => { try { const d = safeGetItem("mete_wonogiri_photo_albums"); return d ? filterDeletedItems(JSON.parse(d)) : []; } catch { return []; } };
export const savePhotoAlbums = async (data: any[]) => { safeSetItem("mete_wonogiri_photo_albums", JSON.stringify(data)); await syncToApi("photo_albums", data); };

export const loadCustomLogoGallery = (): any[] => { try { const d = safeGetItem("mete_wonogiri_logo_gallery"); return d ? filterDeletedItems(JSON.parse(d)) : []; } catch { return []; } };
export const saveCustomLogoGallery = async (data: any[]) => { safeSetItem("mete_wonogiri_logo_gallery", JSON.stringify(data)); await syncToApi("logo_gallery", data); };

export const loadLogoSchedule = (): any => {
  try {
    const d = safeGetItem("mete_wonogiri_logo_schedule");
    return d ? JSON.parse(d) : {
      enabled: false,
      schedule: {
        Sunday: null,
        Monday: null,
        Tuesday: null,
        Wednesday: null,
        Thursday: null,
        Friday: null,
        Saturday: null,
      }
    };
  } catch {
    return {
      enabled: false,
      schedule: {
        Sunday: null,
        Monday: null,
        Tuesday: null,
        Wednesday: null,
        Thursday: null,
        Friday: null,
        Saturday: null,
      }
    };
  }
};

export const saveLogoSchedule = async (data: any) => {
  safeSetItem("mete_wonogiri_logo_schedule", JSON.stringify(data));
  await syncToApi("logo_schedule", data); window.dispatchEvent(new Event("logoUpdate"));
};

export const loadCustomLogo = (): string | null => {
  const custom = safeGetItem("mete_wonogiri_custom_logo");
  if (custom) return custom;
  const active = safeGetItem("mete_wonogiri_active_logo");
  if (active) {
    try {
      const parsed = JSON.parse(active);
      if (parsed && parsed.value) return parsed.value;
    } catch(e) {
      return active;
    }
  }
  return null;
};
export const saveCustomLogo = async (data: string) => { safeSetItem("mete_wonogiri_custom_logo", data); await syncToApi("active_logo", { value: data }); window.dispatchEvent(new Event("logoUpdate")); };

export const loadArsip = (): any[] => { try { const d = safeGetItem("mete_wonogiri_arsip"); return d ? filterDeletedItems(JSON.parse(d)) : []; } catch { return []; } };
export const saveArsip = async (data: any[]) => { safeSetItem("mete_wonogiri_arsip", JSON.stringify(data)); await syncToApi("arsip", data); };

export const loadJadwalAssignments = (): any[] => { try { const d = safeGetItem("mete_wonogiri_jadwal_assignments"); return d ? filterDeletedItems(JSON.parse(d)) : []; } catch { return []; } };
export const saveJadwalAssignments = async (data: any[]) => { safeSetItem("mete_wonogiri_jadwal_assignments", JSON.stringify(data)); await syncToApi("jadwal_assignments", data); };

export const loadJadwalDocuments = (): any[] => { try { const d = safeGetItem("mete_wonogiri_jadwal_documents"); return d ? filterDeletedItems(JSON.parse(d)) : []; } catch { return []; } };
export const saveJadwalDocuments = async (data: any[]) => { safeSetItem("mete_wonogiri_jadwal_documents", JSON.stringify(data)); await syncToApi("jadwal_documents", data); };

export const loadSuratTugasDocuments = (): any[] => { try { const d = safeGetItem("mete_wonogiri_surat_tugas_documents"); return d ? filterDeletedItems(JSON.parse(d)) : []; } catch { return []; } };
export const saveSuratTugasDocuments = async (data: any[]) => { safeSetItem("mete_wonogiri_surat_tugas_documents", JSON.stringify(data)); await syncToApi("surat_tugas_documents", data); };

export const loadPresensiRecords = (): any[] => { 
  try { 
    const d = safeGetItem("mete_wonogiri_presensi_records"); 
    if (!d) return [];
    const records = filterDeletedItems(JSON.parse(d));
    
    const now = new Date();
    let modified = false;

    const updatedRecords = records.map((r: any) => {
      let rec = { ...r };

      // Revert system checkouts for today so employees can manually checkout
      if (rec.checkOutMethod === "system") {
        const todayStr = new Date().toISOString().split("T")[0];
        const rDateStr = rec.date || (rec.checkInTime ? new Date(rec.checkInTime).toISOString().split("T")[0] : null);
        
        if (rDateStr === todayStr) {
          rec.checkOutTime = undefined;
          rec.checkOutMethod = undefined;
          modified = true;
        }
      }

      return rec;
    });

    if (modified) {
      safeSetItem("mete_wonogiri_presensi_records", JSON.stringify(updatedRecords));
      syncToApi("presensi_records", updatedRecords).catch(() => {});
    }

    return updatedRecords;
  } catch { 
    return []; 
  } 
};

export const loadSuperadminConfig = (): any => { try { const d = safeGetItem("mete_wonogiri_superadmin"); return d ? JSON.parse(d) : {}; } catch { return {}; } };
export const saveSuperadminConfig = async (data: any) => { safeSetItem("mete_wonogiri_superadmin", JSON.stringify(data)); await syncToApi("superadmin", data); };

export const resolveProfileImage = (imageUrl: string | null | undefined, name: string) => imageUrl || getAvatarSvg(name?.charAt(0) || "U", "#f97316");

export const deleteFromFirestore = async (coll: string, id: string) => {
  try {
    await fetch("/api/db/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ collection: "deleted_ids", data: { coll, id } }) });
  } catch (e) {}
};

export const fetchAllFromApi = async (isBackgroundPoll: boolean = false): Promise<void> => {
    const token = safeGetItem("mete_wonogiri_session_token");
    const headers: Record<string, string> = {};
    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }
    const coreCollections = [
      "superadmin", "logo", "active_logo", "whatsapp_config", "jadwal_reminder", 
      "jadwal_tipe", "wa_groups", "wa_schedules", "presensi_records", "deleted_ids", 
      "history_kompetensi", "dokumenLaporan", 
      "logo_gallery", "logo_schedule"
    ];
    await Promise.all(coreCollections.map(async (coll) => {
        try {
            const res = await fetch("/api/db/load?collection=" + coll, { headers });
            if (res.ok) {
                const data = await res.json();
                if (data.data !== null && data.data !== undefined) {
                    let toSave = data.data;
                    if (typeof toSave !== "string") { toSave = JSON.stringify(toSave); }
                    safeSetItem("mete_wonogiri_" + coll, toSave);
                }
            }
        } catch (e) {}
    }));
};

export const getProfileUrl = (user: any) => user?.fotoProfile || getAvatarSvg(user?.namaLengkap?.charAt(0) || "U", "#f97316");
export const triggerDriveSync = async (filename?: string, fileType?: string, fileSize?: number) => {};
export const fetchNonCoreCollections = async () => {
  const token = safeGetItem("mete_wonogiri_session_token");
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const nonCore = [
    "gallery", "logs", "chats_deleted",
    "photo_albums", "gallery_photos", "arsip", "kategori_arsip", "arsip_links",
    "jadwal_documents", "jadwal_assignments", "surat_tugas_documents",
    "tugas_khusus_laporan"
  ];
  await Promise.all(nonCore.map(async (coll) => {
    try {
      const res = await fetch("/api/db/load?collection=" + coll, { headers });
      if (res.ok) {
        const data = await res.json();
        if (data.data !== null && data.data !== undefined) {
          let toSave = data.data;
          if (typeof toSave !== "string") { toSave = JSON.stringify(toSave); }
          safeSetItem("mete_wonogiri_" + coll, toSave);
        }
      }
    } catch (e) {
      console.warn("Failed to fetch non-core coll:", coll, e);
    }
  }));
};
export const base64ToBlob = async (base64: string) => { return new Blob(); };
export const loadKategoriArsip = (): any[] => { try { const d = safeGetItem("mete_wonogiri_kategori_arsip"); return d ? filterDeletedItems(JSON.parse(d)) : []; } catch { return []; } };
export const saveKategoriArsip = async (data: any[]) => { safeSetItem("mete_wonogiri_kategori_arsip", JSON.stringify(data)); await syncToApi("kategori_arsip", data); };
export const loadSyncLogs = (): any[] => { return []; };

