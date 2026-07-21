import {
  loadUsers,
  saveUsers,
  loadPresensiRecords,
  savePresensiRecords,
  loadSuperadminConfig,
  saveSuperadminConfig,
} from "./storage";

import {
  loadJadwalDocuments,
  saveJadwalDocuments,
  loadSuratTugasDocuments,
  saveSuratTugasDocuments,
  loadJadwalAssignments,
  saveJadwalAssignments,
  loadTugasKhususLaporan,
  saveTugasKhususLaporan,
} from "./storage";

import {
  loadGalleryPhotos,
  saveGalleryPhotos,
  loadPhotoAlbums,
  savePhotoAlbums,
  loadCustomLogoGallery,
  saveCustomLogoGallery,
} from "./storage";

import {
  loadArsip,
  saveArsip,
  loadKepegawaianDocs,
  saveKepegawaianDocs,
  loadHistoryKompetensi,
  saveHistoryKompetensi,
  loadChatMessages,
  saveChatMessages,
} from "./storage";

import {
  loadRecycleBin,
  saveRecycleBin,
  appendToRecycleBin,
} from "./storage";

import { uploadFileToCloud, deleteFileFromCloud } from "./storageClient";

/**
 * MODULAR SYNC API REGISTRY
 * 
 * Pengelompokan (Facade) ini membagi Sync API menjadi 5 modul terpisah untuk
 * menghindari masalah "God Object" pada struktur kode, namun tetap 
 * mempertahankan efisiensi Payload (tidak mengirim seluruh data sekaligus) 
 * untuk menghemat Read/Write Firestore dan GCS.
 */

// 1. Sync API Registry Utama (Struktur aplikasi, pengelola, user, Profile, Presensi)
export const SyncRegistryUtama = {
  users: {
    get: loadUsers,
    save: saveUsers,
  },
  presensi: {
    get: loadPresensiRecords,
    save: savePresensiRecords,
  },
  superadminConfig: {
    get: loadSuperadminConfig,
    save: saveSuperadminConfig,
  }
};

// 2. Sync API Registry Laporan & Tugas khusus
export const SyncRegistryLaporan = {
  jadwal: {
    get: loadJadwalDocuments,
    save: saveJadwalDocuments,
  },
  suratTugas: {
    get: loadSuratTugasDocuments,
    save: saveSuratTugasDocuments,
  },
  penugasan: {
    get: loadJadwalAssignments,
    save: saveJadwalAssignments,
  },
  laporan: {
    get: loadTugasKhususLaporan,
    save: saveTugasKhususLaporan,
  }
};

// 3. Sync API Registry Data GCS (Media, Gambar, File)
// Modul ini khusus difokuskan pada manajemen file besar yang diunggah ke GCS / Firebase Storage.
export const SyncRegistryGCS = {
  galleryPhotos: {
    get: loadGalleryPhotos,
    save: saveGalleryPhotos,
  },
  photoAlbums: {
    get: loadPhotoAlbums,
    save: savePhotoAlbums,
  },
  logos: {
    get: loadCustomLogoGallery,
    save: saveCustomLogoGallery,
  },
  // API GCS Direct Access
  cloudStorage: {
    upload: uploadFileToCloud,
    delete: deleteFileFromCloud
  }
};

// 4. Sync API Registry Fitur Lainnya
export const SyncRegistryFiturLainnya = {
  arsip: {
    get: loadArsip,
    save: saveArsip,
  },
  kepegawaian: {
    get: loadKepegawaianDocs,
    save: saveKepegawaianDocs,
  },
  kompetensi: {
    get: loadHistoryKompetensi,
    save: saveHistoryKompetensi,
  },
  chats: {
    get: loadChatMessages,
    save: saveChatMessages,
  }
};

// 5. Sync API Registry Recycle Bin
export const SyncRegistryRecycleBin = {
  recycleBin: {
    get: loadRecycleBin,
    save: saveRecycleBin,
    append: appendToRecycleBin,
  }
};
