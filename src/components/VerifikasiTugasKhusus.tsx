import React, { useState, useEffect } from "react";
import { collection, onSnapshot, doc, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { UserProfile, JadwalAssignment, TugasKhususLaporan } from "../types";
import {
  loadUsers,
  loadJadwalAssignments,
  loadTugasKhususLaporan,
  loadJadwalDocuments,
  loadSuratTugasDocuments,
  fetchAllFromApi,
} from "../utils/storage";
import {
  CheckCircle,
  Briefcase,
  Search,
  Calendar,
  FileText,
  Clock,
  RefreshCw,
  Eye,
  X,
  User,
  MapPin,
  ChevronRight,
  TrendingUp,
  Image as ImageIcon,
  Shield,
} from "lucide-react";
import { ExpandableText } from "./ExpandableText";

interface VerifikasiTugasKhususProps {
  currentUser: UserProfile;
}

export default function VerifikasiTugasKhusus({
  currentUser,
}: VerifikasiTugasKhususProps) {
  const [allUsers, setAllUsers] = useState<UserProfile[]>(loadUsers);
  const [jadwalDocs, setJadwalDocs] =
    useState<import("../types").JadwalDocument[]>(loadJadwalDocuments);
  const [suratTugasDocs, setSuratTugasDocs] = useState<
    import("../types").SuratTugasDocument[]
  >(loadSuratTugasDocuments);
  const [assignments, setAssignments] = useState<JadwalAssignment[]>(
    loadJadwalAssignments,
  );
  const [reports, setReports] = useState<TugasKhususLaporan[]>(
    loadTugasKhususLaporan,
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<"penugasan" | "laporan">(
    "penugasan",
  );
  const [selectedCategory, setSelectedCategory] = useState<
    "pegawai" | "pendukung"
  >("pegawai");

  const [ratingDialog, setRatingDialog] = useState<{
    isOpen: boolean;
    reportId: string | null;
    rating: number;
    notes: string;
  }>({ isOpen: false, reportId: null, rating: 5, notes: "" });

  const submitRating = async () => {
    if (!ratingDialog.reportId) return;
    try {
      const reportRef = doc(db, "tugas_khusus_laporan", ratingDialog.reportId);
      await updateDoc(reportRef, {
        status: "Dinilai",
        rating: ratingDialog.rating,
        ratingNotes: ratingDialog.notes,
        ratingBy: currentUser.id,
      });
      setRatingDialog({ isOpen: false, reportId: null, rating: 5, notes: "" });
      alert("Berhasil memberikan penilaian.");
    } catch (error) {
      console.error("Gagal memberi nilai", error);
      alert("Gagal memberikan penilaian.");
    }
  };

  useEffect(() => {
    // Registry 4: Workflow & Task (Lazy Loading) - Ditarik hanya saat halaman ini dibuka
    const loadData = async () => {
      try {
        const [resJadwal, resSurat, resAssign, resLap] = await Promise.all([
          fetch("/api/db/load?collection=jadwal_documents").then((r) =>
            r.json(),
          ),
          fetch("/api/db/load?collection=surat_tugas_documents").then((r) =>
            r.json(),
          ),
          fetch("/api/db/load?collection=jadwal_assignments").then((r) =>
            r.json(),
          ),
          fetch("/api/db/load?collection=tugas_khusus_laporan").then((r) =>
            r.json(),
          ),
        ]);

        if (resJadwal?.data && Array.isArray(resJadwal.data)) setJadwalDocs(resJadwal.data);
        if (resSurat?.data && Array.isArray(resSurat.data)) setSuratTugasDocs(resSurat.data);
        if (resAssign?.data && Array.isArray(resAssign.data)) setAssignments(resAssign.data);
        if (resLap?.data && Array.isArray(resLap.data)) setReports(resLap.data);
      } catch (e) {
        console.error("Error lazy loading verifikasi data", e);
      }
    };

    loadData();
    const interval = setInterval(loadData, 60000); // Polling khusus tab ini

    return () => clearInterval(interval);
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 600);
  };

  // 1. Filter users based on category (Pegawai vs Pegawai Pendukung).
  // Only Kepala Subbagian Hukum dan SDM gets access to Pegawai Pendukung.
  const isHukumSDM = currentUser.divisi === "Hukum dan SDM";
  const isUmumLogistik = currentUser.divisi === "Keuangan, Umum, dan Logistik";

  const activeStaffUsers = allUsers.filter((u) => {
    if (isHukumSDM) {
      if (selectedCategory === "pendukung") {
        return u.jabatan === "Pegawai Pendukung";
      } else {
        return (
          u.divisi === "Hukum dan SDM" &&
          u.id !== currentUser.id &&
          u.jabatan !== "Pegawai Pendukung" &&
          u.jabatan !== "Operator" &&
          u.username !== "superadmin"
        );
      }
    } else if (isUmumLogistik) {
      if (selectedCategory === "pendukung") {
        return u.jabatan === "Jagat saksana";
      } else {
        return (
          u.divisi === "Keuangan, Umum, dan Logistik" &&
          u.id !== currentUser.id &&
          u.jabatan !== "Jagat saksana" &&
          u.jabatan !== "Operator" &&
          u.username !== "superadmin"
        );
      }
    } else {
      // Other divisions: only regular staff under their division
      return (
        u.divisi === currentUser.divisi &&
        u.id !== currentUser.id &&
        u.jabatan !== "Pegawai Pendukung" &&
        u.jabatan !== "Jagat saksana" &&
        u.jabatan !== "Operator" &&
        u.username !== "superadmin"
      );
    }
  });

  const divisionUsers = activeStaffUsers;
  const divisionUserIds = new Set(divisionUsers.map((u) => u.id));

  // 2. Filter assignments received by active staff that have valid jadwal
  const validJadwalIds = new Set(
    jadwalDocs
      .filter(
        (j) =>
          j.isActive !== false &&
          (!j.suratTugasId ||
            suratTugasDocs.some(
              (st) => st.id === j.suratTugasId && st.isActive !== false,
            )),
      )
      .map((d) => d.id),
  );

  const validAssignments = assignments.filter(
    (a) => a.isActive !== false && a.jadwalId && validJadwalIds.has(a.jadwalId),
  );

  const staffAssignments = validAssignments.filter(
    (a) => divisionUserIds.has(a.userId) && a.tipe !== "Libur",
  );

  // 3. Filter reports of Tugas Khusus by active staff and valid assignments
  const filteredReports = reports.filter(
    (r) =>
      divisionUserIds.has(r.userId) &&
      validAssignments.some((a) => a.id === r.assignmentId),
  );

  // 4. Map assignment details
  const assignmentMap = new Map<string, JadwalAssignment>(
    validAssignments.map((a) => [a.id, a]),
  );

  // Apply search query filter to reports
  const searchedReports = filteredReports.filter((r) => {
    const user = divisionUsers.find((u) => u.id === r.userId);
    const userName = user?.namaLengkap || "";
    const nameMatch = userName
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const titleMatch = r.judul
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const descMatch = r.keterangan
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    return nameMatch || titleMatch || descMatch;
  });

  // Apply search query filter to assignments
  const searchedAssignments = staffAssignments.filter((a) => {
    const user = divisionUsers.find((u) => u.id === a.userId);
    const userName = user?.namaLengkap || "";
    const nameMatch = userName
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const typeMatch = a.tipe.toLowerCase().includes(searchQuery.toLowerCase());
    const dateMatch = a.date.toLowerCase().includes(searchQuery.toLowerCase());
    const seragamMatch = a.seragam
      ? a.seragam.toLowerCase().includes(searchQuery.toLowerCase())
      : false;
    return nameMatch || typeMatch || dateMatch || seragamMatch;
  });

  // Sort assignments: latest date first
  const sortedSearchedAssignments = [...searchedAssignments].sort((a, b) =>
    b.date.localeCompare(a.date),
  );

  const assignmentsByJadwal = new Map<string, JadwalAssignment[]>();
  sortedSearchedAssignments.forEach(assign => {
      const jadwalId = assign.jadwalId;
      if (!jadwalId) return;
      if (!assignmentsByJadwal.has(jadwalId)) {
          assignmentsByJadwal.set(jadwalId, []);
      }
      assignmentsByJadwal.get(jadwalId)!.push(assign);
  });

  // Calculate statistics for the division
  const totalReports = filteredReports.length;
  const totalAssignments = staffAssignments.length;
  const staffCount = divisionUsers.length;

  const formatDateIndo = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl md:rounded-3xl p-4 md:p-6 shadow-xs space-y-4 md:space-y-6 animate-in fade-in duration-350 text-left">
      {/* Header section with Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-orange-100 rounded-lg text-orange-600">
              <Briefcase className="w-4 h-4 md:w-5 md:h-5" />
            </span>
            <h3 className="font-extrabold text-slate-950 font-sans text-sm md:text-base leading-none">
              Tugas &amp; Kinerja Staf Saya
            </h3>
          </div>
          <p className="text-[11px] md:text-xs text-slate-500 font-medium mt-1.5 leading-relaxed">
            Kasubbag Divisi:{" "}
            <strong className="text-slate-900">
              {currentUser.divisi || "Umum & Logistik"}
            </strong>{" "}
            • Supervisi penugasan jadwal harian dan laporan penyelesaian staf di
            subbagian Anda.
          </p>
        </div>

        <div className="flex items-center gap-2 self-end md:self-auto mt-2 md:mt-0">
          {/* Refresh button */}
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 disabled:opacity-50 text-slate-700 font-extrabold text-[10px] md:text-xs rounded-xl cursor-pointer transition-colors border border-slate-200"
          >
            <RefreshCw
              className={`w-3 h-3 ${isRefreshing ? "animate-spin" : ""}`}
            />
            {isRefreshing ? "Menyinkronkan..." : "Segarkan"}
          </button>
        </div>
      </div>

      {/* Category Tab Switcher - Only for Kepala Subbagian Hukum dan SDM Or Umum Logistik */}
      {(isHukumSDM || isUmumLogistik) && (
        <div className="flex bg-slate-50 p-1 rounded-xl border border-slate-200/80">
          <button
            onClick={() => {
              setSelectedCategory("pegawai");
              setSearchQuery("");
            }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-[11px] md:text-xs font-bold rounded-lg transition-all cursor-pointer ${
              selectedCategory === "pegawai"
                ? "bg-white text-orange-600 shadow-xs border border-slate-200/40 font-extrabold"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <User className="w-3.5 h-3.5 text-orange-500" />
            <span>Pegawai</span>
          </button>
          <button
            onClick={() => {
              setSelectedCategory("pendukung");
              setSearchQuery("");
            }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-[11px] md:text-xs font-bold rounded-lg transition-all cursor-pointer ${
              selectedCategory === "pendukung"
                ? "bg-white text-orange-600 shadow-xs border border-slate-200/40 font-extrabold"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {isUmumLogistik ? (
              <Shield className="w-3.5 h-3.5 text-orange-500 animate-pulse" />
            ) : (
              <Briefcase className="w-3.5 h-3.5 text-orange-500 animate-pulse" />
            )}
            <span>
              {isUmumLogistik
                ? "Jagat Saksana (Keamanan)"
                : "Pegawai Pendukung"}
            </span>
          </button>
        </div>
      )}

      {/* Grid statistics metrics */}
      <div className="grid grid-cols-3 gap-2 md:gap-4">
        <div className="bg-slate-50/60 border border-slate-200/50 rounded-xl p-2.5 md:p-4 flex flex-col md:flex-row md:items-center justify-between gap-1">
          <div className="min-w-0">
            <span
              className="block text-[8px] md:text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5 whitespace-nowrap overflow-hidden text-ellipsis"
              title={
                isHukumSDM || isUmumLogistik
                  ? selectedCategory === "pegawai"
                    ? "Total Pegawai Subbagian"
                    : isUmumLogistik
                      ? "Total Jagat Saksana"
                      : "Total Pegawai Pendukung"
                  : "Total Staf Divisi"
              }
            >
              {isHukumSDM || isUmumLogistik
                ? selectedCategory === "pegawai"
                  ? "Pegawai"
                  : isUmumLogistik
                    ? "Jagat S"
                    : "Pendukung"
                : "Staf"}
            </span>
            <span className="text-sm md:text-xl font-black text-slate-900 block truncate leading-tight">
              {staffCount}{" "}
              <span className="text-[10px] md:text-xs font-normal text-slate-500">
                Org
              </span>
            </span>
          </div>
          <div className="hidden sm:flex w-8 h-8 md:w-10 md:h-10 bg-indigo-50 text-indigo-600 rounded-xl items-center justify-center shrink-0">
            <User className="w-4 h-4 md:w-5 md:h-5" />
          </div>
        </div>

        <div className="bg-slate-50/60 border border-slate-200/50 rounded-xl p-2.5 md:p-4 flex flex-col md:flex-row md:items-center justify-between gap-1">
          <div className="min-w-0">
            <span className="block text-[8px] md:text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5 whitespace-nowrap overflow-hidden text-ellipsis">
              Penugasan
            </span>
            <span className="text-sm md:text-xl font-black text-amber-600 block truncate leading-tight">
              {totalAssignments}{" "}
              <span className="text-[10px] md:text-xs font-normal text-slate-500">
                Tgs
              </span>
            </span>
          </div>
          <div className="hidden sm:flex w-8 h-8 md:w-10 md:h-10 bg-amber-50 text-amber-650 rounded-xl items-center justify-center shrink-0">
            <Calendar className="w-4 h-4 md:w-5 md:h-5" />
          </div>
        </div>

        <div className="bg-slate-50/60 border border-slate-200/50 rounded-xl p-2.5 md:p-4 flex flex-col md:flex-row md:items-center justify-between gap-1">
          <div className="min-w-0">
            <span className="block text-[8px] md:text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5 whitespace-nowrap overflow-hidden text-ellipsis">
              Laporan
            </span>
            <span className="text-sm md:text-xl font-black text-emerald-600 block truncate leading-tight">
              {totalReports}{" "}
              <span className="text-[10px] md:text-xs font-normal text-slate-500">
                Bks
              </span>
            </span>
          </div>
          <div className="hidden sm:flex w-8 h-8 md:w-10 md:h-10 bg-emerald-50 text-emerald-600 rounded-xl items-center justify-center shrink-0">
            <CheckCircle className="w-4 h-4 md:w-5 md:h-5" />
          </div>
        </div>
      </div>

      {/* Control Search Area */}
      <div className="relative">
        <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
          <Search className="h-3.5 w-3.5 text-slate-400" />
        </span>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            activeSubTab === "penugasan"
              ? "Cari penugasan..."
              : "Cari laporan..."
          }
          className="w-full text-xs font-semibold pl-8 pr-8 py-2 md:py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-950 focus:bg-white transition-all placeholder:text-slate-400"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery("")}
            className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Sub Tab Selector */}
      <div className="flex border-b border-slate-100 gap-1 md:gap-4">
        <button
          onClick={() => setActiveSubTab("penugasan")}
          className={`flex-1 py-2.5 text-[10.5px] md:text-xs font-bold transition-all border-b-2 text-center cursor-pointer ${
            activeSubTab === "penugasan"
              ? "border-orange-600 text-orange-600 font-extrabold"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <span className="inline md:hidden">
            📅 Jadwal ({sortedSearchedAssignments.length})
          </span>
          <span className="hidden md:inline">
            📅 Tugas &amp; Jadwal Kerja ({sortedSearchedAssignments.length})
          </span>
        </button>
        <button
          onClick={() => setActiveSubTab("laporan")}
          className={`flex-1 py-2.5 text-[10.5px] md:text-xs font-bold transition-all border-b-2 text-center cursor-pointer ${
            activeSubTab === "laporan"
              ? "border-orange-600 text-orange-600 font-extrabold"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <span className="inline md:hidden">
            📝 Laporan ({searchedReports.length})
          </span>
          <span className="hidden md:inline">
            📝 Laporan Penyelesaian ({searchedReports.length})
          </span>
        </button>
      </div>

      {/* Tab Contents */}
      {activeSubTab === "penugasan" ? (
        <div className="space-y-4">
          {assignmentsByJadwal.size === 0 ? (
            <div className="py-12 text-center bg-slate-50 border border-slate-100 rounded-2xl space-y-2.5">
              <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mx-auto">
                <Calendar className="w-5 h-5" />
              </div>
              <p className="font-extrabold text-slate-700 text-xs">
                Belum ada tugas/jadwal yang diterima Staf Pelaksana.
              </p>
              <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                {searchQuery
                  ? "Keyword pencarian anda tidak cocok dengan jadwal staf."
                  : "Staf di bawah supervisi divisi Anda belum memiliki jadwal kerja aktif yang terdaftar."}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {Array.from(assignmentsByJadwal.entries()).map(([jadwalId, assigns]) => {
                const parentJadwal = jadwalDocs.find(j => j.id === jadwalId);
                if (!parentJadwal) return null;
                const parentSt = parentJadwal.suratTugasId ? suratTugasDocs.find(s => s.id === parentJadwal.suratTugasId) : null;

                return (
                  <div key={jadwalId} className="bg-white border border-slate-200 rounded-2xl p-4 md:p-6 shadow-xs space-y-4">
                    <div className="space-y-2 pb-2">
                      <div className="flex text-xs md:text-sm">
                        <span className="font-bold w-24 md:w-32 shrink-0 text-slate-600">Judul Tugas</span>
                        <span className="font-bold text-slate-900">: {parentJadwal.judul || "-"}</span>
                      </div>
                      <div className="flex text-xs md:text-sm">
                        <span className="font-bold w-24 md:w-32 shrink-0 text-slate-600">Uraian Tugas</span>
                        <span className="text-slate-800 flex-1 whitespace-pre-wrap">: {parentJadwal.uraianTugas || "-"}</span>
                      </div>
                      <div className="flex text-xs md:text-sm items-center">
                        <span className="font-bold w-24 md:w-32 shrink-0 text-slate-600">ST</span>
                        <span className="text-slate-800">: {parentSt ? `${parentSt.nomor || "-"} - ${parentSt.judul}` : "Tanpa ST"}</span>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full text-left text-xs md:text-sm text-slate-600 whitespace-nowrap md:whitespace-normal">
                        <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                          <tr>
                            <th className="px-4 py-3 border-r border-slate-100">Nama Pegawai</th>
                            <th className="px-4 py-3 border-r border-slate-100 w-32">Jadwal Tugas</th>
                            <th className="px-4 py-3 w-40">Progres Tugas</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {assigns.sort((a,b) => a.date.localeCompare(b.date)).map(assign => {
                             const staffUser = divisionUsers.find((u) => u.id === assign.userId);
                             const matchingReport = reports.find((r) => r.assignmentId === assign.id);
                             
                             const getWibDate = () => new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
                             const wibNow = getWibDate();
                             const currentHour = wibNow.getHours();
                             const todayWibStr = `${wibNow.getFullYear()}-${String(wibNow.getMonth() + 1).padStart(2, '0')}-${String(wibNow.getDate()).padStart(2, '0')}`;
                             
                             let statusText = "";
                             let colorClass = "";
                             
                             if (matchingReport) {
                                statusText = "Sudah Dilaporkan";
                                colorClass = "bg-emerald-50/70 text-emerald-800";
                             } else {
                                if (assign.date < todayWibStr || (assign.date === todayWibStr && currentHour >= 15)) {
                                   statusText = "Belum Dilaporkan";
                                   colorClass = "bg-rose-50/70 text-rose-800";
                                } else {
                                   statusText = "Akan Datang";
                                   colorClass = "bg-sky-50/70 text-sky-800";
                                }
                             }

                             return (
                               <tr key={assign.id} className={`${colorClass} hover:opacity-90 transition-opacity`}>
                                  <td className="px-4 py-3 font-semibold text-slate-800 border-r border-slate-100/50">
                                     {staffUser?.namaLengkap || "Unknown"}
                                  </td>
                                  <td className="px-4 py-3 border-r border-slate-100/50">
                                     {matchingReport ? (
                                        <button 
                                          onClick={() => {
                                            setSearchQuery(staffUser?.namaLengkap || "");
                                            setActiveSubTab("laporan");
                                          }}
                                          className="text-indigo-600 font-bold hover:underline flex items-center gap-1"
                                          title="Lihat laporan tugas"
                                        >
                                          <CheckCircle className="w-3.5 h-3.5" />
                                          {formatDateIndo(assign.date)}
                                        </button>
                                     ) : (
                                        <span className="font-medium text-slate-600">{formatDateIndo(assign.date)}</span>
                                     )}
                                  </td>
                                  <td className="px-4 py-3 font-bold">
                                     {statusText}
                                  </td>
                               </tr>
                             );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {searchedReports.length === 0 ? (
            <div className="py-12 text-center bg-slate-50 border border-slate-100 rounded-2xl space-y-2.5">
              <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mx-auto">
                <FileText className="w-5 h-5" />
              </div>
              <p className="font-extrabold text-slate-700 text-xs">
                Belum ada Laporan Penyelesaian Tugas Khusus.
              </p>
              <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                {searchQuery
                  ? "Keyword pencarian anda tidak cocok dengan data staf atau laporan."
                  : "Staf di bawah supervisi divisi Anda belum mengunggah laporan penyelesaian tugas khusus hari ini."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {searchedReports.map((report) => {
                const staffUser = divisionUsers.find(
                  (u) => u.id === report.userId,
                );
                const matchingAssignment = assignmentMap.get(
                  report.assignmentId,
                );

                return (
                  <div
                    key={report.id}
                    className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-4 md:p-5 shadow-xs transition-all relative flex flex-col justify-between hover:ring-2 hover:ring-slate-900/5 text-left"
                  >
                    <div className="space-y-4">
                      {/* Staff Profile Summary Header */}
                      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-orange-650 text-white font-bold text-xs flex items-center justify-center border border-orange-400/35 shadow-xs select-none shrink-0 uppercase">
                            {staffUser?.namaLengkap
                              ? staffUser.namaLengkap.substring(0, 2)
                              : "ST_"}
                          </div>
                          <div>
                            <h4 className="font-extrabold text-slate-900 text-xs md:text-sm leading-tight">
                              {staffUser?.namaLengkap || "Staff Pelaksana"}
                            </h4>
                            <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                              {staffUser?.jabatan || "Pegawai"} • Divisi{" "}
                              {staffUser?.divisi || currentUser.divisi}
                            </p>
                          </div>
                        </div>

                        {/* Completion status info */}
                        <div className="flex flex-col items-end gap-1">
                          <span className={`text-[9.5px] uppercase tracking-wider font-extrabold px-2.5 py-0.5 border rounded-full font-mono shrink-0 ${report.status === 'Dinilai' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-150'}`}>
                            {report.status || "Selesai Dilaporkan"}
                          </span>
                          {report.rating && (
                             <div className="flex items-center text-amber-500" title={`Dinilai: ${report.rating} Bintang`}>
                               {Array.from({ length: 5 }).map((_, i) => (
                                 <svg key={i} className={`w-3 h-3 ${i < (report.rating || 0) ? "fill-current" : "text-slate-300 stroke-current fill-transparent"}`} viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                               ))}
                             </div>
                          )}
                        </div>
                      </div>

                      {/* Task Schedule Header */}
                      {matchingAssignment ? (
                        <div className="bg-indigo-50/40 border border-indigo-100/50 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-indigo-600 shrink-0" />
                            <span className="font-extrabold text-slate-800">
                              Jadwal: {formatDateIndo(matchingAssignment.date)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            {matchingAssignment.tipe && (
                              <span className="bg-indigo-650 text-white font-bold text-[10px] px-2 py-0.5 rounded-md font-mono uppercase">
                                {matchingAssignment.tipe}
                              </span>
                            )}
                            {matchingAssignment.seragam && (
                              <span className="bg-slate-100 text-slate-650 border border-slate-200 text-[10px] px-2 py-0.5 rounded-md font-medium">
                                👕 {matchingAssignment.seragam}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="bg-amber-50/50 border border-amber-200/40 p-2.5 rounded-xl flex items-center gap-2 text-[11px] text-slate-500">
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          <span>
                            Detail jadwal khusus aslinya{" "}
                            {report.assignmentId
                              ? `(${report.assignmentId})`
                              : ""}{" "}
                            telah diarsip / tidak ditemukan
                          </span>
                        </div>
                      )}

                      {/* Report info content: Judul, Keterangan, Dokumentasi */}
                      <div className="space-y-2.5 bg-slate-50/60 p-4 border border-slate-200/50 rounded-xl">
                        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-1.55">
                          <h5 className="font-extrabold text-slate-900 text-xs md:text-sm">
                            {report.judul}
                          </h5>
                          <div className="text-[9.5px] text-slate-400 font-mono flex items-center gap-1 shrink-0 bg-slate-100 px-1.5 py-0.5 rounded">
                            Selesai: {formatDateIndo(report.tanggalSelesai)}
                          </div>
                        </div>

                        <div className="pt-1">
                          <ExpandableText text={report.keterangan || ""} lines={2} />
                        </div>

                        {report.dokumentasi && (
                          <div className="mt-2 flex">
                            <button
                              onClick={() => setSelectedPhoto(report.dokumentasi!)}
                              className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5"
                            >
                              <ImageIcon className="w-3.5 h-3.5" /> Lihat Dokumentasi
                            </button>
                          </div>
                        )}
                      </div>
                      
                      {report.status !== "Dinilai" && (
                         <div className="pt-3 border-t border-slate-100 mt-4 flex justify-end">
                            <button
                               onClick={() => setRatingDialog({ isOpen: true, reportId: report.id, rating: 5, notes: "" })}
                               className="bg-amber-100 hover:bg-amber-200 text-amber-700 text-[11px] font-bold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5"
                            >
                               <CheckCircle className="w-3.5 h-3.5" /> Beri Penilaian
                            </button>
                         </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Full Photo Zoom View layer */}
      {selectedPhoto && (
        <div
          className="fixed inset-0 z-[1200] bg-black/95 flex items-center justify-center p-4 animate-in fade-in duration-200 cursor-zoom-out"
          onClick={() => setSelectedPhoto(null)}
        >
          <button
            className="absolute top-4 right-4 bg-white/10 hover:bg-white/20 text-white rounded-full p-2.5 cursor-pointer transition-all"
            onClick={() => setSelectedPhoto(null)}
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={selectedPhoto}
            alt="Bukti Dokumentasi Full"
            className="max-w-full max-h-[85vh] object-contain rounded-xl shadow-2xl"
            referrerPolicy="no-referrer"
          />
        </div>
      )}

      {/* Rating Dialog */}
      {ratingDialog.isOpen && (
        <div className="fixed inset-0 z-[1300] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-xl space-y-5 animate-in slide-in-from-bottom-4 duration-300">
            <div>
              <h3 className="font-extrabold text-slate-900 text-lg">Beri Penilaian Bintang</h3>
              <p className="text-xs text-slate-500 mt-1">Berikan penilaian atas kinerja penyelesaian tugas ini.</p>
            </div>
            
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setRatingDialog({ ...ratingDialog, rating: star })}
                  className="transition-transform hover:scale-110 p-1"
                >
                  <svg 
                    className={`w-10 h-10 ${star <= ratingDialog.rating ? "text-amber-400 fill-current" : "text-slate-200 stroke-current fill-transparent"}`} 
                    viewBox="0 0 24 24" 
                    strokeWidth="1.5" 
                    strokeLinecap="round" 
                    strokeLinejoin="round"
                  >
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                  </svg>
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Catatan (Opsional)</label>
              <textarea
                value={ratingDialog.notes}
                onChange={(e) => setRatingDialog({ ...ratingDialog, notes: e.target.value })}
                className="w-full border border-slate-200 rounded-xl p-3 text-sm focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition-colors outline-none resize-none"
                rows={3}
                placeholder="Tulis apresiasi atau catatan perbaikan..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setRatingDialog({ isOpen: false, reportId: null, rating: 5, notes: "" })}
                className="px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Batal
              </button>
              <button
                onClick={submitRating}
                className="px-4 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white rounded-xl shadow-sm transition-colors"
              >
                Simpan Nilai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
