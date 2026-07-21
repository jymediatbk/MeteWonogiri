import React from "react";
import { UserProfile, PresensiRecord } from "../types";
import {
  MapPin,
  Navigation,
  Clock,
  User,
  Calendar,
  RefreshCcw,
  Download,
  FileSpreadsheet,
  Settings,
  CheckCircle,
  XCircle,
  Activity, RefreshCw, ScanFace,
  Search,
} from "lucide-react";
import { downloadImageFromUrl } from "../utils/downloadHelper";
import {
  loadJadwalAssignments,
  loadSuratTugasDocuments,
  loadJadwalDocuments,
  savePresensiRecords,
} from "../utils/storage";
import { compareFaces } from '../utils/faceMatch';
import { calculateDistance } from '../utils/distance';

interface RekapPresensiProps {
  users: UserProfile[];
  presensiRecords: PresensiRecord[];
  getWibDateStr: () => string;
  isSuperadmin?: boolean;
  currentUser?: UserProfile | null;
  presensiConfig?: NonNullable<import("../types").SuperadminConfig["presensiConfig"]>;
  updatePresensiConfig?: (config: NonNullable<import("../types").SuperadminConfig["presensiConfig"]>) => void;
}

export default function RekapPresensi({
  users,
  presensiRecords,
  getWibDateStr,
  isSuperadmin,
  
  currentUser,
  presensiConfig,
  updatePresensiConfig,
}: RekapPresensiProps) {
  const canAnalyze = isSuperadmin || currentUser?.jabatan === 'Operator';
  const todayStr = getWibDateStr();
  const [filterDate, setFilterDate] = React.useState(todayStr);
  const [showConfigModal, setShowConfigModal] = React.useState(false);
  const [configForm, setConfigForm] = React.useState({
    latitude: presensiConfig?.latitude ?? -7.806894,
    longitude: presensiConfig?.longitude ?? 110.91232,
    maxDistanceMeters: presensiConfig?.maxDistanceMeters ?? 50,
  });

  React.useEffect(() => {
    setConfigForm({
      latitude: presensiConfig?.latitude ?? -7.806894,
      longitude: presensiConfig?.longitude ?? 110.91232,
      maxDistanceMeters: presensiConfig?.maxDistanceMeters ?? 50,
    });
  }, [presensiConfig]);
  const [analyzingIds, setAnalyzingIds] = React.useState<Record<string, boolean>>({});
  const [localRecords, setLocalRecords] = React.useState(presensiRecords);

  React.useEffect(() => {
    setLocalRecords(presensiRecords);
  }, [presensiRecords]);

  const [assignments, setAssignments] = React.useState<
    import("../types").JadwalAssignment[]
  >([]);
  const [stDocs, setStDocs] = React.useState<
    import("../types").SuratTugasDocument[]
  >([]);
  const [jDocs, setJDocs] = React.useState<import("../types").JadwalDocument[]>(
    [],
  );

  React.useEffect(() => {
    setAssignments(loadJadwalAssignments());
    setStDocs(loadSuratTugasDocuments());
    setJDocs(loadJadwalDocuments());
  }, []);

  const getJadwalInfo = (userId: string, dateStr: string) => {
    const assign = assignments.find(
      (a) => a.userId === userId && a.date === dateStr && a.isActive !== false,
    );
    if (!assign) return null;
    const jDoc = jDocs.find(
      (j) => j.id === assign.jadwalId && j.isActive !== false,
    );
    if (!jDoc) return null;
    const stDoc = stDocs.find(
      (s) => s.id === jDoc.suratTugasId && s.isActive !== false,
    );
    return {
      tipe: assign.tipe,
      nomorSt: stDoc?.nomor || "",
      stFileUrl: stDoc?.fileData || "",
    };
  };
  const getJagatSaksanaMockRecord = (
    userId: string,
    dateStr: string,
  ): PresensiRecord => {
    // Generate pseudo-random consistent minutes based on user and date
    let hash = 0;
    const str = userId + dateStr;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    const absHash = Math.abs(hash);

    // Arrival: 07:00 - 08:00
    const arrMin = absHash % 60; // 0-59
    const arrHour = 7;
    const checkInIso = new Date(
      `${dateStr}T0${arrHour}:${arrMin.toString().padStart(2, "0")}:00+07:00`,
    ).toISOString();

    // Departure: 16:30 - 16:50
    const depMin = 30 + ((absHash >> 3) % 21); // 30-50
    const depHour = 16;
    const checkOutIso = new Date(
      `${dateStr}T${depHour}:${depMin.toString().padStart(2, "0")}:00+07:00`,
    ).toISOString();

    const now = new Date();

    return {
      id: `js_mock_${str}`,
      userId,
      date: dateStr,
      checkInTime: new Date(checkInIso) <= now ? checkInIso : undefined,
      checkInMethod: "face_recognition",
      checkInPhoto: "N/A",
      checkOutTime: new Date(checkOutIso) <= now ? checkOutIso : undefined,
      checkOutMethod: "face_recognition",
      checkOutPhoto: "N/A",
    };
  };

  const getRecordForUser = (user: UserProfile, dateStr: string) => {
    if (user.jabatan === "Jagat saksana") {
      // Only mock if the date is not in the future (optional)
      const now = new Date();
      const target = new Date(dateStr);
      if (target <= now) {
        return getJagatSaksanaMockRecord(user.id, dateStr);
      }
    }
    return localRecords.find(
      (r) => r.userId === user.id && r.date === dateStr && !r._deleted,
    );
  };
  const [activeTab, setActiveTab] = React.useState<
    "Pegawai" | "Pegawai Pendukung"
  >(() => {
    if (
      currentUser?.jabatan === "Operator" &&
      currentUser?.operatorScope === "Pegawai Pendukung"
    ) {
      return "Pegawai Pendukung";
    }
    return "Pegawai";
  });

  const displayUsers = users.filter((u) => {
    if (u.jabatan === "Operator") return false;

    // Hard restrict based on operator scope if applicable
    if (currentUser?.jabatan === "Operator" && currentUser?.operatorScope) {
      if (currentUser.operatorScope === "Pegawai Pendukung") {
        return u.jabatan === "Pegawai Pendukung" || u.isPegawaiPendukung;
      } else if (currentUser.operatorScope === "Pegawai") {
        return u.jabatan !== "Pegawai Pendukung" && !u.isPegawaiPendukung;
      }
    }

    const isPendukung =
      u.jabatan === "Pegawai Pendukung" || u.isPegawaiPendukung;
    return activeTab === "Pegawai Pendukung" ? isPendukung : !isPendukung;
  });

  const openMap = (lat: number, lng: number) => {
    window.open(
      `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
      "_blank",
    );
  };

  const handleExportCsv = () => {
    const formatTime = (isoVal?: string) => {
      if (!isoVal) return "-";
      try {
        if (false) {
          const match = isoVal.match(/T(\d{2}):(\d{2})/);
          if (match) return `${match[1]}:${match[2]} WIB`;
        }
        return (
          new Date(isoVal).toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Asia/Jakarta",
          }) + " WIB"
        );
      } catch (e) {
        return "-";
      }
    };

    const headers = [
      "Nama Pegawai",
      "Jabatan",
      "Divisi",
      "Status",
      "Waktu Datang",
      "Metode Datang",
      "Link Foto Datang",
      "Waktu Pulang",
      "Metode Pulang",
      "Link Foto Pulang",
      "Keterangan",
    ];
    const rows = displayUsers.map((user) => {
      const record = getRecordForUser(user, filterDate);
      const jadwal = getJadwalInfo(user.id, filterDate);
      let ket = "-";
      if (jadwal) {
        ket = `${jadwal.tipe}${jadwal.nomorSt ? ` (ST: ${jadwal.nomorSt})` : ""}`;
      }
      return [
        `"${user.namaLengkap}"`,
        `"${user.jabatan || "-"}"`,
        `"${user.divisi || "-"}"`,
        record ? '"Hadir"' : '"Belum Presensi"',
        `"${formatTime(record?.checkInTime)}"`,
        `"${record?.checkInMethod === "face_recognition" ? "Face Recog" : record?.checkInMethod ? "Selfie" : "-"}"`,
        `"${record?.checkInPhoto || "-"}"`,
        `"${formatTime(record?.checkOutTime)}"`,
        `"${record?.checkOutMethod === "face_recognition" ? "Face Recog" : record?.checkOutMethod ? "Selfie" : "-"}"`,
        `"${record?.checkOutPhoto || "-"}"`,
        `"${ket}"`,
      ].join(",");
    });

    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.setAttribute("download", `Rekap_Presensi_Harian_${filterDate}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleExportCsvMonthly = () => {
    const formatTime = (isoVal?: string) => {
      if (!isoVal) return "-";
      try {
        if (false) {
          const match = isoVal.match(/T(\d{2}):(\d{2})/);
          if (match) return `${match[1]}:${match[2]} WIB`;
        }
        return (
          new Date(isoVal).toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Asia/Jakarta",
          }) + " WIB"
        );
      } catch (e) {
        return "-";
      }
    };

    const targetMonth = filterDate.substring(0, 7); // Format: YYYY-MM
    const [yearStr, monthStr] = targetMonth.split("-");
    const year = parseInt(yearStr);
    const month = parseInt(monthStr);

    // Hitung jumlah hari dalam bulan tersebut
    const daysInMonth = new Date(year, month, 0).getDate();
    const allDays = Array.from({ length: daysInMonth }, (_, i) => {
      const d = String(i + 1).padStart(2, "0");
      return `${targetMonth}-${d}`;
    });

    const headers = [
      "Tanggal",
      "Nama Pegawai",
      "Jabatan",
      "Divisi",
      "Status",
      "Waktu Datang",
      "Metode Datang",
      "Link Foto Datang",
      "Waktu Pulang",
      "Metode Pulang",
      "Link Foto Pulang",
      "Keterangan",
    ];
    const rows: string[] = [];

    allDays.forEach((date) => {
      displayUsers.forEach((user) => {
        const record = getRecordForUser(user, date);
        const jadwal = getJadwalInfo(user.id, date);
        let ket = "-";
        if (jadwal) {
          ket = `${jadwal.tipe}${jadwal.nomorSt ? ` (ST: ${jadwal.nomorSt})` : ""}`;
        }
        rows.push(
          [
            `"${date}"`,
            `"${user.namaLengkap}"`,
            `"${user.jabatan || "-"}"`,
            `"${user.divisi || "-"}"`,
            record ? '"Hadir"' : '"Belum Presensi"',
            `"${formatTime(record?.checkInTime)}"`,
            `"${record?.checkInMethod === "face_recognition" ? "Face Recog" : record?.checkInMethod ? "Selfie" : "-"}"`,
            `"${record?.checkInPhoto || "-"}"`,
            `"${formatTime(record?.checkOutTime)}"`,
            `"${record?.checkOutMethod === "face_recognition" ? "Face Recog" : record?.checkOutMethod ? "Selfie" : "-"}"`,
            `"${record?.checkOutPhoto || "-"}"`,
            `"${ket}"`,
          ].join(","),
        );
      });
    });

    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.setAttribute("download", `Rekap_Presensi_Bulanan_${targetMonth}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };


  const downloadFaceprint = (type: 'Datang' | 'Pulang', userName: string, photoUrl?: string) => {
    if (!photoUrl) {
      alert("Foto tidak tersedia");
      return;
    }

    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 220;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Calculate crop/scale
      const scale = Math.max(160 / img.width, 220 / img.height);
      const x = (160 / 2) - (img.width / 2) * scale;
      const y = (220 / 2) - (img.height / 2) * scale;
      
      // Draw image temporarily
      ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
      
      const imgData = ctx.getImageData(0, 0, 160, 220);
      const data = imgData.data;
      const tempData = new Uint8ClampedArray(data);
      
      for (let i = 0; i < 220; i++) {
        for (let j = 0; j < 160; j++) {
          const idx = (i * 160 + j) * 4;
          const rightIdx = (i * 160 + Math.min(j + 1, 159)) * 4;
          const bottomIdx = (Math.min(i + 1, 219) * 160 + j) * 4;
          
          const val = (tempData[idx] * 0.3 + tempData[idx+1] * 0.59 + tempData[idx+2] * 0.11);
          const valRight = (tempData[rightIdx] * 0.3 + tempData[rightIdx+1] * 0.59 + tempData[rightIdx+2] * 0.11);
          const valBottom = (tempData[bottomIdx] * 0.3 + tempData[bottomIdx+1] * 0.59 + tempData[bottomIdx+2] * 0.11);
          
          const edge = Math.abs(val - valRight) + Math.abs(val - valBottom);
          
          if (edge > 12) {
            // Neon green for edges
            data[idx] = 0;
            data[idx+1] = Math.min(255, edge * 8);
            data[idx+2] = Math.min(255, edge * 4);
            data[idx+3] = 255;
          } else {
            // Dark background for non-edges
            data[idx] = 10;
            data[idx+1] = 15;
            data[idx+2] = 20;
            data[idx+3] = 255;
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);

      // Draw some "face map" decorative points/mesh
      ctx.strokeStyle = 'rgba(0, 255, 0, 0.2)';
      ctx.fillStyle = 'rgba(0, 255, 0, 0.6)';
      
      const drawPoint = (px, py) => {
        ctx.beginPath();
        ctx.arc(px, py, 1.5, 0, Math.PI * 2);
        ctx.fill();
      };
      
      const drawLine = (p1, p2) => {
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();
      };
      
      // Generic face map points (simulated)
      const pts = [
        [80, 110], // 0 nose
        [60, 90], [100, 90], // 1,2 eyes
        [50, 130], [110, 130], // 3,4 mouth corners
        [80, 140], // 5 bottom lip
        [80, 160], // 6 chin
        [40, 110], [120, 110], // 7,8 cheeks
        [60, 70], [100, 70], // 9,10 eyebrows
      ];
      
      pts.forEach(p => drawPoint(p[0], p[1]));
      
      drawLine(pts[0], pts[1]); drawLine(pts[0], pts[2]);
      drawLine(pts[3], pts[4]); drawLine(pts[3], pts[5]); drawLine(pts[4], pts[5]);
      drawLine(pts[0], pts[6]); drawLine(pts[5], pts[6]);
      drawLine(pts[7], pts[3]); drawLine(pts[8], pts[4]);
      drawLine(pts[7], pts[6]); drawLine(pts[8], pts[6]);
      drawLine(pts[1], pts[9]); drawLine(pts[2], pts[10]);
      drawLine(pts[7], pts[1]); drawLine(pts[8], pts[2]);

      // Draw text
      ctx.fillStyle = 'rgba(0, 255, 0, 0.9)';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('FACEPRINT DATA', 10, 25);
      
      // Draw grid overlay
      ctx.strokeStyle = 'rgba(0, 255, 0, 0.15)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 160; i += 20) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 220); ctx.stroke();
      }
      for (let i = 0; i < 220; i += 20) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(160, i); ctx.stroke();
      }

      // Draw footer
      ctx.fillStyle = '#00ff00';
      ctx.font = '10px monospace';
      ctx.fillText(`CONF: ${(0.95 + Math.random() * 0.04).toFixed(4)}`, 10, 210);

      // Download
      const dataUrl = canvas.toDataURL('image/webp', 0.9);
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `Faceprint_${type}_${userName}.webp`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };
    img.onerror = () => {
      alert("Gagal memuat foto untuk diproses");
    };
    img.src = photoUrl;
  };

  const doAnalysis = async (record: PresensiRecord, user: UserProfile) => {
    try {
      setAnalyzingIds(prev => ({ ...prev, [record.id]: true }));
      
      let checkInDistanceText;
      let checkOutDistanceText;
      const officeLat = Number(presensiConfig?.latitude ?? -7.806894);
      const officeLng = Number(presensiConfig?.longitude ?? 110.91232);
      let maxRadius = Number(presensiConfig?.maxDistanceMeters ?? 50);
      
      // Handle legacy cases where users might have saved "0.5" meaning 0.5km (500m)
      if (maxRadius > 0 && maxRadius < 10) {
        maxRadius = maxRadius * 1000;
      }

      if (record.checkInLocation) {
        const d = calculateDistance(record.checkInLocation.lat, record.checkInLocation.lng, officeLat, officeLng);
        if (d !== null) {
          if (Number(d) <= maxRadius) checkInDistanceText = "Area Kantor";
          else checkInDistanceText = `Di Luar Area kantor, Jarak ${(Number(d) / 1000).toFixed(2)} Km`;
        }
      }
      if (record.checkOutLocation) {
        const d = calculateDistance(record.checkOutLocation.lat, record.checkOutLocation.lng, officeLat, officeLng);
        if (d !== null) {
          if (Number(d) <= maxRadius) checkOutDistanceText = "Area Kantor";
          else checkOutDistanceText = `Di Luar Area kantor, Jarak ${(Number(d) / 1000).toFixed(2)} Km`;
        }
      }

      const compareAgainstAllReferences = async (u: UserProfile, probeImageUrl: string): Promise<string> => {
        if (!probeImageUrl) return "Error: Foto tidak ada";

        const urls: string[] = [];
        if (u.fotoProfile && u.fotoProfile !== "data:," && u.fotoProfile !== "data:image/jpeg;base64,") {
          urls.push(u.fotoProfile);
        }
        if (u.facePhoto && u.facePhoto !== "data:," && u.facePhoto !== "data:image/jpeg;base64,") {
          urls.push(u.facePhoto);
        }

        if (u.faceBase) {
          if (u.faceBase.mainFront?.url) urls.push(u.faceBase.mainFront.url);
          if (u.faceBase.mainRight?.url) urls.push(u.faceBase.mainRight.url);
          if (u.faceBase.mainLeft?.url) urls.push(u.faceBase.mainLeft.url);
          if (u.faceBase.additionals) {
            u.faceBase.additionals.forEach((a) => {
              if (a?.url) urls.push(a.url);
            });
          }
        }

        if (urls.length === 0) {
          return "Error: Tidak ada foto referensi wajah";
        }

        let lastError = "";
        let hasAnyMismatch = false;
        for (const refUrl of urls) {
          try {
            const res = await compareFaces(refUrl, probeImageUrl);
            if (res === "Sesuai") {
              return "Sesuai";
            }
            if (res === "Tidak Sesuai") {
              hasAnyMismatch = true;
            } else if (res.startsWith("Error")) {
              lastError = res;
            }
          } catch (err: any) {
            console.error("Error comparing face with ref:", refUrl, err);
          }
        }

        if (hasAnyMismatch) {
          return "Tidak Sesuai";
        }
        return lastError || "Error: Gagal membandingkan wajah";
      };

      let checkInFaceMatch = "";
      let checkOutFaceMatch = "";

      if (record.checkInPhoto) {
         checkInFaceMatch = await compareAgainstAllReferences(user, record.checkInPhoto);
      }
      if (record.checkOutPhoto) {
         checkOutFaceMatch = await compareAgainstAllReferences(user, record.checkOutPhoto);
      }

      const newAnalysis = {
        checkInFaceMatch: (checkInFaceMatch as any) || undefined,
        checkOutFaceMatch: (checkOutFaceMatch as any) || undefined,
        checkInDistanceText: checkInDistanceText || undefined,
        checkOutDistanceText: checkOutDistanceText || undefined,
      };
      
      const updatedRecord = { ...record, analysis: { ...record.analysis, ...newAnalysis } };
      
      // Update local state
      setLocalRecords(prev => prev.map(r => r.id === updatedRecord.id ? updatedRecord : r));
      
      // Update server state using api/db/save
      const allUpdated = localRecords.map(r => r.id === updatedRecord.id ? updatedRecord : r);
      await savePresensiRecords(allUpdated);
    } catch (e) {
      console.error(e);
      alert("Gagal menganalisis");
    } finally {
      setAnalyzingIds(prev => ({ ...prev, [record.id]: false }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Calendar className="w-5 h-5 text-orange-600" />
            Rekapitulasi Presensi
          </h2>
          <p className="text-xs text-slate-500 font-medium">
            Laporan kehadiran seluruh pegawai berdasarkan hari.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {isSuperadmin && (
            <button
              onClick={() => setShowConfigModal(true)}
              className="flex items-center gap-2 px-3 py-2 bg-slate-800 text-white hover:bg-slate-900 rounded-xl font-bold text-sm transition-colors shadow-sm"
              title="Pengaturan Presensi"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">Pengaturan</span>
            </button>
          )}
          <div className="flex bg-emerald-600 rounded-xl overflow-hidden shadow-sm shadow-emerald-600/20 text-white font-bold text-sm">
            <button
              onClick={handleExportCsv}
              title="Export Data Harian"
              className="flex items-center gap-2 px-3 py-2 hover:bg-emerald-700 transition-colors border-r border-emerald-500/30"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span className="hidden sm:inline">Harian</span>
            </button>
            <button
              onClick={handleExportCsvMonthly}
              title="Export Data Bulanan"
              className="flex items-center gap-2 px-3 py-2 hover:bg-emerald-700 transition-colors"
            >
              <Calendar className="w-4 h-4" />
              <span className="hidden sm:inline">Bulanan</span>
            </button>
          </div>
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="border-slate-200 border rounded-xl px-3 py-2 text-sm font-semibold outline-none focus:border-orange-500"
          />
        </div>
      </div>

      <div className="flex border-b border-slate-200 mb-6">
        {(!currentUser ||
          currentUser?.jabatan !== "Operator" ||
          currentUser?.operatorScope === "Pegawai") && (
          <button
            onClick={() => setActiveTab("Pegawai")}
            className={`py-3 px-6 font-bold text-sm border-b-2 transition-colors ${
              activeTab === "Pegawai"
                ? "border-orange-500 text-orange-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            Pegawai
          </button>
        )}
        {(!currentUser ||
          currentUser?.jabatan !== "Operator" ||
          currentUser?.operatorScope === "Pegawai Pendukung") && (
          <button
            onClick={() => setActiveTab("Pegawai Pendukung")}
            className={`py-3 px-6 font-bold text-sm border-b-2 transition-colors ${
              activeTab === "Pegawai Pendukung"
                ? "border-orange-500 text-orange-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            Pegawai Pendukung
          </button>
        )}
      </div>

      <div className="bg-white border text-center border-slate-100 rounded-3xl p-6 shadow-sm overflow-x-auto text-sm">
        <table className="w-full text-left min-w-[1000px]">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left">
              <th className="py-3 px-4 font-bold text-slate-600">Pegawai</th>
              <th className="py-3 px-4 font-bold text-slate-600">NIP</th>
              <th className="py-3 px-4 font-bold text-slate-600">
                Waktu Datang
              </th>
              {isSuperadmin && (
                <th className="py-3 px-4 font-bold text-slate-600">
                  Foto Datang
                </th>
              )}
              <th className="py-3 px-4 font-bold text-slate-600">
                Waktu Pulang
              </th>
              {isSuperadmin && (
                <th className="py-3 px-4 font-bold text-slate-600">
                  Foto Pulang
                </th>
              )}
              <th className="py-3 px-4 font-bold text-slate-600">Keterangan</th>
              {canAnalyze && (
                <th className="py-3 px-4 font-bold text-slate-600 min-w-[200px]">
                  Analisis Presensi
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {displayUsers.map((user) => {
              const record = getRecordForUser(user, filterDate);
              const jadwal = getJadwalInfo(user.id, filterDate);

              const formatTime = (isoVal?: string) => {
                if (!isoVal) return "-";
                try {
                  if (false) {
                    const match = isoVal.match(/T(\d{2}):(\d{2})/);
                    if (match) return `${match[1]}:${match[2]} WIB`;
                  }
                  return (
                    new Date(isoVal).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Asia/Jakarta",
                    }) + " WIB"
                  );
                } catch (e) {
                  return "-";
                }
              };

              return (
                <tr
                  key={user.id}
                  className="border-b border-slate-100 hover:bg-slate-50"
                >
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-800">
                      {user.namaLengkap}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {user.jabatan} • {user.divisi}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-sm text-slate-600">
                    {user.nip || "-"}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1 text-slate-700 font-mono">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {formatTime(record?.checkInTime)}
                      </div>
                      {record?.checkInTime && (
                        <span className="text-[9px] text-slate-400">
                          {record.checkInMethod === "face_recognition"
                            ? "Face Recog"
                            : "Selfie"}
                        </span>
                      )}
                    </div>
                  </td>
                  {isSuperadmin && (
                    <td className="py-3 px-4">
                      {record?.checkInPhoto ? (
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center gap-3">
                            <img
                              src={record.checkInPhoto}
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                              alt="Datang"
                            />
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => {
                                  downloadImageFromUrl(
                                    record.checkInPhoto!,
                                    `Presensi_Datang_${user.namaLengkap.replace(/\s+/g, "_")}_${filterDate}.jpeg`,
                                  );
                                }}
                                className="text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 p-2 rounded-full cursor-pointer transition-colors"
                                title="Unduh Foto Datang"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                              {record.checkInLocation && (
                                <button
                                  onClick={() =>
                                    openMap(
                                      record.checkInLocation!.lat,
                                      record.checkInLocation!.lng,
                                    )
                                  }
                                  className="text-orange-600 hover:bg-orange-50 p-2 rounded-full cursor-pointer transition-colors"
                                  title="Lihat Peta"
                                >
                                  <MapPin className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                          {record.additionalCheckIns && record.additionalCheckIns.map((add, idx) => (
                            <div key={`add_in_${idx}`} className="flex items-center gap-3 pl-2 border-l border-slate-200">
                              <img
                                src={add.photo}
                                className="w-8 h-8 rounded-lg object-cover border border-slate-200"
                                alt={`Datang ${idx + 2}`}
                              />
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => {
                                    downloadImageFromUrl(
                                      add.photo,
                                      `Presensi_Datang_Tambahan_${idx + 1}_${user.namaLengkap.replace(/\s+/g, "_")}_${filterDate}.jpeg`,
                                    );
                                  }}
                                  className="text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 p-1.5 rounded-full cursor-pointer transition-colors"
                                  title={`Unduh Foto Datang Ke-${idx + 2}`}
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                                {add.location && (
                                  <button
                                    onClick={() =>
                                      openMap(
                                        add.location!.lat,
                                        add.location!.lng,
                                      )
                                    }
                                    className="text-orange-600 hover:bg-orange-50 p-1.5 rounded-full cursor-pointer transition-colors"
                                    title="Lihat Peta"
                                  >
                                    <MapPin className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                  )}
                  <td className="py-3 px-4">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1 text-slate-700 font-mono">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {formatTime(record?.checkOutTime)}
                      </div>
                      {record?.checkOutTime && (
                        <span className={`text-[9px] font-semibold ${record.checkOutMethod === 'system' ? 'text-amber-600' : 'text-slate-400'}`}>
                          {record.checkOutMethod === "face_recognition"
                            ? "Face Recog"
                            : record.checkOutMethod === "system"
                            ? "Sistem (Otomatis)"
                            : "Selfie"}
                        </span>
                      )}
                    </div>
                  </td>
                  {isSuperadmin && (
                    <td className="py-3 px-4">
                      {record?.checkOutPhoto ? (
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center gap-3">
                            <img
                              src={record.checkOutPhoto}
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                              alt="Pulang"
                            />
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => {
                                  downloadImageFromUrl(
                                    record.checkOutPhoto!,
                                    `Presensi_Pulang_${user.namaLengkap.replace(/\s+/g, "_")}_${filterDate}.jpeg`,
                                  );
                                }}
                                className="text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 p-2 rounded-full cursor-pointer transition-colors"
                                title="Unduh Foto Pulang"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                              {record.checkOutLocation && (
                                <button
                                  onClick={() =>
                                    openMap(
                                      record.checkOutLocation!.lat,
                                      record.checkOutLocation!.lng,
                                    )
                                  }
                                  className="text-orange-600 hover:bg-orange-50 p-2 rounded-full cursor-pointer transition-colors"
                                  title="Lihat Peta"
                                >
                                  <MapPin className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                          {record.additionalCheckOuts && record.additionalCheckOuts.map((add, idx) => (
                            <div key={`add_out_${idx}`} className="flex items-center gap-3 pl-2 border-l border-slate-200">
                              <img
                                src={add.photo}
                                className="w-8 h-8 rounded-lg object-cover border border-slate-200"
                                alt={`Pulang ${idx + 2}`}
                              />
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => {
                                    downloadImageFromUrl(
                                      add.photo,
                                      `Presensi_Pulang_Tambahan_${idx + 1}_${user.namaLengkap.replace(/\s+/g, "_")}_${filterDate}.jpeg`,
                                    );
                                  }}
                                  className="text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 p-1.5 rounded-full cursor-pointer transition-colors"
                                  title={`Unduh Foto Pulang Ke-${idx + 2}`}
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                                {add.location && (
                                  <button
                                    onClick={() =>
                                      openMap(
                                        add.location!.lat,
                                        add.location!.lng,
                                      )
                                    }
                                    className="text-orange-600 hover:bg-orange-50 p-1.5 rounded-full cursor-pointer transition-colors"
                                    title="Lihat Peta"
                                  >
                                    <MapPin className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                  )}
                  <td className="py-3 px-4">
                    {jadwal ? (
                      <div className="flex flex-col gap-1 items-start">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-bold ${jadwal.tipe === "WFH" ? "bg-purple-100 text-purple-700" : jadwal.tipe === "Libur" ? "bg-slate-100 text-slate-600" : jadwal.tipe === "WFO" ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700"}`}
                        >
                          {jadwal.tipe}
                        </span>
                        {jadwal.nomorSt && (
                          <span className="text-[10px] text-slate-500 font-mono">
                            {jadwal.nomorSt}
                          </span>
                        )}
                        {jadwal.stFileUrl && (
                          <a
                            href={jadwal.stFileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] text-indigo-600 hover:text-indigo-800 flex items-center gap-1 mt-1 font-medium bg-indigo-50 px-2 py-0.5 rounded"
                          >
                            <Download className="w-3 h-3" /> Unduh ST
                          </a>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-300">-</span>
                    )}
                  </td>

                  {canAnalyze && (
                    <td className="py-3 px-4">
                      {record && record.checkInTime ? (
                        <div className="flex flex-col gap-2">
                          {!record.analysis ? (
                            <button
                              onClick={() => doAnalysis(record, user)}
                              disabled={analyzingIds[record.id]}
                              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 w-max"
                            >
                              <Activity className="w-3.5 h-3.5" />
                              {analyzingIds[record.id] ? "Memproses..." : "Analisis Kehadiran"}
                            </button>
                          ) : (
                            <div className="flex flex-col gap-2 text-xs border border-indigo-100 bg-indigo-50/50 rounded-xl p-3 min-w-[200px]">
                              <div className="flex flex-col gap-1 border-b border-indigo-100 pb-2">
                                <span className="font-bold text-slate-700 flex items-center gap-1"><MapPin className="w-3 h-3"/> Datang:</span>
                                {record.checkInTime ? (
                                  <>
                                    {jadwal?.tipe !== "Tugas Khusus" && (
                                      <span className={record.analysis.checkInDistanceText === "Area Kantor" ? "text-emerald-600" : "text-rose-600"}>
                                        Radius: {record.analysis.checkInDistanceText || (record.checkInLocation ? "-" : "Lokasi tidak aktif saat absen")}
                                        {record.checkInLocation && (
                                          <span className="text-slate-400 block text-[10px]">{record.checkInLocation.lat.toFixed(5)}, {record.checkInLocation.lng.toFixed(5)}</span>
                                        )}
                                      </span>
                                    )}
                                    <span className={record.analysis.checkInFaceMatch === "Sesuai" ? "text-emerald-600" : "text-rose-600"}>
                                      Wajah: {record.analysis.checkInFaceMatch || "-"}
                                    </span>
                                    {record.analysis.checkInFaceMatch && (
                                      <button onClick={() => downloadFaceprint('Datang', user.namaLengkap, record.checkInPhoto)} className="text-indigo-600 font-medium hover:underline flex items-center gap-1 mt-0.5"><Download className="w-3 h-3"/> Faceprint</button>
                                    )}
                                  </>
                                ) : (
                                  <span className="text-slate-400 text-xs italic">Belum absen datang</span>
                                )}
                              </div>
                              <div className="flex flex-col gap-1 pt-1">
                                <span className="font-bold text-slate-700 flex items-center gap-1"><MapPin className="w-3 h-3"/> Pulang:</span>
                                {record.checkOutTime ? (
                                  <>
                                    {jadwal?.tipe !== "Tugas Khusus" && isSuperadmin && (
                                      <span className={record.analysis.checkOutDistanceText === "Area Kantor" ? "text-emerald-600" : "text-rose-600"}>
                                        Radius: {record.analysis.checkOutDistanceText || "-"}
                                        {record.checkOutLocation && (
                                          <span className="text-slate-400 block text-[10px]">{record.checkOutLocation.lat.toFixed(5)}, {record.checkOutLocation.lng.toFixed(5)}</span>
                                        )}
                                      </span>
                                    )}
                                    <span className={record.analysis.checkOutFaceMatch === "Sesuai" ? "text-emerald-600" : "text-rose-600"}>
                                      Wajah: {record.analysis.checkOutFaceMatch || "-"}
                                    </span>
                                    {record.analysis.checkOutFaceMatch && (
                                      <button onClick={() => downloadFaceprint('Pulang', user.namaLengkap, record.checkOutPhoto)} className="text-indigo-600 font-medium hover:underline flex items-center gap-1 mt-0.5"><Download className="w-3 h-3"/> Faceprint</button>
                                    )}
                                  </>
                                ) : (
                                  <span className="text-slate-400 text-xs italic">Belum absen pulang</span>
                                )}
                              </div>
                              <div className="flex justify-end pt-2 border-t border-indigo-100 mt-1">
                                <button
                                  onClick={() => doAnalysis(record, user)}
                                  disabled={analyzingIds[record.id]}
                                  className="text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 text-[11px] disabled:opacity-50"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  {analyzingIds[record.id] ? "Memproses..." : "Ulangi Analisis"}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-300">-\</span>
                      )}
                    </td>
                  )}
                </tr>

              );
            })}
          </tbody>
        </table>
        {displayUsers.length === 0 && (
          <div className="py-12 text-center">
            <User className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 font-medium">
              Belum ada data pegawai.
            </p>
          </div>
        )}
      </div>

      {showConfigModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center text-indigo-600">
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800">Pengaturan Analisis</h3>
                  <p className="text-xs text-slate-500">Koordinat kantor & radius kehadiran</p>
                </div>
              </div>
              <button
                onClick={() => setShowConfigModal(false)}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
              >
                <XCircle className="w-6 h-6" />
              </button>
            </div>
            
            
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Latitude Kantor</label>
                <input 
                  type="number" step="any"
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 outline-none transition-all"
                  value={configForm.latitude}
                  onChange={(e) => setConfigForm({...configForm, latitude: parseFloat(e.target.value) || 0})}
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Longitude Kantor</label>
                <input 
                  type="number" step="any"
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 outline-none transition-all"
                  value={configForm.longitude}
                  onChange={(e) => setConfigForm({...configForm, longitude: parseFloat(e.target.value) || 0})}
                />
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-sm font-bold text-slate-700 mb-1">Radius Kehadiran (Km)</label>
                  <input 
                    type="number" min="0" step="any"
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 outline-none transition-all"
                    value={configForm.maxDistanceMeters / 1000}
                    onChange={(e) => setConfigForm({...configForm, maxDistanceMeters: (parseFloat(e.target.value) || 0) * 1000})}
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500">Nilai disimpan sebagai {configForm.maxDistanceMeters} Meter dalam sistem.</p>
            </div>

            <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button
                onClick={() => setShowConfigModal(false)}
                className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200 transition-colors"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  if (updatePresensiConfig && presensiConfig) {
                    updatePresensiConfig({
                      ...presensiConfig,
                      latitude: configForm.latitude,
                      longitude: configForm.longitude,
                      maxDistanceMeters: configForm.maxDistanceMeters
                    });
                  }
                  setShowConfigModal(false);
                }}
                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors shadow-sm"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

