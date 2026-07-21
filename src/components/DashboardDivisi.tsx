import React, { useMemo, useState, useEffect } from "react";
import {
  UserProfile,
  LaporanHarian,
  GalleryPhoto,
  DokumenKepegawaian,
  PhotoAlbum,
} from "../types";
import {
  Users,
  FileText,
  CheckCircle,
  Star,
  Activity,
  Award,
  Image as ImageIcon,
  FolderOpen,
} from "lucide-react";

interface DashboardDivisiProps {
  currentUser: UserProfile;
  users: UserProfile[];
  reports: LaporanHarian[];
  galleryPhotos: GalleryPhoto[];
  photoAlbums: PhotoAlbum[];
  docs: DokumenKepegawaian[];
  onPegawaiClick?: (pegawaiId: string) => void;
  selectedDivisi?: string;
  onDivisiChange?: (divisi: string) => void;
}

const DIVISIONS_LIST = [
  "Teknis Penyelenggaraan Pemilu, Partisipasi & Hubmas",
  "Perencanaan, Data dan Informasi",
  "Hukum dan SDM",
  "Keuangan, Umum, dan Logistik",
];

export default function DashboardDivisi({
  currentUser,
  users,
  reports,
  galleryPhotos,
  photoAlbums,
  docs,
  onPegawaiClick,
  selectedDivisi,
  onDivisiChange,
}: DashboardDivisiProps) {
  const [localActiveDivisi, setLocalActiveDivisi] = useState(
    selectedDivisi ||
      currentUser.divisi ||
      "Teknis Penyelenggaraan Pemilu, Partisipasi & Hubmas"
  );

  useEffect(() => {
    if (selectedDivisi) {
      setLocalActiveDivisi(selectedDivisi);
    }
  }, [selectedDivisi]);

  const activeDivisi = selectedDivisi || localActiveDivisi;

  const handleDivisiChange = (newDivisi: string) => {
    setLocalActiveDivisi(newDivisi);
    if (onDivisiChange) {
      onDivisiChange(newDivisi);
    }
  };

  const divisionUsers = useMemo(() => {
    return users.filter(
      (u) =>
        u.divisi === activeDivisi &&
        !u._deleted &&
        u.jabatan !== "Operator" &&
        !(activeDivisi === "Hukum dan SDM" && u.jabatan === "Pegawai Pendukung"),
    );
  }, [users, activeDivisi]);

  const divisionReports = useMemo(() => {
    return reports.filter(
      (r) =>
        r.authorDivisi === activeDivisi &&
        !r._deleted &&
        !(activeDivisi === "Hukum dan SDM" && r.authorRole === "Pegawai Pendukung"),
    );
  }, [reports, activeDivisi]);

  const approvedReports = divisionReports.filter(
    (r) => r.status === "Disetujui",
  );

  const averageRating = useMemo(() => {
    const ratedReports = divisionReports.filter(
      (r) => r.rating !== undefined && r.rating !== null,
    );
    if (ratedReports.length === 0) return 0;
    const sum = ratedReports.reduce((acc, curr) => acc + (curr.rating || 0), 0);
    return (sum / ratedReports.length).toFixed(1);
  }, [divisionReports]);

  const recentReports = [...divisionReports]
    .sort(
      (a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime(),
    )
    .slice(0, 5);

  const topStaff = useMemo(() => {
    const staffStats: Record<
      string,
      { id: string; name: string; jabatan: string; count: number; totalRating: number; ratedCount: number }
    > = {};

    divisionUsers.forEach((u) => {
      if (u.jabatan === "Kepala Subbagian") return;
      staffStats[u.id] = {
        id: u.id,
        name: u.namaLengkap,
        jabatan: u.jabatan || "",
        count: 0,
        totalRating: 0,
        ratedCount: 0,
      };
    });

    divisionReports.forEach((r) => {
      if (staffStats[r.userId]) {
        staffStats[r.userId].count += 1;
        if (r.rating !== undefined && r.rating !== null) {
          staffStats[r.userId].totalRating += r.rating;
          staffStats[r.userId].ratedCount += 1;
        }
      }
    });

    return Object.values(staffStats)
      .map((stat) => ({
        ...stat,
        avgRating: stat.ratedCount > 0 ? stat.totalRating / stat.ratedCount : 0,
      }))
      .sort((a, b) => {
        if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
        return b.count - a.count;
      });
  }, [divisionReports, divisionUsers]);

  const divisionGallery = useMemo(() => {
    return galleryPhotos
      .filter((p) => {
        const uploader = users.find((u) => u.id === p.userId);
        if (uploader?.divisi !== activeDivisi) return false;
        if (activeDivisi === "Hukum dan SDM" && uploader?.jabatan === "Pegawai Pendukung") return false;

        const album = photoAlbums.find((a) => a.id === p.albumId);
        // Exclude private albums entirely from the division dashboard
        if (album?.privacy === "private") return false;

        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
      )
      .slice(0, 4);
  }, [galleryPhotos, users, activeDivisi, photoAlbums, currentUser.id]);

  const divisionDocs = useMemo(() => {
    return docs
      .filter((d) => {
        const uploader = users.find((u) => u.id === d.userId);
        if (uploader?.divisi !== activeDivisi) return false;
        if (activeDivisi === "Hukum dan SDM" && uploader?.jabatan === "Pegawai Pendukung") return false;
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.tanggalUnggah).getTime() -
          new Date(a.tanggalUnggah).getTime(),
      )
      .slice(0, 4);
  }, [docs, users, activeDivisi]);

  return (
    <div className="space-y-6">
      {/* Title & Dropdown division switcher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-black text-slate-800 font-sans tracking-tight leading-tight">
            Dashboard Divisi <span className="text-orange-600">{activeDivisi}</span>
          </h2>
          <p className="text-xs text-slate-500 font-sans mt-1">
            Ringkasan aktivitas, performa, dokumen kepegawaian, dan galeri kegiatan divisi.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-slate-500 whitespace-nowrap">
            Pilih Divisi:
          </label>
          <select
            value={activeDivisi}
            onChange={(e) => handleDivisiChange(e.target.value)}
            className="text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 outline-hidden focus:ring-2 focus:ring-orange-500 focus:border-orange-500 shadow-3xs"
          >
            {DIVISIONS_LIST.map((div) => (
              <option key={div} value={div}>
                {div}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-bold mb-0.5">
              Total Laporan
            </p>
            <p className="text-2xl font-black text-slate-800">
              {divisionReports.length}
            </p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shrink-0">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-bold mb-0.5">Disetujui</p>
            <p className="text-2xl font-black text-slate-800">
              {approvedReports.length}
            </p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-orange-50 text-orange-600 rounded-xl flex items-center justify-center shrink-0">
            <Star className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-bold mb-0.5">
              Rata-Rata Rating
            </p>
            <p className="text-2xl font-black text-slate-800">
              {averageRating}
            </p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-bold mb-0.5">
              Staf Divisi
            </p>
            <p className="text-2xl font-black text-slate-800">
              {divisionUsers.length}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live Feed */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
            <Activity className="w-5 h-5 text-orange-500" />
            <h3 className="font-bold text-slate-800">Live Feed Laporan</h3>
          </div>
          <div className="space-y-4">
            {recentReports.length > 0 ? (
              recentReports.map((r) => (
                <div key={r.id} className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 text-slate-600 font-bold text-xs">
                    {r.authorName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-800">
                      {r.authorName}{" "}
                      <span className="text-slate-400 font-normal text-xs">
                        ({r.tanggal})
                      </span>
                    </p>
                    <p className="text-xs text-slate-600 font-medium">
                      {r.judul}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500 italic text-center py-4">
                Belum ada laporan terbaru.
              </p>
            )}
          </div>
        </div>

        {/* Peringkat Kinerja */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
            <Award className="w-5 h-5 text-orange-500" />
            <h3 className="font-bold text-slate-800">
              Peringkat Kinerja (Bintang)
            </h3>
          </div>
          <div className="space-y-3 max-h-80 overflow-y-auto pr-2">
            {topStaff.length > 0 ? (
              topStaff.map((s, idx) => {
                const isEligible = ["Staf Pelaksana", "Jagat saksana"].includes(s.jabatan);
                return (
                  <div
                    key={idx}
                    onClick={() => {
                      if (isEligible && onPegawaiClick) {
                        onPegawaiClick(s.id);
                      }
                    }}
                    className={`flex items-center justify-between p-3 rounded-xl border transition-colors ${
                      isEligible && onPegawaiClick
                        ? "cursor-pointer bg-slate-50 border-slate-100 hover:bg-orange-100 hover:border-orange-200"
                        : "bg-slate-50 border-slate-100"
                    }`}
                    title={isEligible && onPegawaiClick ? "Lihat Beranda Pegawai" : ""}
                  >
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-orange-100 text-orange-600 font-black text-xs flex items-center justify-center shrink-0">
                      {idx + 1}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-800">
                        {s.name}
                      </p>
                      <p className="text-[10px] text-slate-500 font-medium">
                        {s.count} laporan dikirim
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-orange-400 fill-orange-400" />
                    <span className="text-xs font-black text-slate-700">
                      {s.avgRating.toFixed(1)}
                    </span>
                  </div>
                </div>
              );
            })
            ) : (
              <p className="text-sm text-slate-500 italic text-center py-4">
                Data peringkat belum tersedia.
              </p>
            )}
          </div>
        </div>

        {/* Galeri Publik Divisi */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
            <ImageIcon className="w-5 h-5 text-orange-500" />
            <h3 className="font-bold text-slate-800">
              Aktivitas Galeri Divisi
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {divisionGallery.length > 0 ? (
              divisionGallery.map((p) => (
                <div
                  key={p.id}
                  className="relative rounded-xl overflow-hidden aspect-square border border-slate-200 group"
                >
                  <img
                    src={p.fileUrl}
                    alt={p.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                    <p className="text-[10px] text-white font-bold truncate">
                      {p.title}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500 italic text-center py-4 col-span-2">
                Belum ada foto di galeri divisi.
              </p>
            )}
          </div>
        </div>

        {/* Arsip Dokumen Terbaru */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
            <FolderOpen className="w-5 h-5 text-orange-500" />
            <h3 className="font-bold text-slate-800">Arsip Dokumen Terbaru</h3>
          </div>
          <div className="space-y-3">
            {divisionDocs.length > 0 ? (
              divisionDocs.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100"
                >
                  <FileText className="w-5 h-5 text-blue-500" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {d.namaDokumen}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {new Date(d.tanggalUnggah).toLocaleDateString("id-ID")}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500 italic text-center py-4">
                Belum ada dokumen yang diunggah.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
