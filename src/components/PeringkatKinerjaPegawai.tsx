import React, { useMemo, useState } from "react";
import { UserProfile, LaporanHarian } from "../types";
import {
  Award,
  Search,
  Star,
  FileText,
  Clock,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Filter,
  User,
  Sparkles,
  Printer,
  Calendar,
  CheckCircle2,
  TrendingUp,
  Flame,
  ThumbsUp,
  Info
} from "lucide-react";
import { resolveProfileImage } from "../utils/storage";

interface Props {
  currentUser: UserProfile;
  users: UserProfile[];
  reports: LaporanHarian[];
  presensiRecords: any[];
  onBack?: () => void;
}

export default function PeringkatKinerjaPegawai({
  currentUser,
  users,
  reports,
  presensiRecords,
  onBack,
}: Props) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDivision, setSelectedDivision] = useState<string>("All"); // Default to All (Seluruh Sekretariat)
  const [selectedRole, setSelectedRole] = useState<string>("All"); // "All", "Staf Pelaksana", "Jagat saksana"
  const [sortBy, setSortBy] = useState<"totalStars" | "reportCount" | "avgRating">("totalStars");
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);

  const isHukumSdm = currentUser.jabatan === "Kepala Subbagian" && currentUser.divisi === "Hukum dan SDM";
  const [activeTabMode, setActiveTabMode] = useState<"utama" | "pendukung">("utama");

  const myDivision = currentUser.divisi || "";

  // Helper to parse checkInTime / checkOutTime hour and minute
  const getWibHourMinute = (isoString?: string): { hour: number; minute: number } | null => {
    if (!isoString) return null;
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return null;
      const formatter = new Intl.DateTimeFormat("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Jakarta"
      });
      const formatted = formatter.format(d);
      const [h, m] = formatted.split(":");
      return { hour: parseInt(h, 10), minute: parseInt(m, 10) };
    } catch (e) {
      return null;
    }
  };

  // Compile rankings for all active, non-verifier, non-admin users
  const rankings = useMemo(() => {
    const activeUsers = users.filter(
      (u) =>
        !u._deleted &&
        u.jabatan !== "Operator" &&
        u.username !== "Superadmin" &&
        u.jabatan !== "Sekretaris" &&
        u.jabatan !== "Kepala Subbagian"
    );

    return activeUsers
      .map((u) => {
        // 1. Get user reports
        const userReports = reports.filter(
          (r) => !r._deleted && r.userId === u.id
        );
        const approvedReports = userReports.filter((r) => r.status === "Disetujui");
        const approvedWithRating = approvedReports.filter((r) => r.rating);

        const reportStars = approvedWithRating.reduce(
          (sum, r) => sum + (r.rating || 0),
          0
        );

        const reportCount = userReports.length;
        const approvedCount = approvedReports.length;
        const avgRating =
          approvedCount > 0 ? (reportStars / approvedCount).toFixed(1) : "0.0";

        // 2. Get presensi stars
        let presensiStars = 0;
        let onTimeCheckIns = 0;
        let validCheckOuts = 0;

        const userPresRecords = presensiRecords.filter(
          (pr) => pr.userId === u.id && !pr._deleted
        );

        userPresRecords.forEach((rec) => {
          let hasCheckInStar = false;
          let hasCheckOutStar = false;

          if (rec.checkInTime) {
            const inTime = getWibHourMinute(rec.checkInTime);
            if (
              inTime &&
              (inTime.hour < 8 || (inTime.hour === 8 && inTime.minute === 0))
            ) {
              presensiStars += 1;
              onTimeCheckIns += 1;
              hasCheckInStar = true;
            }
          }

          if (rec.checkOutTime) {
            const outTime = getWibHourMinute(rec.checkOutTime);
            if (outTime) {
              const day = new Date(rec.date + "T12:00:00+07:00").getDay();
              const isFriday = day === 5;
              const isMondayToThursday = day >= 1 && day <= 4;
              const outVal = outTime.hour * 100 + outTime.minute;

              if (isFriday && outVal > 1631) {
                presensiStars += 1;
                validCheckOuts += 1;
                hasCheckOutStar = true;
              } else if (isMondayToThursday && outVal > 1601) {
                presensiStars += 1;
                validCheckOuts += 1;
                hasCheckOutStar = true;
              }
            }
          }

          // Complete day bonus (Check-in and Check-out both exist)
          if (rec.checkInTime && rec.checkOutTime) {
            presensiStars += 1;
          }
        });

        const totalStars = reportStars + presensiStars;

        return {
          ...u,
          reportStars,
          presensiStars,
          totalStars,
          reportCount,
          approvedCount,
          avgRating: parseFloat(avgRating),
          onTimeCheckIns,
          validCheckOuts,
          totalPresensiDays: userPresRecords.length,
          recentReports: userReports.slice(0, 5), // last 5 reports for drawer/details
        };
      })
      .filter((u) => {
        // Exclude Pegawai Pendukung from main ranking, only show in "pendukung" mode
        if (activeTabMode === "pendukung") {
          return u.jabatan === "Pegawai Pendukung";
        } else {
          return u.jabatan !== "Pegawai Pendukung";
        }
      })
      .filter((u) => {
        // Filter by division
        if (selectedDivision === "MyDivision") {
          return u.divisi === myDivision;
        } else if (selectedDivision !== "All") {
          return u.divisi === selectedDivision;
        }
        return true;
      })
      .filter((u) => {
        // Filter by role/jabatan
        if (activeTabMode === "pendukung") {
          return true; // Already filtered to Pegawai Pendukung
        }
        if (selectedRole !== "All") {
          return u.jabatan === selectedRole;
        }
        return true;
      })
      .filter((u) => {
        // Filter by search query
        if (!searchTerm.trim()) return true;
        const q = searchTerm.toLowerCase();
        return (
          u.namaLengkap.toLowerCase().includes(q) ||
          (u.nip || "").includes(q) ||
          u.jabatan.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "totalStars") {
          return b.totalStars - a.totalStars;
        } else if (sortBy === "reportCount") {
          return b.reportCount - a.reportCount;
        } else {
          return b.avgRating - a.avgRating;
        }
      });
  }, [
    users,
    reports,
    presensiRecords,
    selectedDivision,
    selectedRole,
    searchTerm,
    sortBy,
    myDivision,
    activeTabMode,
  ]);

  // Statistics for top summary cards (based on Selected Division / Current Supervision)
  const divisionStats = useMemo(() => {
    const subset = rankings;
    const totalStaff = subset.length;
    if (totalStaff === 0) {
      return {
        bestScore: 0,
        bestStaffName: "Tidak Ada",
        avgRatingSum: "0.0",
        totalApproved: 0,
      };
    }

    const best = [...subset].sort((a, b) => b.totalStars - a.totalStars)[0];
    const totalApproved = subset.reduce((sum, u) => sum + u.approvedCount, 0);
    const validRatings = subset.filter((u) => u.avgRating > 0);
    const avgRatingSum =
      validRatings.length > 0
        ? (
            validRatings.reduce((sum, u) => sum + u.avgRating, 0) /
            validRatings.length
          ).toFixed(1)
        : "0.0";

    return {
      bestScore: best ? best.totalStars : 0,
      bestStaffName: best ? best.namaLengkap : "Tidak Ada",
      avgRatingSum,
      totalApproved,
    };
  }, [rankings]);

  // Function to print/export layout
  const handlePrint = () => {
    window.print();
  };

  const getRankBadge = (index: number) => {
    if (index === 0) {
      return (
        <span className="flex items-center justify-center w-8 h-8 rounded-full bg-amber-100 text-amber-700 font-extrabold shadow-sm animate-bounce text-base">
          🥇
        </span>
      );
    }
    if (index === 1) {
      return (
        <span className="flex items-center justify-center w-8 h-8 rounded-full bg-slate-200 text-slate-700 font-extrabold shadow-sm text-base">
          🥈
        </span>
      );
    }
    if (index === 2) {
      return (
        <span className="flex items-center justify-center w-8 h-8 rounded-full bg-amber-500/20 text-amber-900 font-extrabold shadow-sm text-base">
          🥉
        </span>
      );
    }
    return (
      <span className="font-mono font-black text-slate-400 w-8 text-center text-sm">
        {index + 1}
      </span>
    );
  };

  const DIVISIONS_LIST = [
    "Teknis Penyelenggaraan Pemilu, Partisipasi & Hubmas",
    "Perencanaan, Data dan Informasi",
    "Hukum dan SDM",
    "Keuangan, Umum, dan Logistik",
  ];

  return (
    <div id="print-area" className="space-y-6 font-sans">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                onClick={onBack}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-slate-600" />
              </button>
            )}
            <div className="p-2 bg-amber-100 text-amber-700 rounded-xl">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display font-black text-xl text-slate-900 tracking-tight">
                Peringkat Kinerja Pegawai
              </h2>
              <p className="text-xs text-slate-500">
                Papan peringkat kepatuhan pengiriman laporan harian, rating verifikasi, dan performa presensi.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 print:hidden">
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 active:scale-95 transition-all cursor-pointer shadow-sm"
          >
            <Printer className="w-4 h-4" />
            Cetak Peringkat
          </button>
        </div>
      </div>

      {/* Tab Switcher specifically for Kepala Subbagian Hukum dan SDM */}
      {isHukumSdm && (
        <div className="flex border-b border-slate-200 print:hidden bg-slate-50/50 p-1.5 rounded-xl gap-1">
          <button
            type="button"
            onClick={() => {
              setActiveTabMode("utama");
              setSelectedDivision("All");
              setSelectedRole("All");
            }}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex-1 ${
              activeTabMode === "utama"
                ? "bg-white text-orange-600 shadow-sm border border-slate-200/60"
                : "text-slate-500 hover:text-slate-800 hover:bg-slate-100/50"
            }`}
          >
            <User className="w-4 h-4" />
            Peringkat Staf Sekretariat
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTabMode("pendukung");
              setSelectedDivision("All");
            }}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex-1 ${
              activeTabMode === "pendukung"
                ? "bg-white text-orange-600 shadow-sm border border-slate-200/60"
                : "text-slate-500 hover:text-slate-800 hover:bg-slate-100/50"
            }`}
          >
            <Award className="w-4 h-4 text-orange-500" />
            Peringkat Pegawai Pendukung
            <span className="bg-orange-100 text-orange-700 text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-wider font-mono">
              Khusus SDM
            </span>
          </button>
        </div>
      )}

      {/* Summary Stats Widgets Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:grid-cols-4 print:gap-2">
        <div className="bg-gradient-to-br from-indigo-500 to-indigo-600 text-white rounded-2xl p-5 shadow-sm space-y-2 border border-indigo-400/20">
          <div className="flex justify-between items-center opacity-90">
            <span className="text-[10px] font-black uppercase tracking-wider font-mono">Pegawai Teraktif</span>
            <Flame className="w-4 h-4 text-orange-300" />
          </div>
          <div>
            <h4 className="text-sm font-bold truncate" title={divisionStats.bestStaffName}>
              {divisionStats.bestStaffName}
            </h4>
            <p className="text-xs text-indigo-100 font-mono mt-1">
              Skor: <span className="font-bold text-base text-yellow-300">{divisionStats.bestScore}</span> ⭐
            </p>
          </div>
          <p className="text-[9px] text-indigo-200">Peraih total bintang &amp; kehadiran tertinggi</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-2">
          <div className="flex justify-between items-center text-slate-400">
            <span className="text-[10px] font-black uppercase tracking-wider font-mono">Target Rata-Rata</span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
          </div>
          <div>
            <h4 className="text-2xl font-black text-slate-900 font-mono">{divisionStats.avgRatingSum}</h4>
            <p className="text-xs font-semibold text-slate-600 mt-1">Bintang per Laporan</p>
          </div>
          <p className="text-[9px] text-slate-400">Rerata penilaian output kerja yang disetujui</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-2">
          <div className="flex justify-between items-center text-slate-400">
            <span className="text-[10px] font-black uppercase tracking-wider font-mono">Laporan Disetujui</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div>
            <h4 className="text-2xl font-black text-slate-900 font-mono">{divisionStats.totalApproved}</h4>
            <p className="text-xs font-semibold text-slate-600 mt-1">Pekerjaan Diverifikasi</p>
          </div>
          <p className="text-[9px] text-slate-400">Total laporan harian disetujui verifikator</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-2">
          <div className="flex justify-between items-center text-slate-400">
            <span className="text-[10px] font-black uppercase tracking-wider font-mono">Jumlah Staf</span>
            <User className="w-4 h-4 text-slate-500" />
          </div>
          <div>
            <h4 className="text-2xl font-black text-slate-900 font-mono">{rankings.length}</h4>
            <p className="text-xs font-semibold text-slate-600 mt-1">Pegawai Masuk Filter</p>
          </div>
          <p className="text-[9px] text-slate-400">Total pegawai aktif yang sedang dinilai</p>
        </div>
      </div>

      {/* Interactive Filters Panel */}
      <div className="bg-slate-50 border border-slate-200/80 p-4 rounded-2xl space-y-3 print:hidden">
        <div className="flex items-center gap-2 text-slate-700 font-bold text-xs pb-1 border-b border-slate-200/50">
          <Filter className="w-3.5 h-3.5 text-slate-500" />
          Filter &amp; Pengaturan Tabel
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Division Filter */}
          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-500 uppercase font-mono">Ruang Lingkup</label>
            <select
              value={selectedDivision}
              onChange={(e) => setSelectedDivision(e.target.value)}
              className="w-full text-xs font-medium border border-slate-200 bg-white p-2 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            >
              <option value="MyDivision">Subbagian Saya ({myDivision || "N/A"})</option>
              <option value="All">Seluruh Sekretariat (Semua)</option>
              {DIVISIONS_LIST.map((div) => (
                <option key={div} value={div}>
                  {div}
                </option>
              ))}
            </select>
          </div>

          {/* Role Filter */}
          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-500 uppercase font-mono">Kategori Jabatan</label>
            <select
              value={activeTabMode === "pendukung" ? "Pegawai Pendukung" : selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              disabled={activeTabMode === "pendukung"}
              className="w-full text-xs font-medium border border-slate-200 bg-white p-2 rounded-xl focus:ring-2 focus:ring-orange-500 disabled:bg-slate-100 disabled:text-slate-400"
            >
              {activeTabMode === "pendukung" ? (
                <option value="Pegawai Pendukung">Pegawai Pendukung</option>
              ) : (
                <>
                  <option value="All">Semua Jabatan</option>
                  <option value="Staf Pelaksana">Staf Pelaksana</option>
                  <option value="Jagat saksana">Jagat saksana</option>
                  <option value="Pegawai">Pegawai Umum</option>
                </>
              )}
            </select>
          </div>

          {/* Sort By */}
          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-500 uppercase font-mono">Urutkan Berdasarkan</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full text-xs font-medium border border-slate-200 bg-white p-2 rounded-xl focus:ring-2 focus:ring-orange-500"
            >
              <option value="totalStars">Total Bintang Kinerja (Utama)</option>
              <option value="reportCount">Produktivitas (Jumlah Laporan)</option>
              <option value="avgRating">Rata-rata Rating Kualitas</option>
            </select>
          </div>

          {/* Search Term */}
          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-500 uppercase font-mono">Cari Nama / NIP</label>
            <div className="relative">
              <input
                type="text"
                placeholder="Ketik nama atau NIP..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs border border-slate-200 bg-white pl-8 pr-3 py-2 rounded-xl focus:ring-2 focus:ring-orange-500"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Leaderboard Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        {rankings.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <Award className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="font-bold text-sm">Tidak ada data peringkat ditemukan</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Cobalah sesuaikan filter pencarian atau kategori jabatan Anda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500 font-mono tracking-wider">
                  <th className="py-3.5 px-4 text-center w-16">Peringkat</th>
                  <th className="py-3.5 px-4">Pegawai</th>
                  <th className="py-3.5 px-4 text-center">Bintang Laporan</th>
                  <th className="py-3.5 px-4 text-center">Bintang Presensi</th>
                  <th className="py-3.5 px-4 text-center">Rerata Rating</th>
                  <th className="py-3.5 px-4 text-center bg-amber-50/50 text-amber-800 font-extrabold border-l border-amber-100">Total Bintang</th>
                  <th className="py-3.5 px-4 text-center print:hidden">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rankings.map((u, index) => {
                  const isExpanded = expandedUserId === u.id;
                  return (
                    <React.Fragment key={u.id}>
                      <tr
                        className={`hover:bg-slate-50/50 transition-colors ${
                          index < 3 ? "bg-amber-50/5" : ""
                        }`}
                      >
                        {/* Rank Icon / Number */}
                        <td className="py-4 px-4 text-center align-middle font-sans font-bold">
                          <div className="flex justify-center">{getRankBadge(index)}</div>
                        </td>

                        {/* Profile Photo and Details */}
                        <td className="py-4 px-4 align-middle">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full border border-slate-200 bg-slate-100 overflow-hidden shrink-0">
                              <img
                                src={resolveProfileImage(
                                  u.fotoProfile || u.fotoProfileAsli,
                                  u.namaLengkap
                                )}
                                className="w-full h-full object-cover"
                                alt={u.namaLengkap}
                              />
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-extrabold text-slate-900 text-xs truncate leading-tight flex items-center gap-1.5">
                                {u.namaLengkap}
                                {index === 0 && (
                                  <span className="bg-yellow-100 text-yellow-800 text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase font-mono tracking-wide flex items-center gap-0.5 shadow-xs">
                                    <Sparkles className="w-2.5 h-2.5 fill-yellow-500 text-yellow-600" /> MVP
                                  </span>
                                )}
                              </h4>
                              <p className="text-[10px] text-slate-500 font-medium mt-0.5 truncate max-w-xs">
                                {u.jabatan} • <span className="italic">{u.divisi || "Tanpa Divisi"}</span>
                              </p>
                              {u.nip && (
                                <p className="text-[9px] font-mono text-slate-400 mt-0.5">NIP: {u.nip}</p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Report Stars Rating */}
                        <td className="py-4 px-4 text-center align-middle font-mono font-bold text-slate-700">
                          <div className="flex flex-col items-center">
                            <span className="text-sm text-slate-800">{u.reportStars}</span>
                            <span className="text-[9px] text-slate-400 font-sans font-normal">
                              {u.approvedCount}/{u.reportCount} lap. disetujui
                            </span>
                          </div>
                        </td>

                        {/* Presensi Stars Rating */}
                        <td className="py-4 px-4 text-center align-middle font-mono font-bold text-slate-700">
                          <div className="flex flex-col items-center">
                            <span className="text-sm text-indigo-600">{u.presensiStars}</span>
                            <span className="text-[9px] text-slate-400 font-sans font-normal">
                              {u.onTimeCheckIns} Tepat Waktu • {u.totalPresensiDays} Hari
                            </span>
                          </div>
                        </td>

                        {/* Average Rating */}
                        <td className="py-4 px-4 text-center align-middle">
                          <div className="flex flex-col items-center">
                            <div className="flex items-center gap-1 text-amber-500 font-black font-mono text-sm">
                              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                              {u.avgRating.toFixed(1)}
                            </div>
                            <span className="text-[9px] text-slate-400 font-sans">skor rata-rata</span>
                          </div>
                        </td>

                        {/* Total Stars Sum */}
                        <td className="py-4 px-4 text-center align-middle bg-amber-50/20 font-mono font-black text-base text-amber-700 border-l border-amber-100">
                          {u.totalStars}
                        </td>

                        {/* Accordion / Expand Action */}
                        <td className="py-4 px-4 text-center align-middle print:hidden">
                          <button
                            onClick={() =>
                              setExpandedUserId(isExpanded ? null : u.id)
                            }
                            className="inline-flex items-center justify-center p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                      </tr>

                      {/* Expanded Section showing stats & reports detail */}
                      {isExpanded && (
                        <tr className="bg-slate-50/70 border-t border-b border-slate-200">
                          <td colSpan={7} className="p-5">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-in slide-in-from-top-1 duration-200 font-sans">
                              {/* Left detail column - general information */}
                              <div className="space-y-4">
                                <h5 className="font-extrabold text-slate-800 text-xs font-mono uppercase tracking-wider flex items-center gap-1.5">
                                  <Info className="w-3.5 h-3.5 text-indigo-500" />
                                  Metrik Penilaian &amp; Presensi
                                </h5>

                                <div className="grid grid-cols-2 gap-3">
                                  <div className="bg-white border border-slate-100 p-3 rounded-xl shadow-2xs space-y-1">
                                    <span className="text-[9px] font-black text-slate-400 uppercase font-mono">Presentase Kehadiran</span>
                                    <p className="text-base font-black font-mono text-slate-800">
                                      {u.totalPresensiDays > 0 ? `${Math.min(100, Math.round((u.onTimeCheckIns / u.totalPresensiDays) * 100))}%` : "0%"}
                                    </p>
                                    <p className="text-[9px] text-slate-500">Kesesuaian jam check-in WIB</p>
                                  </div>

                                  <div className="bg-white border border-slate-100 p-3 rounded-xl shadow-2xs space-y-1">
                                    <span className="text-[9px] font-black text-slate-400 uppercase font-mono">Rasio Persetujuan</span>
                                    <p className="text-base font-black font-mono text-emerald-600">
                                      {u.reportCount > 0 ? `${Math.round((u.approvedCount / u.reportCount) * 100)}%` : "0%"}
                                    </p>
                                    <p className="text-[9px] text-slate-500">Laporan disetujui / total terkirim</p>
                                  </div>

                                  <div className="bg-white border border-slate-100 p-3 rounded-xl shadow-2xs space-y-1">
                                    <span className="text-[9px] font-black text-slate-400 uppercase font-mono">Rincian Check-In</span>
                                    <p className="text-xs font-bold text-slate-800">
                                      {u.onTimeCheckIns} Hari Tepat Waktu
                                    </p>
                                    <p className="text-[9px] text-slate-500">Batas toleransi maksimal 08:00 WIB</p>
                                  </div>

                                  <div className="bg-white border border-slate-100 p-3 rounded-xl shadow-2xs space-y-1">
                                    <span className="text-[9px] font-black text-slate-400 uppercase font-mono">Rincian Check-Out</span>
                                    <p className="text-xs font-bold text-slate-800">
                                      {u.validCheckOuts} Hari Tepat Waktu
                                    </p>
                                    <p className="text-[9px] text-slate-500">Sesuai ketentuan jam keluar WIB</p>
                                  </div>
                                </div>

                                <div className="bg-white border border-slate-100 p-3.5 rounded-xl shadow-2xs">
                                  <span className="text-[9px] font-black text-slate-400 uppercase font-mono block mb-2">Profil Kepegawaian</span>
                                  <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs font-medium">
                                    <div>
                                      <p className="text-[9px] text-slate-400 uppercase font-mono">Nama Lengkap</p>
                                      <p className="text-slate-800">{u.namaLengkap}</p>
                                    </div>
                                    <div>
                                      <p className="text-[9px] text-slate-400 uppercase font-mono">Pangkat/Golongan</p>
                                      <p className="text-slate-800">{u.pangkatGolongan || "-"}</p>
                                    </div>
                                    <div>
                                      <p className="text-[9px] text-slate-400 uppercase font-mono">Nomor Handphone</p>
                                      <p className="text-slate-800">{u.nomorPhone || "-"}</p>
                                    </div>
                                    <div>
                                      <p className="text-[9px] text-slate-400 uppercase font-mono">Email Utama</p>
                                      <p className="text-slate-800 break-all">{u.email || "-"}</p>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Right detail column - recent activities / reports list */}
                              <div className="space-y-4">
                                <h5 className="font-extrabold text-slate-800 text-xs font-mono uppercase tracking-wider flex items-center gap-1.5">
                                  <FileText className="w-3.5 h-3.5 text-amber-500" />
                                  5 Laporan Aktivitas Terakhir
                                </h5>

                                <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1.5 custom-scrollbar">
                                  {u.recentReports.length === 0 ? (
                                    <p className="text-xs italic text-slate-400 text-center py-6 bg-white border border-slate-100 rounded-xl">
                                      Belum ada laporan terkirim oleh pegawai ini.
                                    </p>
                                  ) : (
                                    u.recentReports.map((rep: any) => (
                                      <div
                                        key={rep.id}
                                        className="bg-white border border-slate-100 p-3 rounded-xl shadow-3xs hover:border-slate-200 transition-colors space-y-1.5"
                                      >
                                        <div className="flex justify-between items-start gap-2">
                                          <h6 className="font-bold text-slate-800 text-xs truncate flex-1" title={rep.judul}>
                                            {rep.judul}
                                          </h6>
                                          <div className="flex items-center gap-1 shrink-0">
                                            {rep.status === "Disetujui" ? (
                                              <span className="bg-emerald-50 text-emerald-700 text-[9px] font-bold px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-0.5">
                                                ✓ Disetujui
                                              </span>
                                            ) : rep.status === "Pending" ? (
                                              <span className="bg-orange-50 text-orange-700 text-[9px] font-bold px-1.5 py-0.5 rounded border border-orange-200">
                                                ⏱ Menunggu
                                              </span>
                                            ) : (
                                              <span className="bg-rose-50 text-rose-700 text-[9px] font-bold px-1.5 py-0.5 rounded border border-rose-200">
                                                {rep.status}
                                              </span>
                                            )}
                                          </div>
                                        </div>

                                        <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed" title={rep.uraian}>
                                          {rep.uraian}
                                        </p>

                                        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1.5 border-t border-slate-50">
                                          <span className="font-mono flex items-center gap-1">
                                            <Calendar className="w-3 h-3 text-slate-400" />
                                            {rep.tanggal}
                                          </span>
                                          {rep.rating && (
                                            <div className="flex items-center gap-0.5 text-amber-500 font-bold">
                                              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                                              <span>{rep.rating} / 5</span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Guide/Legend Information */}
      <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl flex items-start gap-3 print:hidden">
        <Info className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h5 className="text-xs font-bold text-slate-800">Ketentuan Perhitungan Bintang Kinerja</h5>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Papan peringkat ini diperbarui secara berkala dan otomatis berdasarkan:
          </p>
          <ul className="list-disc list-inside text-[11px] text-slate-500 space-y-1 pl-1">
            <li>
              <strong className="text-slate-700">Bintang Laporan:</strong> Akumulasi bintang (<span className="text-amber-500">★ 1 - 5</span>) yang Anda berikan pada setiap laporan harian staf pelaksana/pendukung yang <span className="text-emerald-600 font-bold">Disetujui</span>.
            </li>
            <li>
              <strong className="text-slate-700">Bintang Presensi:</strong> Diperoleh +1 bintang jika check-in sebelum <strong className="text-slate-700">08:00 WIB</strong>, +1 bintang jika check-out di atas <strong className="text-slate-700">16:01 WIB</strong> (Senin-Kamis) atau <strong className="text-slate-700">16:31 WIB</strong> (Jumat), serta bonus +1 bintang jika melakukan presensi penuh (masuk &amp; pulang).
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
