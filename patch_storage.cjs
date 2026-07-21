const fs = require('fs');
let code = fs.readFileSync('src/utils/storage.ts', 'utf8');

const target = 'export const fetchNonCoreCollections = async () => {};';

const replacement = `export const fetchNonCoreCollections = async () => {
  const token = safeGetItem("mete_wonogiri_session_token");
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = \`Bearer \${token}\`;
  }
  const nonCore = [
    "users", "reports", "gallery", "logs", "kepegawaian", "chats", "chats_deleted",
    "photo_albums", "gallery_photos", "arsip", "kategori_arsip", "arsip_links",
    "jadwal_documents", "jadwal_assignments", "surat_tugas_documents",
    "tugas_khusus_laporan", "jagat_saksana_shifts"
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
};`;

code = code.replace(target, replacement);

fs.writeFileSync('src/utils/storage.ts', code, 'utf8');
console.log("Patched storage.ts!");
