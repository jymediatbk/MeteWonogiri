import React, { useMemo } from "react";
import {
  UserProfile,
  LaporanHarian,
  GalleryPhoto,
  PhotoAlbum,
} from "../types";
import {
  FileText,
  CheckCircle,
  Star,
  Target,
  Award,
  Crown,
  Lock,
  Globe,
  Image as ImageIcon,
  ChevronRight,
  TrendingUp,
  Archive,
  Clock,
  ShieldCheck,
  FolderOpen,
} from "lucide-react";
import {
  loadJadwalAssignments,
  loadTugasKhususLaporan,
  loadHistoryKompetensi,
  loadArsip,
  loadKepegawaianDocs,
} from "../utils/storage";

interface IntegratedInfographicsProps {
  currentUser: UserProfile | null;
  isSuperadmin: boolean;
  reports: LaporanHarian[];
  latestPhotos: GalleryPhoto[];
  latestPhotoAlbums: PhotoAlbum[];
  users: UserProfile[];
  onNavigateTab: (tab: string, initialSubTab?: string) => void;
}

export default function IntegratedInfographics({
  currentUser,
  isSuperadmin,
  reports,
  latestPhotos,
  latestPhotoAlbums,
  users,
  onNavigateTab,
}: IntegratedInfographicsProps) {
  const isOperator = currentUser?.jabatan === "Operator";
  const isPendukung = currentUser?.jabatan === "Pegawai Pendukung";
  const divisionName = currentUser?.divisi || "Hukum & SDM";

  // 1. DASHBOARD DIVISI STATS
  const divisionReports = useMemo(() => {
    if (isSuperadmin || isOperator) {
      return reports.filter((r) => !r._deleted);
    }
    return reports.filter((r) => r.authorDivisi === divisionName && !r._deleted);
  }, [reports, currentUser, isSuperadmin, isOperator, divisionName]);

  const totalLaporanDiv = divisionReports.length;
  const disetujuiDiv = divisionReports.filter((r) => r.status === "Disetujui").length;
  const totalStarsDiv = divisionReports.reduce((sum, r) => sum + (r.rating || 0), 0);
  const averageRatingDiv = useMemo(() => {
    const rated = divisionReports.filter((r) => r.rating !== undefined && r.rating !== null && r.rating > 0);
    if (rated.length === 0) return "0.0";
    const sum = rated.reduce((acc, curr) => acc + (curr.rating || 0), 0);
    return (sum / rated.length).toFixed(1);
  }, [divisionReports]);

  // 2. TUGAS KHUSUS STATS
  const assignments = useMemo(() => {
    const all = loadJadwalAssignments();
    if (isSuperadmin || isOperator) {
      return all.filter((a) => a.tipe !== "Libur");
    }
    return all.filter((a) => a.userId === currentUser?.id && a.tipe !== "Libur");
  }, [currentUser, isSuperadmin, isOperator]);

  const tkReports = useMemo(() => {
    const all = loadTugasKhususLaporan();
    if (isSuperadmin || isOperator) {
      return all.filter((r) => !r._deleted);
    }
    return all.filter((r) => r.userId === currentUser?.id && !r._deleted);
  }, [currentUser, isSuperadmin, isOperator]);

  const completedTasks = tkReports.length;

  const upcomingTasks = useMemo(() => {
    const todayStr = new Date().toISOString().split("T")[0];
    return assignments.filter((a) => {
      const isFuture = a.tanggal >= todayStr;
      const isCompleted = tkReports.some((r) => r.assignmentId === a.id);
      return isFuture && !isCompleted;
    }).length;
  }, [assignments, tkReports]);

  // 3. HISTORI KOMPETENSI STATS
  const competencyRecords = useMemo(() => {
    return loadHistoryKompetensi().filter((r) => !r._deleted);
  }, []);

  const isEligiblePegawai = (userObj: any) => {
    if (!userObj) return false;
    const username = (userObj.username || "").toLowerCase();
    const namaLengkap = (userObj.namaLengkap || "").toLowerCase();
    const jabatan = (userObj.jabatan || "").toLowerCase();
    if (username.includes("superadmin") || username.includes("admin")) return false;
    if (namaLengkap.includes("superadmin") || namaLengkap.includes("admin")) return false;
    if (jabatan.includes("superadmin") || jabatan.includes("admin")) return false;
    if (jabatan.includes("operator")) return false;
    if (jabatan.includes("pendukung") || userObj.isPegawaiPendukung) return false;
    return true;
  };

  const leaderboardItems = useMemo(() => {
    const userStatsMap: Record<string, { userId: string; namaLengkap: string; totalJP: number; trainingCount: number }> = {};

    users.filter(isEligiblePegawai).forEach((u) => {
      userStatsMap[u.id] = {
        userId: u.id,
        namaLengkap: u.namaLengkap,
        totalJP: 0,
        trainingCount: 0,
      };
    });

    competencyRecords.forEach((rec) => {
      if (rec.status === "Lulus") {
        const recordUser = users.find((u) => u.id === rec.userId);
        const isEligible = recordUser
          ? isEligiblePegawai(recordUser)
          : isEligiblePegawai({
              namaLengkap: rec.userName,
              jabatan: rec.userJabatan,
            });

        if (isEligible) {
          if (!userStatsMap[rec.userId]) {
            userStatsMap[rec.userId] = {
              userId: rec.userId,
              namaLengkap: rec.userName || "Staf",
              totalJP: 0,
              trainingCount: 0,
            };
          }
          userStatsMap[rec.userId].totalJP += rec.jumlahJp;
          userStatsMap[rec.userId].trainingCount += 1;
        }
      }
    });

    return Object.values(userStatsMap).sort((a, b) => {
      if (b.totalJP !== a.totalJP) return b.totalJP - a.totalJP;
      return b.trainingCount - a.trainingCount;
    });
  }, [users, competencyRecords]);

  const userRankIndex = useMemo(() => {
    if (!currentUser) return -1;
    return leaderboardItems.findIndex((item) => item.userId === currentUser.id);
  }, [leaderboardItems, currentUser]);

  const userRank = userRankIndex !== -1 ? userRankIndex + 1 : null;
  const userJP = useMemo(() => {
    if (!currentUser) return 0;
    // Calculate sum for current user specifically as a fallback or double-check
    return competencyRecords
      .filter((rec) => rec.userId === currentUser.id && rec.status === "Lulus")
      .reduce((sum, rec) => sum + (rec.jumlahJp || 0), 0);
  }, [competencyRecords, currentUser]);

  const topUser = leaderboardItems[0];

  // 4. GALERI FOTO STATS
  const photosCount = useMemo(() => {
    let publicCount = 0;
    let privateCount = 0;

    latestPhotos.forEach((p) => {
      if (p._deleted) return;
      const album = latestPhotoAlbums.find((a) => a.id === p.albumId && !a._deleted);
      if (album) {
        if (album.privacy === "private") {
          privateCount++;
        } else {
          publicCount++;
        }
      } else {
        publicCount++;
      }
    });

    return { publicCount, privateCount };
  }, [latestPhotos, latestPhotoAlbums]);

  // Integrated complete vs incomplete metric calculations
  const pendingDiv = useMemo(() => {
    return divisionReports.filter((r) => r.status === "Pending").length;
  }, [divisionReports]);

  const revisiDiv = useMemo(() => {
    return divisionReports.filter((r) => r.status === "Direvisi").length;
  }, [divisionReports]);

  const draftDiv = useMemo(() => {
    return divisionReports.filter((r) => r.status === "Draft").length;
  }, [divisionReports]);

  const incompleteLaporan = pendingDiv + revisiDiv + draftDiv;
  const kelengkapanLaporan = useMemo(() => {
    if (totalLaporanDiv === 0) return 0;
    return Math.round((disetujuiDiv / totalLaporanDiv) * 100);
  }, [disetujuiDiv, totalLaporanDiv]);

  // Tugas khusus metrics
  const totalTasks = useMemo(() => assignments.length, [assignments]);
  const incompleteTasks = useMemo(() => {
    const diff = totalTasks - completedTasks;
    return diff > 0 ? diff : 0;
  }, [totalTasks, completedTasks]);

  const kelengkapanTasks = useMemo(() => {
    if (totalTasks === 0) return 0;
    return Math.round((completedTasks / totalTasks) * 100);
  }, [completedTasks, totalTasks]);

  // Competency metrics
  const userCompRecords = useMemo(() => {
    if (isSuperadmin || isOperator) {
      return competencyRecords;
    }
    return competencyRecords.filter((r) => r.userId === currentUser?.id);
  }, [competencyRecords, currentUser, isSuperadmin, isOperator]);

  const totalComp = useMemo(() => userCompRecords.length, [userCompRecords]);
  const lulusComp = useMemo(() => {
    return userCompRecords.filter((r) => r.status === "Lulus").length;
  }, [userCompRecords]);

  const tidakLulusComp = useMemo(() => {
    return userCompRecords.filter((r) => r.status === "Tidak Lulus").length;
  }, [userCompRecords]);

  const kelengkapanComp = useMemo(() => {
    if (totalComp === 0) return 0;
    return Math.round((lulusComp / totalComp) * 100);
  }, [lulusComp, totalComp]);

  // Album/Photo metrics
  const activeAlbums = useMemo(() => {
    return latestPhotoAlbums.filter((a) => !a._deleted);
  }, [latestPhotoAlbums]);

  const totalAlbumsCount = useMemo(() => activeAlbums.length, [activeAlbums]);

  const albumsWithPhotosCount = useMemo(() => {
    return activeAlbums.filter((a) =>
      latestPhotos.some((p) => p.albumId === a.id && !p._deleted)
    ).length;
  }, [activeAlbums, latestPhotos]);

  const emptyAlbumsCount = useMemo(() => {
    const diff = totalAlbumsCount - albumsWithPhotosCount;
    return diff > 0 ? diff : 0;
  }, [totalAlbumsCount, albumsWithPhotosCount]);

  const kelengkapanPhotos = useMemo(() => {
    if (totalAlbumsCount === 0) return 0;
    return Math.round((albumsWithPhotosCount / totalAlbumsCount) * 100);
  }, [albumsWithPhotosCount, totalAlbumsCount]);

  // 5. DOKUMEN SAYA, ARSIP, KEPEGAWAIAN STATS
  const myDocuments = useMemo(() => {
    try {
      const raw = localStorage.getItem("mete_wonogiri_dokumenLaporan");
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.filter((d: any) => !d._deleted && d.userId === currentUser?.id) : [];
    } catch {
      return [];
    }
  }, [currentUser]);

  const docxCount = myDocuments.filter((d) => d.type === "docx").length;
  const xlsxCount = myDocuments.filter((d) => d.type === "xlsx").length;
  const totalMyDocs = myDocuments.length;

  const archiveDocs = useMemo(() => {
    try {
      return loadArsip().filter((a) => !a._deleted);
    } catch {
      return [];
    }
  }, []);

  const totalArchiveDocs = archiveDocs.length;
  const activeArchiveCount = archiveDocs.filter((a) => {
    const createYear = a.tahun ? Number(a.tahun) : new Date().getFullYear();
    const currentYear = new Date().getFullYear();
    const diffYears = currentYear - createYear;
    const retensiAktif = a.retensiAktifTahun ? Number(a.retensiAktifTahun) : 0;
    return diffYears <= retensiAktif;
  }).length;
  const inactiveArchiveCount = totalArchiveDocs - activeArchiveCount;

  const kepegawaianDocsList = useMemo(() => {
    try {
      const list = loadKepegawaianDocs();
      return Array.isArray(list) ? list.filter((d: any) => !d._deleted && d.userId === currentUser?.id) : [];
    } catch {
      return [];
    }
  }, [currentUser]);

  const totalKepegawaianDocs = kepegawaianDocsList.length;
  const bpjsDocsCount = kepegawaianDocsList.filter((d) => d.tipeDokumen?.toLowerCase().includes("bpjs")).length;
  const skDocsCount = kepegawaianDocsList.filter((d) => d.tipeDokumen?.toLowerCase().includes("sk") || d.tipeDokumen?.toLowerCase().includes("surat keputusan")).length;

  return (
    <div className="bg-slate-50/40 border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
      {/* Header section with enhanced spacing and legible fonts */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/60 pb-4">
        <div className="text-left">
          <h3 className="text-sm md:text-base font-black text-slate-900 flex items-center gap-2 uppercase tracking-wide">
            <span className="p-1.5 bg-orange-100 text-orange-600 rounded-xl shrink-0">
              <TrendingUp className="w-4 h-4" />
            </span>
            Infografis Ringkasan Data Terpadu
          </h3>
          <p className="text-xs text-slate-500 mt-1 font-sans">
            Pemantauan kepatuhan administrasi, capaian indikator, dan status kelengkapan data harian secara real-time.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 bg-white px-3.5 py-1.5 rounded-full border border-slate-200 shadow-2xs">
          <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
          <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider font-mono">
            Sinkronisasi 2026
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* CARD 2: TUGAS KHUSUS */}
        <div
          onClick={() => {
            if (!isSuperadmin && !isOperator) {
              onNavigateTab("tugas_khusus_user");
            }
          }}
          className={`bg-white hover:bg-slate-50/30 rounded-xl border border-slate-200 p-5 flex flex-col justify-between group transition-all duration-300 relative overflow-hidden shadow-2xs ${
            !isSuperadmin && !isOperator
              ? "cursor-pointer hover:border-indigo-400 hover:shadow-xs"
              : ""
          }`}
        >
          <div className="absolute right-0 top-0 w-24 h-24 bg-gradient-to-bl from-indigo-500/5 to-transparent rounded-full pointer-events-none" />
          
          <div className="space-y-3.5 text-left">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest font-mono">
                Tugas Khusus
              </span>
              <span className="p-2 bg-indigo-50 text-indigo-600 rounded-xl group-hover:scale-105 transition-transform">
                <Target className="w-4 h-4" />
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h4 className="text-2xl font-black text-slate-800 font-mono tracking-tight leading-none">
                  {totalTasks}
                </h4>
                <p className="text-[11px] text-slate-500 font-bold mt-1">
                  Total Alokasi Tugas
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="bg-indigo-50 text-indigo-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full font-mono border border-indigo-100">
                  {kelengkapanTasks}% Selesai
                </span>
              </div>
            </div>

            {/* Kelengkapan Progress Bar */}
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                style={{ width: `${kelengkapanTasks}%` }}
              />
            </div>

            {/* Complete vs Incomplete Breakdown */}
            <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-slate-100 text-[11px] font-mono">
              <div className="space-y-1 border-r border-slate-100 pr-2">
                <p className="text-slate-400 uppercase tracking-tight text-[9px] font-extrabold">Lengkap</p>
                <p className="text-indigo-600 font-extrabold flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                  {completedTasks} <span className="font-normal text-slate-400 text-[9px]">(Selesai)</span>
                </p>
              </div>
              <div className="space-y-1 pl-1">
                <p className="text-slate-400 uppercase tracking-tight text-[9px] font-extrabold">Belum Lengkap</p>
                <p className="text-rose-600 font-extrabold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                  {incompleteTasks} <span className="font-normal text-slate-400 text-[9px]">(Sisa Tugas)</span>
                </p>
              </div>
            </div>

            {/* Tiny details of incomplete items */}
            {incompleteTasks > 0 && (
              <div className="text-[10px] text-slate-500 font-mono bg-slate-50 p-2 rounded-lg flex justify-between gap-1.5 border border-slate-100">
                <span>Akan Datang: <strong className="text-slate-700 font-bold">{upcomingTasks}</strong></span>
                <span>Belum Lapor: <strong className="text-slate-700 font-bold">{incompleteTasks}</strong></span>
              </div>
            )}
          </div>

          <div className="mt-3.5 flex items-center justify-between text-xs font-bold text-indigo-600 font-sans border-t border-slate-100 pt-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <span>Buka Panel Tugas</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* CARD 3: HISTORI KOMPETENSI */}
        <div
          onClick={() => {
            if (!isSuperadmin && !isOperator) {
              onNavigateTab("history_kompetensi");
            }
          }}
          className={`bg-white hover:bg-slate-50/30 rounded-xl border border-slate-200 p-5 flex flex-col justify-between group transition-all duration-300 relative overflow-hidden shadow-2xs ${
            !isSuperadmin && !isOperator
              ? "cursor-pointer hover:border-amber-400 hover:shadow-xs"
              : ""
          }`}
        >
          <div className="absolute right-0 top-0 w-24 h-24 bg-gradient-to-bl from-amber-500/5 to-transparent rounded-full pointer-events-none" />
          
          <div className="space-y-3.5 text-left">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest font-mono">
                Histori Kompetensi
              </span>
              <span className="p-2 bg-amber-50 text-amber-500 rounded-xl group-hover:scale-105 transition-transform">
                <Award className="w-4 h-4" />
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h4 className="text-2xl font-black text-slate-800 font-mono tracking-tight leading-none flex items-baseline gap-1">
                  {userRankIndex !== -1 ? userJP : (topUser?.totalJP || 0)}
                  <span className="text-xs font-bold text-slate-500 font-sans">JP</span>
                </h4>
                <p className="text-[11px] text-slate-500 font-bold mt-1">
                  Pelajaran Terpilih Valid
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="bg-amber-50 text-amber-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full font-mono border border-amber-100">
                  {kelengkapanComp}% Kelulusan
                </span>
              </div>
            </div>

            {/* Kelengkapan Progress Bar */}
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 rounded-full transition-all duration-500"
                style={{ width: `${kelengkapanComp}%` }}
              />
            </div>

            {/* Complete vs Incomplete Breakdown */}
            <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-slate-100 text-[11px] font-mono">
              <div className="space-y-1 border-r border-slate-100 pr-2">
                <p className="text-slate-400 uppercase tracking-tight text-[9px] font-extrabold">Lengkap</p>
                <p className="text-amber-600 font-extrabold flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                  {lulusComp} <span className="font-normal text-slate-400 text-[9px]">(Lulus)</span>
                </p>
              </div>
              <div className="space-y-1 pl-1">
                <p className="text-slate-400 uppercase tracking-tight text-[9px] font-extrabold">Belum Lengkap</p>
                <p className="text-rose-600 font-extrabold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                  {tidakLulusComp} <span className="font-normal text-slate-400 text-[9px]">(Gagal)</span>
                </p>
              </div>
            </div>

            {/* Tiny details of incomplete items */}
            <div className="text-[10px] text-slate-500 font-mono bg-slate-50 p-2 rounded-lg truncate border border-slate-100">
              {userRank !== null ? (
                <span>Posisi Anda: <strong className="text-slate-700 font-bold">Rank #{userRank}</strong></span>
              ) : topUser ? (
                <span className="truncate">Top: <strong className="text-slate-700 font-bold truncate">{topUser.namaLengkap}</strong></span>
              ) : (
                <span>Belum ada data pelatihan</span>
              )}
            </div>
          </div>

          <div className="mt-3.5 flex items-center justify-between text-xs font-bold text-amber-600 font-sans border-t border-slate-100 pt-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <span>Buka Kompetensi</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* CARD 4: GALERI FOTO */}
        <div
          onClick={() => {
            onNavigateTab("galeri_foto");
          }}
          className="bg-white hover:bg-slate-50/30 rounded-xl border border-slate-200 p-5 flex flex-col justify-between group transition-all duration-300 relative overflow-hidden shadow-2xs cursor-pointer hover:border-rose-400 hover:shadow-xs"
        >
          <div className="absolute right-0 top-0 w-24 h-24 bg-gradient-to-bl from-rose-500/5 to-transparent rounded-full pointer-events-none" />
          
          <div className="space-y-3.5 text-left">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest font-mono">
                Album &amp; Dokumentasi
              </span>
              <span className="p-2 bg-rose-50 text-rose-600 rounded-xl group-hover:scale-105 transition-transform">
                <ImageIcon className="w-4 h-4" />
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h4 className="text-2xl font-black text-slate-800 font-mono tracking-tight leading-none">
                  {totalAlbumsCount}
                </h4>
                <p className="text-[11px] text-slate-500 font-bold mt-1">
                  Total Album Foto
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="bg-rose-50 text-rose-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full font-mono border border-rose-100">
                  {kelengkapanPhotos}% Terisi
                </span>
              </div>
            </div>

            {/* Kelengkapan Progress Bar */}
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-rose-500 rounded-full transition-all duration-500"
                style={{ width: `${kelengkapanPhotos}%` }}
              />
            </div>

            {/* Complete vs Incomplete Breakdown */}
            <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-slate-100 text-[11px] font-mono">
              <div className="space-y-1 border-r border-slate-100 pr-2">
                <p className="text-slate-400 uppercase tracking-tight text-[9px] font-extrabold">Lengkap</p>
                <p className="text-rose-600 font-extrabold flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                  {albumsWithPhotosCount} <span className="font-normal text-slate-400 text-[9px]">(Terisi)</span>
                </p>
              </div>
              <div className="space-y-1 pl-1">
                <p className="text-slate-400 uppercase tracking-tight text-[9px] font-extrabold">Belum Lengkap</p>
                <p className="text-amber-600 font-extrabold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                  {emptyAlbumsCount} <span className="font-normal text-slate-400 text-[9px]">(Kosong)</span>
                </p>
              </div>
            </div>

            {/* Tiny details of incomplete items */}
            <div className="text-[10px] text-slate-500 font-mono bg-slate-50 p-2 rounded-lg flex justify-between gap-1.5 border border-slate-100">
              <span>Publik: <strong className="text-slate-700 font-bold">{photosCount.publicCount}</strong></span>
              <span>Pribadi: <strong className="text-slate-700 font-bold">{photosCount.privateCount}</strong></span>
            </div>
          </div>

          <div className="mt-3.5 flex items-center justify-between text-xs font-bold text-rose-600 font-sans border-t border-slate-100 pt-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <span>Buka Galeri Dokumentasi</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* CARD 5: DOKUMEN (Pusat Dokumen KPU Wonogiri) */}
        <div
          onClick={() => {
            onNavigateTab("dokumen_hub");
          }}
          className="bg-white hover:bg-slate-50/30 rounded-xl border border-slate-200 p-5 flex flex-col justify-between group transition-all duration-300 relative overflow-hidden shadow-2xs cursor-pointer hover:border-orange-400 hover:shadow-xs text-left"
        >
          <div className="absolute right-0 top-0 w-24 h-24 bg-gradient-to-bl from-orange-500/5 to-transparent rounded-full pointer-events-none" />
          
          <div className="space-y-3.5 text-left">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest font-mono">
                Dokumen
              </span>
              <span className="p-2 bg-orange-50 text-orange-600 rounded-xl group-hover:scale-105 transition-transform">
                <FolderOpen className="w-4 h-4" />
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h4 className="text-2xl font-black text-slate-800 font-mono tracking-tight leading-none">
                  {totalMyDocs + totalArchiveDocs + totalKepegawaianDocs}
                </h4>
                <p className="text-[11px] text-slate-500 font-bold mt-1">
                  Total Berkas Digital
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="bg-orange-50 text-orange-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full font-mono border border-orange-100">
                  {totalMyDocs + totalKepegawaianDocs > 0 ? Math.round(((totalMyDocs + totalKepegawaianDocs) / (totalMyDocs + totalArchiveDocs + totalKepegawaianDocs || 1)) * 100) : 100}% Berkas Saya
                </span>
              </div>
            </div>

            {/* Kelengkapan Progress Bar */}
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-orange-500 rounded-full transition-all duration-500"
                style={{ width: `${totalMyDocs + totalKepegawaianDocs > 0 ? Math.round(((totalMyDocs + totalKepegawaianDocs) / (totalMyDocs + totalArchiveDocs + totalKepegawaianDocs || 1)) * 100) : 100}%` }}
              />
            </div>

            {/* Complete vs Incomplete Breakdown */}
            <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-slate-100 text-[11px] font-mono">
              <div className="space-y-1 border-r border-slate-100 pr-2">
                <p className="text-slate-400 uppercase tracking-tight text-[9px] font-extrabold">Laporan Saya</p>
                <p className="text-orange-600 font-extrabold flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  {totalMyDocs} <span className="font-normal text-slate-400 text-[9px]">(Lapor)</span>
                </p>
              </div>
              <div className="space-y-1 pl-1">
                <p className="text-slate-400 uppercase tracking-tight text-[9px] font-extrabold">Arsip Dinas</p>
                <p className="text-amber-600 font-extrabold flex items-center gap-1">
                  <Archive className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                  {totalArchiveDocs} <span className="font-normal text-slate-400 text-[9px]">(Arsip)</span>
                </p>
              </div>
            </div>

            {/* Tiny details of incomplete items */}
            <div className="text-[10px] text-slate-500 font-mono bg-slate-50 p-2 rounded-lg flex justify-between gap-1.5 border border-slate-100">
              <span>Kepegawaian: <strong className="text-slate-700 font-bold">{totalKepegawaianDocs}</strong></span>
              <span>Arsip Aktif: <strong className="text-slate-700 font-bold">{activeArchiveCount}</strong></span>
            </div>
          </div>

          <div className="mt-3.5 flex items-center justify-between text-xs font-bold text-orange-600 font-sans border-t border-slate-100 pt-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <span>Buka Pusat Dokumen KPU</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>
      </div>
    </div>
  );
}
