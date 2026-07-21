import React from "react";
import { UserProfile } from "../types";
import {
  FileText,
  User,
  Shield,
  Calendar,
  Camera,
  FolderOpen,
  MessageSquare,
  BookOpen,
  AlertCircle,
  Plus,
  Users,
  Award,
} from "lucide-react";

interface MobileLauncherProps {
  currentUser: UserProfile | null;
  isSuperadmin: boolean;
  setActiveTab: (tab: string) => void;
  unreadMessagesCount: number;
  activeUserReportsLength: number;
  unreadUserReportsCount: number;
  onProfileClick?: () => void;
}

export default function MobileLauncher({
  currentUser,
  isSuperadmin,
  setActiveTab,
  unreadMessagesCount,
  activeUserReportsLength,
  unreadUserReportsCount,
  onProfileClick,
}: MobileLauncherProps) {
  const isOperator = currentUser?.jabatan === "Operator";

  const getMenuItems = () => {
    const items = [];

    // Core Items
    if (!isOperator) {
      items.push({
        id: "dashboard",
        label: "Beranda",
        icon: <FileText className="w-7 h-7 text-white" />,
        color: "bg-blue-600",
        desc: "Menu utama",
      });
      items.push({
        id: "create_report",
        label: "Buat Laporan",
        icon: <Plus className="w-7 h-7 text-white" />,
        color: "bg-orange-500",
        desc: "Laporan harian",
      });
      items.push({
        id: "reports_list",
        label: "Laporan Saya",
        icon: <BookOpen className="w-7 h-7 text-white" />,
        color: "bg-indigo-500",
        desc: `${activeUserReportsLength} laporan`,
      });
      items.push({
        id: "kepegawaian",
        label: "Kepegawaian",
        icon: <User className="w-7 h-7 text-white" />,
        color: "bg-emerald-500",
        desc: "Data pribadi",
      });
      items.push({
        id: "manajemen_arsip",
        label: "Dokumen Arsip",
        icon: <FolderOpen className="w-7 h-7 text-white" />,
        color: "bg-teal-600",
        desc: "Berkas digital",
      });
      items.push({
        id: "dashboard_stats",
        label: "Statistik",
        icon: <FileText className="w-7 h-7 text-white" />,
        color: "bg-cyan-600",
        desc: "Laporan grafis",
      });
      items.push({
        id: "tugas_khusus_user",
        label: "Jadwal Tugas",
        icon: <Calendar className="w-7 h-7 text-white" />,
        color: "bg-purple-600",
        desc: "Agenda kegiatan",
      });
      items.push({
        id: "presensi_user",
        label: "Presensi Kehadiran",
        icon: <Shield className="w-7 h-7 text-white" />,
        color: "bg-emerald-600",
        desc: "Kehadiran harian",
      });
      items.push({
        id: "galeri_foto",
        label: "Galeri Foto",
        icon: <Camera className="w-7 h-7 text-white" />,
        color: "bg-pink-500",
        desc: "Dokumentasi",
      });
      items.push({
        id: "history_kompetensi",
        label: "Histori Kompetensi",
        icon: <Award className="w-7 h-7 text-white" />,
        color: "bg-indigo-500",
        desc: "Sertifikat & Ijazah",
      });

      if (currentUser?.jabatan === "Kepala Subbagian") {
        items.push({
          id: "tugas_staf_saya",
          label: "Tugas Staf Saya",
          icon: <Users className="w-7 h-7 text-white" />,
          color: "bg-orange-600",
          desc: "Supervisi & Hasil",
        });
        items.push({
          id: "peringkat_kinerja_pegawai",
          label: "Peringkat Kinerja",
          icon: <Award className="w-7 h-7 text-white" />,
          color: "bg-amber-500",
          desc: "Ranking Kepatuhan Staf",
        });
      }
    } else {
      // Operator Items
      items.push({
        id: "users",
        label: "Manajemen User",
        icon: <User className="w-7 h-7 text-white" />,
        color: "bg-indigo-600",
        desc: "Kelola akun",
      });
      items.push({
        id: "superadmin",
        label: "Kontrol",
        icon: <Shield className="w-7 h-7 text-white" />,
        color: "bg-red-600",
        desc: "Sandi & Hak",
      });
    }

    if (isSuperadmin) {
      items.push({
        id: "superadmin",
        label: "Kontrol Sistem",
        icon: <Shield className="w-7 h-7 text-white" />,
        color: "bg-red-600",
        desc: "Akses Superadmin",
      });
      items.push({
        id: "live_chat",
        label: "Audit Siber",
        icon: <MessageSquare className="w-7 h-7 text-white" />,
        color: "bg-slate-800",
        desc:
          unreadMessagesCount > 0
            ? `${unreadMessagesCount} pesan baru`
            : "Riwayat chat",
      });
    }

    return items;
  };

  const menuItems = getMenuItems();

  return (
    <div className="animate-in fade-in zoom-in-95 duration-300 pb-10">
      <div className="bg-slate-900 -mx-3 -mt-4 mb-6 p-6 rounded-b-[2rem] shadow-lg relative overflow-hidden">
        <div className="relative z-10 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-white mb-1">
              {isSuperadmin ? "Administrator Utama" : currentUser?.namaLengkap}
            </h2>
            <p className="text-xs text-slate-400 font-mono">
              {isSuperadmin
                ? "Superadmin"
                : `${currentUser?.jabatan} • ${currentUser?.divisi}`}
            </p>
          </div>
          <div 
            onClick={() => {
              if (!isSuperadmin && currentUser && currentUser.jabatan !== "Sekretaris" && currentUser.jabatan !== "Kepala Subbagian") {
                onProfileClick?.();
              }
            }}
            className={`w-12 h-12 rounded-full overflow-hidden border-2 border-orange-500 shrink-0 ${
              (!isSuperadmin && currentUser && currentUser.jabatan !== "Sekretaris" && currentUser.jabatan !== "Kepala Subbagian")
                ? "cursor-pointer hover:scale-105 transition-all shadow-md"
                : ""
            }`}
          >
            <img
              src={`https://api.dicebear.com/7.x/initials/svg?seed=${isSuperadmin ? "SA" : currentUser?.namaLengkap}`}
              alt="Avatar"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
        <div className="absolute top-0 right-0 p-8 opacity-10">
          <svg
            className="w-32 h-32 text-orange-500"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M12 2L2 22h20L12 2z" />
          </svg>
        </div>
      </div>

      <div className="px-2">
        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 ml-1">
          Menu Navigasi
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4 lg:gap-5">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-center justify-center text-center gap-3 transition-transform active:scale-95 cursor-pointer relative"
            >
              {item.id === "reports_list" && unreadUserReportsCount > 0 && (
                <span className="absolute top-2 right-2 bg-red-500 text-white font-mono text-[9px] px-1.5 py-0.5 rounded-full font-bold">
                  {unreadUserReportsCount}
                </span>
              )}
              {item.id === "live_chat" && unreadMessagesCount > 0 && (
                <span className="absolute top-2 right-2 bg-red-500 text-white font-mono text-[9px] px-1.5 py-0.5 rounded-full font-bold">
                  {unreadMessagesCount}
                </span>
              )}
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner ${item.color}`}
              >
                {item.icon}
              </div>
              <div>
                <h4 className="font-bold text-slate-800 text-sm">
                  {item.label}
                </h4>
                <p className="text-[10px] text-slate-400 mt-0.5">{item.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {!isOperator && !isSuperadmin && (
        <div className="hidden mt-8 px-2">
          <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 flex gap-3 items-start">
            <AlertCircle className="w-5 h-5 text-orange-600 shrink-0" />
            <div>
              <h4 className="font-bold text-orange-900 text-sm">
                Laporan Hari Ini
              </h4>
              <p className="text-xs text-orange-700 mt-1">
                Jangan lupa untuk mengisi jurnal harian capaian kerja Anda
                sebelum pergantian hari.
              </p>
              <button
                onClick={() => setActiveTab("create_report")}
                className="mt-3 bg-orange-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-sm"
              >
                Isi Laporan Sekarang
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
