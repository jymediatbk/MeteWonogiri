import React, { useState, useEffect } from "react";
import { 
  Award, 
  BookOpen, 
  Trash2, 
  Edit, 
  Plus, 
  Search, 
  Sparkles, 
  Lock, 
  Crown, 
  ChevronDown, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Calendar, 
  Download,
  UploadCloud,
  ArrowUpDown,
  User,
  Medal,
  RefreshCw,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { 
  loadHistoryKompetensi, 
  saveHistoryKompetensi, 
  loadUsers 
} from "../utils/storage";
import { uploadFileToCloud } from "../utils/storageClient";
import { UserProfile, HistoryKompetensi as HistoryType } from "../types";

interface HistoryKompetensiProps {
  currentUser: UserProfile;
  initialTab?: "pribadi" | "leaderboard";
}

export default function HistoryKompetensi({ currentUser, initialTab }: HistoryKompetensiProps) {
  const [records, setRecords] = useState<HistoryType[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [activeTab, setActiveTab] = useState<"pribadi" | "leaderboard">(initialTab || "pribadi");
  
  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "Lulus" | "Tidak Lulus">("all");

  // Form states
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [namaPelatihan, setNamaPelatihan] = useState("");
  const [jumlahJp, setJumlahJp] = useState<number | "">("");
  const [status, setStatus] = useState<"Lulus" | "Tidak Lulus">("Lulus");
  const [keterangan, setKeterangan] = useState("");
  const [sertifikatFileName, setSertifikatFileName] = useState("");
  const [sertifikatData, setSertifikatData] = useState("");
  
  // Transition / Convert Dialog
  const [convertRecordId, setConvertRecordId] = useState<string | null>(null);
  const [convertFileError, setConvertFileError] = useState("");
  const [convertFileName, setConvertFileName] = useState("");
  const [convertFileData, setConvertFileData] = useState("");
  const [convertFileObj, setConvertFileObj] = useState<File | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [sertifikatFileObj, setSertifikatFileObj] = useState<File | null>(null);

  const [notification, setNotification] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    refreshData();
  }, []);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const refreshData = () => {
    setRecords(loadHistoryKompetensi());
    setUsers(loadUsers());
  };

  const showNotification = (message: string, type: "success" | "error" | "info" = "success") => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  // Convert File to Base64 helper
  const processFile = (file: File, callback: (name: string, data: string) => void, errorCallback: (err: string) => void) => {
    if (file.size > 5 * 1024 * 1024) {
      errorCallback("Ukuran file tidak boleh melebihi 5MB");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      callback(file.name, reader.result as string);
    };
    reader.onerror = () => {
      errorCallback("Gagal membaca file");
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, isConvert = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (isConvert) {
      setConvertFileError("");
      setConvertFileObj(file);
      processFile(file, (name, data) => {
        setConvertFileName(name);
        setConvertFileData(data); // Kept for preview
      }, (err) => setConvertFileError(err));
    } else {
      setSertifikatFileObj(file);
      processFile(file, (name, data) => {
        setSertifikatFileName(name);
        setSertifikatData(data); // Kept for preview
      }, (err) => showNotification(err, "error"));
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent, isConvert = false) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (isConvert) {
      setConvertFileError("");
      setConvertFileObj(file);
      processFile(file, (name, data) => {
        setConvertFileName(name);
        setConvertFileData(data);
      }, (err) => setConvertFileError(err));
    } else {
      setSertifikatFileObj(file);
      processFile(file, (name, data) => {
        setSertifikatFileName(name);
        setSertifikatData(data);
      }, (err) => showNotification(err, "error"));
    }
  };

  // Create or Update Record
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!namaPelatihan.trim()) {
      showNotification("Nama Pelatihan wajib diisi", "error");
      return;
    }

    if (jumlahJp === "" || jumlahJp <= 0) {
      showNotification("Jumlah JP wajib berupa angka positif", "error");
      return;
    }

    if (status === "Lulus" && !sertifikatData && !sertifikatFileObj) {
      showNotification("Harap unggah sertifikat untuk pelatihan yang Lulus", "error");
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    let finalSertifikatUrl = sertifikatData;
    
    if (status === "Lulus" && sertifikatFileObj) {
      try {
        const res = await uploadFileToCloud(
          `Sertifikat_${currentUser.id}_${Date.now()}.${sertifikatFileName.split('.').pop()}`, 
          sertifikatFileObj,
          (progress) => setUploadProgress(progress)
        );
        finalSertifikatUrl = res.webViewLink || res.directUrl || sertifikatData;
      } catch (e: any) {
        showNotification("Gagal mengunggah sertifikat", "error");
        setIsUploading(false);
        return;
      }
    }

    const allRecords = loadHistoryKompetensi();
    const updatedRecords = [...allRecords];

    if (editId) {
      const idx = updatedRecords.findIndex(r => r.id === editId);
      if (idx !== -1) {
        updatedRecords[idx] = {
          ...updatedRecords[idx],
          namaPelatihan: namaPelatihan.trim(),
          jumlahJp: Number(jumlahJp),
          status,
          sertifikatFileName: status === "Lulus" ? sertifikatFileName : undefined,
          sertifikatData: status === "Lulus" ? finalSertifikatUrl : undefined,
          keterangan: status === "Tidak Lulus" ? keterangan.trim() : undefined,
        };
        showNotification("Berhasil memperbarui arsip pelatihan!");
      }
    } else {
      const newRecord: HistoryType = {
        id: "comp_" + Math.random().toString(36).substring(2, 11),
        userId: currentUser.id,
        userName: currentUser.namaLengkap,
        userNip: currentUser.nip,
        userJabatan: currentUser.jabatan,
        namaPelatihan: namaPelatihan.trim(),
        jumlahJp: Number(jumlahJp),
        status,
        sertifikatFileName: status === "Lulus" ? sertifikatFileName : undefined,
        sertifikatData: status === "Lulus" ? finalSertifikatUrl : undefined,
        keterangan: status === "Tidak Lulus" ? keterangan.trim() : undefined,
        createdAt: new Date().toISOString()
      };
      updatedRecords.push(newRecord);
      showNotification("Sertifikat/Pelatihan kompetensi berhasil ditambahkan!");
    }

    await saveHistoryKompetensi(updatedRecords);
    setIsUploading(false);
    resetForm();
    refreshData();
  };

  const handleEdit = (record: HistoryType) => {
    setEditId(record.id);
    setNamaPelatihan(record.namaPelatihan);
    setJumlahJp(record.jumlahJp);
    setStatus(record.status);
    setKeterangan(record.keterangan || "");
    setSertifikatFileName(record.sertifikatFileName || "");
    setSertifikatData(record.sertifikatData || "");
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Apakah Anda yakin ingin menghapus dokumen kompetensi ini?")) return;

    const allRecords = loadHistoryKompetensi();
    const updated = allRecords.map(r => r.id === id ? { ...r, _deleted: true } : r);
    
    await saveHistoryKompetensi(updated);
    showNotification("Berhasil menghapus rekam kompetensi.", "info");
    refreshData();
  };

  // Convert "Tidak Lulus" directly to "Lulus" via uploading a file
  const handleConvertAction = async () => {
    if (!convertFileData && !convertFileObj) {
      setConvertFileError("Harap pilih atau drag file sertifikat terlebih dahulu");
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    let finalUrl = convertFileData;
    if (convertFileObj) {
      try {
        const res = await uploadFileToCloud(
          `Sertifikat_${currentUser.id}_${Date.now()}.${convertFileName.split('.').pop()}`, 
          convertFileObj,
          (progress) => setUploadProgress(progress)
        );
        finalUrl = res.webViewLink || res.directUrl || convertFileData;
      } catch (e: any) {
        setConvertFileError("Gagal mengunggah sertifikat");
        setIsUploading(false);
        return;
      }
    }

    const allRecords = loadHistoryKompetensi();
    const idx = allRecords.findIndex(r => r.id === convertRecordId);
    if (idx !== -1) {
      allRecords[idx] = {
        ...allRecords[idx],
        status: "Lulus",
        sertifikatFileName: convertFileName,
        sertifikatData: finalUrl,
        keterangan: undefined, // Clear the fail explanation
      };
      await saveHistoryKompetensi(allRecords);
      showNotification("Arsip pelatihan berhasil diperbarui menjadi Lulus & Sertifikat tersimpan!");
      setConvertRecordId(null);
      setConvertFileName("");
      setConvertFileData("");
      setConvertFileObj(null);
      setConvertFileError("");
      refreshData();
    }
    setIsUploading(false);
  };

  const resetForm = () => {
    setEditId(null);
    setNamaPelatihan("");
    setJumlahJp("");
    setStatus("Lulus");
    setKeterangan("");
    setSertifikatFileName("");
    setSertifikatData("");
    setShowForm(false);
  };

  // Filtering personal documents
  const personalRecords = records.filter(r => r.userId === currentUser.id);
  const filteredPersonal = personalRecords.filter(r => {
    const matchesSearch = r.namaPelatihan.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (r.keterangan && r.keterangan.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = statusFilter === "all" ? true : r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Calculate personal stats
  const totalPelatihan = personalRecords.length;
  const totalJP = personalRecords
    .filter(r => r.status === "Lulus")
    .reduce((acc, curr) => acc + curr.jumlahJp, 0);
  const totalLulus = personalRecords.filter(r => r.status === "Lulus").length;
  const totalTidakLulus = personalRecords.filter(r => r.status === "Tidak Lulus").length;

  // Generate Leaderboard
  // 1. Group by user, sum of Lulus JP
  interface LeaderboardItem {
    userId: string;
    namaLengkap: string;
    nip?: string;
    jabatan: string;
    fotoProfile?: string;
    totalJP: number;
    trainingCount: number;
  }

  // Helper to determine if a user is an eligible Pegawai
  const isEligiblePegawai = (userObj: { username?: string; namaLengkap?: string; jabatan?: string; isPegawaiPendukung?: boolean }) => {
    if (!userObj) return false;
    const username = (userObj.username || "").toLowerCase();
    const namaLengkap = (userObj.namaLengkap || "").toLowerCase();
    const jabatan = (userObj.jabatan || "").toLowerCase();

    // Check for Superadmin/Admin/Operator/Pegawai Pendukung
    if (username.includes("superadmin") || username.includes("admin")) return false;
    if (namaLengkap.includes("superadmin") || namaLengkap.includes("admin")) return false;
    if (jabatan.includes("superadmin") || jabatan.includes("admin")) return false;
    if (jabatan.includes("operator")) return false;
    if (jabatan.includes("pendukung") || userObj.isPegawaiPendukung) return false;

    return true;
  };

  const userStatsMap: Record<string, LeaderboardItem> = {};
  
  // Initialize map with eligible system users to show everyone in the ranking even with 0 JP
  users.filter(isEligiblePegawai).forEach(u => {
    userStatsMap[u.id] = {
      userId: u.id,
      namaLengkap: u.namaLengkap,
      nip: u.nip,
      jabatan: u.jabatan,
      fotoProfile: u.fotoProfile,
      totalJP: 0,
      trainingCount: 0
    };
  });

  // Sum up Lulus JP from competency records of eligible users
  records.forEach(rec => {
    if (rec.status === "Lulus") {
      const recordUser = users.find(u => u.id === rec.userId);
      const isEligible = recordUser ? isEligiblePegawai(recordUser) : isEligiblePegawai({
        namaLengkap: rec.userName,
        jabatan: rec.userJabatan
      });

      if (isEligible) {
        if (!userStatsMap[rec.userId]) {
          userStatsMap[rec.userId] = {
            userId: rec.userId,
            namaLengkap: rec.userName,
            nip: rec.userNip,
            jabatan: rec.userJabatan,
            totalJP: 0,
            trainingCount: 0
          };
        }
        userStatsMap[rec.userId].totalJP += rec.jumlahJp;
        userStatsMap[rec.userId].trainingCount += 1;
      }
    }
  });

  // Convert map to array & sort descending by totalJP
  const leaderboardItems: LeaderboardItem[] = Object.values(userStatsMap)
    .sort((a, b) => {
      if (b.totalJP !== a.totalJP) {
        return b.totalJP - a.totalJP;
      }
      return b.trainingCount - a.trainingCount; // tie breaker: training count
    });

  return (
    <div className="space-y-6 w-full animate-in fade-in duration-300">
      
      {/* Dynamic Alerts */}
      <AnimatePresence>
        {notification && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-4 right-4 z-50 p-4 rounded-xl shadow-lg border text-xs font-medium flex items-center gap-3 ${
              notification.type === "success" ? "bg-emerald-50 text-emerald-800 border-emerald-100" :
              notification.type === "error" ? "bg-rose-50 text-rose-800 border-rose-100" :
              "bg-sky-50 text-sky-800 border-sky-100"
            }`}
          >
            {notification.type === "success" && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
            {notification.type === "error" && <XCircle className="w-4 h-4 text-rose-600" />}
            {notification.type === "info" && <AlertCircle className="w-4 h-4 text-sky-600" />}
            <span>{notification.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 md:p-8 relative overflow-hidden shadow-xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="relative z-10 space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 bg-slate-800/80 border border-slate-700/50 px-3 py-1 rounded-full text-[10px] uppercase tracking-wider font-mono text-orange-400">
            <Sparkles className="w-3.5 h-3.5 text-orange-400 animate-pulse" />
            Integrasi Kualitas Pegawai
          </div>
          <h1 className="font-display font-bold text-2xl md:text-3xl text-white tracking-tight">
            History Kompetensi
          </h1>
          <p className="text-xs text-slate-300 font-sans leading-relaxed">
            Penyimpanan digital terpadu yang dirancang untuk mengarsipkan, melacak, dan memvalidasi rekam jejak pengembangan kompetensi pegawai secara aman untuk PNS dan PPPK.
          </p>
        </div>
        <div className="shrink-0 relative z-10 hidden lg:block">
          <div className="bg-slate-800/40 p-4 rounded-full border border-slate-700/50 backdrop-blur-xs">
            <Award className="w-12 h-12 text-orange-400 animate-bounce" style={{ animationDuration: "3s" }} />
          </div>
        </div>
        
        {/* Background art accents */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-orange-600/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-slate-700/10 rounded-full blur-2xl -ml-20 -mb-20 pointer-events-none" />
      </div>

      {/* Main Tab Switcher */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab("pribadi")}
          className={`px-5 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === "pribadi"
              ? "border-orange-600 text-orange-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Lock className="w-3.5 h-3.5" />
          Dashboard & Arsip Pribadi
        </button>
        <button
          onClick={() => setActiveTab("leaderboard")}
          className={`px-5 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === "leaderboard"
              ? "border-orange-600 text-orange-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Crown className="w-3.5 h-3.5 text-amber-500" />
          Leaderboard JP Terbanyak (Tampilan Umum)
        </button>
      </div>

      {/* CONTENT TAB: PRIBADI */}
      {activeTab === "pribadi" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          
          {/* PERSONAL STATS DASHBOARD */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            
            <motion.div 
              whileHover={{ y: -2 }}
              className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs relative overflow-hidden"
            >
              <span className="text-slate-400 font-mono text-[10px] uppercase font-bold tracking-wider">Total Pelatihan Lap.</span>
              <div className="text-2xl font-bold text-slate-900 mt-1 font-display">{totalPelatihan}</div>
              <p className="text-[10px] text-slate-500 mt-0.5">Arsip pelatihan Anda</p>
              <BookOpen className="w-8 h-8 text-slate-200 absolute right-4 bottom-4 pointer-events-none" />
            </motion.div>

            <motion.div 
              whileHover={{ y: -2 }}
              className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs relative overflow-hidden"
            >
              <span className="text-orange-500 font-mono text-[10px] uppercase font-bold tracking-wider">Total Jam Pelajaran (JP)</span>
              <div className="text-2xl font-bold text-orange-600 mt-1 font-display">{totalJP} <span className="text-xs text-slate-400 font-normal">JP</span></div>
              <p className="text-[10px] text-slate-500 mt-0.5">Dari pelatihan yang Lulus</p>
              <Award className="w-8 h-8 text-orange-100 absolute right-4 bottom-4 pointer-events-none" />
            </motion.div>

            <motion.div 
              whileHover={{ y: -2 }}
              className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs relative overflow-hidden"
            >
              <span className="text-emerald-500 font-mono text-[10px] uppercase font-bold tracking-wider">Status Lulus</span>
              <div className="text-2xl font-bold text-emerald-600 mt-1 font-display">{totalLulus}</div>
              <p className="text-[10px] text-slate-500 mt-0.5">Dokumen terverifikasi</p>
              <CheckCircle2 className="w-8 h-8 text-emerald-100 absolute right-4 bottom-4 pointer-events-none" />
            </motion.div>

            <motion.div 
              whileHover={{ y: -2 }}
              className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs relative overflow-hidden"
            >
              <span className="text-amber-500 font-mono text-[10px] uppercase font-bold tracking-wider">Status Belum Lulus</span>
              <div className="text-2xl font-bold text-amber-600 mt-1 font-display">{totalTidakLulus}</div>
              <p className="text-[10px] text-slate-500 mt-0.5">Dapat diubah ke Lulus</p>
              <XCircle className="w-8 h-8 text-amber-100 absolute right-4 bottom-4 pointer-events-none" />
            </motion.div>

          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* COMPONENT: REGISTRATION FORM / ADD TRAINING */}
            <div className="lg:col-span-1 bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-4 self-start">
              <div className="border-b border-slate-100 pb-2 flex items-center justify-between">
                <h3 className="font-bold text-xs text-slate-950 uppercase tracking-wider font-mono">
                  {editId ? "📝 Edit Arsip Pelatihan" : "✨ Buat Arsip Pelatihan"}
                </h3>
                {editId && (
                  <button 
                    onClick={resetForm}
                    className="text-[10px] text-rose-500 hover:underline flex items-center gap-1 font-semibold"
                  >
                    Batal edit
                  </button>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                
                {/* STATUS TOGGLE */}
                <div className="space-y-1.5">
                  <label className="block text-slate-700 font-bold font-mono">Status Pelatihan</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setStatus("Lulus")}
                      className={`py-2 px-3 rounded-xl border font-bold text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        status === "Lulus"
                          ? "bg-emerald-50 border-emerald-300 text-emerald-800 shadow-xs"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Lulus
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatus("Tidak Lulus")}
                      className={`py-2 px-3 rounded-xl border font-bold text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        status === "Tidak Lulus"
                          ? "bg-rose-50 border-rose-300 text-rose-800 shadow-xs"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <XCircle className="w-4 h-4 text-rose-600" />
                      Tidak Lulus
                    </button>
                  </div>
                </div>

                {/* TRAINING NAME */}
                <div className="space-y-1">
                  <label className="block text-slate-700 font-bold font-mono">Nama Pelatihan <span className="text-rose-500">*</span></label>
                  <input
                    type="text"
                    required
                    value={namaPelatihan}
                    onChange={(e) => setNamaPelatihan(e.target.value)}
                    placeholder="Contoh: Pelatihan Kepemimpinan Pengawas"
                    className="w-full bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-orange-500 transition-all font-sans"
                  />
                </div>

                {/* HOURS OF STUDY (JP) */}
                <div className="space-y-1">
                  <label className="block text-slate-700 font-bold font-mono">Jumlah JP (Jam Pelajaran) <span className="text-rose-500">*</span></label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={jumlahJp}
                    onChange={(e) => setJumlahJp(e.target.value === "" ? "" : Number(e.target.value))}
                    placeholder="Contoh: 30"
                    className="w-full bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-orange-500 transition-all font-sans"
                  />
                </div>

                {/* CONDITIONAL FIELD: LULUS (CERTIFICATE FILE UPLOAD) */}
                {status === "Lulus" && (
                  <div className="space-y-2">
                    <label className="block text-slate-700 font-bold font-mono">
                      Unggah Sertifikat <span className="text-rose-500">*</span>
                    </label>
                    
                    <div
                      onDragEnter={handleDrag}
                      onDragOver={handleDrag}
                      onDragLeave={handleDrag}
                      onDrop={(e) => handleDrop(e, false)}
                      className={`border-2 border-dashed rounded-xl p-4 text-center transition-all ${
                        dragActive ? "border-orange-500 bg-orange-50/20" : "border-slate-200 hover:border-slate-300"
                      } ${sertifikatData ? "bg-emerald-50/10 border-emerald-300" : ""}`}
                    >
                      <input
                        type="file"
                        id="sertifikat-input"
                        accept=".pdf,image/*"
                        onChange={(e) => handleFileChange(e, false)}
                        className="hidden"
                      />
                      
                      {!sertifikatData ? (
                        <label htmlFor="sertifikat-input" className="cursor-pointer block space-y-1 text-slate-500">
                          <UploadCloud className="w-8 h-8 text-slate-400 mx-auto" />
                          <p className="font-semibold text-slate-700">Pilih file sertifikat</p>
                          <p className="text-[10px] text-slate-400">PDF atau Gambar (Maks. 5MB)</p>
                          <p className="text-[10px] font-mono font-bold text-orange-600 bg-orange-50 inline-block px-1.5 py-0.5 rounded">atau Tarik & Drop disini</p>
                        </label>
                      ) : (
                        <div className="space-y-2">
                          <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                          <p className="font-semibold text-emerald-800 truncate px-2">{sertifikatFileName}</p>
                          <label 
                            htmlFor="sertifikat-input"
                            className="inline-flex items-center gap-1.5 text-xs text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 font-bold py-1 px-3 rounded-lg cursor-pointer transition-all"
                          >
                            Ubah File
                          </label>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* CONDITIONAL FIELD: TIDAK LULUS (EXPLANATION/NOTE) */}
                {status === "Tidak Lulus" && (
                  <div className="space-y-1">
                    <label className="block text-slate-700 font-bold font-mono">Keterangan / Alasan <span className="text-rose-500">*</span></label>
                    <textarea
                      required
                      rows={3}
                      value={keterangan}
                      onChange={(e) => setKeterangan(e.target.value)}
                      placeholder="Sebutkan kendala atau alasan belum lulus pelatihan ini secara singkat..."
                      className="w-full bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-orange-500 transition-all font-sans"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isUploading}
                  className="w-full bg-slate-900 disabled:bg-slate-400 disabled:cursor-not-allowed hover:bg-slate-800 text-white font-bold py-2.5 px-4 rounded-xl shadow-xs hover:shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 mt-2"
                >
                  {isUploading ? (
                    <>Mengunggah ({Math.round(uploadProgress)}%)...</>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      {editId ? "Simpan Perubahan" : "Simpan Arsip Kompetensi"}
                    </>
                  )}
                </button>

              </form>
            </div>

            {/* MY REKAP / TRAINING LIST */}
            <div className="lg:col-span-2 space-y-4">
              
              {/* Filter controls */}
              <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between text-xs">
                
                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama pelatihan atau keterangan..."
                    className="w-full bg-slate-50 border border-slate-100 pl-9 pr-3 py-2 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-orange-500 transition-all font-sans"
                  />
                </div>

                <div className="flex gap-2 w-full md:w-auto overflow-x-auto shrink-0 py-1">
                  <button
                    onClick={() => setStatusFilter("all")}
                    className={`px-3 py-1.5 rounded-lg border font-semibold transition-all cursor-pointer ${
                      statusFilter === "all"
                        ? "bg-slate-900 border-slate-900 text-white"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    Semua ({personalRecords.length})
                  </button>
                  <button
                    onClick={() => setStatusFilter("Lulus")}
                    className={`px-3 py-1.5 rounded-lg border font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                      statusFilter === "Lulus"
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-slate-50 border-slate-200 text-emerald-700 hover:bg-slate-100"
                    }`}
                  >
                    Lulus ({totalLulus})
                  </button>
                  <button
                    onClick={() => setStatusFilter("Tidak Lulus")}
                    className={`px-3 py-1.5 rounded-lg border font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                      statusFilter === "Tidak Lulus"
                        ? "bg-rose-600 border-rose-600 text-white"
                        : "bg-slate-50 border-slate-200 text-rose-700 hover:bg-slate-100"
                    }`}
                  >
                    Tidak Lulus ({totalTidakLulus})
                  </button>
                </div>

              </div>

              {/* LIST ARSIP GRID */}
              <AnimatePresence mode="popLayout">
                {filteredPersonal.length === 0 ? (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-white border border-slate-200 rounded-2xl p-12 text-center"
                  >
                    <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="font-semibold text-slate-600 text-xs">Belum ada rekam jejak kompetensi</p>
                    <p className="text-[10px] text-slate-400 mt-1">Gunakan formulir untuk mendaftarkan dokumen pelatihan Lulus maupun Tidak Lulus Anda.</p>
                  </motion.div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredPersonal.map((rec) => (
                      <motion.div
                        key={rec.id}
                        layout
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        className={`bg-white border rounded-2xl shadow-xs overflow-hidden flex flex-col justify-between ${
                          rec.status === "Lulus" ? "border-slate-200" : "border-rose-100 bg-rose-50/10"
                        }`}
                      >
                        {/* Upper Card Block */}
                        <div className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <span className={`inline-flex items-center gap-1 text-[9px] uppercase tracking-wider font-mono font-bold px-2 py-0.5 rounded-full border ${
                              rec.status === "Lulus" 
                                ? "bg-emerald-50 border-emerald-100 text-emerald-800" 
                                : "bg-rose-50 border-rose-100 text-rose-800"
                            }`}>
                              {rec.status === "Lulus" ? <CheckCircle2 className="w-2.5 h-2.5" /> : <XCircle className="w-2.5 h-2.5" />}
                              {rec.status}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {new Date(rec.createdAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
                            </span>
                          </div>

                          <div className="space-y-1">
                            <h4 className="font-bold text-slate-900 text-xs leading-snug line-clamp-2">
                              {rec.namaPelatihan}
                            </h4>
                            <div className="flex items-center gap-1.5 text-slate-500 text-xs">
                              <span className="font-mono bg-slate-100 text-slate-700 text-[10px] px-1.5 py-0.5 rounded-md font-bold">
                                {rec.jumlahJp} JP
                              </span>
                              <span className="text-slate-300">|</span>
                              <span className="text-[10px]">Dokumen Pribadi Anda</span>
                            </div>
                          </div>

                          {/* Render specifics based on status */}
                          {rec.status === "Lulus" ? (
                            <div className="bg-slate-50/50 rounded-xl p-2.5 border border-slate-100 flex items-center justify-between gap-2">
                              <div className="overflow-hidden space-y-0.5">
                                <p className="text-[9px] text-slate-400 font-mono uppercase tracking-wider">File Sertifikat</p>
                                <p className="text-[10px] text-slate-700 font-semibold truncate max-w-[150px]">{rec.sertifikatFileName || "Sertifikat.pdf"}</p>
                              </div>
                              {rec.sertifikatData && (
                                <a
                                  href={rec.sertifikatData}
                                  download={rec.sertifikatFileName || `Sertifikat_${rec.namaPelatihan}_${rec.jumlahJp}JP.pdf`}
                                  referrerPolicy="no-referrer"
                                  className="shrink-0 bg-slate-900 hover:bg-slate-800 text-white p-1.5 rounded-lg hover:shadow-xs transition-all cursor-pointer flex items-center justify-center"
                                  title="Unduh Sertifikat"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="bg-rose-50 border border-rose-100/50 rounded-xl p-2.5 text-[11px] text-rose-800 leading-relaxed">
                                <span className="font-bold block text-[9px] text-rose-500 uppercase tracking-wider font-mono mb-0.5">Keterangan:</span>
                                {rec.keterangan || "Tidak ada keterangan tambahan."}
                              </div>

                              {/* Upgrade path: dropdown change "Tidak lulus menjadi lulus" */}
                              <div className="border-t border-slate-100 pt-2 flex justify-end">
                                <button
                                  onClick={() => setConvertRecordId(rec.id)}
                                  className="text-[11px] font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 py-1 px-2.5 rounded-lg transition-all flex items-center gap-1"
                                >
                                  <RefreshCw className="w-3 h-3 text-orange-500" />
                                  Klaim Lulus (Unggah Sertifikat)
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Lower controls section */}
                        <div className="bg-slate-50 px-4 py-2 border-t border-slate-100 flex items-center justify-between">
                          <span className="text-[9px] text-slate-400 font-mono">ID: {rec.id}</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleEdit(rec)}
                              className="text-slate-600 hover:text-slate-900 p-1 rounded-md hover:bg-slate-200 transition-all cursor-pointer"
                              title="Edit Arsip"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(rec.id)}
                              className="text-rose-600 hover:text-rose-800 p-1 rounded-md hover:bg-rose-100 transition-all cursor-pointer"
                              title="Hapus"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                      </motion.div>
                    ))}
                  </div>
                )}
              </AnimatePresence>

            </div>

          </div>

        </div>
      )}

      {/* CONTENT TAB: PUBLIC LEADERBOARD */}
      {activeTab === "leaderboard" && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden animate-in fade-in duration-200">
          
          {/* Section banner */}
          <div className="bg-gradient-to-r from-orange-500 to-amber-500 p-6 md:p-8 text-white relative">
            <div className="relative z-10 space-y-1">
              <h2 className="font-display font-extrabold text-xl md:text-2xl flex items-center gap-2">
                <Crown className="w-6 h-6 text-white shrink-0 animate-pulse" />
                Scoreboard Jam Pelajaran (JP) Tertinggi
              </h2>
              <p className="text-xs text-orange-50 opacity-90 max-w-xl font-sans">
                Tampilan umum terpadu yang dapat diakses oleh seluruh pegawai untuk melacak peringkat akumulasi total Jam Pelajaran (JP) yang tervalidasi (Lulus).
              </p>
            </div>
            
            <div className="absolute right-6 top-1/2 -translate-y-1/2 opacity-10 pointer-events-none hidden md:block">
              <Medal className="w-32 h-32" />
            </div>
          </div>

          {/* Ranking Table List */}
          <div className="p-4 md:p-6 space-y-4">
            
            <div className="border border-slate-100 rounded-2xl overflow-hidden bg-slate-50/50">
              
              {/* Header Grid */}
              <div className="grid grid-cols-12 gap-2 bg-slate-100 px-4 py-3 text-[10px] font-bold text-slate-500 uppercase font-mono tracking-wider border-b border-slate-200">
                <div className="col-span-2 md:col-span-1 text-center">Rank</div>
                <div className="col-span-7 md:col-span-8">Nama Pegawai / Jabatan</div>
                <div className="col-span-3 text-right pr-2">Total Jam Pelajaran</div>
              </div>

              {/* Rows List */}
              <div className="divide-y divide-slate-100 bg-white">
                {leaderboardItems.map((item, idx) => {
                  const rank = idx + 1;
                  const isTop3 = rank <= 3;

                  // Simple Initials generator
                  const nameStr = item.namaLengkap || "Pegawai";
                  const nipStr = item.nip || "";
                  const initials = nameStr.split(" ").slice(0, 2).map(n => n[0]).join("").toUpperCase();

                  let rankBadge = null;
                  let rankBgColor = "bg-slate-50 text-slate-600";
                  if (rank === 1) {
                    rankBadge = "🥇";
                    rankBgColor = "bg-gradient-to-br from-amber-400 to-amber-600 text-white font-extrabold shadow-sm ring-2 ring-amber-100";
                  } else if (rank === 2) {
                    rankBadge = "🥈";
                    rankBgColor = "bg-gradient-to-br from-slate-300 to-slate-400 text-white font-extrabold ring-2 ring-slate-100";
                  } else if (rank === 3) {
                    rankBadge = "🥉";
                    rankBgColor = "bg-gradient-to-br from-orange-300 to-orange-400 text-white font-extrabold ring-2 ring-orange-100";
                  }

                  const isCurrentUserRow = item.namaLengkap === currentUser.namaLengkap;

                  return (
                    <motion.div
                      key={idx}
                      whileHover={{ scale: 1.002, x: 2, backgroundColor: "rgba(248, 250, 252, 0.8)" }}
                      className={`grid grid-cols-12 gap-2 px-4 py-3.5 items-center transition-all ${
                        isCurrentUserRow ? "bg-orange-50/20 border-l-4 border-l-orange-500" : ""
                      }`}
                    >
                      {/* Rank Index */}
                      <div className="col-span-2 md:col-span-1 flex items-center justify-center">
                        <span className={`w-7 h-7 rounded-full text-xs flex items-center justify-center font-bold ${rankBgColor}`}>
                          {rankBadge || rank}
                        </span>
                      </div>

                      {/* Name & Job Profile details */}
                      <div className="col-span-7 md:col-span-8 flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center text-xs font-bold font-mono border ${
                          isTop3 ? "bg-slate-900 border-slate-800 text-white scale-105" : "bg-slate-100 border-slate-200 text-slate-600"
                        }`}>
                          {item.fotoProfile ? (
                            <img 
                              src={item.fotoProfile} 
                              alt={nameStr} 
                              className="w-full h-full rounded-full object-cover" 
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            initials
                          )}
                        </div>

                        <div className="overflow-hidden space-y-0.5">
                          <h4 className="font-bold text-slate-900 text-xs truncate flex items-center gap-1.5 md:gap-2">
                            <span className="truncate">{nameStr}</span>
                            {isCurrentUserRow && (
                              <span className="text-[8px] bg-orange-100 border border-orange-200 text-orange-800 font-bold px-1.5 py-0.5 rounded-full shrink-0">
                                Anda
                              </span>
                            )}
                          </h4>
                          <span className="text-[10px] text-slate-500 block truncate font-sans">
                            {item.jabatan} {nipStr && `• NIP. ${nipStr}`}
                          </span>
                        </div>
                      </div>

                      {/* Accumulative JP Counter */}
                      <div className="col-span-3 text-right pr-2">
                        <span className="font-display font-extrabold text-xs md:text-sm text-slate-900 block">
                          {item.totalJP} <span className="text-[10px] font-normal text-slate-400 select-none">JP</span>
                        </span>
                        <span className="text-[9px] text-slate-400 font-sans block mt-0.5">
                          {item.trainingCount} Pelatihan Lulus
                        </span>
                      </div>

                    </motion.div>
                  );
                })}
              </div>

            </div>

          </div>

        </div>
      )}

      {/* COMPACT DIALOG: CONVERT TO LULUS */}
      <AnimatePresence>
        {convertRecordId && (() => {
          const recToConvert = records.find(r => r.id === convertRecordId);
          if (!recToConvert) return null;

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden"
              >
                {/* Dialog Header */}
                <div className="bg-slate-900 px-6 py-4 flex items-center justify-between text-white">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-orange-400 animate-spin" style={{ animationDuration: "10s" }} />
                    <h3 className="font-display font-bold text-sm">Validasi & Unggah Sertifikat</h3>
                  </div>
                  <button 
                    onClick={() => {
                      setConvertRecordId(null);
                      setConvertFileName("");
                      setConvertFileData("");
                      setConvertFileError("");
                    }} 
                    className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                </div>

                {/* Dialog Body */}
                <div className="p-6 space-y-4 text-xs">
                  <div className="space-y-1">
                    <p className="text-[10px] text-slate-400 uppercase tracking-wider font-mono">Nama Pelatihan</p>
                    <h4 className="font-bold text-slate-900 text-sm leading-snug">{recToConvert.namaPelatihan}</h4>
                    <p className="inline-block bg-slate-100 text-slate-700 rounded text-[10px] px-1.5 py-0.5 font-bold font-mono">{recToConvert.jumlahJp} JP</p>
                  </div>

                  {/* Warning Note */}
                  <div className="bg-orange-50 border border-orange-100 rounded-xl p-3 flex items-start gap-2.5 text-orange-800">
                    <AlertCircle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Konversi Status Pelatihan</p>
                      <p className="mt-0.5 leading-relaxed text-[10px]">Setelah mengunggah file sertifikat mandiri, ulasan tidak lulus lama akan dihapus dan status diubah permanen menjadi Lulus.</p>
                    </div>
                  </div>

                  {/* File upload section */}
                  <div className="space-y-1.5">
                    <label className="block text-slate-700 font-bold font-mono">
                      File Sertifikat <span className="text-rose-500">*</span>
                    </label>

                    <div
                      onDragEnter={handleDrag}
                      onDragOver={handleDrag}
                      onDragLeave={handleDrag}
                      onDrop={(e) => handleDrop(e, true)}
                      className={`border-2 border-dashed rounded-xl p-4 text-center transition-all ${
                        dragActive ? "border-orange-500 bg-orange-50/20" : "border-slate-200 hover:border-slate-300"
                      } ${convertFileData ? "bg-emerald-50/10 border-emerald-300" : ""}`}
                    >
                      <input
                        type="file"
                        id="sertifikat-convert-input"
                        accept=".pdf,image/*"
                        onChange={(e) => handleFileChange(e, true)}
                        className="hidden"
                      />

                      {!convertFileData ? (
                        <label htmlFor="sertifikat-convert-input" className="cursor-pointer block space-y-1 text-slate-500">
                          <UploadCloud className="w-8 h-8 text-slate-400 mx-auto" />
                          <p className="font-semibold text-slate-700">Pilih file sertifikat baru</p>
                          <p className="text-[10px] text-slate-400">PDF atau Gambar (Maks. 5MB)</p>
                          <p className="text-[10px] font-mono font-bold text-orange-600 bg-orange-50 inline-block px-1.5 py-0.5 rounded">atau Tarik & Drop disini</p>
                        </label>
                      ) : (
                        <div className="space-y-2">
                          <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" strokeWidth={2.5} />
                          <p className="font-semibold text-emerald-800 truncate px-2">{convertFileName}</p>
                          <label 
                            htmlFor="sertifikat-convert-input"
                            className="inline-flex items-center gap-1.5 text-xs text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 font-bold py-1 px-3 rounded-lg cursor-pointer transition-all"
                          >
                            Ubah File
                          </label>
                        </div>
                      )}
                    </div>

                    {convertFileError && (
                      <p className="text-rose-600 text-[10px] font-bold mt-1 flex items-center gap-1">
                        <XCircle className="w-3 h-3 text-rose-500" />
                        {convertFileError}
                      </p>
                    )}
                  </div>
                </div>

                {/* Dialog Footer Actions */}
                <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                  <button
                    onClick={() => {
                      setConvertRecordId(null);
                      setConvertFileName("");
                      setConvertFileData("");
                      setConvertFileError("");
                    }}
                    className="px-4 py-2 border border-slate-200 rounded-xl hover:bg-slate-100 transition-all font-bold cursor-pointer text-slate-600"
                  >
                    Batal
                  </button>
                  <button
                    onClick={handleConvertAction}
                    disabled={isUploading}
                    className="px-4 py-2 bg-emerald-600 disabled:bg-slate-400 disabled:cursor-not-allowed hover:bg-emerald-500 text-white rounded-xl shadow-xs transition-all font-bold cursor-pointer flex items-center gap-1.5"
                  >
                    {isUploading ? `Mengunggah (${Math.round(uploadProgress)}%)...` : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Simpan Lulus
                      </>
                    )}
                  </button>
                </div>

              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

    </div>
  );
}
