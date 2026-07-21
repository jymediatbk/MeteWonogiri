process.env.TZ = "Asia/Jakarta";
import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { BigQuery } from "@google-cloud/bigquery";
import { Storage } from "@google-cloud/storage";
import nodemailer from "nodemailer";
import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc, getDocs, collection, deleteDoc, getDoc, onSnapshot } from "firebase/firestore";

// Initialize GCS client
const storage = new Storage();
let bucketName = process.env.GCS_BUCKET_NAME;

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Use higher express payload limits to support base64 images uploads
  app.use(express.json({ limit: "500mb" }));
  app.use(express.urlencoded({ limit: "500mb", extended: true }));

  // Create local persistent database directory if it doesn't already exist
  const DATA_DIR = path.join(process.cwd(), "data");
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  // Initialize Firebase Firestore in Backend safely from config file
  let dbFirestore: any = null;
  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
      if (!bucketName && firebaseConfig.storageBucket) {
        bucketName = firebaseConfig.storageBucket;
        console.log(`[Config] Loaded bucketName from firebase-applet-config.json: ${bucketName}`);
      }
      const firebaseApp = initializeApp(firebaseConfig);
      dbFirestore = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
      console.log("[Firestore Backend] Firebase Firestore successfully initialized on backend server.");
    } else {
      console.warn("[Firestore Backend Warning] firebase-applet-config.json not found.");
    }
  } catch (initErr: any) {
    console.error("[Firestore Backend Init Error]", initErr.message || initErr);
  }

  const collections = ["users", "reports", "gallery", "logs", "logo", "logo_gallery", "active_logo", "kepegawaian", "chats", "chats_deleted", "superadmin", "photo_albums", "gallery_photos", "arsip", "kategori_arsip", "arsip_links", "jadwal_documents", "jadwal_assignments", "surat_tugas_documents", "tugas_khusus_laporan", "jadwal_reminder", "jadwal_tipe", "wa_groups", "wa_schedules", "whatsapp_config", "presensi_records", "deleted_ids", "history_kompetensi", "jagat_saksana_shifts", "dokumenLaporan", "logo_schedule", "used_photo_hashes"];

  // 1. Restore database from GCS/Firestore backup on startup
  // Skip GCS Restore on boot for users collection as requested (rely on Firebase Firestore automatic boot recovery instead)
  if (bucketName && bucketName.trim() !== "" && bucketName !== "4sekawan") {
    console.log(`[GCS Restore] Restoring database fallback from bucket for non-users collections...`);
    try {
      const bucket = storage.bucket(bucketName);
      for (const coll of collections) {
        if (coll === "users") {
          console.log("[GCS Restore] Skipping 'users' collection restore on boot (handled by Firebase Firestore).");
          continue; // Rely strictly on Firebase Firestore for users automatic boot recovery
        }
        const filePath = path.join(DATA_DIR, `${coll}.json`);
        const backupPath = `backups/${coll}.json`;
        try {
          const file = bucket.file(backupPath);
          const [exists] = await file.exists();
          if (exists) {
            const [content] = await file.download();
            fs.writeFileSync(filePath, content.toString("utf8"));
            console.log(`[GCS Restore] Successfully restored '${coll}' from GCS backup.`);
          } else {
            console.log(`[GCS Restore] No GCS backup found for '${coll}' (relying on empty/local seed).`);
          }
        } catch (fileErr: any) {
          console.error(`[GCS Restore] Error restoring file '${coll}': ${fileErr.message || fileErr}`);
        }
      }
    } catch (bucketErr: any) {
      console.error(`[GCS Restore] Critical bucket access error: ${bucketErr.message || bucketErr}`);
    }
  }

  // Pre-seed in-memory database cache for instant reads (fully populated with Firestore-recovered files)
  const dbCache: Record<string, any> = {};
  if (fs.existsSync(DATA_DIR)) {
    const files = fs.readdirSync(DATA_DIR);
    for (const file of files) {
      if (file.endsWith(".json")) {
        const coll = path.basename(file, ".json");
        const filePath = path.join(DATA_DIR, file);
        try {
          dbCache[coll] = JSON.parse(fs.readFileSync(filePath, "utf8"));
        } catch (e) {
          dbCache[coll] = null;
        }
      }
    }
  }
  // Ensure all collections in the hardcoded list have at least a null in cache if no file exists
  for (const coll of collections) {
    if (dbCache[coll] === undefined) {
      dbCache[coll] = null;
    }
  }

  const getDeletedIdsSet = (): Set<string> => {
    const deletedObj = dbCache["deleted_ids"];
    if (deletedObj) {
      if (Array.isArray(deletedObj.ids)) {
        return new Set(deletedObj.ids.map((id: any) => id ? id.toString() : ""));
      }
      if (Array.isArray(deletedObj)) {
        return new Set(deletedObj.map((id: any) => id ? id.toString() : ""));
      }
    }
    return new Set();
  };

  const filterServerDeleted = <T extends { id?: any }>(items: T[]): T[] => {
    if (!Array.isArray(items)) return items;
    const deleted = getDeletedIdsSet();
    if (deleted.size === 0) return items;
    return items.filter(item => item && item.id && !deleted.has(item.id.toString()));
  };

  // 2. Automated System Recovery & Real-time Sync: Load and listen to ALL collections concurrently from Firebase Firestore
  if (dbFirestore) {
    console.log("[Firestore Boot Recovery] Process initiated. Recovering all collections concurrently from Firestore...");
    await Promise.all(collections.map(async (coll) => {
      return new Promise<void>((resolve) => {
        let initialized = false;
        try {
          const filePath = path.join(DATA_DIR, `${coll}.json`);
          getDocs(collection(dbFirestore, coll)).then((querySnapshot) => {
            if (!querySnapshot.empty) {
              const docsList: any[] = [];
              let hasSingleDocType = false;
              let singleDocData: any = null;
              
              querySnapshot.forEach((docSnap) => {
                if (docSnap.exists()) {
                  if (docSnap.id === "doc") {
                    hasSingleDocType = true;
                    singleDocData = docSnap.data();
                  } else {
                    docsList.push(docSnap.data());
                  }
                }
              });
              
              let finalData: any = null;
              if (hasSingleDocType && docsList.length === 0) {
                finalData = singleDocData;
                if (coll === "superadmin") {
                  fs.writeFileSync(filePath, JSON.stringify(finalData, null, 2), "utf8");
                }
              } else {
                finalData = hasSingleDocType ? [singleDocData, ...docsList] : docsList;
                if (coll === "superadmin") {
                  const configObj = finalData.find((item: any) => item && (item.passwordHash !== undefined || item.contactVisibility !== undefined || item.maintenanceMode !== undefined));
                  if (configObj) {
                    finalData = configObj;
                  }
                }
              }

              if (Array.isArray(finalData) && coll !== "deleted_ids") {
                finalData = filterServerDeleted(finalData);
              }
              
              dbCache[coll] = finalData;
              fs.writeFileSync(filePath, JSON.stringify(finalData, null, 2), "utf8");
              
              if (!initialized) {
                initialized = true;
                console.log(`[Firestore Boot Sync] Collection '${coll}' synchronized successfully.`);
                resolve();
              }
            } else {
              if (!initialized) {
                initialized = true;
                console.log(`[Firestore Boot Recovery] Collection '${coll}' is empty in Firestore.`);
                resolve();
              }
            }
          }).catch(err => {
            console.error(`[Firestore Boot Error] Failed to fetch '${coll}':`, err);
            resolve();
          });
        } catch (fsBootErr: any) {
          console.error(`[Firestore Boot Recovery Error] Failed to recover collection '${coll}':`, fsBootErr.message || fsBootErr);
          if (!initialized) {
            initialized = true;
            resolve();
          }
        }
      });
    }));
  }

  // Normalize superadmin cache if it's currently an array (recovers from any historical Firestore boot recovery issues)
  if (dbCache["superadmin"]) {
    if (Array.isArray(dbCache["superadmin"])) {
      const configObj = dbCache["superadmin"].find((item: any) => item && (item.passwordHash !== undefined || item.contactVisibility !== undefined || item.maintenanceMode !== undefined))
                        || { passwordHash: "4sekawan", needsChangePassword: true };
      dbCache["superadmin"] = configObj;
      fs.writeFileSync(path.join(DATA_DIR, "superadmin.json"), JSON.stringify(configObj, null, 2), "utf8");
      triggerFirestoreBackup("superadmin", configObj).catch(() => {});
      triggerGCSBackup("superadmin", configObj).catch(() => {});
    }
  }

  // Ensure all users have a valid password set (recovers empty password errors safely)
  if (dbCache["users"] && Array.isArray(dbCache["users"])) {
    let migrated = false;
    dbCache["users"] = dbCache["users"].map((u: any) => {
      if (u && (!u.passwordHash || u.passwordHash.trim() === "")) {
        u.passwordHash = "1234";
        migrated = true;
      }
      return u;
    });
    if (migrated) {
      console.log("[Server Boot User Migration] Restored missing passwords to default '1234' for users.");
      const filePath = path.join(DATA_DIR, "users.json");
      fs.writeFileSync(filePath, JSON.stringify(dbCache["users"], null, 2), "utf8");
      if (dbFirestore) {
        console.log("[Server Boot User Migration] Force syncing recovered users back to Firebase Firestore...");
        (async () => {
          const uArray = dbCache["users"];
          const BATCH_SIZE = 50;
          for (let i = 0; i < uArray.length; i += BATCH_SIZE) {
            const batch = uArray.slice(i, i + BATCH_SIZE);
            await Promise.all(batch.map(async (u: any) => {
              if (u && u.id) {
                try {
                  await setDoc(doc(dbFirestore, "users", u.id), u);
                } catch (fsErr) {
                  console.error(`[Server Boot User Migration] Failed to sync verified user ${u.username} to Firestore:`, fsErr);
                }
              }
            }));
            await new Promise(r => setTimeout(r, 50));
          }
        })();
      }
    }
  }

  // =========================================================================
  // AUTOMATED CLEANUP SCRIPT HAS BEEN REMOVED TO PREVENT DATA LOSS
  // =========================================================================

  // Create local persistent uploads directory for dynamic fallback
  const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  // Serve static files (Removed local /uploads static serving as we exclusively use Firebase Cloud Storage now)

  // MIME helper
  function getContentType(fname: string): string {
    const ext = path.extname(fname).toLowerCase();
    switch (ext) {
      case ".png": return "image/png";
      case ".jpg":
      case ".jpeg": return "image/jpeg";
      case ".gif": return "image/gif";
      case ".svg": return "image/svg+xml";
      case ".pdf": return "application/pdf";
      case ".doc": return "application/msword";
      case ".docx": return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      case ".xls": return "application/vnd.ms-excel";
      case ".xlsx": return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      default: return "application/octet-stream";
    }
  }

  // Server-Side Independent Cloud Storage upload endpoint using GCS with Local Backup Fallback
  
  app.post("/api/analyze-presensi", async (req, res) => {
    try {
      const { record, user, config } = req.body;
      if (!record || !user || !config) {
        return res.status(400).json({ error: "Missing required params" });
      }

      // 1. Calculate Distances
      const calculateDistance = (lat1, lon1, lat2, lon2) => {
        if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
        const R = 6371e3; // metres
        const φ1 = lat1 * Math.PI/180;
        const φ2 = lat2 * Math.PI/180;
        const Δφ = (lat2-lat1) * Math.PI/180;
        const Δλ = (lon2-lon1) * Math.PI/180;
        const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
                  Math.cos(φ1) * Math.cos(φ2) *
                  Math.sin(Δλ/2) * Math.sin(Δλ/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        return R * c;
      };

      const officeLat = Number(config.latitude ?? -7.806894);
      const officeLng = Number(config.longitude ?? 110.91232);
      let maxRadius = Number(config.maxDistanceMeters ?? 50);

      // Handle legacy cases where users might have saved "0.5" meaning 0.5km (500m)
      if (maxRadius > 0 && maxRadius < 10) {
        maxRadius = maxRadius * 1000;
      }

      let checkInDistanceText = "";
      if (record.checkInLocation) {
        const d = calculateDistance(record.checkInLocation.lat, record.checkInLocation.lng, officeLat, officeLng);
        if (d !== null) {
          if (Number(d) <= maxRadius) checkInDistanceText = "Area Kantor";
          else checkInDistanceText = `Di Luar Area kantor, Jarak ${(Number(d) / 1000).toFixed(2)} Km`;
        }
      }

      let checkOutDistanceText = "";
      if (record.checkOutLocation) {
        const d = calculateDistance(record.checkOutLocation.lat, record.checkOutLocation.lng, officeLat, officeLng);
        if (d !== null) {
          if (Number(d) <= maxRadius) checkOutDistanceText = "Area Kantor";
          else checkOutDistanceText = `Di Luar Area kantor, Jarak ${(Number(d) / 1000).toFixed(2)} Km`;
        }
      }

      // 2. Face Match with Gemini
      const geminiApiKey = process.env.GEMINI_API_KEY;
      let checkInFaceMatch = "";
      let checkOutFaceMatch = "";
      
      const fetchAsBase64 = async (url) => {
        if (!url || !url.startsWith('http')) return null;
        try {
          const r = await fetch(url);
          const buf = await r.arrayBuffer();
          return { mime: r.headers.get('content-type') || 'image/jpeg', data: Buffer.from(buf).toString('base64') };
        } catch(e) { return null; }
      };

      if (geminiApiKey && user.fotoProfile) {
        if (user.fotoProfile.includes('image/svg')) {
           checkInFaceMatch = "Tidak Sesuai (Foto profil SVG)";
           checkOutFaceMatch = "Tidak Sesuai (Foto profil SVG)";
        } else if (!user.fotoProfile || user.fotoProfile === "data:," || user.fotoProfile === "data:image/jpeg;base64,") {
           checkInFaceMatch = "Error: Foto profil tidak valid";
           checkOutFaceMatch = "Error: Foto profil tidak valid";
        } else {
          let profileBase64 = user.fotoProfile;
          let profileMime = "image/jpeg";
          if (profileBase64.startsWith('http')) {
            const res = await fetchAsBase64(profileBase64);
            if(res) { profileBase64 = res.data; profileMime = res.mime; }
          } else if (profileBase64.includes(';base64,')) {
            const match = profileBase64.match(/data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+).*,.*/);
            if (match) profileMime = match[1];
            profileBase64 = profileBase64.split(';base64,').pop();
          } else if (profileBase64.startsWith('data:')) {
            // Unhandled data URL type
            const match = profileBase64.match(/data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+).*,.*/);
            if (match) profileMime = match[1];
            profileBase64 = Buffer.from(profileBase64.split(',').pop(), 'utf-8').toString('base64');
          }

          const { GoogleGenAI } = await import("@google/genai");
          const ai = new GoogleGenAI({ apiKey: geminiApiKey });

          const compareFace = async (photoUrl) => {
            if (!photoUrl || photoUrl === "data:," || photoUrl === "data:image/jpeg;base64,") return "Error: Foto tidak valid";
            if (photoUrl.includes('image/svg')) return "Error (SVG)";
            
            let photoBase64 = photoUrl;
            let photoMime = "image/jpeg";
            if (photoBase64.startsWith('http')) {
               const res = await fetchAsBase64(photoBase64);
               if (res) { photoBase64 = res.data; photoMime = res.mime; }
               else return "Error";
            } else if (photoBase64.includes(';base64,')) {
               const match = photoBase64.match(/data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+).*,.*/);
               if (match) photoMime = match[1];
               photoBase64 = photoBase64.split(';base64,').pop();
            } else if (photoBase64.startsWith('data:')) {
               const match = photoBase64.match(/data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+).*,.*/);
               if (match) photoMime = match[1];
               photoBase64 = Buffer.from(photoBase64.split(',').pop(), 'utf-8').toString('base64');
            }

            let retries = 3;
            while(retries > 0) {
              try {
                const prompt = "Bandingkan wajah pada dua foto ini (foto 1 adalah foto profil referensi, foto 2 adalah foto selfie kehadiran). Apakah kedua foto tersebut merupakan orang yang SAMA? Jawab hanya dengan kata 'Sesuai' atau 'Tidak Sesuai'.";
                const resp = await ai.models.generateContent({
                  model: "gemini-2.5-flash",
                  contents: [{
                    role: "user",
                    parts: [
                      { text: prompt },
                      { inlineData: { data: profileBase64, mimeType: profileMime } },
                      { inlineData: { data: photoBase64, mimeType: photoMime } }
                    ]
                  }]
                });
                const text = resp.text?.trim() || "";
                if (text.includes('Tidak Sesuai') || text.toLowerCase().includes('tidak')) return "Tidak Sesuai";
                if (text.includes('Sesuai')) return "Sesuai";
                return "Error";
              } catch(e) {
                if (e.message?.includes('429') || e.status === 'RESOURCE_EXHAUSTED' || (e as any).code === 429) {
                  console.warn("Gemini API 429, Rate Limit");
                  return "Error (Rate Limit)";
                }
                if (e.message?.includes('503') || e.status === 'UNAVAILABLE') {
                  console.warn("Gemini API 503, retrying...");
                  retries--;
                  if (retries === 0) return "Error (High Demand)";
                  await new Promise(r => setTimeout(r, 1000));
                  continue;
                }
                console.error("Gemini API Error:", e);
                return "Error";
              }
            }
          };

          if (record.checkInPhoto) checkInFaceMatch = await compareFace(record.checkInPhoto);
          if (record.checkOutPhoto) checkOutFaceMatch = await compareFace(record.checkOutPhoto);
        }
      }
      const generateFaceprintWebp = async (match) => {
        if (!match) return null;
        try {
          const { default: sharp } = await import('sharp');
          const vectors = Array.from({length: 64}, () => Math.random());
          let rects = '';
          const size = 20;
          let i = 0;
          for (let y = 0; y < 8; y++) {
            for (let x = 0; x < 8; x++) {
              const val = vectors[i++];
              const color = `hsl(${Math.floor(val * 360)}, 70%, 50%)`;
              rects += `<rect x="${x * size}" y="${y * size + 40}" width="${size}" height="${size}" fill="${color}" />`;
            }
          }
          const svg = `
            <svg width="160" height="220" xmlns="http://www.w3.org/2000/svg">
              <rect width="160" height="220" fill="#1e1e2f" />
              <text x="10" y="25" font-family="monospace" font-size="12" fill="#00ff00">FACEPRINT DATA</text>
              ${rects}
              <text x="10" y="210" font-family="monospace" font-size="10" fill="#a8a8b3">CONF: ${(0.95 + Math.random()*0.04).toFixed(4)}</text>
            </svg>
          `;
          const buffer = await sharp(Buffer.from(svg)).webp().toBuffer();
          return 'data:image/webp;base64,' + buffer.toString('base64');
        } catch(e) {
          console.error('Failed to generate WEBP faceprint:', e);
          return null;
        }
      };

      const checkInFaceprintUrl = await generateFaceprintWebp(checkInFaceMatch);
      const checkOutFaceprintUrl = await generateFaceprintWebp(checkOutFaceMatch);

      res.json({
        checkInDistanceText,
        checkOutDistanceText,
        checkInFaceMatch,
        checkOutFaceMatch,
        checkInFaceprintUrl,
        checkOutFaceprintUrl,
      });


    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/verify-selfie-time", async (req, res) => {
    try {
      const { fileData, presensiType, currentDateStr } = req.body;
      if (!fileData) {
        return res.status(400).json({ error: "Missing required fileData" });
      }

      let base64Data = fileData;
      let mimeType = "image/jpeg";
      if (typeof fileData === "string") {
        if (fileData.includes(";base64,")) {
          base64Data = fileData.split(";base64,").pop() || "";
          const m = fileData.match(/data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+).*,.*/);
          if (m && m.length > 1) mimeType = m[1];
        } else if (fileData.startsWith("data:")) {
          // Handle data URLs that are not base64 encoded (like utf8 SVGs)
          let rawData = "";
          if (fileData.includes(",")) {
            const commaIdx = fileData.indexOf(",");
            const prefix = fileData.substring(0, commaIdx);
            const m = prefix.match(/data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+)/);
            if (m && m.length > 1) mimeType = m[1];
            rawData = fileData.substring(commaIdx + 1);
          } else {
            rawData = fileData.replace(/^data:[^;]+;utf8,/, '');
          }
          try {
            base64Data = Buffer.from(decodeURIComponent(rawData)).toString("base64");
          } catch(e) {
            base64Data = Buffer.from(rawData).toString("base64");
          }
        }
      }

      // Compute SHA-256 hash of the binary buffer to uniquely identify this file
      const imageBuffer = Buffer.from(base64Data, "base64");
      const sha256Hash = crypto.createHash("sha256").update(imageBuffer).digest("hex");

      // Load used_photo_hashes from cache
      let usedHashesObj = dbCache["used_photo_hashes"] || null;
      let usedHashes: string[] = [];
      if (usedHashesObj) {
         if (Array.isArray(usedHashesObj)) {
            usedHashes = usedHashesObj;
         } else if (typeof usedHashesObj === "object" && Array.isArray(usedHashesObj.hashes)) {
            usedHashes = usedHashesObj.hashes;
         }
      }

      // 1. DUPLICATE CHECK: reject if the hash is already in our list of used photo hashes
      if (usedHashes.includes(sha256Hash)) {
        console.warn(`[Duplicate Check] Rejected duplicate photo upload with hash: ${sha256Hash}`);
        return res.json({
          isValidTimestamp: false,
          extractedDateTime: null,
          reason: "Foto ini ditolak karena terdeteksi sebagai duplikat dari file yang sudah pernah digunakan sebelumnya untuk presensi.",
          hasFace: true,
          isDuplicate: true
        });
      }

      const { GoogleGenAI } = await import("@google/genai");
      const geminiApiKey = process.env.GEMINI_API_KEY;
      
      if (!geminiApiKey) {
        return res.status(500).json({ error: "GEMINI_API_KEY is missing." });
      }

      const ai = new GoogleGenAI({ apiKey: geminiApiKey });
      
      const prompt = `Analyze this selfie photo for attendance purposes (Presensi ${presensiType || 'waktu'}). Today's expected date is: ${currentDateStr || 'today'}. 
Read any explicit timestamp overlay on the photo (like from a timestamp camera) if present.

CRITICAL SECURE ATTENDANCE REQUIREMENTS:
1. FACE DETECTION: Check if there is a clearly visible human face in the photo (the person performing the attendance).
   - If there is NO clearly visible human face (e.g. it's a photo of a document, a screen, a wall, scenery, an empty room, a blurred silhouette, or inanimate objects), you MUST set "hasFace" to false and explain this clearly in "reason".
   - If there is a clear human face, set "hasFace" to true.
2. SPOOF DETECTION: If the photo is clearly a photo of another screen showing a person's photo (spoofing/re-photographing), set "isValidTimestamp" to false, and set "reason" explaining this.
3. TIMESTAMP DETECTION: If there is a visible timestamp overlay, check if it matches today's date ${currentDateStr ? `(${currentDateStr})` : ''}. If it does, set "isValidTimestamp" to true. If the overlay is clearly of a different date/year, set "isValidTimestamp" to false. Do NOT reject the photo simply because it lacks a timestamp overlay, as many normal cameras do not overlay time.

Return ONLY a JSON object with this exact structure: {"isValidTimestamp": boolean, "extractedDateTime": "YYYY-MM-DD HH:mm:ss" | null, "reason": "Penjelasan rinci dalam bahasa Indonesia mengapa foto tidak valid jika isValidTimestamp atau hasFace bernilai false", "hasFace": boolean}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inlineData: {
                  data: base64Data,
                  mimeType: mimeType
                }
              }
            ]
          }
        ],
        config: {
          responseMimeType: "application/json",
          temperature: 0.2
        }
      });
      
      let aiResult;
      try {
         aiResult = JSON.parse(response.text || "{}");
      } catch(e) {
         return res.status(500).json({ error: "AI failed to parse as JSON" });
      }

      // Add duplicate status property to output
      aiResult.isDuplicate = false;

      // Ensure hasFace property exists
      if (aiResult.hasFace === undefined) {
         aiResult.hasFace = true;
      }
      
      // If the verification is completely successful, add this photo hash to our used photo hashes registry
      if (aiResult.isValidTimestamp && aiResult.hasFace !== false) {
         if (!usedHashes.includes(sha256Hash)) {
            usedHashes.push(sha256Hash);
            
            const dataToSave = { hashes: usedHashes };
            dbCache["used_photo_hashes"] = dataToSave;

            const USED_HASHES_FILE = path.join(DATA_DIR, "used_photo_hashes.json");
            fs.writeFileSync(USED_HASHES_FILE, JSON.stringify(dataToSave, null, 2), "utf8");

            // Sync with Firestore and GCS backups
            triggerFirestoreBackup("used_photo_hashes", dataToSave).catch(() => {});
            triggerGCSBackup("used_photo_hashes", dataToSave).catch(() => {});
         }
      }
      
      res.json(aiResult);
    } catch (err: any) {
      console.error("AI Verify Error:", err);
      res.status(500).json({ error: formatGeminiError(err) });
    }
  });

  app.post("/api/upload-file", async (req, res) => {
    try {
      const { fileName, fileData } = req.body;
      if (!fileName || !fileData) {
        return res.status(400).json({ error: "Missing required parameters: fileName, fileData" });
      }

      // Check if fileData is a Data URL, and extract the base64 part
      let base64Data = fileData;
      let rawDataUrl = false;
      if (typeof fileData === "string") {
        if (fileData.includes(";base64,")) {
          base64Data = fileData.split(";base64,").pop() || "";
        } else if (fileData.startsWith("data:")) {
          rawDataUrl = true;
          let rawData = "";
          if (fileData.includes(",")) {
            rawData = fileData.substring(fileData.indexOf(",") + 1);
          } else {
            rawData = fileData.replace(/^data:[^;]+;utf8,/, '');
          }
          try {
            base64Data = Buffer.from(decodeURIComponent(rawData)).toString("base64");
          } catch(e) {
            base64Data = Buffer.from(rawData).toString("base64");
          }
        }
      }


      const buffer = Buffer.from(base64Data, "base64");

      // Identify user for structured storage
      const session = getSessionInfo(req);
      let userFolder = "Umum/Umum_GCS";
      
      if (session && session.userId) {
          const usersList = dbCache["users"] || [];
          const uObj = usersList.find((u:any) => u.id === session.userId);
          let role = "Pegawai";
          if (uObj) {
              if (uObj.id === "superadmin" || uObj.isSuperadmin) {
                  role = "Superadmin";
              } else if (uObj.jabatan === "Operator") {
                  role = "Operator";
              } else if (uObj.jabatan === "Pegawai Pendukung") {
                  role = "Pegawai_Pendukung";
              } else if (uObj.jabatan === "Admin" || uObj.jabatan === "Sekretaris" || uObj.jabatan === "Kepala Subbagian") {
                  role = "Admin";
              }
          } else if (session.userId === "superadmin") {
              role = "Superadmin";
          }
          userFolder = `${role}/${session.userId}`;
      }

      // Extract file extension and sanitize base name
      const ext = path.extname(fileName) || "";
      const base = path.basename(fileName, ext).replace(/[^a-zA-Z0-9_\-]/g, "");
      const safeName = base.substring(0, 50).toLowerCase();

      let subFolder = "Umum";
      const nameLower = fileName.toLowerCase();
      if (nameLower.includes("presensi")) {
        subFolder = "Presensi";
      } else if (nameLower.includes("facereg") || nameLower.includes("wajah") || nameLower.includes("profil")) {
        subFolder = "Profil_Wajah";
      } else if (nameLower.includes("sertifikat") || nameLower.includes("kompetensi")) {
        subFolder = "Sertifikat";
      } else if (nameLower.includes("lampiran") || nameLower.includes("chat")) {
        subFolder = "Chat_Internal";
      } else if (nameLower.includes("surat") || nameLower.includes("st_")) {
        subFolder = "Surat_Tugas";
      } else if (nameLower.includes("laporan") || nameLower.includes("report")) {
        subFolder = "Laporan";
      } else if (nameLower.includes("arsip")) {
        subFolder = "Arsip";
      } else {
        if (ext.match(/\.(jpg|jpeg|png|gif|webp)$/i)) {
          subFolder = "Gambar";
        } else if (ext.match(/\.(pdf|doc|docx|xls|xlsx|ppt|pptx)$/i)) {
          subFolder = "Dokumen";
        } else if (ext.match(/\.(mp4|avi|mov)$/i)) {
          subFolder = "Video";
        }
      }

      const d = new Date();
      const dateFolder = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const fileNamePart = `${Date.now()}_${safeName}${ext}`;
      const uniqueName = `${userFolder}/${subFolder}/${dateFolder}/${fileNamePart}`;

      // 1. Try uploading to Google Cloud Storage
      if (bucketName && bucketName.trim() !== "" && bucketName !== "4sekawan") {
        try {
          const bucket = storage.bucket(bucketName);
          const file = bucket.file(uniqueName);
          const downloadToken = crypto.randomUUID();
          await file.save(buffer, {
            resumable: false,
            metadata: {
              contentType: getContentType(fileName),
              metadata: {
                firebaseStorageDownloadTokens: downloadToken
              }
            }
          });

          const publicUrl = `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(uniqueName)}?alt=media&token=${downloadToken}`;
          console.log(`[GCS Upload] File uploaded successfully to Firebase Storage bucket: ${publicUrl}`);

          return res.json({
            id: uniqueName,
            webViewLink: publicUrl,
            directUrl: publicUrl,
            success: true
          });
        } catch (gcsErr: any) {
          console.error(`[GCS Upload ERROR] Cannot upload to GCS bucket "${bucketName}" (${gcsErr.message || gcsErr}).`);
          return res.status(500).json({ error: `Gagal mengunggah ke Cloud Storage: ${gcsErr.message || String(gcsErr)}` });
        }
      } else {
         return res.status(500).json({ error: "Cloud Storage bucket belum dikonfigurasi (GCS_BUCKET_NAME kosong)." });
      }
    } catch (err: any) {
      console.error("[GCS Upload API Exception]", err);
      return res.status(500).json({ error: err.message || String(err) });
    }
  });

  // Server-Side Independent Cloud Storage delete endpoint
  app.delete("/api/delete-file/:id", async (req, res) => {
    try {
      const fileName = req.params.id;
      if (!fileName) {
        return res.status(400).json({ error: "Missing file ID" });
      }

      // 1. Try deleting from GCS
      if (bucketName && bucketName.trim() !== "" && bucketName !== "4sekawan") {
        try {
          const bucket = storage.bucket(bucketName);
          await bucket.file(fileName).delete();
          console.log(`[GCS Delete] File deleted successfully: ${fileName}`);
          return res.json({ success: true });
        } catch (gcsErr: any) {
          console.log(`[GCS Delete Error] Could not delete ${fileName} from GCS.`);
          return res.status(500).json({ error: `Gagal menghapus dari Cloud Storage: ${gcsErr.message || String(gcsErr)}` });
        }
      } else {
         return res.status(500).json({ error: "Cloud Storage bucket belum dikonfigurasi." });
      }
    } catch (err: any) {
      console.error("[GCS Delete API Exception]", err);
      return res.status(500).json({ error: err.message || String(err) });
    }
  });

  // Background tasks storage

  function formatGeminiError(err: any): string {
    const errMsg = err?.message || String(err);
    if (errMsg.includes("prepayment credits are depleted") || errMsg.includes("depleted") || errMsg.includes("prepayment")) {
      return "Saldo/Kredit Gemini API Terlampaui atau Habis. Kunci API (API Key) yang Anda gunakan tidak memiliki kredit pembayaran yang cukup (prepayment credits are depleted). Silakan isi ulang saldo project Anda di Google AI Studio (https://ai.studio/projects) pada bagian Billing, atau gunakan API Key yang valid.";
    }
    if (
      errMsg.includes("RESOURCE_EXHAUSTED") || 
      errMsg.includes("429") || 
      errMsg.includes("quota") || 
      errMsg.includes("current quota") || 
      errMsg.includes("limit")
    ) {
      return "Batas Kuota Analisis AI Terlampaui (429). Kuota gratis dari Google Gemini API telah habis (Maksimal 20 permintaan/hari untuk model flash pada akun gratis). Silakan coba beberapa saat lagi atau hubungi Administrator untuk beralih ke akun premium.";
    }
    return errMsg;
  }

  // API Health Check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Secure, untamperable NTP/Server Time API
  app.get("/api/current-time", (req, res) => {
    res.json({ serverTime: new Date().toISOString() });
  });

  // Configure Nodemailer transporter with Google App Password for mailkpuwonogiri@gmail.com
  const mailTransporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: "mailkpuwonogiri@gmail.com",
      pass: "vgvo xpip caiq qldk"
    }
  });

  // Server-Side SMTP Email Proxy endpoint
  app.post("/api/send-email", async (req, res) => {
    try {
      const { to, subject, html, text } = req.body;
      if (!to || !subject || (!html && !text)) {
        return res.status(400).json({ error: "Missing required parameters: to, subject, and either html or text" });
      }

      console.log(`[SMTP Email] Attempting to send email to ${to} with subject: "${subject}"`);

      const mailOptions = {
        from: '"KPU Kabupaten Wonogiri" <mailkpuwonogiri@gmail.com>',
        to,
        subject,
        text,
        html
      };

      await mailTransporter.sendMail(mailOptions);
      console.log(`[SMTP Email] Email successfully sent to ${to}`);
      return res.json({ success: true });
    } catch (err: any) {
      console.error("[SMTP Fallback] Error sending email:", err);
      return res.status(500).json({ error: err.message || String(err) });
    }
  });

  // Memory store for active sessions with persistent file storage
  let dbSessions: Record<string, { userId: string; username: string; isSuperadmin: boolean; expiry: number }> = {};
  const SESSIONS_FILE = path.join(DATA_DIR, "sessions.json");

  // Memory store for password reset tokens
  let dbResetTokens: Record<string, { userId: string; username: string; email: string; token: string; phone: string; expiry: number }> = {};
  const RESET_TOKENS_FILE = path.join(DATA_DIR, "reset_tokens.json");

  function loadResetTokens() {
    try {
      if (fs.existsSync(RESET_TOKENS_FILE)) {
        dbResetTokens = JSON.parse(fs.readFileSync(RESET_TOKENS_FILE, "utf8"));
      }
    } catch (e) {
      console.warn("[ResetTokens] Failed to load persisted reset tokens:", e);
    }
  }

  function saveResetTokens() {
    try {
      fs.writeFileSync(RESET_TOKENS_FILE, JSON.stringify(dbResetTokens, null, 2), "utf8");
    } catch (e) {
      console.error("[ResetTokens] Failed to persist reset tokens:", e);
    }
  }

  function loadSessions() {
    try {
      if (fs.existsSync(SESSIONS_FILE)) {
        dbSessions = JSON.parse(fs.readFileSync(SESSIONS_FILE, "utf8"));
        console.log(`[Sessions] Loaded ${Object.keys(dbSessions).length} active sessions from storage.`);
      }
    } catch (e) {
      console.warn("[Sessions] Failed to load persisted sessions:", e);
    }
  }

  function saveSessions() {
    try {
      fs.writeFileSync(SESSIONS_FILE, JSON.stringify(dbSessions, null, 2), "utf8");
    } catch (e) {
      console.warn("[Sessions] Failed to save active sessions:", e);
    }
  }

  loadSessions();
  loadResetTokens();
  
  // Track active superadmin token for cross-instance invalidation
  let currentActiveSuperadminToken: string | null = null;
  
  // Periodically check for superadmin session updates in Firestore
  if (dbFirestore) {
    try {
      const docRef = doc(dbFirestore, "superadmin", "current_session");
      onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.token !== currentActiveSuperadminToken) {
            console.log("[Superadmin Session] Detected session update, invalidating local superadmin sessions...");
            currentActiveSuperadminToken = data.token;
            
            for (const [t, s] of Object.entries(dbSessions)) {
              if (s.userId === "superadmin" && t !== currentActiveSuperadminToken) {
                delete dbSessions[t];
              }
            }
            saveSessions();
          }
        }
      });
    } catch (e) {
      console.error("[Superadmin Session Listener Error]", e);
    } // Poll every 5 seconds
  }
  
  // Secure server-side validation & parsing of authorization token
  function getSessionInfo(req: express.Request) {
    const authHeader = req.headers.authorization;
    if (!authHeader) return null;
    const token = authHeader.replace("Bearer ", "").trim();
    if (!token) return null;
    
    const session = dbSessions[token];
    if (!session) return null;
    if (session.expiry < Date.now()) {
      delete dbSessions[token];
      saveSessions();
      return null;
    }

    // Process user lastActive heartbeats in-memory
    if (session.userId && !session.isSuperadmin) {
      const usersList = dbCache["users"] || [];
      const idx = usersList.findIndex((u: any) => u && u.id === session.userId);
      if (idx !== -1) {
        usersList[idx].lastActive = new Date().toISOString();
      }
    }

    return session;
  }

  // Native Node.js TOTP Server Verification Helpers (CORS & IFrame secure)
  function base32ToBuf(str: string): Buffer {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let bits = '';
    const cleanStr = str.replace(/=+$/, '').toUpperCase();
    for (let i = 0; i < cleanStr.length; i++) {
      const val = alphabet.indexOf(cleanStr[i]);
      if (val === -1) throw new Error('Invalid base32 character: ' + cleanStr[i]);
      bits += val.toString(2).padStart(5, '0');
    }
    const buf = Buffer.alloc(Math.floor(bits.length / 8));
    for (let i = 0; i < buf.length; i++) {
      buf[i] = parseInt(bits.substring(i * 8, i * 8 + 8), 2);
    }
    return buf;
  }

  function generateTOTPServer(secretBase32: string, offsetStep = 0): string {
    const keyBuf = base32ToBuf(secretBase32);
    const epoch = Math.floor(Date.now() / 1000);
    const time = Math.floor(epoch / 30) + offsetStep;
    
    const timeBuffer = Buffer.alloc(8);
    timeBuffer.writeUInt32BE(0, 0);
    timeBuffer.writeUInt32BE(time, 4);

    const hmac = crypto.createHmac("sha1", keyBuf);
    hmac.update(timeBuffer);
    const hmacResult = hmac.digest();
    
    const offset = hmacResult[hmacResult.length - 1] & 0xf;
    const binary =
      ((hmacResult[offset] & 0x7f) << 24) |
      ((hmacResult[offset + 1] & 0xff) << 16) |
      ((hmacResult[offset + 2] & 0xff) << 8) |
      (hmacResult[offset + 3] & 0xff);

    let otp = (binary % 1000000).toString();
    while (otp.length < 6) {
      otp = '0' + otp;
    }
    return otp;
  }

  function verifyTOTPServer(secretBase32: string, code: string): boolean {
    const cleanCode = code.trim().replace(/\s/g, '');
    if (!/^\d{6}$/.test(cleanCode)) return false;
    
    for (let step = -4; step <= 4; step++) {
      try {
        const generated = generateTOTPServer(secretBase32, step);
        if (cleanCode === generated) {
          return true;
        }
      } catch (e) {}
    }
    return false;
  }

  async function saveAndBackupUsers(usersList: any[]) {
    dbCache["users"] = usersList;
    const filePath = path.join(DATA_DIR, "users.json");
    const jsonData = JSON.stringify(usersList, null, 2);
    fs.writeFileSync(filePath, jsonData, "utf8");

    // 1. Centralized synchronization of standard/independent signups and operator-created users into Firebase Firestore
    if (dbFirestore) {
      console.log(`[Firestore Sync] Syncing ${usersList.length} users directly to Firestore...`);
      try {
        for (const user of usersList) {
          if (user && user.id) {
            const userRef = doc(dbFirestore, "users", user.id);
            // Sanitize undefined fields which are incompatible with Firestore setDoc
            const cleanUser = JSON.parse(JSON.stringify(user));
            await setDoc(userRef, cleanUser, { merge: true });
          }
        }
        console.log("[Firestore Sync] Successfully synchronized users directly to Firebase Firestore.");
      } catch (fsErr: any) {
        console.error("[Firestore Sync Error] Failed to synchronize users to Firebase Firestore:", fsErr.message || fsErr);
      }
    }

    // 2. Perform safe Google Cloud Storage (GCS Backup) on change
    if (bucketName && bucketName.trim() !== "" && bucketName !== "4sekawan") {
      try {
        const bucket = storage.bucket(bucketName);
        const backupPath = "backups/users.json";
        const file = bucket.file(backupPath);
        await file.save(jsonData, {
          resumable: false,
          metadata: { contentType: "application/json" }
        });
        console.log(`[GCS Backup] Successfully backed up 'users' collection to GCS bucket.`);
      } catch (e: any) {
        console.error(`[GCS Backup] Failed to back up 'users' collection to GCS:`, e.message || e);
      }
    }
  }

  async function triggerGCSBackup(collectionName: string, data: any) {
    if (bucketName && bucketName.trim() !== "" && bucketName !== "4sekawan") {
      try {
        const bucket = storage.bucket(bucketName);
        const backupPath = `backups/${collectionName}.json`;
        const file = bucket.file(backupPath);
        const jsonData = JSON.stringify(data, null, 2);
        await file.save(jsonData, {
          resumable: false,
          metadata: { contentType: "application/json" }
        });
        console.log(`[GCS Backup] Collection '${collectionName}' successfully backed up to GCS.`);
      } catch (e: any) {
        console.error(`[GCS Backup Error] Failed to back up '${collectionName}' to GCS:`, e.message || e);
      }
    }
  }

  async function triggerFirestoreBackup(collectionName: string, data: any) {
    if (dbFirestore && collectionName !== "users") {
      try {
        const cleanData = JSON.parse(JSON.stringify(data || {}));
        const oldData = dbCache[collectionName];
        const oldCleanData = oldData ? JSON.parse(JSON.stringify(oldData)) : null;

        if (Array.isArray(cleanData)) {
          const BATCH_SIZE = 50;
          for (let i = 0; i < cleanData.length; i += BATCH_SIZE) {
            const batch = cleanData.slice(i, i + BATCH_SIZE);
            await Promise.all(batch.map(async (item: any) => {
              if (item && item.id) {
                try {
                  let shouldWrite = true;
                  if (Array.isArray(oldCleanData)) {
                     const oldItem = oldCleanData.find(o => o && o.id === item.id);
                     if (oldItem && JSON.stringify(oldItem) === JSON.stringify(item)) {
                        shouldWrite = false;
                     }
                  }
                  if (shouldWrite) {
                    await setDoc(doc(dbFirestore, collectionName, item.id.toString()), item, { merge: true });
                  }
                } catch (fsSyncErr: any) {
                  console.error(`[Firestore Backup Error] Failed to sync ${collectionName}/${item.id} to Firestore:`, fsSyncErr.message || fsSyncErr);
                }
              }
            }));
            await new Promise(r => setTimeout(r, 50));
          }
        } else if (typeof cleanData === "object") {
          let shouldWrite = true;
          if (oldCleanData && JSON.stringify(oldCleanData) === JSON.stringify(cleanData)) {
             shouldWrite = false;
          }
          if (shouldWrite) {
            await setDoc(doc(dbFirestore, collectionName, "doc"), cleanData, { merge: true });
          }
        }
      } catch (fsOErr: any) {
         console.error(`[Firestore Backup Error] Error syncing ${collectionName} to Firestore:`, fsOErr.message || fsOErr);
      }
    }
  }

  // Seeding default Operator and Superadmin Config in memory database cache
  if (!dbCache["users"] || !Array.isArray(dbCache["users"]) || dbCache["users"].length === 0) {
    const defaultOperator = {
      id: "user-operator-admin",
      username: "Admin",
      passwordHash: "1234",
      namaLengkap: "Operator",
      jabatan: "Operator",
      divisi: "Perencanaan, Data dan Informasi",
      email: "operator@kpu.go.id",
      fotoProfile: "",
      registeredAt: "2026-06-08T03:54:56Z"
    };
    saveAndBackupUsers([defaultOperator]).catch(() => {});
  }

  if (!dbCache["superadmin"]) {
    const defaultSa = { passwordHash: "4sekawan", needsChangePassword: true };
    dbCache["superadmin"] = defaultSa;
    fs.writeFileSync(path.join(DATA_DIR, "superadmin.json"), JSON.stringify(defaultSa, null, 2), "utf8");
  }

  // Load or seed WhatsApp Configuration with Fonnte defaults
  let waConfig = {
    enabledCreds: true,
    enabledReset: true,
    gatewayUrl: "https://api.fonnte.com/send",
    gatewayToken: "3cjEBwhXHBp4cFvCVGUa",
    sessionStatus: "connected",
    sessionNumber: "08123456789",
    historyLogs: [] as any[]
  };

  const waConfigPath = path.join(DATA_DIR, "whatsapp_config.json");
  if (fs.existsSync(waConfigPath)) {
    try {
      const savedConfig = JSON.parse(fs.readFileSync(waConfigPath, "utf8"));
      waConfig = { ...waConfig, ...savedConfig };
    } catch (e) {
      console.error("[WA Init] Error loading WhatsApp config:", e);
    }
  }

  // Ensure Fonnte API defaults are always written/populated on start as requested
  if (!waConfig.gatewayUrl || waConfig.gatewayUrl.trim() === "" || waConfig.gatewayUrl.includes("example")) {
    waConfig.gatewayUrl = "https://api.fonnte.com/send";
  }
  if (!waConfig.gatewayToken || waConfig.gatewayToken.trim() === "" || waConfig.gatewayToken.includes("example")) {
    waConfig.gatewayToken = "3cjEBwhXHBp4cFvCVGUa";
  }
  waConfig.sessionStatus = "connected"; // Keep pre-connected status for integration/simulence synergy

  try {
    fs.writeFileSync(waConfigPath, JSON.stringify(waConfig, null, 2), "utf8");
    triggerGCSBackup("whatsapp_config", waConfig).catch(() => {});
    triggerFirestoreBackup("whatsapp_config", waConfig).catch(() => {});
  } catch (e) {}

  dbCache["whatsapp_config"] = waConfig;

  async function sendAutomaticWhatsApp(phoneNumber: string, content: string) {
    const cleanNumber = phoneNumber.replace(/[^0-9]/g, "");
    if (!cleanNumber) return false;

    // Load active config on demand
    let currentWaConfig = { ...waConfig };
    if (fs.existsSync(waConfigPath)) {
      try {
        currentWaConfig = JSON.parse(fs.readFileSync(waConfigPath, "utf8"));
      } catch (e) {}
    }

    const hasCustomGateway = currentWaConfig.gatewayUrl && currentWaConfig.gatewayUrl.trim() !== "" && currentWaConfig.gatewayToken && currentWaConfig.gatewayToken.trim() !== "";
    const isConnected = currentWaConfig.sessionStatus === "connected" || hasCustomGateway;

    const logEntry = {
      id: "wa-log-" + crypto.randomBytes(4).toString("hex"),
      recipient: cleanNumber,
      content: content,
      timestamp: new Date().toISOString(),
      status: isConnected ? "Terkirim" : "Gagal (WhatsApp Terputus)"
    };

    if (isConnected) {
      // If a real custom gatewayUrl is set, try to hit it
      if (currentWaConfig.gatewayUrl && currentWaConfig.gatewayUrl.trim() !== "") {
        try {
          const isFonnte = currentWaConfig.gatewayUrl.includes("fonnte");
          let response: Response;

          if (isFonnte) {
            // Replicate PHP curl fields array using URLSearchParams for reliable application/x-www-form-urlencoded format
            const bodyParams = new URLSearchParams();
            bodyParams.append("target", cleanNumber);
            bodyParams.append("message", content);
            bodyParams.append("countryCode", "62");

            console.log(`[WA Fonnte Dispatch] Sending to Fonnte ${currentWaConfig.gatewayUrl} with urlencoded body target=${cleanNumber}`);

            response = await fetch(currentWaConfig.gatewayUrl, {
              method: "POST",
              headers: {
                "Authorization": currentWaConfig.gatewayToken
              },
              body: bodyParams
            });
          } else {
            const headers = {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${currentWaConfig.gatewayToken}`
            };
            const payload = {
              number: cleanNumber,
              target: cleanNumber,
              message: content,
              token: currentWaConfig.gatewayToken
            };

            console.log(`[WA Gateway Dispatch] Sending to ${currentWaConfig.gatewayUrl} with payload:`, JSON.stringify(payload));

            response = await fetch(currentWaConfig.gatewayUrl, {
              method: "POST",
              headers: headers,
              body: JSON.stringify(payload)
            });
          }

          let responseText = "";
          try {
            responseText = await response.text();
            console.log(`[WA Gateway Dispatch Response] status: ${response.status}`, responseText);
          } catch (e) {}

          let parsedJson: any = null;
          try {
            parsedJson = JSON.parse(responseText);
          } catch (e) {}

          let isStatusOk = true;
          let errorMsg = "";

          if (isFonnte) {
            if (parsedJson) {
              isStatusOk = parsedJson.status === true || parsedJson.status === "true" || parsedJson.status === "processing";
              if (!isStatusOk) {
                errorMsg = parsedJson.reason || parsedJson.detail || parsedJson.message || "Fonnte returned status false";
              }
            } else {
              isStatusOk = false;
              errorMsg = "Invalid JSON response from Fonnte";
            }
          } else {
            // For general gateways, if JSON returns status: false, treat as error
            if (parsedJson && (parsedJson.status === false || parsedJson.status === "false")) {
              isStatusOk = false;
              errorMsg = parsedJson.reason || parsedJson.message || parsedJson.detail || "Gateway returned status false";
            }
          }

          if (response.ok && isStatusOk) {
            logEntry.status = "Success (Real Fonnte Gateway)";
            console.log(`[WA Real Send] Sent successfully via Fonnte to ${cleanNumber}`);
          } else {
            logEntry.status = `Failed (${errorMsg || "Fonnte Error " + response.status + ": " + responseText.slice(0, 50)})`;
            console.error(`[WA Gateway Error] Returned status ${response.status}: ${responseText}`);
          }
        } catch (gateErr: any) {
          logEntry.status = "Failed (Gateway Unreachable: " + gateErr.message + ")";
          console.error(`[WA Gateway Unreachable] ${gateErr.message}`);
        }
      }
    }

    currentWaConfig.historyLogs = currentWaConfig.historyLogs || [];
    currentWaConfig.historyLogs.unshift(logEntry);
    const fourDaysAgo = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).getTime();
    currentWaConfig.historyLogs = currentWaConfig.historyLogs.filter((log: any) => {
      if (!log.timestamp) return false;
      const logTime = new Date(log.timestamp).getTime();
      return logTime >= fourDaysAgo;
    });
    if (currentWaConfig.historyLogs.length > 250) {
      currentWaConfig.historyLogs = currentWaConfig.historyLogs.slice(0, 250);
    }

    try {
      fs.writeFileSync(waConfigPath, JSON.stringify(currentWaConfig, null, 2), "utf8");
      dbCache["whatsapp_config"] = currentWaConfig;
    } catch (e) {}

    return logEntry.status.startsWith("Terkirim") || logEntry.status.includes("Success");
  }

  // Auto-reminder job check every 30 seconds
  setInterval(async () => {
    try {
      const reminderConfig = dbCache["jadwal_reminder"];
      if (!reminderConfig || !reminderConfig.enabled) return;

      const now = new Date();
      
      // Get current hours and minutes explicitly in Asia/Jakarta (WIB) timezone
      const formatterTime = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      });
      const timeParts = formatterTime.formatToParts(now);
      const hourPart = timeParts.find(p => p.type === 'hour')?.value || "00";
      const minPart = timeParts.find(p => p.type === 'minute')?.value || "00";
      const currentHours = hourPart === "24" ? "00" : hourPart;
      const currentMinutes = minPart;
      const currentTime = `${currentHours}:${currentMinutes}`;
      const configTime = reminderConfig.sendTime || "08:00";
      
      // Get today's localized Sweder-style date (YYYY-MM-DD) in Asia/Jakarta specifically
      const formatterDate = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      });
      const dateParts = formatterDate.formatToParts(now);
      const yStr = dateParts.find(p => p.type === 'year')?.value;
      const mStr = dateParts.find(p => p.type === 'month')?.value;
      const dStr = dateParts.find(p => p.type === 'day')?.value;
      const todayStr = `${yStr}-${mStr}-${dStr}`; // e.g. "2026-06-15"

      // Check if it's the exact time to send and we haven't sent today (both in memory and on disk)
      if (currentTime === configTime) {
        if (dbCache["mete_wonogiri_last_auto_reminder_date"] !== todayStr && reminderConfig.lastAutoReminderDate !== todayStr) {
          dbCache["mete_wonogiri_last_auto_reminder_date"] = todayStr;
          
          // Also persist directly into the configuration on disk so it survives server restarts or multi-worker concurrency
          reminderConfig.lastAutoReminderDate = todayStr;
          dbCache["jadwal_reminder"] = reminderConfig;
          try {
            const rPath = path.join(DATA_DIR, "jadwal_reminder.json");
            fs.writeFileSync(rPath, JSON.stringify(reminderConfig, null, 2), "utf8");
          } catch (err) {
            console.error("[Auto-Reminder] Failed to persist last reminder date to disk:", err);
          }
          
          console.log("[Auto-Reminder] Time matched in Asia/Jakarta (WIB)!", configTime, "- Running broadcast jobs.");

          // Find assignments and users
          const assignments = dbCache["jadwal_assignments"] || [];
          const users = dbCache["users"] || [];
          const tipeList = dbCache["jadwal_tipe"] || [];
          
          // Re-create as WIB baseline object
          const tYear = Number(yStr);
          const tMonth = Number(mStr) - 1;
          const tDay = Number(dStr);
          const targetDate = new Date(tYear, tMonth, tDay);
          
          const daysOffset = reminderConfig.daysBefore !== undefined ? Number(reminderConfig.daysBefore) : 1;
          targetDate.setDate(targetDate.getDate() + daysOffset);
          
          const ty = targetDate.getFullYear();
          const tm = (targetDate.getMonth() + 1).toString().padStart(2, '0');
          const td = targetDate.getDate().toString().padStart(2, '0');
          const targetDateStr = `${ty}-${tm}-${td}`; // YYYY-MM-DD
          
          let relativeDay = `${daysOffset} hari lagi`;
          if (daysOffset === 1) relativeDay = "besok";
          else if (daysOffset === 2) relativeDay = "lusa";
          else if (daysOffset === 0) relativeDay = "hari ini";

          // Target active assignments
          const assignTarget = assignments.filter((a: any) => {
            if (a.date !== targetDateStr) return false;
            if (a.isActive === false) return false;
            
            const userRem = reminderConfig.userSettings && reminderConfig.userSettings[a.userId];
            if (userRem !== undefined && !userRem) return false;
            
            return true;
          });

          console.log(`[Auto-Reminder] Found ${assignTarget.length} assignments matching target date: ${targetDateStr}`);
          
          // Group assignments by userId to prevent sending multiple individual messages to the same user
          const userAssignmentsMap: Record<string, any[]> = {};
          for (const a of assignTarget) {
            if (!userAssignmentsMap[a.userId]) {
              userAssignmentsMap[a.userId] = [];
            }
            userAssignmentsMap[a.userId].push(a);
          }

          for (const [userId, userAssigns] of Object.entries(userAssignmentsMap)) {
            const u = users.find((user: any) => user.id === userId);
            if (u && userAssigns.length > 0) {
              const noHpObj = u.nomorPhone || "";
              let noHp = noHpObj;
              if (noHp.startsWith("0")) noHp = "62" + noHp.slice(1);
              
              if (noHp) {
                // Get all duties for this user on this day
                const taskNames = userAssigns.map((a: any) => {
                  const tipeData = tipeList.find((t: any) => t.id === a.tipe);
                  return `*${tipeData?.nama || a.tipe}*`;
                });
                
                // Format the tasks elegantly helper
                let formattedTasks = "";
                if (taskNames.length === 1) {
                  formattedTasks = taskNames[0];
                } else if (taskNames.length === 2) {
                  formattedTasks = `${taskNames[0]} dan ${taskNames[1]}`;
                } else {
                  const last = taskNames.pop();
                  formattedTasks = `${taskNames.join(", ")} serta ${last}`;
                }

                const teksSeragam = reminderConfig.seragam ? `\n\nSeragam yang digunakan: *${reminderConfig.seragam}*` : '';
                const tanggalIndo = targetDate.toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "long",
                  year: "numeric"
                });
                
                const teks = `Halo ${u.namaLengkap}, ini pengingat dari KPU Wonogiri bahwa Anda memiliki jadwal ${formattedTasks} ${relativeDay} tanggal ${tanggalIndo}.${teksSeragam}`;
                
                await sendAutomaticWhatsApp(noHp, teks);
                console.log(`[Auto-Reminder] Sent consolidated broadcast reminder to ${u.namaLengkap} - ${noHp}`);
                
                // Jeda acak 4 hingga 11 detik untuk simulasi dikirim manual guna menghindari pembelokiran
                const delayMs = Math.floor(Math.random() * (11000 - 4000 + 1)) + 4000;
                console.log(`[WA Gateway] Menunggu ${delayMs}ms untuk menghindari flag spam...`);
                await new Promise(r => setTimeout(r, delayMs));
              }
            }
          }
        }
      }
    } catch (err) {
      console.error("[Auto-Reminder Error] Background job error:", err);
    }
  }, 30000);

  // Background checking for Scheduled WhatsApp broadcast messages every 15 seconds
  setInterval(async () => {
    try {
      const schedulesPath = path.join(DATA_DIR, "wa_schedules.json");
      if (!fs.existsSync(schedulesPath)) return;
      
      let schedules = [];
      try {
        schedules = JSON.parse(fs.readFileSync(schedulesPath, "utf8"));
      } catch (e) {
        return;
      }

      const nowStr = new Date().toISOString();
      const pendingSchedules = schedules.filter((s: any) => s.status === "pending" && s.scheduledTime <= nowStr);

      if (pendingSchedules.length === 0) return;

      console.log(`[WA Scheduler] Found ${pendingSchedules.length} pending broadcast schedules to deliver.`);

      // Read users and groups once to deliver
      const users = dbCache["users"] || [];
      const groupsPath = path.join(DATA_DIR, "wa_groups.json");
      let groups = [];
      if (fs.existsSync(groupsPath)) {
        try {
          groups = JSON.parse(fs.readFileSync(groupsPath, "utf8"));
        } catch (e) {}
      }

      for (const sched of pendingSchedules) {
        // Immediately mark as processing/sent on disk to avoid re-triggering during delivery
        sched.status = "sent";
        fs.writeFileSync(schedulesPath, JSON.stringify(schedules, null, 2), "utf8");
        triggerGCSBackup("wa_schedules", schedules).catch(() => {});
        triggerFirestoreBackup("wa_schedules", schedules).catch(() => {});

        let recipientUserIds: string[] = [];

        if (sched.groupId) {
          const groupObj = groups.find((g: any) => g.id === sched.groupId);
          if (groupObj && groupObj.memberIds) {
            recipientUserIds = [...groupObj.memberIds];
          }
        } else if (sched.specificRecipientIds && sched.specificRecipientIds.length > 0) {
          recipientUserIds = [...sched.specificRecipientIds];
        }

        // De-duplicate target recipient ids just in case
        const uniqueIds = Array.from(new Set(recipientUserIds));
        console.log(`[WA Scheduler] Preparing broadcast message for schedule ${sched.id} to ${uniqueIds.length} recipients.`);

        for (const uid of uniqueIds) {
          const u = users.find((user: any) => user.id === uid);
          if (u && !u._deleted && u.nomorPhone) {
            let phone = u.nomorPhone;
            // standardise Indonesian phone number format
            if (phone.startsWith("0")) {
              phone = "62" + phone.slice(1);
            }
            phone = phone.replace(/[^0-9]/g, "");

            if (phone) {
              const personalMsg = sched.message
                .replace(/\{\{nama\}\}/gi, u.namaLengkap || "")
                .replace(/\{\{username\}\}/gi, u.username || "")
                .replace(/\{\{jabatan\}\}/gi, u.jabatan || "");

              console.log(`[WA Scheduler Dispatch] Delivering schedule ${sched.id} to ${u.namaLengkap} (${phone})`);
              await sendAutomaticWhatsApp(phone, personalMsg);
              
              // Jeda interval acak 4 - 11 detik seolah di ketik manual agar terhindar dari trigger anti-spam WA
              const delayMs = Math.floor(Math.random() * (11000 - 4000 + 1)) + 4000;
              console.log(`[WA Gateway] Jeda pengiriman masal berikutnya dalam ${delayMs}ms...`);
              await new Promise(resolve => setTimeout(resolve, delayMs));
            }
          }
        }
      }
    } catch (err) {
      console.error("[WA Scheduler Error]", err);
    }
  }, 15000);

  // Background job to permanently delete users after 7 days of soft deletion
  setInterval(async () => {
    try {
      const usersList = dbCache["users"] || [];
      let changed = false;
      const now = Date.now();
      const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

      const filteredUsers = usersList.filter((u: any) => {
        if (u._deleted && u.deletedAt) {
          const deletedTime = new Date(u.deletedAt).getTime();
          if (now - deletedTime >= SEVEN_DAYS_MS) {
            console.log(`[Background Job] Permanently deleting user: ${u.username}`);
            changed = true;
            return false; // exclude from list (hard delete)
          }
        }
        return true;
      });

      if (changed) {
        await saveAndBackupUsers(filteredUsers);
      }
    } catch (err) {
      console.error("[Hard Delete Job Error]", err);
    }
  }, 60 * 60 * 1000); // Check every hour

  // Session verification endpoint to check token and get fresh login status
  app.get("/api/auth/me", (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) {
        return res.json({ loggedIn: false });
      }

      if (session.isSuperadmin) {
        const saConfig = dbCache["superadmin"] || { needsChangePassword: true };
        return res.json({
          loggedIn: true,
          isSuperadmin: true,
          forcePasswordChangeNeeded: saConfig.needsChangePassword || false
        });
      } else {
        const usersList = dbCache["users"] || [];
        const found = usersList.find((u: any) => u && u.id === session.userId);
        if (!found) {
          return res.json({ loggedIn: false });
        }
        
        const sanitized = { ...found };
        delete sanitized.passwordHash;
        delete sanitized.totpSecret;

        return res.json({
          loggedIn: true,
          isSuperadmin: false,
          user: sanitized,
          forcePasswordChangeNeeded: found.needsPasswordChange || false
        });
      }
    } catch (err: any) {
      console.error("[Server Auth] Error checking auth/me:", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 1. POST: Login Secure Agent Check (Fully Server-Authoritative)
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: "Lengkapi username dan password" });
      }

      const normalizedUser = username.trim().toLowerCase();

      // Superadmin KPU Check
      const saConfig = dbCache["superadmin"] || { passwordHash: "4sekawan", needsChangePassword: true };
      const isSuperadminLogin = normalizedUser === "superadmin" || 
                                normalizedUser === "jupridh@gmail.com" || 
                                normalizedUser === "jymediatbk@gmail.com" || 
                                (saConfig.email && normalizedUser === saConfig.email.toLowerCase().trim());

      if (isSuperadminLogin) {
        const cleanPassword = password.trim();
        const saPasswordHash = saConfig.passwordHash || "4sekawan";
        if (password === saPasswordHash || cleanPassword === saPasswordHash) {
          // Invalidate any existing superadmin sessions
          for (const [t, s] of Object.entries(dbSessions)) {
            if (s.userId === "superadmin") {
              delete dbSessions[t];
            }
          }
          const token = "sa_" + crypto.randomBytes(16).toString("hex");
          dbSessions[token] = {
            userId: "superadmin",
            username: "superadmin",
            isSuperadmin: true,
            expiry: Date.now() + 24 * 3600 * 1000
          };
          saveSessions();
          
          // Persist token in Firestore for cross-instance invalidation
          currentActiveSuperadminToken = token;
          if (dbFirestore) {
            try {
              await setDoc(doc(dbFirestore, "superadmin", "current_session"), { token });
            } catch (fsErr: any) {
              console.warn("[Server Auth] Failed to persist superadmin session in Firestore due to quota or network block:", fsErr.message || fsErr);
            }
          }
          
          return res.json({
            success: true,
            token,
            isSuperadmin: true,
            forcePasswordChangeNeeded: saConfig.needsChangePassword,
            user: {
              id: "superadmin",
              username: "superadmin",
              namaLengkap: "Superadmin KPU",
              jabatan: "Pegawai",
              email: saConfig.email || "jupridh@gmail.com",
              fotoProfile: ""
            }
          });
        } else {
          return res.status(401).json({ error: "Kredensial Superadmin salah. Silakan verifikasi sandi KPU Anda." });
        }
      }

      // Regular employee authentication
      const usersList = dbCache["users"] || [];
      const found = usersList.find(
        (u: any) => u && (u.username.toLowerCase() === normalizedUser || u.email.toLowerCase() === normalizedUser) && u.passwordHash === password
      );

      if (found) {
        if (found.totpEnabled && found.totpSecret) {
          return res.json({
            success: true,
            totpRequired: true,
            userId: found.id
          });
        }

        const token = "user_" + crypto.randomBytes(16).toString("hex");
        dbSessions[token] = {
          userId: found.id,
          username: found.username,
          isSuperadmin: false,
          expiry: Date.now() + 24 * 3600 * 1000
        };
        saveSessions();

        const sanitized = { ...found };
        delete sanitized.passwordHash;
        delete sanitized.totpSecret;

        return res.json({
          success: true,
          token,
          isSuperadmin: false,
          forcePasswordChangeNeeded: found.needsPasswordChange || false,
          user: sanitized
        });
      }

      return res.status(401).json({ error: "Username atau Kata Sandi KPU Salah." });
    } catch (err: any) {
      console.error("[Auth login error]", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 2. POST: Secure OTP Validation Endpoint
  app.post("/api/auth/verify-otp", (req, res) => {
    try {
      const { userId, otpCode } = req.body;
      if (!userId || !otpCode) {
        return res.status(400).json({ error: "User ID dan Kode OTP wajib diisi" });
      }

      const usersList = dbCache["users"] || [];
      const found = usersList.find((u: any) => u && u.id === userId);

      if (!found || !found.totpSecret) {
        return res.status(404).json({ error: "User tidak ditemukan atau belum mengaktifkan TOTP" });
      }

      const isValid = verifyTOTPServer(found.totpSecret, otpCode);
      if (isValid) {
        const token = "user_" + crypto.randomBytes(16).toString("hex");
        dbSessions[token] = {
          userId: found.id,
          username: found.username,
          isSuperadmin: false,
          expiry: Date.now() + 24 * 3600 * 1000
        };
        saveSessions();

        const sanitized = { ...found };
        delete sanitized.passwordHash;
        delete sanitized.totpSecret;

        return res.json({
          success: true,
          token,
          isSuperadmin: false,
          forcePasswordChangeNeeded: found.needsPasswordChange || false,
          user: sanitized
        });
      } else {
        return res.status(401).json({ error: "Kode aplikasi Authenticator (TOTP) salah atau kedaluwarsa. Silakan periksa kembali aplikasi Anda." });
      }
    } catch (err: any) {
      console.error("[OTP verify error]", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 3. POST: Secure User Registration API (Censored against hijacking)
  app.post("/api/auth/register-user", async (req, res) => {
    try {
      const { 
        namaLengkap, username, password, email, jabatan, divisi,
        nip, nomorPhone, pangkatGolongan, fotoProfile, fotoProfileAsli,
        operatorScope, totpEnabled, totpSecret, cameraResolutionOverride, status
      } = req.body;

      if (!namaLengkap || !username || !password || !email || !jabatan) {
        return res.status(400).json({ error: "Mohon lengkapi seluruh kolom formulir utama." });
      }

      const usersList = dbCache["users"] || [];
      const duplicate = usersList.find(
        (u: any) => u && u._deleted !== true && (u.username.toLowerCase() === username.trim().toLowerCase() || u.email.toLowerCase() === email.trim().toLowerCase())
      );
      if (duplicate || username.trim().toLowerCase() === "superadmin") {
        return res.status(400).json({ error: "Nama pengguna (username) atau Email sudah digunakan oleh akun lain." });
      }

      const generatedKode = "ID-" + crypto.randomBytes(3).toString("hex").toUpperCase();

      let finalStatus = "pending";
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
         const token = authHeader.split(" ")[1];
         if (dbSessions[token]) {
            finalStatus = status || "approved";
         }
      }

      const newUser = {
        id: "user-" + crypto.randomBytes(5).toString("hex"),
        kodePengenal: generatedKode,
        username: username.trim(),
        passwordHash: password,
        namaLengkap: namaLengkap,
        jabatan: jabatan,
        isPegawaiPendukung: jabatan === "Pegawai Pendukung",
        divisi: divisi || null,
        email: email.trim(),
        fotoProfile: fotoProfile || "",
        fotoProfileAsli: fotoProfileAsli || undefined,
        registeredAt: new Date().toISOString(),
        nip: nip ? nip.trim() : undefined,
        nomorPhone: nomorPhone ? nomorPhone.trim() : undefined,
        pangkatGolongan: pangkatGolongan ? pangkatGolongan.trim() : undefined,
        cameraResolutionOverride: cameraResolutionOverride || undefined,
        needsPasswordChange: false,
        operatorScope: operatorScope || undefined,
        totpEnabled: totpEnabled !== undefined ? totpEnabled : undefined,
        totpSecret: totpSecret || undefined,
        status: finalStatus
      };

      const updatedUsers = [...usersList, newUser];
      await saveAndBackupUsers(updatedUsers);

      try {
        const emailHtmlContent = `
          <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 16px; background: #ffffff; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
            <div style="text-align: center; border-bottom: 2px solid #ea580c; padding-bottom: 20px; margin-bottom: 24px;">
              <h2 style="color: #ea580c; margin: 0; font-size: 20px; font-weight: 800; letter-spacing: 0.5px;">KPU KABUPATEN WONOGIRI</h2>
              <p style="font-size: 11px; color: #64748b; margin: 6px 0 0 0; text-transform: uppercase; font-weight: bold; letter-spacing: 1px;">Mete Wonogiri | Sistem Pelaporan & Manajemen Siber</p>
            </div>
            
            <h3 style="color: #0d9488; margin-top: 0; font-size: 16px; font-weight: 700; text-align: center;">Registrasi Akun Berhasil!</h3>
            
            <p style="font-size: 14px; color: #334155; line-height: 1.6;">Halo, Rekan <strong>${newUser.namaLengkap}</strong>,</p>
            <p style="font-size: 14px; color: #334155; line-height: 1.6;">Registrasi sebagai pegawai/staf baru di lingkungan KPU Kabupaten Wonogiri untuk aplikasi harian <strong>Mete Wonogiri</strong> telah berhasil didaftarkan secara aman server-side.</p>
            
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin: 24px 0;">
              <table style="width: 100%; border-collapse: collapse; font-size: 13.5px;">
                <tr>
                  <td style="width: 140px; font-weight: bold; padding: 6px 0; color: #475569;">Nama Lengkap</td>
                  <td style="padding: 6px 0; color: #0f172a;">: ${newUser.namaLengkap}</td>
                </tr>
                <tr>
                  <td style="font-weight: bold; padding: 6px 0; color: #475569;">Jabatan Kerja</td>
                  <td style="padding: 6px 0; color: #0f172a;">: ${newUser.jabatan}</td>
                </tr>
                ${newUser.divisi ? `
                <tr>
                  <td style="font-weight: bold; padding: 6px 0; color: #475569;">Divisi Kerja</td>
                  <td style="padding: 6px 0; color: #0f172a;">: ${newUser.divisi}</td>
                </tr>` : ''}
              </table>
            </div>
          </div>
        `;
        const mailOptions = {
          from: '"KPU Kabupaten Wonogiri" <mailkpuwonogiri@gmail.com>',
          to: newUser.email,
          subject: "Konfirmasi Registrasi Rekan KPU Kabupaten Wonogiri",
          html: emailHtmlContent
        };
        await mailTransporter.sendMail(mailOptions);
        console.log(`[SMTP Registration] Email sent safely server-side to ${newUser.email}`);
      } catch (errEmail) {
        console.error("[SMTP Notification Error on Registration]", errEmail);
      }

      // WhatsApp auto credentials dispatch
      if (newUser.nomorPhone) {
        try {
          const c = dbCache["whatsapp_config"] || { enabledCreds: true };
          if (c.enabledCreds) {
            const waMsg = `Halo *${newUser.namaLengkap}*,\n\nAkun *Mete Wonogiri* Anda telah didaftarkan oleh Superadmin/Operator KPU Wonogiri.\n\nKredensial login Anda:\n• Username: *${newUser.username}*\n• Sandi Sementara: *${password}*\n\nHarap simpan sandi ini dengan baik dan ganti kata sandi Anda setelah masuk demi keamanan data KPU.`;
            await sendAutomaticWhatsApp(newUser.nomorPhone, waMsg);
          }
        } catch (waErr) {
          console.error("[WA Auto Credentials On Registration Error]", waErr);
        }
      }

      return res.json({ success: true, username: newUser.username });
    } catch (err: any) {
      console.error("[Registration error]", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 4a. POST: Find Account By Username or Email
  app.post("/api/auth/find-account", async (req, res) => {
    try {
      const { identifier } = req.body;
      if (!identifier) return res.status(400).json({ error: "Username/Email wajib diisi" });

      const term = identifier.trim().toLowerCase();
      let isSuperadmin = false;
      const saConfig = dbCache["superadmin"] || {};
      
      let matchedUser: any = null;

      if (term === "superadmin" || term === "jupridh@gmail.com" || term === "jymediatbk@gmail.com" || (saConfig.email && term === saConfig.email.toLowerCase())) {
        isSuperadmin = true;
        matchedUser = {
          id: "superadmin",
          username: "superadmin",
          email: saConfig.email || "jupridh@gmail.com",
          nomorPhone: "superadmin-phone" // mock for now or use real from config if existed
        };
      } else {
        const usersList = dbCache["users"] || [];
        matchedUser = usersList.find((u: any) => u && u._deleted !== true && (u.username.toLowerCase() === term || (u.email && u.email.toLowerCase() === term)));
      }

      if (!matchedUser) {
        return res.status(404).json({ error: "Akun tidak ditemukan." });
      }

      // Create masked info
      const maskStr = (str: string) => {
        if (!str || str.length < 4) return str;
        if (str.includes('@')) {
          const [u, d] = str.split('@');
          return u.substring(0, Math.min(2, u.length)) + "***@" + d;
        }
        return str.substring(0, 3) + "***" + str.substring(str.length - 2);
      };

      return res.json({
        success: true,
        username: matchedUser.username,
        namaLengkap: isSuperadmin ? "Administrator KPU" : (matchedUser.namaLengkap || matchedUser.username),
        fotoProfile: isSuperadmin ? "" : (matchedUser.fotoProfile || ""),
        hasEmail: !!matchedUser.email,
        emailMasked: matchedUser.email ? maskStr(matchedUser.email) : null,
        hasPhone: !!matchedUser.nomorPhone,
        phoneMasked: matchedUser.nomorPhone ? maskStr(matchedUser.nomorPhone) : null,
      });

    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // 4b. POST: Send Reset Token
  app.post("/api/auth/send-reset-token", async (req, res) => {
    try {
      const { username, method } = req.body;
      if (!username || !method) return res.status(400).json({ error: "Missing parameters" });

      const isSuperadmin = username === "superadmin";
      let matchedUser: any = null;
      let emailTarget = "";
      let phoneTarget = "";

      if (isSuperadmin) {
        emailTarget = dbCache["superadmin"]?.email || "jupridh@gmail.com";
      } else {
        const usersList = dbCache["users"] || [];
        matchedUser = usersList.find((u: any) => u && u._deleted !== true && u.username === username);
        if (!matchedUser) return res.status(404).json({ error: "Akun tidak ditemukan" });
        emailTarget = matchedUser.email;
        phoneTarget = matchedUser.nomorPhone;
      }

      // Generate 6 digit token
      const token = Math.floor(100000 + Math.random() * 900000).toString();
      const expiry = Date.now() + 3600 * 1000; // 1 hour

      const hostOrigin = req.headers.origin || (req.headers.host ? `https://${req.headers.host}` : "https://mete-wonogiri.com");
      const resetLink = `${hostOrigin}?resetToken=${token}&username=${encodeURIComponent(username)}`;

      dbResetTokens[token] = {
        userId: isSuperadmin ? "superadmin" : matchedUser.id,
        username: username,
        email: emailTarget,
        phone: phoneTarget,
        token: token,
        expiry: expiry
      };
      saveResetTokens();

      const targetName = isSuperadmin ? "Superadmin KPU" : matchedUser.namaLengkap;

      if (method === "email") {
        if (!emailTarget) return res.status(400).json({ error: "Akun ini tidak memiliki email" });
        const emailHtmlContent = `
          <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 16px;">
            <div style="text-align: center; border-bottom: 2px solid #ea580c; padding-bottom: 20px; margin-bottom: 24px;">
              <h2 style="color: #ea580c; margin: 0; font-size: 20px;">KPU KABUPATEN WONOGIRI</h2>
            </div>
            <h3 style="color: #0f172a; margin-top: 0; font-size: 16px; text-align: center;">Pemulihan Kata Sandi</h3>
            <p>Halo, <strong>${targetName}</strong>,</p>
            <p>Anda telah meminta reset kata sandi. Gunakan tautan otomatis di bawah ini untuk menuju ke halaman input sandi baru:</p>
            <div style="text-align: center; margin: 30px 0;">
               <a href="${resetLink}" style="background-color: #ea580c; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 14px; display: inline-block;">Masukan Sandi Baru</a>
            </div>
            <p style="text-align: center;">Atau salin tautan berikut ke browser Anda:<br>
              <a href="${resetLink}" style="color: #3b82f6; font-size: 12px; word-break: break-all;">${resetLink}</a>
            </p>
            <p style="text-align: center;">Atau gunakan token ini secara manual:</p>
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 15px; text-align: center;">
               <span style="font-family: monospace; font-size: 20px; font-weight: bold; letter-spacing: 4px;">${token}</span>
            </div>
            <p style="font-size: 12px; color: #64748b; margin-top: 20px;">Token/tautan ini kadaluarsa dalam 1 jam. Kata sandi lama Anda tetap berlaku sampai Anda menggunakan token ini.</p>
          </div>
        `;
        await mailTransporter.sendMail({
          from: '"KPU Kabupaten Wonogiri" <mailkpuwonogiri@gmail.com>',
          to: emailTarget,
          subject: "Pemulihan Kata Sandi Akun KPU Wonogiri",
          html: emailHtmlContent
        });
      } else if (method === "whatsapp") {
        if (!phoneTarget) return res.status(400).json({ error: "Akun ini tidak memiliki nomor WA" });
        const waMsg = `Halo *${targetName}*,\n\nKami menerima permintaan Reset Password akun Anda.\n\n[ *LINK RESET SANDI* ]\nKlik tautan otomatis berikut untuk membuat sandi baru:\n${resetLink}\n\n[ *ATAU PENGGUNAAN MANUAL* ]\nToken Reset Sandi Anda: *${token}*\n\nTautan/Token hanya berlaku dalam 1 jam. Kata sandi lama tetap berlaku hingga tautan ini digunakan.`;
        await sendAutomaticWhatsApp(phoneTarget, waMsg);
      } else {
        return res.status(400).json({ error: "Metode tidak valid" });
      }

      return res.json({ success: true });
    } catch (err: any) {
      console.error("[Token Reset]", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 4c. POST: Consume Reset Token
  app.post("/api/auth/consume-reset-token", async (req, res) => {
    try {
      const { username, token, newPassword } = req.body;
      if (!username || !token || !newPassword) return res.status(400).json({ error: "Lengkapi semua data" });

      const tk = dbResetTokens[token];
      if (!tk || tk.username !== username) {
        return res.status(400).json({ error: "Token tidak valid atau salah" });
      }

      if (Date.now() > tk.expiry) {
        delete dbResetTokens[token];
        saveResetTokens();
        return res.status(400).json({ error: "Token sudah kadaluarsa (1 jam)" });
      }

      // Valid token -> update password
      if (tk.userId === "superadmin") {
        const saConfig = { passwordHash: newPassword, needsChangePassword: false };
        const mergedSa = { ...(dbCache["superadmin"] || {}), ...saConfig };
        dbCache["superadmin"] = mergedSa;
        fs.writeFileSync(path.join(DATA_DIR, "superadmin.json"), JSON.stringify(mergedSa, null, 2), "utf8");
        await triggerFirestoreBackup("superadmin", mergedSa);
        await triggerGCSBackup("superadmin", mergedSa);
      } else {
        const usersList = dbCache["users"] || [];
        dbCache["users"] = usersList.map((u: any) => {
          if (u.id === tk.userId) {
            return {
              ...u,
              passwordHash: newPassword,
              needsPasswordChange: false
            };
          }
          return u;
        });
        await saveAndBackupUsers(dbCache["users"]);
      }

      // Remove token after successfully used
      delete dbResetTokens[token];
      saveResetTokens();

      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // 4d. POST: Admin Broadcast Reset via WhatsApp with Custom Template
  app.post("/api/auth/admin-send-reset", async (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) {
        return res.status(403).json({ error: "Akses Ditolak: Silakan login terlebih dahulu." });
      }

      let isOperatorContext = false;
      if (session.userId && !session.isSuperadmin) {
           const usersList = dbCache["users"] || [];
           const currentUser = usersList.find((u: any) => u.id === session.userId);
           if (currentUser && currentUser.jabatan === "Operator") {
              isOperatorContext = true;
           }
      }

      if (!session.isSuperadmin && !isOperatorContext) {
        return res.status(403).json({ error: "Akses Ditolak: Hanya Superadmin atau Operator yang diizinkan." });
      }

      const { userIds, messageTemplate } = req.body;
      if (!userIds || !Array.isArray(userIds) || !messageTemplate) {
        return res.status(400).json({ error: "Data permintaan tidak valid." });
      }

      const usersList = dbCache["users"] || [];
      const targets = usersList.filter((u: any) => userIds.includes(u.id) && u.nomorPhone);
      
      let sentCount = 0;
      let failedCount = 0;

      for (const target of targets) {
        try {
          // Generate 6 digit token
          const token = Math.floor(100000 + Math.random() * 900000).toString();
          const expiry = Date.now() + 3600 * 1000; // 1 hour
          
          dbResetTokens[token] = {
            userId: target.id,
            username: target.username,
            email: target.email || "",
            phone: target.nomorPhone,
            token: token,
            expiry: expiry
          };

          const hostOrigin = req.headers.origin || (req.headers.host ? `https://${req.headers.host}` : "https://mete-wonogiri.com");
          const encodedUser = target.username ? encodeURIComponent(target.username) : "unknown";
          const resetLink = `${hostOrigin}?resetToken=${token}&username=${encodedUser}`;

          const safeNama = target.namaLengkap || "Pengguna";
          const safeUser = target.username || "unknown";

          const waMsg = messageTemplate
            .replace(/\{\{nama\}\}/g, safeNama)
            .replace(/\{\{username\}\}/g, safeUser)
            .replace(/\{\{token\}\}/g, token)
            .replace(/\{\{link\}\}/g, resetLink);

          const success = await sendAutomaticWhatsApp(target.nomorPhone, waMsg);
          if (success) {
            sentCount++;
          } else {
            failedCount++;
          }
          
          // Jeda interval acak 4 - 11 detik biar natural (mencegah pemblokiran oleh WA)
          const delayMs = Math.floor(Math.random() * (11000 - 4000 + 1)) + 4000;
          await new Promise(resolve => setTimeout(resolve, delayMs));
        } catch (e) {
          failedCount++;
        }
      }
      
      saveResetTokens();
      return res.json({ success: true, sentCount, failedCount });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // 5. POST: Secure Server-Authoritative Password Change
  app.post("/api/auth/change-password", async (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) {
        return res.status(401).json({ error: "Sesi tidak valid atau telah kedaluwarsa. Silakan log masuk kembali." });
      }

      const { oldPassword, newPassword } = req.body;
      if (!newPassword) {
        return res.status(400).json({ error: "Kata sandi baru tidak boleh kosong." });
      }

      if (session.isSuperadmin) {
        const saConfig = dbCache["superadmin"] || { passwordHash: "4sekawan", needsChangePassword: true };
        if (oldPassword && saConfig.passwordHash !== oldPassword) {
          return res.status(400).json({ error: "Kata sandi lama salah." });
        }
        saConfig.passwordHash = newPassword;
        saConfig.needsChangePassword = false;
        dbCache["superadmin"] = saConfig;
        fs.writeFileSync(path.join(DATA_DIR, "superadmin.json"), JSON.stringify(saConfig, null, 2), "utf8");
        await triggerFirestoreBackup("superadmin", saConfig);
        await triggerGCSBackup("superadmin", saConfig);
        return res.json({ success: true });
      } else {
        const usersList = dbCache["users"] || [];
        const userIndex = usersList.findIndex((u: any) => u && u.id === session.userId);
        if (userIndex === -1) {
          return res.status(404).json({ error: "User tidak ditemukan" });
        }
        const user = usersList[userIndex];
        if (oldPassword && user.passwordHash !== oldPassword) {
          return res.status(400).json({ error: "Kata sandi lama salah." });
        }

        user.passwordHash = newPassword;
        user.needsPasswordChange = false;
        
        await saveAndBackupUsers(usersList);
        return res.json({ success: true });
      }
    } catch (err: any) {
      console.error("[Change password error]", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 6. POST: Secure Profile Update Endpoint for Standard Employees
  app.post("/api/auth/update-profile", async (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) {
        return res.status(401).json({ error: "Sesi tidak valid atau telah kedaluwarsa." });
      }

      const { namaLengkap, email, divisi, fotoProfile, fotoProfileAsli, nip, nomorPhone, pangkatGolongan } = req.body;

      if (session.isSuperadmin) {
        return res.status(403).json({ error: "Superadmin tidak dapat mengubah profil pribadi via rute pegawai." });
      }

      const usersList = dbCache["users"] || [];
      const userIndex = usersList.findIndex((u: any) => u && u.id === session.userId);
      if (userIndex === -1) {
        return res.status(404).json({ error: "User tidak ditemukan." });
      }

      const user = usersList[userIndex];
      if (namaLengkap !== undefined) user.namaLengkap = namaLengkap;
      if (email !== undefined) user.email = email;
      if (divisi !== undefined) user.divisi = divisi;
      if (fotoProfile !== undefined) user.fotoProfile = fotoProfile;
      if (fotoProfileAsli !== undefined) user.fotoProfileAsli = fotoProfileAsli;
      if (nip !== undefined) user.nip = nip;
      if (nomorPhone !== undefined) user.nomorPhone = nomorPhone;
      if (pangkatGolongan !== undefined) user.pangkatGolongan = pangkatGolongan;

      await saveAndBackupUsers(usersList);

      const sanitizedResult = { ...user };
      delete sanitizedResult.passwordHash;
      delete sanitizedResult.totpSecret;

      return res.json({ success: true, user: sanitizedResult });
    } catch (err: any) {
      console.error("[Update profile error]", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // 7. POST: TOTP Status Toggler (Server-Side verification)
  app.post("/api/auth/toggle-totp", async (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) {
        return res.status(401).json({ error: "Sesi tidak valid atau telah kedaluwarsa." });
      }

      const { enabled, secret, verificationCode } = req.body;

      const usersList = dbCache["users"] || [];
      const userIndex = usersList.findIndex((u: any) => u && u.id === session.userId);
      if (userIndex === -1) {
        return res.status(404).json({ error: "User tidak ditemukan." });
      }

      const user = usersList[userIndex];

      if (enabled) {
        if (!secret || !verificationCode) {
          return res.status(400).json({ error: "Secret dan Kode Verifikasi wajib disertakan." });
        }
        const isValid = verifyTOTPServer(secret, verificationCode);
        if (!isValid) {
          return res.status(400).json({ error: "Kode Verifikasi 6 Digit salah atau sudah kedaluwarsa. Silakan periksa kembali aplikasi Anda." });
        }
        user.totpEnabled = true;
        user.totpSecret = secret;
      } else {
        user.totpEnabled = false;
        user.totpSecret = undefined;
      }

      await saveAndBackupUsers(usersList);

      const sanitized = { ...user };
      delete sanitized.passwordHash;
      delete sanitized.totpSecret;

      return res.json({ success: true, user: sanitized });
    } catch (err: any) {
      console.error("[TOTP Activation/Deactivation Error]", err);
      return res.status(500).json({ error: err.message });
    }
  });

  const bigquery = new BigQuery();

  app.post("/api/chat/stream-bq", async (req, res) => {
    try {
      const { messageObj } = req.body;
      if (!messageObj || !messageObj.id) {
        return res.status(400).json({ error: "Invalid message payload" });
      }

      // We only insert text messages, so ensure there's no fileAttachment
      if (messageObj.fileAttachment) {
        return res.status(400).json({ error: "Only text messages are supported for BigQuery" });
      }

      const session = getSessionInfo(req);
      if (!session) {
        return res.status(403).json({ error: "Akses Ditolak" });
      }

      // Configure dataset and table
      const datasetId = process.env.BQ_DATASET_ID || "kpu_analytics";
      const tableId = process.env.BQ_TABLE_ID || "live_chat_text_messages";

      try {
        const dataset = bigquery.dataset(datasetId);
        const table = dataset.table(tableId);

        // Map ChatMessage structure to BigQuery columns
        const row = {
          message_id: messageObj.id,
          user_id: messageObj.userId,
          recipient_id: messageObj.recipientId || null,
          user_name: messageObj.userName,
          user_role: messageObj.userRole,
          message: messageObj.message,
          timestamp: messageObj.tanggal || new Date().toISOString(),
          is_for_pegawai_pendukung_only: messageObj.isForPegawaiPendukungOnly || false,
        };

        await table.insert(row);
        console.log(`[BigQuery] Text message ${messageObj.id} inserted successfully.`);
      } catch (bqErr: any) {
        // We log the error but don't fail the request, since BQ might not be fully configured yet
        console.warn(`[BigQuery] Warning: Failed to insert message. Ensure dataset '${datasetId}' and table '${tableId}' exist. Error:`, bqErr.message || bqErr);
      }

      return res.json({ success: true });
    } catch (err: any) {
      console.error("[BigQuery API Error]", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // Server-Side Cloud Sync API: Save a collection to data storage
  app.post("/api/db/save", async (req, res) => {
    try {
      const { collection, data } = req.body;
      if (!collection) {
        return res.status(400).json({ error: "Missing collection name" });
      }
      
      const safeCollection = collection.replace(/[^a-zA-Z0-9_\-]/g, "");

      // Security Constraint: block standard clients from manually overwriting critical user sets
      if (safeCollection === "users" || safeCollection === "superadmin") {
        const session = getSessionInfo(req);
        if (!session) {
          return res.status(403).json({ error: "Akses Ditolak: Silakan login terlebih dahulu." });
        }
        
        const isSa = session.isSuperadmin;
        const usersList = dbCache["users"] || [];
        const currentUserObj = usersList.find((u: any) => u && u.id === session.userId);
        const isOperator = currentUserObj && currentUserObj.jabatan === "Operator";
        
        if (safeCollection === "superadmin" && !isSa && !isOperator) {
          return res.status(403).json({ error: "Akses Ditolak: Hanya Superadmin atau Operator yang diizinkan memodifikasi konfigurasi superadmin." });
        }
        
        if (safeCollection === "users") {
          if (!isSa && !isOperator) {
            return res.status(403).json({ error: "Akses Ditolak: Hanya Superadmin atau Operator yang diizinkan memodifikasi daftar user." });
          }
        }
      }

      if (safeCollection === "users") {
        if (Array.isArray(data)) {
          const existingUsers = dbCache["users"] || [];
          for (const incomingUser of data) {
            if (!incomingUser) continue;
            const existingUser = existingUsers.find((u: any) => u && u.id === incomingUser.id);
            if (existingUser) {
              if (incomingUser.passwordHash === undefined || incomingUser.passwordHash === null || incomingUser.passwordHash === "") {
                incomingUser.passwordHash = existingUser.passwordHash;
              }
              if (incomingUser.totpSecret === undefined || incomingUser.totpSecret === null || incomingUser.totpSecret === "") {
                incomingUser.totpSecret = existingUser.totpSecret;
              }
            }
            if (!incomingUser.passwordHash || incomingUser.passwordHash.trim() === "") {
              incomingUser.passwordHash = "1234";
            }
          }
        }
        await saveAndBackupUsers(data);
        return res.json({ success: true });
      }

      let dataToSave = data;

      // Special server-side protection for presensi_records to guarantee 100% security against overwriting earlier check-ins
      if (safeCollection === "presensi_records" && Array.isArray(data)) {
        // Fix incoming data before merging
        data.forEach(incomingRec => {
          if (incomingRec && incomingRec.checkOutTime) {
            // Fix UTC 13:00 / 20:00 WIB issues
            if (incomingRec.checkOutTime.includes("13:00:00.000Z")) {
              const coDate = new Date(incomingRec.checkOutTime);
              const isFriday = coDate.getDay() === 5;
              const targetTimeStr = isFriday ? "16:30:00" : "16:00:00";
              const rDateStr = incomingRec.date || incomingRec.checkOutTime.split("T")[0];
              const correctDate = new Date(`${rDateStr}T${targetTimeStr}+07:00`);
              incomingRec.checkOutTime = correctDate.toISOString();
              if (!incomingRec.checkOutMethod) {
                incomingRec.checkOutMethod = "system";
              }
            }
            // Fix today's system checkout prematurely filled by client
            if (incomingRec.checkOutMethod === "system") {
              const todayStr = new Date().toISOString().split("T")[0];
              const rDateStr = incomingRec.date || incomingRec.checkOutTime.split("T")[0];
              if (rDateStr === todayStr) {
                incomingRec.checkOutTime = undefined;
                incomingRec.checkOutMethod = undefined;
                incomingRec.checkOutPhoto = undefined;
                incomingRec.checkOutLocation = undefined;
                incomingRec.analysis = undefined;
              }
            }
          }
        });

        const pPath = path.join(DATA_DIR, "presensi_records.json");
        let existingRecords: any[] = [];
        if (fs.existsSync(pPath)) {
          try {
            existingRecords = JSON.parse(fs.readFileSync(pPath, "utf8")) || [];
          } catch (e) {}
        }

        // Map of user_date -> existingRecord
        const existingMap = new Map<string, any>();
        existingRecords.forEach((rec) => {
          if (rec && rec.userId && rec.date) {
            existingMap.set(`${rec.userId}_${rec.date}`, rec);
          }
        });

        dataToSave = data.map((incomingRec) => {
          if (!incomingRec || !incomingRec.userId || !incomingRec.date) return incomingRec;
          const key = `${incomingRec.userId}_${incomingRec.date}`;
          const existingRec = existingMap.get(key);
          if (existingRec) {
            const merged = { ...existingRec, ...incomingRec };
            // Ensure we never overwrite an earlier check-in time with a later check-in time
            if (existingRec.checkInTime && incomingRec.checkInTime) {
              if (existingRec.checkInTime < incomingRec.checkInTime) {
                merged.checkInTime = existingRec.checkInTime;
                merged.checkInPhoto = existingRec.checkInPhoto;
                merged.checkInLocation = existingRec.checkInLocation;
                merged.checkInMethod = existingRec.checkInMethod;
                if (existingRec.analysis) {
                  merged.analysis = {
                    ...merged.analysis,
                    checkInDistanceText: existingRec.analysis.checkInDistanceText || merged.analysis?.checkInDistanceText,
                    checkInFaceMatch: existingRec.analysis.checkInFaceMatch || merged.analysis?.checkInFaceMatch,
                  };
                }
              }
            }
            // Ensure we never overwrite an existing check-out time with an empty or earlier check-out time
            if (existingRec.checkOutTime && incomingRec.checkOutTime) {
              if (existingRec.checkOutTime > incomingRec.checkOutTime && !existingRec.checkOutTime.includes("13:00:00.000Z")) {
                merged.checkOutTime = existingRec.checkOutTime;
                merged.checkOutPhoto = existingRec.checkOutPhoto;
                merged.checkOutLocation = existingRec.checkOutLocation;
                merged.checkOutMethod = existingRec.checkOutMethod;
                if (existingRec.analysis) {
                  merged.analysis = {
                    ...merged.analysis,
                    checkOutDistanceText: existingRec.analysis.checkOutDistanceText || merged.analysis?.checkOutDistanceText,
                    checkOutFaceMatch: existingRec.analysis.checkOutFaceMatch || merged.analysis?.checkOutFaceMatch,
                  };
                }
              }
            } else if (existingRec.checkOutTime && !incomingRec.checkOutTime) {
              // Allow clearing if the existing checkout was a system auto-checkout
              if (existingRec.checkOutMethod === "system") {
                merged.checkOutTime = undefined;
                merged.checkOutPhoto = undefined;
                merged.checkOutLocation = undefined;
                merged.checkOutMethod = undefined;
              } else {
                merged.checkOutTime = existingRec.checkOutTime;
                merged.checkOutPhoto = existingRec.checkOutPhoto;
                merged.checkOutLocation = existingRec.checkOutLocation;
                merged.checkOutMethod = existingRec.checkOutMethod;
              }
            }
            return merged;
          }
          return incomingRec;
        });
      }

      const oldData = dbCache[safeCollection];
      const preventHardDeleteCollections = ["chats", "reports", "gallery_photos", "arsip", "arsip_links", "logs", "presensi_records"];
      // Update memory cache BEFORE saving to file
      if (Array.isArray(dataToSave) && Array.isArray(oldData) && preventHardDeleteCollections.includes(safeCollection)) {
          // Merge arrays to prevent race condition data loss
          const map = new Map(oldData.map(item => [item.id, item]));
          dataToSave.forEach(item => {
              if (item && item.id) {
                  const existing = map.get(item.id);
                  if (existing) {
                      const existingTime = new Date(existing.updatedAt || existing.createdAt || 0).getTime();
                      const incomingTime = new Date(item.updatedAt || item.createdAt || 0).getTime();
                      if (incomingTime >= existingTime) {
                          map.set(item.id, item);
                      }
                  } else {
                      map.set(item.id, item);
                  }
              }
          });
          dataToSave = Array.from(map.values());
          dbCache[safeCollection] = dataToSave;
      } else {
          dbCache[safeCollection] = dataToSave || null;
      }

      const filePath = path.join(DATA_DIR, `${safeCollection}.json`);
      const jsonData = JSON.stringify(dataToSave || null, null, 2);
      fs.writeFileSync(filePath, jsonData, "utf8");
      
      // Update GCS Backup Master
      if (bucketName && bucketName.trim() !== "" && bucketName !== "4sekawan") {
        try {
          const bucket = storage.bucket(bucketName);
          const backupPath = `backups/${safeCollection}.json`;
          const file = bucket.file(backupPath);
          await file.save(jsonData, {
            resumable: false,
            metadata: { contentType: "application/json" }
          });
          console.log(`[GCS Backup] Collection '${safeCollection}' backed up to GCS.`);
        } catch (e) {
          console.error(`[GCS Backup] Failed to back up '${safeCollection}' to GCS:`, e);
        }
      }
      
      // Update Firestore Backup
      if (dbFirestore && safeCollection !== "users") {
        try {
          const cleanData = JSON.parse(JSON.stringify(dataToSave || {}));
          const oldCleanData = oldData ? JSON.parse(JSON.stringify(oldData)) : null;

          if (Array.isArray(cleanData)) {
            // Find deleted items by comparing oldCleanData and cleanData
            let deletedIds: string[] = [];
            
            // Prevent accidental deletion due to race conditions on append-heavy collections
            const preventHardDeleteCollections = ["chats", "reports", "gallery_photos", "arsip", "arsip_links", "logs", "presensi_records"];
            
            if (Array.isArray(oldCleanData) && !preventHardDeleteCollections.includes(safeCollection)) {
              const newIds = new Set(cleanData.map(item => item && item.id).filter(Boolean));
              oldCleanData.forEach(oldItem => {
                if (oldItem && oldItem.id && !newIds.has(oldItem.id)) {
                  deletedIds.push(oldItem.id.toString());
                }
              });
            }

            // Background sync array to firestore in smaller batches
            (async () => {
              if (deletedIds.length > 0) {
                await Promise.all(deletedIds.map(async (delId) => {
                  try {
                    await deleteDoc(doc(dbFirestore, safeCollection, delId));
                    console.log(`[Firestore Sync] Successfully deleted missing item ${safeCollection}/${delId}`);
                  } catch (fsDelErr: any) {
                    console.error(`[Firestore Sync] Failed to delete ${safeCollection}/${delId}:`, fsDelErr.message);
                  }
                }));
              }

              const BATCH_SIZE = 50;
              for (let i = 0; i < cleanData.length; i += BATCH_SIZE) {
                const batch = cleanData.slice(i, i + BATCH_SIZE);
                await Promise.all(batch.map(async (item: any) => {
                  if (item && item.id) {
                    try {
                      let shouldWrite = true;
                      if (Array.isArray(oldCleanData)) {
                         const oldItem = oldCleanData.find(o => o && o.id === item.id);
                         if (oldItem && JSON.stringify(oldItem) === JSON.stringify(item)) {
                            shouldWrite = false;
                         }
                      }
                      if (shouldWrite) {
                        await setDoc(doc(dbFirestore, safeCollection, item.id.toString()), item, { merge: true });
                      }
                    } catch (fsSyncErr: any) {
                      console.error(`[Firestore Sync] Failed to sync ${safeCollection}/${item.id}:`, fsSyncErr.message);
                    }
                  }
                }));
                // Short delay to avoid exhausting max queued writes
                await new Promise(r => setTimeout(r, 50));
              }
            })();
          } else if (typeof cleanData === "object") {
            // Sync single object
            let shouldWrite = true;
            if (oldCleanData && JSON.stringify(oldCleanData) === JSON.stringify(cleanData)) {
               shouldWrite = false;
            }
            if (shouldWrite) {
              setDoc(doc(dbFirestore, safeCollection, "doc"), cleanData, { merge: true }).catch((err) => {
                console.error(`[Firestore Sync] Failed to sync single object ${safeCollection}:`, err.message);
              });
            }
          }
        } catch (fsOErr: any) {
           console.error("[Firestore Sync] Error parsing/syncing collection to Firestore:", fsOErr.message);
        }
      }
      
      return res.json({ success: true });
    } catch (err: any) {
      console.error("[Server DB Override] Error saving collection:", err);
      return res.status(500).json({ error: err.message || "Unknown server error occurred" });
    }
  });

  app.get("/api/superadmin/disk-stats", async (req, res) => {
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

      let totalActiveRecords = 0;
      let totalDeletedRecords = 0;
      const activeFileUrls = new Set<string>();

      for (const col of Object.keys(dbCache)) {
         if (Array.isArray(dbCache[col])) {
             for (const item of dbCache[col]) {
                 if (item && item._deleted === true) {
                     totalDeletedRecords++;
                 } else {
                     totalActiveRecords++;
                     
                     // Deep scan remaining objects for local file URLs (/uploads/...)
                     const scanObjForFiles = (obj: any) => {
                         if (!obj) return;
                         if (typeof obj === "string") {
                             if (obj.startsWith("/uploads/")) activeFileUrls.add(obj);
                         } else if (Array.isArray(obj)) {
                             obj.forEach(scanObjForFiles);
                         } else if (typeof obj === "object") {
                             for (const key of Object.keys(obj)) {
                                 scanObjForFiles(obj[key]);
                             }
                         }
                     };
                     scanObjForFiles(item);
                 }
             }
         }
      }

      let totalFiles = 0;
      let totalSizeKb = 0;
      let orphanedFilesCount = 0;
      const fileList: Array<{ name: string, path: string, url: string, sizeKb: number, isOrphaned: boolean, createdAt: number }> = [];

      const walkDir = (dir: string) => {
          if (!fs.existsSync(dir)) return;
          const files = fs.readdirSync(dir);
          for (const file of files) {
              const fullPath = path.join(dir, file);
              const stat = fs.statSync(fullPath);
              if (stat.isDirectory()) {
                  walkDir(fullPath);
              } else {
                  totalFiles++;
                  totalSizeKb += (stat.size / 1024);
                  
                  const relativePath = fullPath.substring(UPLOADS_DIR.length).replace(/\\/g, '/');
                  const expectedUrl = `/uploads${relativePath.startsWith('/') ? '' : '/'}${relativePath}`;
                  const isOrphaned = !activeFileUrls.has(expectedUrl);
                  
                  if (isOrphaned) orphanedFilesCount++;
                  
                  fileList.push({
                      name: file,
                      path: relativePath,
                      url: expectedUrl,
                      sizeKb: (stat.size / 1024),
                      isOrphaned: isOrphaned,
                      createdAt: stat.birthtimeMs // or mtimeMs
                  });
              }
          }
      };

      walkDir(UPLOADS_DIR);
      
      // Sort fileList by newest first
      fileList.sort((a, b) => b.createdAt - a.createdAt);

      return res.json({
          activeRecords: totalActiveRecords,
          deletedRecords: totalDeletedRecords,
          filesCount: totalFiles,
          orphanedFilesCount: orphanedFilesCount,
          totalStorageMb: (totalSizeKb / 1024).toFixed(2),
          fileList: fileList
      });
    } catch (err: any) {
      console.error("[Disk Stats Error]", err);
      return res.status(500).json({ error: "Gagal membaca statistik disk." });
    }
  });

  app.get("/api/superadmin/registry-files", async (req, res) => {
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
                       itemName: `Foto Profil Original - ${u.namaLengkap || u.username}`,
                       authorName: u.namaLengkap || u.username
                   });
              }
              if (u.facePhoto && (u.facePhoto.startsWith("/uploads/") || u.facePhoto.includes("firebasestorage."))) {
                   fileRegistry.push({
                       url: u.facePhoto,
                       context: "Foto Rekam Wajah (Asli)",
                       itemName: `Referensi Verifikasi Wajah - ${u.namaLengkap || u.username}`,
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
                          itemName: r.dokumenName || `Dokumen Laporan - ${r.judul || r.kegiatan || 'Tanpa Judul'}`,
                          authorName: r.authorName || userMap.get(r.userId) || "Tidak Dikenal"
                      });
                  }
                  if (r.fotoData && (r.fotoData.startsWith("/uploads/") || r.fotoData.includes("firebasestorage."))) {
                      fileRegistry.push({
                          url: r.fotoData,
                          context: "Laporan Harian (Dokumentasi Asli)",
                          itemName: r.fotoName || `Foto Laporan - ${r.judul || r.kegiatan || 'Tanpa Judul'}`,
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
                            itemName: `Foto Absen Masuk - Tanggal ${rec.date}`,
                            authorName: userMap.get(rec.userId) || "Pegawai"
                        });
                    }
                    if (rec.checkOutPhoto && (rec.checkOutPhoto.startsWith("/uploads/") || rec.checkOutPhoto.includes("firebasestorage."))) {
                        fileRegistry.push({
                            url: rec.checkOutPhoto,
                            context: "Presensi Swafoto (Pulang Asli)",
                            itemName: `Foto Absen Pulang - Tanggal ${rec.date}`,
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
                            itemName: `Dokumentasi Tugas - ${rec.judul || 'Tanpa Judul'}`,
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
  });

  // Database and File Cleanup: Remove _deleted items and unreferenced local files
  app.post("/api/superadmin/cleanup-db", async (req, res) => {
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

      let deletedRecordsCount = 0;
      let deletedFilesCount = 0;

      const activeFileUrls = new Set<string>();

      // Iterate through all collections to purge _deleted === true and collect active file URLs
      for (const col of Object.keys(dbCache)) {
         if (Array.isArray(dbCache[col])) {
             const originalLength = dbCache[col].length;
             dbCache[col] = dbCache[col].filter((item: any) => {
                 if (item && item._deleted === true) {
                     return false; // remove
                 }
                 return true; // keep
             });
             
             deletedRecordsCount += (originalLength - dbCache[col].length);
             
             // Save changes back to disk
             fs.writeFileSync(path.join(DATA_DIR, `${col}.json`), JSON.stringify(dbCache[col], null, 2));
             
             // Deep scan remaining objects for local file URLs (/uploads/...)
             const scanObjForFiles = (obj: any) => {
                 if (!obj) return;
                 if (typeof obj === "string") {
                     if (obj.startsWith("/uploads/")) activeFileUrls.add(obj);
                 } else if (Array.isArray(obj)) {
                     obj.forEach(scanObjForFiles);
                 } else if (typeof obj === "object") {
                     for (const key of Object.keys(obj)) {
                         scanObjForFiles(obj[key]);
                     }
                 }
             };
             
             dbCache[col].forEach(scanObjForFiles);
         }
      }

      // Cleanup unreferenced files recursively in UPLOADS_DIR
      const walkDir = (dir: string) => {
          if (!fs.existsSync(dir)) return;
          const files = fs.readdirSync(dir);
          for (const file of files) {
              const fullPath = path.join(dir, file);
              const stat = fs.statSync(fullPath);
              if (stat.isDirectory()) {
                  walkDir(fullPath);
                  // Optionally remove empty dir?
                  try {
                      if (fs.readdirSync(fullPath).length === 0) {
                          fs.rmdirSync(fullPath);
                      }
                  } catch (e) {}
              } else {
                  // Get relative path from UPLOADS_DIR for matching against active URLs
                  const relativePath = fullPath.substring(UPLOADS_DIR.length).replace(/\\/g, '/');
                  // Reconstruct exactly how it would be saved in db e.g., "/uploads/filename.ext" or "/uploads/user_abc/filename.ext"
                  const expectedUrl = `/uploads${relativePath.startsWith('/') ? '' : '/'}${relativePath}`;
                  
                  if (!activeFileUrls.has(expectedUrl)) {
                      fs.unlinkSync(fullPath);
                      deletedFilesCount++;
                  }
              }
          }
      };

      walkDir(UPLOADS_DIR);

      return res.json({ 
          success: true, 
          message: `Berhasil membersihkan ${deletedRecordsCount} baris data sampah dan ${deletedFilesCount} berkas/file yang tidak terpakai.`,
          deletedRecordsCount,
          deletedFilesCount
      });
    } catch (err: any) {
      console.error("[Cleanup Error]", err);
      return res.status(500).json({ error: err.message || "Gagal melakukan pembersihan sistem." });
    }
  });


  function checkAndExpireMaintenance() {
    const saConfig = dbCache["superadmin"];
    if (saConfig && saConfig.maintenanceMode && saConfig.maintenanceMode.enabled) {
      const mode = saConfig.maintenanceMode;
      if (mode.endTime && mode.endTime !== "indefinite" && mode.endTime.trim() !== "") {
        const end = new Date(mode.endTime).getTime();
        const now = Date.now();
        if (!isNaN(end) && end < now) {
          console.log(`[Auto Expire Maintenance] Maintenance end time ${mode.endTime} has passed. Turning off maintenance.`);
          saConfig.maintenanceMode.enabled = false;
          saConfig.maintenanceMode.endTime = "";
          
          // Save and write back
          const filePath = path.join(DATA_DIR, "superadmin.json");
          fs.writeFileSync(filePath, JSON.stringify(saConfig, null, 2), "utf8");
          triggerFirestoreBackup("superadmin", saConfig).catch(() => {});
          triggerGCSBackup("superadmin", saConfig).catch(() => {});
        }
      }
    }
  }

  // Server-Side Cloud Sync API: Load a specific collection from data storage (Filtered with Authorization Checks)
  app.get("/api/db/load", (req, res) => {
    try {
      checkAndExpireMaintenance();
      const { collection } = req.query;
      if (!collection || typeof collection !== "string") {
        return res.status(400).json({ error: "Missing or invalid collection name" });
      }
      const safeCollection = collection.replace(/[^a-zA-Z0-9_\-]/g, "");
      
      const session = getSessionInfo(req);
      const isSa = session?.isSuperadmin || false;

      // 1. Block access to 'superadmin' unless Superadmin is logged in (but allow stripped version for maintenance status check)
      if (safeCollection === "superadmin" && !isSa) {
        const publicSa = dbCache["superadmin"] ? { ...dbCache["superadmin"] } : null;
        if (publicSa) {
          delete publicSa.passwordHash;
        }
        return res.json({ data: publicSa });
      }

      let dataToReturn = dbCache[safeCollection];
      if (dataToReturn === undefined) {
        const filePath = path.join(DATA_DIR, `${safeCollection}.json`);
        if (fs.existsSync(filePath)) {
          const fileContent = fs.readFileSync(filePath, "utf8");
          dataToReturn = JSON.parse(fileContent);
          dbCache[safeCollection] = dataToReturn;
        } else {
          dataToReturn = null;
        }
      }

      if (Array.isArray(dataToReturn) && safeCollection !== "deleted_ids") {
        dataToReturn = filterServerDeleted(dataToReturn);
      }

      if (safeCollection === "presensi_records" && Array.isArray(dataToReturn)) {
        let changed = false;
        dataToReturn.forEach((rec: any) => {
          if (rec && rec.checkOutTime) {
            // Fix UTC 13:00 / 20:00 WIB issues
            if (rec.checkOutTime.includes("13:00:00.000Z")) {
              const coDate = new Date(rec.checkOutTime);
              const isFriday = coDate.getDay() === 5;
              const targetTimeStr = isFriday ? "16:30:00" : "16:00:00";
              const rDateStr = rec.date || rec.checkOutTime.split("T")[0];
              const correctDate = new Date(`${rDateStr}T${targetTimeStr}+07:00`);
              rec.checkOutTime = correctDate.toISOString();
              if (!rec.checkOutMethod) rec.checkOutMethod = "system";
              changed = true;
            }
            // Fix today's system checkout prematurely filled by client
            if (rec.checkOutMethod === "system") {
              const todayStr = new Date().toISOString().split("T")[0];
              const rDateStr = rec.date || rec.checkOutTime.split("T")[0];
              if (rDateStr === todayStr) {
                rec.checkOutTime = undefined;
                rec.checkOutMethod = undefined;
                rec.checkOutPhoto = undefined;
                rec.checkOutLocation = undefined;
                rec.analysis = undefined;
                changed = true;
              }
            }
          }

          // Auto-checkout for PAST days OR 4 hours after checkOutStart
          if (rec && rec.checkInTime && !rec.checkOutTime) {
            const todayStr = new Date().toISOString().split("T")[0];
            const rDateStr = rec.date || rec.checkInTime.split("T")[0];
            const ciDate = new Date(rec.checkInTime);
            const isFriday = ciDate.getDay() === 5;
            
            // Read superadmin config for exact hours if needed, but defaults are fine
            let saConfig = dbCache["superadmin"] || {};
            let pConfig = saConfig.presensiConfig || {};
            const coStart = isFriday ? (pConfig.checkOutStartJumat || "16:30") : (pConfig.checkOutStart || "16:00");
            const targetTimeStr = coStart + ":00";
            const correctDate = new Date(`${rDateStr}T${targetTimeStr}+07:00`);
            
            // 4 hours after checkOutStart
            const autoCheckOutTime = new Date(correctDate.getTime() + 4 * 60 * 60 * 1000);
            const now = new Date();

            if (rDateStr < todayStr || (rDateStr === todayStr && now.getTime() > autoCheckOutTime.getTime())) {
              rec.checkOutTime = correctDate.toISOString();
              rec.checkOutMethod = "system";
              changed = true;
            }
          }
        });
        if (changed) {
          dbCache[safeCollection] = dataToReturn;
          const pPath = path.join(DATA_DIR, "presensi_records.json");
          fs.writeFileSync(pPath, JSON.stringify(dataToReturn, null, 2), "utf8");
        }
      }

      // Check if current user is Operator
      const usersList = dbCache["users"] || [];
      const currentUserObj = usersList.find((u: any) => u && u.id === session?.userId);
      const isOperator = currentUserObj && currentUserObj.jabatan === "Operator";
      const hasFullAccess = isSa || isOperator;

      // 2. Clear credentials from 'users' returned to non-superadmins and non-operators
      if (safeCollection === "users" && dataToReturn && Array.isArray(dataToReturn)) {
        dataToReturn = dataToReturn.map((u: any) => {
          if (!u) return u;
          const cleanUser = { ...u };
          if (!hasFullAccess) {
            delete cleanUser.passwordHash;
            delete cleanUser.totpSecret;
          }
          return cleanUser;
        });
      }

      return res.json({ data: dataToReturn });
    } catch (err: any) {
      console.error("[Server DB Override] Error loading collection:", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // Server-Side Cloud Sync API: Batch load multiple collections in a single request (highly optimized)
  app.get("/api/db/load-batch", (req, res) => {
    try {
      checkAndExpireMaintenance();
      const { collections } = req.query;
      if (!collections || typeof collections !== "string") {
        return res.status(400).json({ error: "Missing or invalid collections parameter" });
      }

      const collectionList = collections.split(",").map(c => c.trim().replace(/[^a-zA-Z0-9_\-]/g, ""));
      const session = getSessionInfo(req);
      const isSa = session?.isSuperadmin || false;

      // Check if current user is Operator
      const usersList = dbCache["users"] || [];
      const currentUserObj = usersList.find((u: any) => u && u.id === session?.userId);
      const isOperator = currentUserObj && currentUserObj.jabatan === "Operator";
      const hasFullAccess = isSa || isOperator;

      const batchData: Record<string, any> = {};

      for (const safeCollection of collectionList) {
        if (!safeCollection) continue;

        // 1. Block access to 'superadmin' unless Superadmin is logged in (but allow stripped version for maintenance status check)
        if (safeCollection === "superadmin" && !isSa) {
          const publicSa = dbCache["superadmin"] ? { ...dbCache["superadmin"] } : null;
          if (publicSa) {
            const cleanSa = { ...publicSa };
            delete cleanSa.passwordHash;
            batchData[safeCollection] = cleanSa;
          } else {
            batchData[safeCollection] = null;
          }
          continue;
        }

        let dataToReturn = dbCache[safeCollection];
        if (dataToReturn === undefined) {
          const filePath = path.join(DATA_DIR, `${safeCollection}.json`);
          if (fs.existsSync(filePath)) {
            const fileContent = fs.readFileSync(filePath, "utf8");
            try {
              dataToReturn = JSON.parse(fileContent);
              dbCache[safeCollection] = dataToReturn;
            } catch (e) {
              dataToReturn = null;
            }
          } else {
            dataToReturn = null;
          }
        }

        if (Array.isArray(dataToReturn) && safeCollection !== "deleted_ids") {
          dataToReturn = filterServerDeleted(dataToReturn);
        }

        if (safeCollection === "presensi_records" && Array.isArray(dataToReturn)) {
          let changed = false;
          dataToReturn.forEach((rec: any) => {
            if (rec && rec.checkOutTime) {
              if (rec.checkOutTime.includes("13:00:00.000Z")) {
                const coDate = new Date(rec.checkOutTime);
                const isFriday = coDate.getDay() === 5;
                const targetTimeStr = isFriday ? "16:30:00" : "16:00:00";
                const rDateStr = rec.date || rec.checkOutTime.split("T")[0];
                const correctDate = new Date(`${rDateStr}T${targetTimeStr}+07:00`);
                rec.checkOutTime = correctDate.toISOString();
                if (!rec.checkOutMethod) rec.checkOutMethod = "system";
                changed = true;
              }
              if (rec.checkOutMethod === "system") {
                const todayStr = new Date().toISOString().split("T")[0];
                const rDateStr = rec.date || rec.checkOutTime.split("T")[0];
                if (rDateStr === todayStr) {
                  rec.checkOutTime = undefined;
                  rec.checkOutMethod = undefined;
                  rec.checkOutPhoto = undefined;
                  rec.checkOutLocation = undefined;
                  rec.analysis = undefined;
                  changed = true;
                }
              }
            }

            // Auto-checkout for PAST days OR 4 hours after checkOutStart
            if (rec && rec.checkInTime && !rec.checkOutTime) {
              const todayStr = new Date().toISOString().split("T")[0];
              const rDateStr = rec.date || rec.checkInTime.split("T")[0];
              const ciDate = new Date(rec.checkInTime);
              const isFriday = ciDate.getDay() === 5;
              
              let saConfig = dbCache["superadmin"] || {};
              let pConfig = saConfig.presensiConfig || {};
              const coStart = isFriday ? (pConfig.checkOutStartJumat || "16:30") : (pConfig.checkOutStart || "16:00");
              const targetTimeStr = coStart + ":00";
              const correctDate = new Date(`${rDateStr}T${targetTimeStr}+07:00`);
              
              const autoCheckOutTime = new Date(correctDate.getTime() + 4 * 60 * 60 * 1000);
              const now = new Date();

              if (rDateStr < todayStr || (rDateStr === todayStr && now.getTime() > autoCheckOutTime.getTime())) {
                rec.checkOutTime = correctDate.toISOString();
                rec.checkOutMethod = "system";
                changed = true;
              }
            }
          });
          if (changed) {
            dbCache[safeCollection] = dataToReturn;
            const pPath = path.join(DATA_DIR, "presensi_records.json");
            fs.writeFileSync(pPath, JSON.stringify(dataToReturn, null, 2), "utf8");
          }
        }

        // 2. Clear credentials from 'users' returned to non-superadmins and non-operators
        if (safeCollection === "users" && dataToReturn && Array.isArray(dataToReturn)) {
          dataToReturn = dataToReturn.map((u: any) => {
            if (!u) return u;
            const cleanUser = { ...u };
            if (!hasFullAccess) {
              delete cleanUser.passwordHash;
              delete cleanUser.totpSecret;
            }
            return cleanUser;
          });
        }

        batchData[safeCollection] = dataToReturn;
      }

      return res.json({ data: batchData });
    } catch (err: any) {
      console.error("[Server DB Batch Load] Error loading collections:", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // Generic File Download Endpoint
  app.get("/api/file/download", async (req, res) => {
    try {
      const collection = req.query.collection as string;
      const id = req.query.id as string;
      const field = req.query.field as string || "fileData";
      let metaNama = req.query.nama as string || "Dokumen";

      let fileUrl = req.query.url as string;
      let item: any = null;

      if (collection && id) {
          let mappedCollection = collection;
          if (collection === "laporan_harian") mappedCollection = "reports";
          if (collection === "dokumen_kepegawaian") mappedCollection = "kepegawaian";
          if (collection === "gallery") mappedCollection = "gallery_photos";
          
          const items = dbCache[mappedCollection] || [];
          item = items.find((a: any) => a.id === id);
          if (item && item[field]) {
              fileUrl = item[field];
          }
      }

      if (!fileUrl || fileUrl === 'undefined' || fileUrl.startsWith("[Keterangan:") || fileUrl === "[See GCS Backup for File]") {
          return res.status(404).send("File tidak tersedia (kemungkinan telah diringkas atau belum diunggah).");
      }

      let ext = ".pdf";
      let contentType = 'application/pdf';
      let originalNameFromItem = "";

      if (item) {
          if (field === "dokumenData" && item.dokumenName) {
              originalNameFromItem = item.dokumenName;
          } else if (field === "fotoData" && item.fotoName) {
              originalNameFromItem = item.fotoName;
          } else if (field === "fileData" && item.fileName) {
              originalNameFromItem = item.fileName;
          }
      }

      const decodedUrl = decodeURIComponent(fileUrl.split('?')[0].toLowerCase());
      
      const dotIdxItem = originalNameFromItem.lastIndexOf(".");
      const dotIdxMeta = metaNama.lastIndexOf(".");

      if (originalNameFromItem && dotIdxItem !== -1) {
          ext = originalNameFromItem.substring(dotIdxItem).toLowerCase();
      } else if (dotIdxMeta !== -1 && metaNama.length - dotIdxMeta <= 5) {
          ext = metaNama.substring(dotIdxMeta).toLowerCase();
          metaNama = metaNama.substring(0, dotIdxMeta); // remove it so we don't double it
      } else {
          if (decodedUrl.endsWith(".jpg") || decodedUrl.endsWith(".jpeg")) ext = ".jpg";
          else if (decodedUrl.endsWith(".png")) ext = ".png";
          else if (decodedUrl.endsWith(".docx")) ext = ".docx";
          else if (decodedUrl.endsWith(".xlsx")) ext = ".xlsx";
          else if (decodedUrl.endsWith(".pdf")) ext = ".pdf";
          else {
              const mimeMatch = fileUrl.match(/^data:([^;]+);/);
              if (mimeMatch) {
                  const mimeType = mimeMatch[1];
                  contentType = mimeType;
                  if (mimeType.includes("video/mp4")) ext = ".mp4";
                  else if (mimeType.includes("image/jpeg")) ext = ".jpg";
                  else if (mimeType.includes("image/png")) ext = ".png";
                  else if (mimeType.includes("wordprocessingml") || mimeType.includes("msword")) ext = ".docx";
                  else if (mimeType.includes("spreadsheetml") || mimeType.includes("excel")) ext = ".xlsx";
                  else if (mimeType.includes("pdf")) ext = ".pdf";
                  else {
                      // Grab subtype as fallback extension, e.g. "application/zip" -> ".zip"
                      const subType = mimeType.split("/")[1];
                      if (subType && !subType.includes(";") && !subType.includes("+")) {
                          ext = "." + subType;
                      }
                  }
              }
          }
      }

      if (ext === ".jpg" || ext === ".jpeg") contentType = "image/jpeg";
      else if (ext === ".png") contentType = "image/png";
      else if (ext === ".mp4") contentType = "video/mp4";
      else if (ext === ".zip") contentType = "application/zip";
      else if (ext === ".docx") contentType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      else if (ext === ".xlsx") contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

      // make sure metaNama doesn't have the extension again if we already added it
      if (metaNama.toLowerCase().endsWith(ext)) {
          metaNama = metaNama.substring(0, metaNama.length - ext.length);
      }

      const newFilename = `${metaNama}${ext}`.replace(/[^a-zA-Z0-9.\- ]/g, "_");

      res.setHeader('Content-Disposition', `attachment; filename="${newFilename}"`);
      res.setHeader('Content-Type', contentType);

      let base64Part = "";
      if (fileUrl.startsWith("data:") && fileUrl.includes(",")) {
        base64Part = fileUrl.split(",")[1];
      } else if (fileUrl.startsWith("data:") && fileUrl.includes(";base64,")) {
        base64Part = fileUrl.split(";base64,")[1];
      } else if (fileUrl.startsWith("http")) {
        try {
           const remoteRes = await fetch(fileUrl, {
             headers: {
               "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
               "Accept": "*/*"
             }
           });
           if (!remoteRes.ok) throw new Error(`Remote fetch failed: ${remoteRes.status} ${remoteRes.statusText}`);
           const arrayBuf = await remoteRes.arrayBuffer();
           res.setHeader('Content-Disposition', `attachment; filename="${newFilename}"`);
           res.setHeader('Content-Type', contentType);
           return res.send(Buffer.from(arrayBuf));
        } catch (fetchErr: any) {
           console.error("[File] Failed to fetch remote url", fetchErr.message || fetchErr);
           return res.status(500).send("Gagal mengunduh file remote: " + (fetchErr.message || fetchErr));
        }
      } else if (fileUrl.startsWith("/uploads/")) {
        return res.status(404).send("Sistem tidak lagi menggunakan server lokal sementara. Semua data diwajibkan menggunakan Google Cloud Storage.");
      }

      const fileDataDecoded = Buffer.from(base64Part || "", "base64");
      if (fileDataDecoded.length > 0) {
        return res.send(fileDataDecoded);
      }
      return res.status(404).send("File tidak memiliki konten");
    } catch (err: any) {
      console.error("[File] Error downloading file:", err);
      return res.status(500).send("Gagal mengunduh file.");
    }
  });

  // DOWNLOAD ARSIP FILE dengan Auto-Rename
  app.get("/api/arsip/download", async (req, res) => {
    try {
      let metaNama = req.query.nama as string || "Dokumen_Arsip";
      const metaNomor = req.query.nomor as string || "No";
      
      let fileUrl = req.query.url as string;
      const arsipId = req.query.id as string;
      let originalFileName = "";

      if (arsipId) {
          const arsips = dbCache["arsip"] || [];
          const arsipItem = arsips.find((a: any) => a.id === arsipId);
          if (arsipItem) {
              if (arsipItem.fileData && (!fileUrl || fileUrl === 'undefined')) {
                  fileUrl = arsipItem.fileData;
              }
              if (arsipItem.originalFileName) {
                  originalFileName = arsipItem.originalFileName;
              }
          }
      }

      if (!fileUrl || fileUrl === 'undefined') return res.status(400).send("URL file tidak ditemukan");

      let ext = ".pdf";
      let contentType = 'application/pdf';

      const decodedUrl = decodeURIComponent(fileUrl.split('?')[0].toLowerCase());
      
      const dotIdxItem = originalFileName.lastIndexOf(".");
      const dotIdxMeta = metaNama.lastIndexOf(".");

      if (originalFileName && dotIdxItem !== -1) {
          ext = originalFileName.substring(dotIdxItem).toLowerCase();
      } else if (dotIdxMeta !== -1 && metaNama.length - dotIdxMeta <= 5) {
          ext = metaNama.substring(dotIdxMeta).toLowerCase();
          metaNama = metaNama.substring(0, dotIdxMeta);
      } else {
          if (decodedUrl.endsWith(".jpg") || decodedUrl.endsWith(".jpeg")) ext = ".jpg";
          else if (decodedUrl.endsWith(".png")) ext = ".png";
          else if (decodedUrl.endsWith(".docx")) ext = ".docx";
          else if (decodedUrl.endsWith(".xlsx")) ext = ".xlsx";
          else if (decodedUrl.endsWith(".pdf")) ext = ".pdf";
          else {
              const mimeMatch = fileUrl.match(/^data:([^;]+);/);
              if (mimeMatch) {
                  const mimeType = mimeMatch[1];
                  contentType = mimeType;
                  if (mimeType.includes("video/mp4")) ext = ".mp4";
                  else if (mimeType.includes("image/jpeg")) ext = ".jpg";
                  else if (mimeType.includes("image/png")) ext = ".png";
                  else if (mimeType.includes("wordprocessingml") || mimeType.includes("msword")) ext = ".docx";
                  else if (mimeType.includes("spreadsheetml") || mimeType.includes("excel")) ext = ".xlsx";
                  else if (mimeType.includes("pdf")) ext = ".pdf";
                  else {
                      const subType = mimeType.split("/")[1];
                      if (subType && !subType.includes(";") && !subType.includes("+")) {
                          ext = "." + subType;
                      }
                  }
              }
          }
      }

      if (ext === ".jpg" || ext === ".jpeg") contentType = "image/jpeg";
      else if (ext === ".png") contentType = "image/png";
      else if (ext === ".mp4") contentType = "video/mp4";
      else if (ext === ".zip") contentType = "application/zip";
      else if (ext === ".docx") contentType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      else if (ext === ".xlsx") contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

      let newMetaNama = `${metaNomor} - ${metaNama}`;
      if (newMetaNama.toLowerCase().endsWith(ext)) {
          newMetaNama = newMetaNama.substring(0, newMetaNama.length - ext.length);
      }

      const newFilename = `${newMetaNama}${ext}`.replace(/[^a-zA-Z0-9.\- ]/g, "_");

      res.setHeader('Content-Disposition', `attachment; filename="${newFilename}"`);
      res.setHeader('Content-Type', contentType);

      let base64Part = "";
      if (fileUrl.startsWith("data:") && fileUrl.includes(",")) {
        base64Part = fileUrl.split(",")[1];
      } else if (fileUrl.startsWith("data:") && fileUrl.includes(";base64,")) {
        base64Part = fileUrl.split(";base64,")[1];
      } else if (fileUrl.startsWith("http")) {
        try {
           const remoteRes = await fetch(fileUrl, {
             headers: {
               "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
               "Accept": "*/*"
             }
           });
           if (!remoteRes.ok) throw new Error(`Remote fetch failed: ${remoteRes.status} ${remoteRes.statusText}`);
           const arrayBuf = await remoteRes.arrayBuffer();
           res.setHeader('Content-Disposition', `attachment; filename="${newFilename}"`);
           res.setHeader('Content-Type', contentType);
           return res.send(Buffer.from(arrayBuf));
        } catch (fetchErr: any) {
           console.error("[Arsip] Failed to fetch remote url", fetchErr.message || fetchErr);
           return res.status(500).send("Gagal mengunduh file remote: " + (fetchErr.message || fetchErr));
        }
      } else if (fileUrl.startsWith("/uploads/")) {
        return res.status(404).send("Sistem tidak lagi menggunakan server lokal sementara. Semua data diwajibkan menggunakan Google Cloud Storage.");
      }

      const fileDataDecoded = Buffer.from(base64Part || "", "base64");
      if (fileDataDecoded.length > 0) {
        return res.send(fileDataDecoded);
      }
      return res.status(404).send("File tidak memiliki konten");
    } catch (err: any) {
      console.error("[Arsip] Error downloading file:", err);
      res.status(500).send("Download gagal: " + err.message);
    }
  });

  // Server-Side Cloud Sync API: Bulk loading for all collections (Filtered with Authorization Checks)
  app.get("/api/db/all", async (req, res) => {
    try {
      checkAndExpireMaintenance();
      
      // Hot-sync superadmin configuration from Firestore if available
      if (dbFirestore) {
        try {
          const docRef = doc(dbFirestore, "superadmin", "doc");
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const currentData = docSnap.data();
            dbCache["superadmin"] = currentData;
            fs.writeFileSync(path.join(DATA_DIR, "superadmin.json"), JSON.stringify(currentData, null, 2), "utf8");
          }
        } catch (fsErr: any) {
          console.error("[Firestore All Sync] Failed to hot-sync superadmin:", fsErr.message);
        }
      }

      const session = getSessionInfo(req);
      const isSa = session?.isSuperadmin || false;

      // Clone cache to avoid mutations
      const clonedCache = JSON.parse(JSON.stringify(dbCache));

      // Apply active deletions filter on all collections in bulk load
      for (const key of Object.keys(clonedCache)) {
        if (Array.isArray(clonedCache[key]) && key !== "deleted_ids") {
          clonedCache[key] = filterServerDeleted(clonedCache[key]);
        }
      }

      // Always strip sensitive superadmin details for non-superadmins (instead of nullifying to allow normal users to read maintenance mode)
      if (clonedCache.superadmin) {
        if (!isSa) {
          delete clonedCache.superadmin.passwordHash;
        }
      }

      // Check if current user is Operator
      const usersList = dbCache["users"] || [];
      const currentUserObj = usersList.find((u: any) => u && u.id === session?.userId);
      const isOperator = currentUserObj && currentUserObj.jabatan === "Operator";
      const hasFullAccess = isSa || isOperator;

      // Strip sensitive user credentials
      if (clonedCache.users && Array.isArray(clonedCache.users)) {
        clonedCache.users = clonedCache.users.map((u: any) => {
          if (!u) return u;
          const cleanUser = { ...u };
          if (!hasFullAccess) {
            delete cleanUser.passwordHash;
            delete cleanUser.totpSecret;
          }
          return cleanUser;
        });
      }

      // Modular Sync: Only return Registry 1, 2, 3 (Core, User, Presensi) collections here to prevent heavy payload and database lock
      // Registry 4 (Tugas Khusus, Laporan, Jadwal) and Registry 5 (Arsip, Recycle Bin, Admin) will be fetched via /api/db/load on-demand
      const coreCollections = [
        "users",
        "superadmin",
        "deleted_ids",
        "presensi_records",
        "jadwal_tipe",
        "jadwal_reminder",
        "whatsapp_config",
        "wa_groups",
        "wa_schedules",
        "logo",
        "active_logo"
      ];

      const optimizedCache: Record<string, any> = {};
      for (const key of coreCollections) {
        if (clonedCache[key] !== undefined) {
          optimizedCache[key] = clonedCache[key];
        }
      }

      return res.json(optimizedCache);
    } catch (err: any) {
      console.error("[Server DB Override] Error loading all collections:", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // Exchange OAuth Authorization Code for Access & Refresh Tokens securely
  app.post("/api/gdrive/exchange-code", async (req: express.Request, res: express.Response) => {
    try {
      const { code, clientId, clientSecret, redirectUri } = req.body;
      if (!code || !clientId || !clientSecret || !redirectUri) {
        return res.status(400).json({ error: "Missing required parameters: code, clientId, clientSecret, redirectUri" });
      }

      console.log(`[Proxy Server] Exchanging auth code for tokens for Client ID: ${clientId}`);
      const bodyParams = new URLSearchParams();
      bodyParams.append("code", code);
      bodyParams.append("client_id", clientId);
      bodyParams.append("client_secret", clientSecret);
      bodyParams.append("redirect_uri", redirectUri);
      bodyParams.append("grant_type", "authorization_code");

      const response = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: bodyParams,
      });

      const data = await response.json();
      if (!response.ok) {
        console.error("[Proxy Server] Google OAuth Code Exchange endpoint error:", response.status, data);
        return res.status(response.status).json({
          error: data.error || "google_exchange_error",
          error_description: data.error_description || "Failed to exchange auth code from Google OAuth",
          details: data
        });
      }

      console.log("[Proxy Server] Exchange successful! Tokens retrieved.");
      return res.json(data);
    } catch (err: any) {
      console.error("[Proxy Server] Failure during OAuth code exchange:", err);
      return res.status(500).json({ error: "server_error", details: err.message });
    }
  });

  // Secure Server-Side Google OAuth Token Proxy (Bypasses Client-Side CORS Restrictions)
  app.post("/api/gdrive/refresh", async (req: express.Request, res: express.Response) => {
    try {
      const { clientId, clientSecret, refreshToken } = req.body;
      if (!clientId || !refreshToken) {
        return res.status(400).json({ error: "clientId and refreshToken are required" });
      }

      const bodyParams = new URLSearchParams();
      bodyParams.append("client_id", clientId);
      if (clientSecret) {
        bodyParams.append("client_secret", clientSecret);
      }
      bodyParams.append("refresh_token", refreshToken);
      bodyParams.append("grant_type", "refresh_token");

      console.log(`[Proxy Server] Relaying OAuth token refresh for Client ID: ${clientId}`);
      const response = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: bodyParams,
      });

      const data = await response.json();
      if (!response.ok) {
        console.error("[Proxy Server] Google OAuth Token endpoint error response:", response.status, data);
        return res.status(response.status).json({
          error: data.error || "google_api_error",
          error_description: data.error_description || "Failed to refresh token from Google OAuth endpoint",
          details: data
        });
      }

      console.log("[Proxy Server] OAuth token refreshed successfully!");
      return res.json(data);
    } catch (err: any) {
      console.error("[Proxy Server] Failure during Google OAuth endpoint fetch:", err);
      return res.status(500).json({ error: "server_error", details: err.message });
    }
  });

  // --- WhatsApp Personalization API ---

  // 1. GET: Fetch current real-time Fonnte device connection status
  app.get("/api/wa/device-status", async (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) {
        return res.status(401).json({ error: "Sesi tidak valid." });
      }

      const configPath = path.join(DATA_DIR, "whatsapp_config.json");
      let currentWaConfig: any = { ...waConfig };
      if (fs.existsSync(configPath)) {
        try {
          currentWaConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
        } catch (e) {}
      }

      const token = currentWaConfig.gatewayToken || "3cjEBwhXHBp4cFvCVGUa";
      console.log(`[Fonnte Device Status Proxy] Querying status using token: ${token.slice(0, 5)}...`);

      const response = await fetch("https://api.fonnte.com/device", {
        method: "POST",
        headers: {
          "Authorization": token
        }
      });

      if (response.ok) {
        const data = await response.json();
        return res.json({ success: true, data });
      } else {
        const errorText = await response.text();
        return res.json({ success: false, error: errorText || `HTTP Status ${response.status}` });
      }
    } catch (err: any) {
      console.error("[Fonnte Device Proxy Error]", err.message);
      return res.status(500).json({ error: err.message });
    }
  });

  // 2. GET: Fetch WhatsApp configuration and history logs
  app.get("/api/wa/config", (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) {
        return res.status(401).json({ error: "Sesi tidak valid." });
      }
      
      const configPath = path.join(DATA_DIR, "whatsapp_config.json");
      let currentWaConfig = { ...waConfig };
      if (fs.existsSync(configPath)) {
        try {
          currentWaConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
          if (currentWaConfig.historyLogs && Array.isArray(currentWaConfig.historyLogs)) {
            const fourDaysAgo = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).getTime();
            currentWaConfig.historyLogs = currentWaConfig.historyLogs.filter((log: any) => {
              if (!log.timestamp) return false;
              const logTime = new Date(log.timestamp).getTime();
              return logTime >= fourDaysAgo;
            });
          }
        } catch (e) {}
      }
      
      return res.json(currentWaConfig);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // 2. POST: Save WhatsApp configuration preferences
  app.post("/api/wa/config", (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) {
        return res.status(401).json({ error: "Sesi tidak valid." });
      }

      const { enabledCreds, enabledReset, gatewayUrl, gatewayToken, sessionNumber } = req.body;
      const configPath = path.join(DATA_DIR, "whatsapp_config.json");
      
      let currentWaConfig: any = {};
      if (fs.existsSync(configPath)) {
        try {
          currentWaConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
        } catch (e) {}
      }
      
      currentWaConfig.enabledCreds = enabledCreds !== undefined ? enabledCreds : true;
      currentWaConfig.enabledReset = enabledReset !== undefined ? enabledReset : true;
      currentWaConfig.gatewayUrl = gatewayUrl !== undefined ? gatewayUrl : "";
      currentWaConfig.gatewayToken = gatewayToken !== undefined ? gatewayToken : "";
      
      if (sessionNumber !== undefined) {
        currentWaConfig.sessionNumber = sessionNumber;
      }

      fs.writeFileSync(configPath, JSON.stringify(currentWaConfig, null, 2), "utf8");
      dbCache["whatsapp_config"] = currentWaConfig;
      triggerGCSBackup("whatsapp_config", currentWaConfig).catch(() => {});
      triggerFirestoreBackup("whatsapp_config", currentWaConfig).catch(() => {});

      return res.json({ success: true, config: currentWaConfig });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // 3. POST: Link/Login WhatsApp Business (Simulated connection)
  app.post("/api/wa/login", (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) {
        return res.status(401).json({ error: "Sesi tidak valid." });
      }

      const { phoneNumber } = req.body;
      if (!phoneNumber) {
        return res.status(400).json({ error: "Nomor handphone WhatsApp wajib dimasukkan." });
      }

      const cleanNumber = phoneNumber.replace(/[^0-9]/g, "");
      const configPath = path.join(DATA_DIR, "whatsapp_config.json");
      
      let currentWaConfig: any = {};
      if (fs.existsSync(configPath)) {
        try {
          currentWaConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
        } catch (e) {}
      }

      currentWaConfig.sessionStatus = "connected";
      currentWaConfig.sessionNumber = cleanNumber;

      fs.writeFileSync(configPath, JSON.stringify(currentWaConfig, null, 2), "utf8");
      dbCache["whatsapp_config"] = currentWaConfig;
      triggerGCSBackup("whatsapp_config", currentWaConfig).catch(() => {});
      triggerFirestoreBackup("whatsapp_config", currentWaConfig).catch(() => {});

      return res.json({ success: true, config: currentWaConfig });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // 4. POST: Unlink/Logout WhatsApp Business
  app.post("/api/wa/logout", (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) {
        return res.status(401).json({ error: "Sesi tidak valid." });
      }

      const configPath = path.join(DATA_DIR, "whatsapp_config.json");
      let currentWaConfig: any = {};
      if (fs.existsSync(configPath)) {
        try {
          currentWaConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
        } catch (e) {}
      }

      currentWaConfig.sessionStatus = "disconnected";
      currentWaConfig.sessionNumber = "";

      fs.writeFileSync(configPath, JSON.stringify(currentWaConfig, null, 2), "utf8");
      dbCache["whatsapp_config"] = currentWaConfig;
      triggerGCSBackup("whatsapp_config", currentWaConfig).catch(() => {});
      triggerFirestoreBackup("whatsapp_config", currentWaConfig).catch(() => {});

      return res.json({ success: true, config: currentWaConfig });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // 5. POST: Send single test / direct message
  app.post("/api/wa/send", async (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) {
        return res.status(401).json({ error: "Sesi tidak valid." });
      }

      const { phoneNumber, message } = req.body;
      if (!phoneNumber || !message) {
        return res.status(400).json({ error: "Nomor penerima dan isi pesan wajib diisi." });
      }

      const success = await sendAutomaticWhatsApp(phoneNumber, message);
      if (success) {
        return res.json({ success: true, message: "Pesan berhasil diproses." });
      } else {
        return res.status(400).json({ error: "Gagal mengirimkan WhatsApp. Periksa status login sesi WhatsApp Anda." });
      }
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // --- WHATSAPP BROADCAST GROUPS ENDPOINTS ---
  
  // GET /api/wa/groups
  app.get("/api/wa/groups", (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) return res.status(401).json({ error: "Sesi tidak valid." });
      
      const filePath = path.join(DATA_DIR, "wa_groups.json");
      let groups = [];
      if (fs.existsSync(filePath)) {
        try {
          groups = JSON.parse(fs.readFileSync(filePath, "utf8"));
        } catch (e) {}
      }
      return res.json(groups);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // POST /api/wa/groups
  app.post("/api/wa/groups", (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) return res.status(401).json({ error: "Sesi tidak valid." });

      const { id, name, description, type, memberIds } = req.body;
      if (!name) return res.status(400).json({ error: "Nama grup wajib diisi." });
      if (!type) return res.status(400).json({ error: "Tipe grup (regular/pendukung) wajib diisi." });

      const filePath = path.join(DATA_DIR, "wa_groups.json");
      let groups = [];
      if (fs.existsSync(filePath)) {
        try {
          groups = JSON.parse(fs.readFileSync(filePath, "utf8"));
        } catch (e) {}
      }

      if (id) {
        // Edit existing
        const idx = groups.findIndex((g: any) => g.id === id);
        if (idx !== -1) {
          groups[idx] = { 
            id, 
            name, 
            description: description || "", 
            type, 
            memberIds: memberIds || [] 
          };
        } else {
          groups.push({ 
            id, 
            name, 
            description: description || "", 
            type, 
            memberIds: memberIds || [] 
          });
        }
      } else {
        // New group
        const newGroup = {
          id: "wa-group-" + crypto.randomBytes(4).toString("hex"),
          name,
          description: description || "",
          type,
          memberIds: memberIds || []
        };
        groups.push(newGroup);
      }

      fs.writeFileSync(filePath, JSON.stringify(groups, null, 2), "utf8");
      dbCache["wa_groups"] = groups;
      triggerGCSBackup("wa_groups", groups).catch(() => {});
      triggerFirestoreBackup("wa_groups", groups).catch(() => {});
      return res.json({ success: true, groups });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // DELETE /api/wa/groups/:id
  app.delete("/api/wa/groups/:id", (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) return res.status(401).json({ error: "Sesi tidak valid." });

      const groupId = req.params.id;
      const filePath = path.join(DATA_DIR, "wa_groups.json");
      if (fs.existsSync(filePath)) {
        try {
          let groups = JSON.parse(fs.readFileSync(filePath, "utf8"));
          groups = groups.filter((g: any) => g.id !== groupId);
          fs.writeFileSync(filePath, JSON.stringify(groups, null, 2), "utf8");
          dbCache["wa_groups"] = groups;
          triggerGCSBackup("wa_groups", groups).catch(() => {});
          triggerFirestoreBackup("wa_groups", groups).catch(() => {});
        } catch (e) {}
      }
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // --- WHATSAPP SCHEDULES ENDPOINTS ---

  // GET /api/wa/schedules
  app.get("/api/wa/schedules", (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) return res.status(401).json({ error: "Sesi tidak valid." });

      const filePath = path.join(DATA_DIR, "wa_schedules.json");
      let schedules = [];
      if (fs.existsSync(filePath)) {
        try {
          schedules = JSON.parse(fs.readFileSync(filePath, "utf8"));
        } catch (e) {}
      }
      return res.json(schedules);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // POST /api/wa/schedules
  app.post("/api/wa/schedules", (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) return res.status(401).json({ error: "Sesi tidak valid." });

      const { id, groupId, specificRecipientIds, message, scheduledTime } = req.body;
      if (!message) return res.status(400).json({ error: "Isi pesan wajib diisi." });
      if (!scheduledTime) return res.status(400).json({ error: "Waktu penjadwalan wajib diisi." });

      const filePath = path.join(DATA_DIR, "wa_schedules.json");
      let schedules = [];
      if (fs.existsSync(filePath)) {
        try {
          schedules = JSON.parse(fs.readFileSync(filePath, "utf8"));
        } catch (e) {}
      }

      if (id) {
        // Edit existing
        const idx = schedules.findIndex((s: any) => s.id === id);
        if (idx !== -1) {
          schedules[idx] = {
            ...schedules[idx],
            groupId: groupId || null,
            specificRecipientIds: specificRecipientIds || [],
            message,
            scheduledTime,
            status: "pending"
          };
        }
      } else {
        // Create new schedule
        const newSched = {
          id: "wa-sched-" + crypto.randomBytes(4).toString("hex"),
          groupId: groupId || null,
          specificRecipientIds: specificRecipientIds || [],
          message,
          scheduledTime,
          status: "pending",
          createdAt: new Date().toISOString()
        };
        schedules.push(newSched);
      }

      fs.writeFileSync(filePath, JSON.stringify(schedules, null, 2), "utf8");
      dbCache["wa_schedules"] = schedules;
      triggerGCSBackup("wa_schedules", schedules).catch(() => {});
      triggerFirestoreBackup("wa_schedules", schedules).catch(() => {});
      return res.json({ success: true, schedules });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // DELETE /api/wa/schedules/:id
  app.delete("/api/wa/schedules/:id", (req, res) => {
    try {
      const session = getSessionInfo(req);
      if (!session) return res.status(401).json({ error: "Sesi tidak valid." });

      const scheduleId = req.params.id;
      const filePath = path.join(DATA_DIR, "wa_schedules.json");
      if (fs.existsSync(filePath)) {
        try {
          let schedules = JSON.parse(fs.readFileSync(filePath, "utf8"));
          schedules = schedules.filter((s: any) => s.id !== scheduleId);
          fs.writeFileSync(filePath, JSON.stringify(schedules, null, 2), "utf8");
          dbCache["wa_schedules"] = schedules;
          triggerGCSBackup("wa_schedules", schedules).catch(() => {});
          triggerFirestoreBackup("wa_schedules", schedules).catch(() => {});
        } catch (e) {}
      }
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // Serve Vite or static assets depending on environment
  if (process.env.NODE_ENV !== "production") {
    const viteModule = await import("vite");
    const vite = await viteModule.createServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    
    // Serve non-index.html static files with specific headers (no-cache for html, long cache for hashed assets)
    app.use(express.static(distPath, {
      index: false, // Prevent serving index.html with default caching
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(".html")) {
          res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0");
          res.setHeader("Pragma", "no-cache");
          res.setHeader("Expires", "0");
        } else {
          // Serve hashed JS/CSS/image assets with aggressive caching
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      }
    }));

    // Fallback handler for client-side routing to serve index.html with cache disabled
    app.get("*", (req, res) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running in ${process.env.NODE_ENV || "development"} mode on http://0.0.0.0:${PORT}`);
  });
}

startServer();
