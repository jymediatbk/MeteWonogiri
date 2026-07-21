const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const regex = /app\.get\("\/api\/superadmin\/registry-files", async \(req, res\) => \{[\s\S]*?return res\.json\(\{ registry: fileRegistry \}\);\n\s*\} catch \(err: any\) \{[\s\S]*?\}\n  \}\);/;

const newCode = `app.get("/api/superadmin/registry-files", async (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) {
        return res.status(403).json({ error: "Akses Ditolak" });
      }
      
      let isOperator = false;
      if (!session.isSuperadmin && session.userId) {
        const usersList = dbCache["users"] || [];
        const currentUser = usersList.find((u: any) => u.id === session.userId);
        if (currentUser && currentUser.jabatan === "Operator") isOperator = true;
      }
      
      if (!session.isSuperadmin && !isOperator) {
        return res.status(403).json({ error: "Akses Ditolak: Hanya Superadmin atau Operator." });
      }

      // Query params
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 25;
      const search = (req.query.search as string || "").toLowerCase();

      const fileRegistry: Array<{ url: string, context: string, itemName: string, authorName: string }> = [];

      const userMap = new Map<string, string>();
      if (dbCache["users"]) {
          dbCache["users"].forEach((u: any) => {
              userMap.set(u.id, u.namaLengkap || u.username || "Tidak Dikenal");
          });
      }

      // HELPER: specific parsing for better context
      // 1. Users Profile Pictures, Original Pictures and Face Registration Photos
      if (dbCache["users"]) {
          dbCache["users"].forEach((u) => {
              if (u.fotoProfileAsli && (u.fotoProfileAsli.startsWith("/uploads/") || u.fotoProfileAsli.includes("firebasestorage."))) {
                   fileRegistry.push({
                       url: u.fotoProfileAsli,
                       context: "Foto Profil (Asli)",
                       itemName: \`Foto Profil Original - \${u.namaLengkap || u.username}\`,
                       authorName: u.namaLengkap || u.username
                   });
              }
              if (u.facePhoto && (u.facePhoto.startsWith("/uploads/") || u.facePhoto.includes("firebasestorage."))) {
                   fileRegistry.push({
                       url: u.facePhoto,
                       context: "Foto Rekam Wajah (Asli)",
                       itemName: \`Referensi Verifikasi Wajah - \${u.namaLengkap || u.username}\`,
                       authorName: u.namaLengkap || u.username
                   });
              }
          });
      }
      
      // 2. Daily & Duty Reports (Laporan Harian)
      if (dbCache["reports"]) {
          dbCache["reports"].forEach((r) => {
              if (!r._deleted) {
                  if (r.dokumenData && (r.dokumenData.startsWith("/uploads/") || r.dokumenData.includes("firebasestorage."))) {
                      fileRegistry.push({
                          url: r.dokumenData,
                          context: "Laporan Harian (Lampiran Dokumen)",
                          itemName: r.dokumenName || \`Dokumen Laporan - \${r.judul || r.kegiatan || 'Tanpa Judul'}\`,
                          authorName: r.authorName || userMap.get(r.userId) || "Tidak Dikenal"
                      });
                  }
                  if (r.fotoData && (r.fotoData.startsWith("/uploads/") || r.fotoData.includes("firebasestorage."))) {
                      fileRegistry.push({
                          url: r.fotoData,
                          context: "Laporan Harian (Dokumentasi Asli)",
                          itemName: r.fotoName || \`Foto Laporan - \${r.judul || r.kegiatan || 'Tanpa Judul'}\`,
                          authorName: r.authorName || userMap.get(r.userId) || "Tidak Dikenal"
                      });
                  }
              }
          });
      }

      // 3. Kepegawaian (Dokumen Kepegawaian)
      if (dbCache["kepegawaian"]) {
          dbCache["kepegawaian"].forEach((doc) => {
               if (!doc._deleted && doc.fileData && (doc.fileData.startsWith("/uploads/") || doc.fileData.includes("firebasestorage."))) {
                    fileRegistry.push({
                        url: doc.fileData,
                        context: "Dokumen Kepegawaian",
                        itemName: doc.namaDokumen || doc.fileName || doc.tipeDokumen || "Berkas Kepegawaian",
                        authorName: userMap.get(doc.userId) || doc.userName || "Pusat"
                    });
               }
          });
      }

      // 4. Pusat Arsip (Kearsipan Pusat)
      if (dbCache["arsip"]) {
          dbCache["arsip"].forEach((doc) => {
               if (!doc._deleted && doc.fileData && (doc.fileData.startsWith("/uploads/") || doc.fileData.includes("firebasestorage."))) {
                    fileRegistry.push({
                        url: doc.fileData,
                        context: "Pusat Arsip",
                        itemName: doc.originalFileName || doc.fileName || doc.nama || "Arsip Dinas",
                        authorName: userMap.get(doc.userId) || "Sistem Pusat"
                    });
               }
          });
      }

      // 5. Gallery Photos (Galeri Publik)
      if (dbCache["gallery_photos"]) {
          dbCache["gallery_photos"].forEach((photo) => {
               if (!photo._deleted && photo.url && (photo.url.startsWith("/uploads/") || photo.url.includes("firebasestorage."))) {
                    fileRegistry.push({
                        url: photo.url,
                        context: "Galeri Dokumentasi",
                        itemName: photo.caption || "Foto Tanpa Judul",
                        authorName: "KPU Wonogiri"
                    });
               }
          });
      }

      // 6. Chats (Lampiran Pesan)
      if (dbCache["chats"]) {
          dbCache["chats"].forEach((msg) => {
               if (!msg._deleted && msg.attachmentUrl && (msg.attachmentUrl.startsWith("/uploads/") || msg.attachmentUrl.includes("firebasestorage."))) {
                    fileRegistry.push({
                        url: msg.attachmentUrl,
                        context: "Lampiran Obrolan RealTime",
                        itemName: msg.attachmentName || "Lampiran File Obrolan",
                        authorName: msg.senderName || userMap.get(msg.userId) || "User"
                    });
               }
          });
      }

      // 7. Presensi Selfie/Face Records (Foto Absensi Harian)
      if (dbCache["presensi_records"]) {
          dbCache["presensi_records"].forEach((rec) => {
               if (!rec._deleted) {
                    if (rec.checkInPhoto && (rec.checkInPhoto.startsWith("/uploads/") || rec.checkInPhoto.includes("firebasestorage."))) {
                        fileRegistry.push({
                            url: rec.checkInPhoto,
                            context: "Presensi Swafoto (Masuk Asli)",
                            itemName: \`Foto Absen Masuk - Tanggal \${rec.date}\`,
                            authorName: userMap.get(rec.userId) || "Pegawai"
                        });
                    }
                    if (rec.checkOutPhoto && (rec.checkOutPhoto.startsWith("/uploads/") || rec.checkOutPhoto.includes("firebasestorage."))) {
                        fileRegistry.push({
                            url: rec.checkOutPhoto,
                            context: "Presensi Swafoto (Pulang Asli)",
                            itemName: \`Foto Absen Pulang - Tanggal \${rec.date}\`,
                            authorName: userMap.get(rec.userId) || "Pegawai"
                        });
                    }
               }
          });
      }

      // 8. Tugas Khusus
      if (dbCache["tugas_khusus_laporan"]) {
          dbCache["tugas_khusus_laporan"].forEach((rec) => {
               if (!rec._deleted) {
                    if (rec.dokumentasiAsli && (rec.dokumentasiAsli.startsWith("/uploads/") || rec.dokumentasiAsli.includes("firebasestorage."))) {
                        fileRegistry.push({
                            url: rec.dokumentasiAsli,
                            context: "Tugas Khusus (Foto Asli)",
                            itemName: \`Dokumentasi Tugas - \${rec.judul || 'Tanpa Judul'}\`,
                            authorName: userMap.get(rec.userId) || "Pegawai"
                        });
                    }
               }
          });
      }

      let filtered = fileRegistry;
      if (search) {
          filtered = fileRegistry.filter(item => 
              item.itemName.toLowerCase().includes(search) || 
              item.context.toLowerCase().includes(search) ||
              item.authorName.toLowerCase().includes(search)
          );
      }

      const total = filtered.length;
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;
      const paginated = filtered.slice(startIndex, endIndex);

      return res.json({ 
          registry: paginated,
          total: total,
          page: page,
          limit: limit,
          hasMore: endIndex < total
      });
    } catch (err: any) {
      console.error("[Registry Fetch Error]", err);
      return res.status(500).json({ error: "Gagal membaca registri sistem." });
    }
  });`;

code = code.replace(regex, newCode);
fs.writeFileSync('server.ts', code);
console.log("Replaced backend registry logic!");

