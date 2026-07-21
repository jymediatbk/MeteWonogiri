const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const target = `    safeRemoveItem(window.localStorage, "user");
    safeRemoveItem(window.localStorage, "mete_wonogiri_maintenance_bypass");
    safeRemoveItem(window.localStorage, "mete_wonogiri_last_activity");
    setActiveTab("dashboard");`;

const replacement = `    safeRemoveItem(window.localStorage, "user");
    safeRemoveItem(window.localStorage, "mete_wonogiri_maintenance_bypass");
    safeRemoveItem(window.localStorage, "mete_wonogiri_last_activity");
    
    // Clear data collections to avoid seeing old data before sync completes
    const collectionsToClear = [
      "users", "reports", "gallery", "logs", "kepegawaian", "chats", "chats_deleted",
      "photo_albums", "gallery_photos", "arsip", "kategori_arsip", "arsip_links",
      "jadwal_documents", "jadwal_assignments", "surat_tugas_documents",
      "tugas_khusus_laporan", "jagat_saksana_shifts"
    ];
    collectionsToClear.forEach(coll => safeRemoveItem(window.localStorage, "mete_wonogiri_" + coll));
    
    setActiveTab("dashboard");`;

code = code.replace(target, replacement);

fs.writeFileSync('src/App.tsx', code, 'utf8');
console.log("Patched App.tsx handleLogout!");
