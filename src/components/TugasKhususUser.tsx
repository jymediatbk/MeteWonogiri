import React, { useState, useEffect } from "react";
import { collection, onSnapshot, doc, setDoc, deleteDoc, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { uploadFileToCloud } from "../utils/storageClient";
import { 
  UserProfile, 
  JadwalAssignment, 
  TugasKhususLaporan,
  TugasKhususPerubahan
} from "../types";
import { 
  loadJadwalAssignments,
  loadTugasKhususLaporan,
  loadJadwalDocuments,
  loadSuratTugasDocuments,
  fetchAllFromApi,
  compressToWebP,
  saveTugasKhususLaporan,
  saveJadwalAssignments
} from "../utils/storage";
import { 
  Clock, 
  Calendar, 
  Briefcase, 
  Plus, 
  FileText, 
  CheckCircle, 
  Upload, 
  AlertCircle, 
  RefreshCw, 
  X, 
  ArrowRight, 
  User, 
  Image as ImageIcon,
  Edit,
  Eye,
  Trash2,
  Lock,
  ChevronDown,
  ChevronUp,
  Download,
  History,
  FilePlus2,
  Archive,
  ImageOff,
  ArrowRightLeft
} from "lucide-react";

interface TugasKhususUserProps {
  currentUser: UserProfile;
}

export default function TugasKhususUser({ currentUser }: TugasKhususUserProps) {
  const [assignments, setAssignments] = useState<JadwalAssignment[]>(() => {
    const allAssignments = loadJadwalAssignments();
    return allAssignments.filter(a => a.userId === currentUser.id && a.tipe !== "Libur");
  });
  const [reports, setReports] = useState<TugasKhususLaporan[]>(loadTugasKhususLaporan);
  const [jadwalDocs, setJadwalDocs] = useState<import('../types').JadwalDocument[]>(loadJadwalDocuments);
  const [suratTugasDocs, setSuratTugasDocs] = useState<import('../types').SuratTugasDocument[]>(loadSuratTugasDocuments);
  
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<"timeline" | "st" | "arsip" | "riwayat_perubahan">("timeline");
  const [historyPerubahan, setHistoryPerubahan] = useState<TugasKhususPerubahan[]>([]);
  const [historyFilter, setHistoryFilter] = useState<"all" | "personal">("personal");
  const [arsipMonth, setArsipMonth] = useState<number>(new Date().getMonth());
  const [arsipYear, setArsipYear] = useState<number>(new Date().getFullYear());
  const [filter, setFilter] = useState<"7days" | "all" | "pending">("7days");

  // Reporting Form States
  const [reportingAssignment, setReportingAssignment] = useState<JadwalAssignment | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [formJudul, setFormJudul] = useState("");
  const [formKeterangan, setFormKeterangan] = useState("");
  const [formDokumentasi, setFormDokumentasi] = useState<string>(""); // base64
  const [formTanggalSelesai, setFormTanggalSelesai] = useState("");
  const [editReportId, setEditReportId] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<Blob | File | null>(null);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string>("");

  // Perubahan Tugas Khusus (Task Changes) States
  const [changeAssignment, setChangeAssignment] = useState<JadwalAssignment | null>(null);
  const [changeMode, setChangeMode] = useState<"pertukaran" | "berhalangan" | "dibatalkan">("pertukaran");
  const [selectedSwapAssignmentId, setSelectedSwapAssignmentId] = useState<string>("");
  const [changeKeterangan, setChangeKeterangan] = useState("");
  const [showSwapConfirm, setShowSwapConfirm] = useState(false);
  const [showChangeReportConfirm, setShowChangeReportConfirm] = useState(false);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [allAssignments, setAllAssignments] = useState<JadwalAssignment[]>(() => {
    return loadJadwalAssignments();
  });

  // Expanded details state
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);
  const [selectedPhotoZoom, setSelectedPhotoZoom] = useState<string | null>(null);

  const [reminderConfig, setReminderConfig] = useState<any>({});

  useEffect(() => {
    try {
      const savedRem = localStorage.getItem("mete_wonogiri_jadwal_reminder");
      if (savedRem) {
        setReminderConfig(JSON.parse(savedRem));
      }
    } catch (e) {
      console.warn("Failed to load reminder config", e);
    }
  }, []);

  const loadData = async () => {
    try {
      const getDeletedIds = () => {
        try {
          const str = localStorage.getItem("mete_wonogiri_deleted_ids");
          return new Set(str ? JSON.parse(str) : []);
        } catch(e) { return new Set(); }
      };

      const delSet = getDeletedIds();
      
      const [resJadwal, resSurat, resAssign, resLap, resRem] = await Promise.all([
        fetch("/api/db/load?collection=jadwal_documents").then(r => r.json()),
        fetch("/api/db/load?collection=surat_tugas_documents").then(r => r.json()),
        fetch("/api/db/load?collection=jadwal_assignments").then(r => r.json()),
        fetch("/api/db/load?collection=tugas_khusus_laporan").then(r => r.json()),
        fetch("/api/db/load?collection=jadwal_reminder").then(r => r.json())
      ]);
      
      if (resRem?.data) {
         setReminderConfig(resRem.data);
         try { localStorage.setItem("mete_wonogiri_jadwal_reminder", JSON.stringify(resRem.data)); } catch(e){}
      }

      if (resJadwal?.data && Array.isArray(resJadwal.data)) setJadwalDocs(resJadwal.data.filter((d: any) => !delSet.has(d.id)));
      if (resSurat?.data && Array.isArray(resSurat.data)) setSuratTugasDocs(resSurat.data.filter((d: any) => !delSet.has(d.id)));
      if (resAssign?.data && Array.isArray(resAssign.data)) {
        const activeAll = resAssign.data.filter((d: any) => !delSet.has(d.id));
        setAllAssignments(activeAll);
        
        const userAssign = activeAll.filter((d: any) => d.userId === currentUser.id && d.tipe !== "Libur");
        setAssignments(userAssign);
      }
      if (resLap?.data && Array.isArray(resLap.data)) {
        const userLap = resLap.data.filter((d: any) => d.userId === currentUser.id && !delSet.has(d.id));
        setReports(userLap);
      }
    } catch (e) {
      console.error("Error lazy loading tugas khusus data", e);
    }
  };

  useEffect(() => {
    const unsubscribeUsers = onSnapshot(collection(db, "users"), (snapshot) => {
      const userList: UserProfile[] = [];
      snapshot.forEach((doc) => {
        userList.push({ id: doc.id, ...doc.data() } as UserProfile);
      });
      setUsers(userList);
    });

    const unsubscribePerubahan = onSnapshot(collection(db, "tugas_khusus_perubahan"), (snapshot) => {
      const list: TugasKhususPerubahan[] = [];
      snapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() } as TugasKhususPerubahan);
      });
      list.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });
      setHistoryPerubahan(list);
    });

    return () => {
      unsubscribeUsers();
      unsubscribePerubahan();
    };
  }, []);

  useEffect(() => {
    loadData();

    const interval = setInterval(loadData, 60000);
    
    const handleSync = () => {
      loadData();
    };
    window.addEventListener("wonogiri_sync_status", handleSync);
    
    return () => {
      clearInterval(interval);
      window.removeEventListener("wonogiri_sync_status", handleSync);
    };
  }, [currentUser.id]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadData();
    setIsRefreshing(false);
  };

  // Helper to convert base64 to Blob
  const base64ToBlob = (base64: string): Blob => {
    const arr = base64.split(",");
    const mime = arr[0].match(/:(.*?);/)?.[1] || "image/jpeg";
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  };

  // Convert File and Compress to Base64 (WebP)
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Support up to 25MB files as we will compress it down heavily!
    if (file.size > 25 * 1024 * 1024) {
      alert("Ukuran gambar tidak boleh melebihi 25MB");
      return;
    }

    setIsCompressing(true);
    try {
      setOriginalFile(file);
      // Compress to WebP with max 1024x1024 and quality 0.6
      // This will ensure the final size is typically 50-150KB (well below Firestore 1MB limit)
      const compressedBase64 = await compressToWebP(file, 1024, 1024, 0.6);
      setFormDokumentasi(compressedBase64);
      try {
        const blob = base64ToBlob(compressedBase64);
        setPendingFile(blob);
      } catch (err) {
        console.warn("Base64 conversion failed, using original file instead", err);
        setPendingFile(file);
      }
    } catch (err) {
      console.error("Compression failed, using standard reader as fallback", err);
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormDokumentasi(reader.result as string);
        setPendingFile(file);
      };
      reader.readAsDataURL(file);
    } finally {
      setIsCompressing(false);
    }
  };

  const handleOpenForm = (assignment: JadwalAssignment, existingReport?: TugasKhususLaporan) => {
    setReportingAssignment(assignment);
    setPendingFile(null);
    setOriginalFile(null);
    setUploadStatus("");
    if (existingReport) {
      setFormJudul(existingReport.judul);
      setFormKeterangan(existingReport.keterangan);
      setFormDokumentasi(existingReport.dokumentasi || "");
      setFormTanggalSelesai(existingReport.tanggalSelesai);
      setEditReportId(existingReport.id);
    } else {
      setFormJudul("");
      setFormKeterangan("");
      setFormDokumentasi("");
      setFormTanggalSelesai(assignment.date);
      setEditReportId(null);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingAssignment) return;
    if (!formJudul.trim() || !formKeterangan.trim()) {
      alert("Harap isi semua kolom wajib!");
      return;
    }

    setIsSubmitting(true);
    setUploadStatus("Mempersiapkan pengunggahan...");
    try {
      let finalFotoUrl = formDokumentasi;
      let finalOriginalUrl = "";

      // 1. Upload original uncompressed file if we have a newly selected file
      if (originalFile) {
        setUploadStatus("Mengunggah berkas gambar asli ke GCS...");
        const origExt = originalFile.name.substring(originalFile.name.lastIndexOf('.')) || '.jpg';
        const origUploadName = `laporan_tugas_khusus_${currentUser.id}_${Date.now()}_asli${origExt}`;
        try {
          const uploadResOrig = await uploadFileToCloud(origUploadName, originalFile);
          finalOriginalUrl = uploadResOrig.webViewLink || uploadResOrig.directUrl || "";
        } catch (uploadErr) {
          console.warn("Failed to upload original file to cloud, skipping original file upload", uploadErr);
        }
      }

      // 2. Upload compressed preview file if we have a newly selected file
      if (pendingFile) {
        setUploadStatus("Mengunggah berkas gambar preview (kompresi) ke GCS...");
        const previewExt = pendingFile.type === "image/webp" ? ".webp" : ".jpg";
        const previewUploadName = `laporan_tugas_khusus_${currentUser.id}_${Date.now()}_preview${previewExt}`;
        try {
          const uploadResPreview = await uploadFileToCloud(previewUploadName, pendingFile);
          finalFotoUrl = uploadResPreview.webViewLink || uploadResPreview.directUrl || finalFotoUrl;
        } catch (uploadErr) {
          console.warn("Failed to upload preview file to cloud, falling back to base64", uploadErr);
        }
      }

      setUploadStatus("Menyimpan dokumen laporan ke Firestore...");

      if (editReportId) {
        // Edit existing report
        const existingReport = reports.find(r => r.id === editReportId);
        if (existingReport) {
          const updated = {
            ...existingReport,
            judul: formJudul.trim(),
            keterangan: formKeterangan.trim(),
            dokumentasi: finalFotoUrl,
            dokumentasiAsli: finalOriginalUrl || existingReport.dokumentasiAsli || "",
            tanggalSelesai: formTanggalSelesai,
          };
          await setDoc(doc(db, "tugas_khusus_laporan", updated.id), updated);
        }
      } else {
        // Create new report
        const newReport: TugasKhususLaporan = {
          id: `rep-${Date.now()}`,
          assignmentId: reportingAssignment.id,
          judul: formJudul.trim(),
          keterangan: formKeterangan.trim(),
          dokumentasi: finalFotoUrl,
          dokumentasiAsli: finalOriginalUrl || "",
          tanggalSelesai: formTanggalSelesai || reportingAssignment.date,
          userId: currentUser.id,
          createdAt: new Date().toISOString(),
          status: "Sudah Dilaporkan"
        };
        await setDoc(doc(db, "tugas_khusus_laporan", newReport.id), newReport);
      }

      setUploadStatus("Semua berkas dan data berhasil disimpan!");
      
      // Delay slightly so the user sees the completed message
      await new Promise((resolve) => setTimeout(resolve, 1500));

      // Reload/Close Form
      setReportingAssignment(null);
      setFormJudul("");
      setFormKeterangan("");
      setFormDokumentasi("");
      setFormTanggalSelesai("");
      setEditReportId(null);
      setPendingFile(null);
      setOriginalFile(null);
      setUploadStatus("");
    } catch (err) {
      console.error("Submit report failed:", err);
      setUploadStatus("");
      alert("Gagal mengirim laporan. Coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenChangeModal = (assignment: JadwalAssignment) => {
    setChangeAssignment(assignment);
    setChangeMode("pertukaran");
    setSelectedSwapAssignmentId("");
    setChangeKeterangan("");
    setShowSwapConfirm(false);
    setShowChangeReportConfirm(false);
  };

  const executeSwap = async () => {
    if (!changeAssignment || !selectedSwapAssignmentId) return;
    try {
      const assignmentA = changeAssignment;
      const assignmentB = allAssignments.find(a => a.id === selectedSwapAssignmentId);
      if (!assignmentB) {
        alert("Jadwal penukar tidak ditemukan.");
        return;
      }

      const dateA = assignmentA.date;
      const dateB = assignmentB.date;
      const userIdB = assignmentB.userId;

      const oldIdA = assignmentA.id;
      const oldIdB = assignmentB.id;

      const newIdA = `${userIdB}_${dateA}`;
      const newIdB = `${currentUser.id}_${dateB}`;

      const newAssignA: JadwalAssignment = {
        ...assignmentA,
        id: newIdA,
        userId: userIdB,
        date: dateA,
      };

      const newAssignB: JadwalAssignment = {
        ...assignmentB,
        id: newIdB,
        userId: currentUser.id,
        date: dateB,
      };

      // Delete old docs from Firestore
      await Promise.all([
        deleteDoc(doc(db, "jadwal_assignments", oldIdA)),
        deleteDoc(doc(db, "jadwal_assignments", oldIdB)),
      ]);

      // Create new docs in Firestore
      await Promise.all([
        setDoc(doc(db, "jadwal_assignments", newIdA), newAssignA),
        setDoc(doc(db, "jadwal_assignments", newIdB), newAssignB),
      ]);

      // Update local storage and api
      const updatedAll = allAssignments.filter(a => a.id !== oldIdA && a.id !== oldIdB);
      updatedAll.push(newAssignA, newAssignB);
      await saveJadwalAssignments(updatedAll);

      // Write swap log to Firestore
      const logId = `change-swap-${Date.now()}`;
      const empB = users.find(u => u.id === userIdB);
      const changeLog: TugasKhususPerubahan = {
        id: logId,
        type: "pertukaran",
        userId: currentUser.id,
        userName: currentUser.namaLengkap || "Pegawai",
        date: dateA,
        assignmentId: oldIdA,
        tipeTugas: assignmentA.tipe,
        swapAssignmentId: oldIdB,
        swapUserId: userIdB,
        swapUserName: empB?.namaLengkap || "Pegawai",
        swapDate: dateB,
        swapTipeTugas: assignmentB.tipe,
        createdAt: new Date().toISOString()
      };
      await setDoc(doc(db, "tugas_khusus_perubahan", logId), changeLog);

      // Update react state
      setAllAssignments(updatedAll);
      const userAssign = updatedAll.filter(a => a.userId === currentUser.id && a.tipe !== "Libur");
      setAssignments(userAssign);

      alert("Pertukaran jadwal berhasil dilakukan secara otomatis!");
      setChangeAssignment(null);
      setShowSwapConfirm(false);
    } catch (err) {
      console.error("Execute swap failed:", err);
      alert("Terjadi kesalahan ketika memproses pertukaran jadwal.");
    }
  };

  const executeChangeReport = async () => {
    if (!changeAssignment || !changeKeterangan.trim()) return;
    try {
      const isBerhalangan = changeMode === "berhalangan";
      const reportId = `rep-${isBerhalangan ? "berhalangan" : "batal"}-${Date.now()}`;
      
      const newReport: TugasKhususLaporan = {
        id: reportId,
        assignmentId: changeAssignment.id,
        judul: isBerhalangan ? "Berhalangan Menjalankan Tugas Khusus" : "Tugas Khusus Dibatalkan",
        keterangan: changeKeterangan.trim(),
        tanggalSelesai: changeAssignment.date,
        userId: currentUser.id,
        createdAt: new Date().toISOString(),
        status: isBerhalangan ? "Berhalangan" : "Dibatalkan"
      };

      // Save to firestore
      await setDoc(doc(db, "tugas_khusus_laporan", reportId), newReport);

      // Write log to Firestore
      const logId = `change-${isBerhalangan ? "excuse" : "cancel"}-${Date.now()}`;
      const changeLog: TugasKhususPerubahan = {
        id: logId,
        type: isBerhalangan ? "berhalangan" : "dibatalkan",
        userId: currentUser.id,
        userName: currentUser.namaLengkap || "Pegawai",
        date: changeAssignment.date,
        assignmentId: changeAssignment.id,
        tipeTugas: changeAssignment.tipe,
        keterangan: changeKeterangan.trim(),
        createdAt: new Date().toISOString()
      };
      await setDoc(doc(db, "tugas_khusus_perubahan", logId), changeLog);

      // Save to local storage & sync to api
      const updatedReports = [...reports, newReport];
      await saveTugasKhususLaporan(updatedReports);

      // Update React state
      setReports(updatedReports);

      alert(`Laporan ${isBerhalangan ? "Berhalangan" : "Pembatalan"} berhasil dikirim!`);
      setChangeAssignment(null);
      setShowChangeReportConfirm(false);
    } catch (err) {
      console.error("Execute change report failed:", err);
      alert("Terjadi kesalahan ketika mengirim laporan.");
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    if (!window.confirm("Apakah anda yakin ingin menghapus laporan penyelesaian tugas ini?")) return;
    try {
      await deleteDoc(doc(db, "tugas_khusus_laporan", reportId));
    } catch (err) {
      console.error("Delete report failed:", err);
    }
  };

  // Helper date Indonesian formatter
  const formatDateIndo = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString("id-ID", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
      });
    } catch {
      return dateStr;
    }
  };

  // Stats calculation
  const validJadwalIds = new Set(
    jadwalDocs.filter(j => 
       j.isActive !== false && 
       (!j.suratTugasId || suratTugasDocs.some(st => st.id === j.suratTugasId && st.isActive !== false))
    ).map(d => d.id)
  );

  const validAssignments = assignments.filter(a => 
    a.isActive !== false && 
    a.jadwalId && validJadwalIds.has(a.jadwalId)
  );

  const getWibDate = () => new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const wibNow = getWibDate();
  const currentHour = wibNow.getHours();
  const todayWibStr = `${wibNow.getFullYear()}-${String(wibNow.getMonth() + 1).padStart(2, '0')}-${String(wibNow.getDate()).padStart(2, '0')}`;
  
  const next7Days = new Date(wibNow);
  next7Days.setDate(next7Days.getDate() + 7);
  const next7DaysStr = `${next7Days.getFullYear()}-${String(next7Days.getMonth() + 1).padStart(2, '0')}-${String(next7Days.getDate()).padStart(2, '0')}`;

  const isEligibleForReport = (dateStr: string) => {
    if (dateStr < todayWibStr) return true;
    if (dateStr === todayWibStr && currentHour >= 15) return true;
    return false;
  };

  const completedAssignmentsMap = new Map<string, TugasKhususLaporan>(
    reports.filter(r => r.userId === currentUser.id).map(r => [r.assignmentId, r] as [string, TugasKhususLaporan])
  );
  
  const totalTasks = validAssignments.length;
  const completedTasks = validAssignments.filter(a => completedAssignmentsMap.has(a.id)).length;
  const pendingTasks = validAssignments.filter(a => !completedAssignmentsMap.has(a.id) && isEligibleForReport(a.date)).length;

  const filteredAssignments = validAssignments.filter(a => {
    const isCompleted = completedAssignmentsMap.has(a.id);
    const isEligible = isEligibleForReport(a.date);
    const isPending = isEligible && !isCompleted;

    const currentMonthPrefix = `${wibNow.getFullYear()}-${String(wibNow.getMonth() + 1).padStart(2, '0')}`;

    if (filter === "7days") {
       if (a.date < todayWibStr) return false;
       if (a.date === todayWibStr && currentHour >= 15) return false;
       if (a.date > next7DaysStr) return false;
       return true;
    }
    
    // For "all" and "pending", only show current month's assignments
    if (!a.date.startsWith(currentMonthPrefix)) {
       return false;
    }

    if (filter === "pending") {
       return isPending;
    }
    return true;
  });

  if (filter === "pending") {
     filteredAssignments.sort((a, b) => a.date.localeCompare(b.date));
  } else {
     filteredAssignments.sort((a, b) => a.date.localeCompare(b.date));
  }

  // Determine timeline categories
  const pastTasks: JadwalAssignment[] = [];
  const todayTasks: JadwalAssignment[] = [];
  const futureTasks: JadwalAssignment[] = [];

  filteredAssignments.forEach(a => {
    if (a.date < todayWibStr) pastTasks.push(a);
    else if (a.date === todayWibStr && currentHour >= 15) {
      if (filter === "pending") pastTasks.push(a);
      else todayTasks.push(a);
    }
    else if (a.date === todayWibStr) todayTasks.push(a);
    else futureTasks.push(a);
  });

  return (
    <div className="space-y-6 w-full px-1 animate-in fade-in duration-300">
      
      {/* 1. Header & Quick Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-amber-500 shrink-0" />
            Tugas Khusus Saya
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Pantau linimasa tugas Anda, laporkan penyelesaian, dan unduh Surat Tugas (ST).
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 font-bold text-xs rounded-xl cursor-pointer transition-colors self-start md:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
          {isRefreshing ? "Menyinkronkan..." : "Segarkan Data"}
        </button>
      </div>

      {/* View Tabs Selector */}
      <div className="flex flex-wrap gap-2 bg-slate-200/50 p-1 rounded-2xl w-max max-w-full border border-slate-200/60 shadow-inner mt-2 mb-4">
        <button 
          onClick={() => setActiveTab("timeline")}
          className={`px-5 py-2 text-xs font-bold rounded-xl transition-all ${activeTab === 'timeline' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          Linimasa Tugas
        </button>
        <button 
          onClick={() => setActiveTab("st")}
          className={`px-5 py-2 text-xs font-bold rounded-xl transition-all ${activeTab === 'st' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          Daftar Surat Tugas
        </button>
        <button 
          onClick={() => setActiveTab("arsip")}
          className={`px-5 py-2 text-xs font-bold rounded-xl transition-all ${activeTab === 'arsip' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          Arsip Tugas
        </button>
        <button 
          onClick={() => setActiveTab("riwayat_perubahan")}
          className={`px-5 py-2 text-xs font-bold rounded-xl transition-all ${activeTab === 'riwayat_perubahan' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          Riwayat Perubahan Tugas
        </button>
      </div>

      {/* 2. User Info Card */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-md border border-slate-800 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4 relative z-10">
          <div className="w-14 h-14 rounded-2xl bg-orange-600 flex items-center justify-center font-bold text-lg border-2 border-orange-400 font-sans shadow-lg shadow-orange-950/40 select-none shrink-0">
            {currentUser.namaLengkap ? currentUser.namaLengkap.substring(0, 2).toUpperCase() : "TK"}
          </div>
          <div className="text-left">
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-base tracking-tight">{currentUser.namaLengkap}</h3>
              <span className="text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded-full font-bold">
                Pegawai
              </span>
            </div>
            <p className="text-xs text-slate-300 font-mono mt-1">{currentUser.jabatan} • {currentUser.divisi || "KPU Kabupaten Wonogiri"}</p>
            {currentUser.kodePengenal && (
              <p className="text-[10px] text-slate-400 font-mono mt-0.5">Kode: {currentUser.kodePengenal}</p>
            )}
          </div>
        </div>

        {/* Mini Stats Container */}
        <div className="grid grid-cols-3 gap-3 w-full md:w-auto relative z-10 min-w-[280px]">
          <div className="bg-slate-800/60 border border-slate-700/40 rounded-2xl p-3 text-center">
            <span className="block text-[9px] uppercase tracking-wider font-extrabold text-slate-400 mb-0.5">Total Tugas</span>
            <span className="text-lg font-black text-white">{totalTasks}</span>
          </div>
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-3 text-center">
            <span className="block text-[9px] uppercase tracking-wider font-extrabold text-emerald-400 mb-0.5">Selesai</span>
            <span className="text-lg font-black text-emerald-400">{completedTasks}</span>
          </div>
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-3 text-center">
            <span className="block text-[9px] uppercase tracking-wider font-extrabold text-amber-400 mb-0.5">Belum Lapor</span>
            <span className="text-lg font-black text-amber-400">{pendingTasks}</span>
          </div>
        </div>
        
        {/* Subtle decorative background vector */}
        <div className="absolute top-0 right-0 p-8 opacity-5">
           <Briefcase className="w-48 h-48 text-orange-500" />
        </div>
      </div>

      {activeTab === "timeline" && (
        <>
          {/* 3. Filtering Section */}
          <div className="flex overflow-x-auto gap-2 py-1 scrollbar-hide border-b border-slate-100 mb-2">
            <button
              onClick={() => setFilter("7days")}
              className={`px-4 py-2 text-xs font-bold rounded-xl whitespace-nowrap cursor-pointer transition-all ${
                filter === "7days"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "bg-slate-50 hover:bg-slate-100 text-slate-650 border border-slate-200/40"
              }`}
            >
              7 Hari Kedepan
            </button>
            <button
              onClick={() => setFilter("all")}
              className={`px-4 py-2 text-xs font-bold rounded-xl whitespace-nowrap cursor-pointer transition-all ${
                filter === "all"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "bg-slate-50 hover:bg-slate-100 text-slate-650 border border-slate-200/40"
              }`}
            >
              Semua Tugas ({totalTasks})
            </button>
            <button
              onClick={() => setFilter("pending")}
              className={`px-4 py-2 text-xs font-bold rounded-xl whitespace-nowrap cursor-pointer transition-all ${
                filter === "pending"
                  ? "bg-rose-600 text-white shadow-sm"
                  : "bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/40"
              }`}
            >
              Belum Dilaporkan ({pendingTasks})
            </button>
          </div>

          {/* 4. Assignment Schedule Timeline */}
          <div className="space-y-10 mt-6">
            {filteredAssignments.length === 0 ? (
              <div className="col-span-full py-16 text-center bg-white border border-slate-200/70 rounded-3xl shadow-xs space-y-3">
                <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
                  <Calendar className="w-6 h-6" />
                </div>
                <p className="font-extrabold text-slate-800 text-sm">Tidak ada jadwal tugas ditemukan.</p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  {filter === "pending" 
                    ? "Hebat! Semua jadwal tugas khusus Anda telah dilengkapi dengan laporan."
                    : "Silakan konfirmasi ke Operator atau Kepala Subbagian untuk pembaruan agenda jadwal."}
                </p>
              </div>
            ) : (
              <div className="relative border-l-2 border-indigo-100 ml-4 md:ml-6 pl-6 pb-4">
                
                {/* Future Tasks */}
                {futureTasks.length > 0 && (
                  <div className="mb-10 relative">
                    <div className="absolute -left-[35px] bg-sky-100 ring-4 ring-white w-6 h-6 rounded-full flex items-center justify-center shadow-md">
                      <Clock className="w-3.5 h-3.5 text-sky-600" />
                    </div>
                    <h3 className="font-extrabold text-slate-800 mb-4 text-sm text-sky-700 uppercase tracking-widest flex items-center gap-2">Tugas Mendatang <span className="bg-sky-100 text-sky-700 px-2 rounded-full text-xs">{futureTasks.length}</span></h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                       {futureTasks.map(assignment => renderAssignmentCard(assignment))}
                    </div>
                  </div>
                )}

                {/* Today Tasks */}
                {todayTasks.length > 0 && (
                  <div className="mb-10 relative">
                    <div className="absolute -left-[35px] bg-amber-500 ring-4 ring-white w-6 h-6 rounded-full flex items-center justify-center shadow-md animate-pulse">
                      <AlertCircle className="w-3.5 h-3.5 text-white" />
                    </div>
                    <h3 className="font-extrabold mb-4 text-sm text-amber-600 uppercase tracking-widest flex items-center gap-2">Hari Ini <span className="bg-amber-100 text-amber-700 px-2 rounded-full text-xs">{todayTasks.length}</span></h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                       {todayTasks.map(assignment => renderAssignmentCard(assignment, true))}
                    </div>
                  </div>
                )}

                {/* Past Tasks */}
                {pastTasks.length > 0 && (
                  <div className="relative">
                    <div className="absolute -left-[35px] bg-slate-200 ring-4 ring-white w-6 h-6 rounded-full flex items-center justify-center shadow-md">
                      <CheckCircle className="w-3.5 h-3.5 text-slate-500" />
                    </div>
                    <h3 className="font-extrabold mb-4 text-sm text-slate-500 uppercase tracking-widest flex items-center gap-2">Selesai / Berlalu <span className="bg-slate-100 text-slate-600 px-2 rounded-full text-xs">{pastTasks.length}</span></h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                       {pastTasks.map(assignment => renderAssignmentCard(assignment))}
                    </div>
                  </div>
                )}
                
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === "st" && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm relative min-h-[400px]">
          <h3 className="text-lg font-extrabold text-slate-900 mb-2 flex items-center gap-2">
            <History className="w-5 h-5 text-indigo-600" /> Daftar Surat Tugas (ST)
          </h3>
          <p className="text-sm text-slate-500 mb-6">Arsip dokumen Surat Tugas Anda. Jadwal akan mengacu pada dokumen-dokumen aktif ini.</p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {suratTugasDocs.filter(st => st.isActive !== false && jadwalDocs.some(j => j.suratTugasId === st.id && j.isActive !== false && assignments.some(a => a.jadwalId === j.id && a.isActive !== false))).map(st => (
               <div key={st.id} className="bg-slate-50 border border-slate-200 rounded-2xl p-5 hover:border-indigo-300 transition-colors">
                  <div className="flex items-center gap-3 mb-4">
                     <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 shadow-inner">
                        <FilePlus2 className="w-5 h-5" />
                     </div>
                     <div>
                        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{st.nomor || "-"}</p>
                        <p className="text-xs text-slate-400 font-mono">{st.tanggal || "Tanpa Tanggal"}</p>
                     </div>
                  </div>
                  <h4 className="text-sm font-extrabold text-slate-900 leading-tight mb-4">{st.judul}</h4>
                  <a 
                    href={st.fileData} 
                    download={st.fileName}
                    target="_blank" rel="noreferrer"
                    className="w-full py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors duration-200 shadow-sm"
                  >
                    <Download className="w-4 h-4" /> Unduh Dokumen ST
                  </a>
               </div>
            ))}
            {suratTugasDocs.filter(st => st.isActive !== false && jadwalDocs.some(j => j.suratTugasId === st.id && j.isActive !== false && assignments.some(a => a.jadwalId === j.id && a.isActive !== false))).length === 0 && (
               <div className="col-span-full py-10 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                  <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-600">Belum ada Surat Tugas diterbitkan untuk Anda</p>
               </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "arsip" && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm relative min-h-[400px]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Archive className="w-5 h-5 text-indigo-600" /> Arsip Tugas
              </h3>
              <p className="text-sm text-slate-500">Seluruh laporan tugas yang telah selesai, termasuk dari jadwal yang sudah diarsipkan.</p>
            </div>
            
            <div className="flex items-center gap-2">
              <select 
                value={arsipMonth} 
                onChange={e => setArsipMonth(Number(e.target.value))}
                className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {Array.from({length: 12}).map((_, i) => (
                  <option key={i} value={i}>
                    {new Date(2000, i, 1).toLocaleDateString('id-ID', { month: 'long' })}
                  </option>
                ))}
              </select>
              <select 
                value={arsipYear} 
                onChange={e => setArsipYear(Number(e.target.value))}
                className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {Array.from({length: 10}).map((_, i) => {
                  const y = new Date().getFullYear() - 5 + i;
                  return <option key={y} value={y}>{y}</option>;
                })}
              </select>
            </div>
          </div>

          <div className="space-y-4">
            {(() => {
              const selectedMonthPrefix = `${arsipYear}-${String(arsipMonth + 1).padStart(2, '0')}`;
              
              const filteredReports = reports.filter(r => {
                if (!r.tanggalSelesai) return false;
                const d = new Date(r.tanggalSelesai);
                return d.getMonth() === arsipMonth && d.getFullYear() === arsipYear;
              }).sort((a, b) => new Date(b.tanggalSelesai).getTime() - new Date(a.tanggalSelesai).getTime());

              // Also get assignments in that month that do NOT have reports
              const unreportedAssignments = assignments.filter(a => {
                if (a.userId !== currentUser.id) return false;
                if (!a.date.startsWith(selectedMonthPrefix)) return false;
                if (completedAssignmentsMap.has(a.id)) return false;
                if (a.date >= todayWibStr) return false; // Only past assignments in the month
                return true;
              }).sort((a, b) => b.date.localeCompare(a.date));

              if (filteredReports.length === 0 && unreportedAssignments.length === 0) {
                return (
                  <div className="py-16 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                    <Archive className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <p className="text-sm font-bold text-slate-600">Belum ada tugas atau laporan di bulan ini</p>
                  </div>
                );
              }

              return (
                <>
                  {filteredReports.map(report => {
                    const assignment = assignments.find(a => a.id === report.assignmentId);
                    const parentJadwal = assignment ? jadwalDocs.find(d => d.id === assignment.jadwalId) : null;
                    const parentSt = parentJadwal?.suratTugasId ? suratTugasDocs.find(s => s.id === parentJadwal.suratTugasId) : null;
                    const dateObj = new Date(report.tanggalSelesai);

                    return (
                      <div key={report.id} className="bg-white border border-slate-200 p-5 rounded-2xl flex flex-col md:flex-row gap-5 hover:border-indigo-300 transition-colors shadow-sm">
                        {/* Left: Date/Status */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 md:w-32 shrink-0">
                          <div>
                            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1">Tanggal</div>
                            <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
                              <Calendar className="w-4 h-4 text-slate-400" />
                              {dateObj.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
                            </div>
                          </div>
                          <div className={`mt-0 md:mt-2 text-[10px] font-bold px-2.5 py-1 rounded-lg flex flex-col gap-1 border ${
                            report.status === "Dinilai" 
                               ? "bg-amber-50 text-amber-700 border-amber-100" 
                               : "bg-emerald-50 text-emerald-700 border-emerald-100"
                          }`}>
                            <div className="flex items-center gap-1">
                               <CheckCircle className="w-3 h-3" /> {report.status || "Selesai"}
                            </div>
                          </div>
                        </div>

                        {/* Middle: Details */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            {parentSt && (
                               <div className="bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 font-mono">
                                 <FileText className="w-3 h-3" /> {parentSt.nomor}
                               </div>
                            )}
                            <h4 className="font-bold text-slate-900 truncate">
                              {parentJadwal?.judul || "Tugas Khusus"}
                            </h4>
                          </div>
                             
                          <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 mb-3">
                             <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Detail Laporan</div>
                             <p className="text-sm font-bold text-slate-800 leading-snug">{report.judul}</p>
                             <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{report.keterangan}</p>
                          </div>
                             
                          {parentJadwal?.externalLinks && parentJadwal.externalLinks.length > 0 && (
                            <div className="flex items-center gap-2 flex-wrap">
                              {parentJadwal.externalLinks.map((link, idx) => (
                                <a
                                  key={idx}
                                  href={link.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[10px] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-bold px-2 py-0.5 rounded-lg font-mono flex items-center gap-1 transition-colors"
                                >
                                  <Briefcase className="w-3 h-3" /> {link.label}
                                </a>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Penilaian */}
                        <div className="md:w-48 shrink-0 flex flex-col justify-start">
                          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Penilaian & Catatan</div>
                          {report.status === "Dinilai" ? (
                             <div className="bg-amber-50/50 p-3 rounded-xl border border-amber-100 flex-1">
                               <div className="flex items-center text-amber-500 mb-1.5">
                                 {Array.from({ length: 5 }).map((_, i) => (
                                   <svg key={i} className={`w-3.5 h-3.5 ${i < (report.rating || 0) ? "fill-current" : "text-amber-200 stroke-current fill-transparent"}`} viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                                 ))}
                               </div>
                               <p className="text-xs text-slate-600 leading-snug line-clamp-3 italic">
                                 {report.ratingNotes || "Tanpa catatan."}
                               </p>
                             </div>
                          ) : (
                             <div className="flex flex-col items-center justify-center flex-1 text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200 p-2">
                               <span className="text-[10px] font-medium px-2 text-center leading-tight">Menunggu<br/>Penilaian</span>
                             </div>
                          )}
                        </div>

                        {/* Right: Photo */}
                        <div className="md:w-32 shrink-0 flex flex-col justify-center">
                           {report.dokumentasi ? (
                              <a href={report.dokumentasiAsli || report.dokumentasi} target="_blank" rel="noreferrer" className="block relative group rounded-xl overflow-hidden border border-slate-200 shadow-sm aspect-square md:aspect-auto md:h-24 bg-slate-100">
                                 <img src={report.dokumentasi} alt="Dokumentasi" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                 <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                   <span className="text-[10px] font-bold text-white bg-black/50 px-2 py-1 rounded-lg backdrop-blur-sm">Lihat Penuh</span>
                                 </div>
                              </a>
                           ) : (
                              <div className="aspect-square md:aspect-auto md:h-24 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-slate-400 p-2 text-center">
                                 <ImageOff className="w-6 h-6 mb-1 opacity-50" />
                                 <span className="text-[10px] font-medium leading-tight">Tanpa<br/>Foto</span>
                              </div>
                           )}
                        </div>
                      </div>
                    );
                  })}

                  {unreportedAssignments.map(a => {
                    const parentJadwal = jadwalDocs.find(d => d.id === a.jadwalId);
                    const parentSt = parentJadwal?.suratTugasId ? suratTugasDocs.find(s => s.id === parentJadwal.suratTugasId) : null;
                    const dateObj = new Date(a.date);
                    return (
                      <div key={a.id} className="bg-slate-50 border border-slate-200 p-5 rounded-2xl flex flex-col md:flex-row gap-5 shadow-sm opacity-70 grayscale">
                        {/* Left: Date/Status */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 md:w-32 shrink-0">
                          <div>
                            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1">Tanggal</div>
                            <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
                              <Calendar className="w-4 h-4 text-slate-400" />
                              {dateObj.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
                            </div>
                          </div>
                          <div className="mt-0 md:mt-2 text-[10px] font-bold px-2.5 py-1 rounded-lg flex flex-col gap-1 border bg-slate-100 text-slate-600 border-slate-200">
                            <div className="flex items-center gap-1">
                               <X className="w-3 h-3" /> Tidak Dilaporkan
                            </div>
                          </div>
                        </div>

                        {/* Middle: Details */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            {parentSt && (
                               <div className="bg-slate-200 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 font-mono">
                                 <FileText className="w-3 h-3" /> {parentSt.nomor}
                               </div>
                            )}
                            <h4 className="font-bold text-slate-600 truncate">
                              {parentJadwal?.judul || "Tugas Khusus"}
                            </h4>
                          </div>
                          <div className="text-xs text-slate-500 line-clamp-2">
                             {parentJadwal?.uraianTugas || "-"}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {activeTab === "riwayat_perubahan" && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm relative min-h-[400px]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2 text-left">
                <History className="w-5 h-5 text-indigo-600" /> Riwayat Perubahan Tugas
              </h3>
              <p className="text-sm text-slate-500 text-left">
                Catatan pertukaran jadwal, keterangan berhalangan, dan pembatalan tugas khusus.
              </p>
            </div>
            
            {/* Filter Toggle Button */}
            <div className="flex gap-1 bg-slate-100 p-1 rounded-2xl border border-slate-200 self-start md:self-auto shadow-inner">
              <button
                type="button"
                onClick={() => setHistoryFilter("personal")}
                className={`px-4 py-2 text-[11px] font-bold rounded-xl transition-all cursor-pointer ${
                  historyFilter === "personal"
                    ? "bg-white text-indigo-700 shadow-sm font-black"
                    : "text-slate-550 hover:text-slate-800"
                }`}
              >
                Tugas Saya
              </button>
              <button
                type="button"
                onClick={() => setHistoryFilter("all")}
                className={`px-4 py-2 text-[11px] font-bold rounded-xl transition-all cursor-pointer ${
                  historyFilter === "all"
                    ? "bg-white text-indigo-700 shadow-sm font-black"
                    : "text-slate-550 hover:text-slate-800"
                }`}
              >
                Semua Pegawai
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {(() => {
              const filteredList = historyPerubahan.filter(c => {
                if (historyFilter === "personal") {
                  return c.userId === currentUser.id || c.swapUserId === currentUser.id;
                }
                return true;
              });

              if (filteredList.length === 0) {
                return (
                  <div className="py-16 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                    <History className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <p className="text-sm font-bold text-slate-600">
                      {historyFilter === "personal" 
                        ? "Belum ada riwayat perubahan untuk tugas Anda" 
                        : "Belum ada riwayat perubahan tugas khusus pegawai"
                      }
                    </p>
                  </div>
                );
              }

              const formatDateTimeIndo = (isoString: string) => {
                try {
                  const d = new Date(isoString);
                  if (isNaN(d.getTime())) return isoString;
                  const datePart = d.toLocaleDateString("id-ID", {
                    weekday: "short",
                    year: "numeric",
                    month: "short",
                    day: "numeric"
                  });
                  const timePart = d.toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit"
                  });
                  return `${datePart} - ${timePart} WIB`;
                } catch {
                  return isoString;
                }
              };

              return (
                <div className="grid grid-cols-1 gap-4">
                  {filteredList.map((log) => {
                    const isCurrentUserInitiator = log.userId === currentUser.id;
                    const isCurrentUserSwapped = log.swapUserId === currentUser.id;
                    
                    let badgeBg = "bg-slate-100 text-slate-700 border-slate-200";
                    let badgeLabel = "Perubahan";
                    let IconComponent = AlertCircle;

                    if (log.type === "pertukaran") {
                      badgeBg = "bg-sky-50 text-sky-700 border-sky-100";
                      badgeLabel = "Pertukaran Jadwal";
                      IconComponent = ArrowRightLeft;
                    } else if (log.type === "berhalangan") {
                      badgeBg = "bg-amber-50 text-amber-700 border-amber-100";
                      badgeLabel = "Berhalangan";
                      IconComponent = AlertCircle;
                    } else if (log.type === "dibatalkan") {
                      badgeBg = "bg-rose-50 text-rose-700 border-rose-100";
                      badgeLabel = "Tugas Dibatalkan";
                      IconComponent = Trash2;
                    }

                    return (
                      <div 
                        key={log.id} 
                        className="bg-white border border-slate-150 rounded-2xl p-5 hover:border-indigo-200 hover:shadow-xs transition-all text-left flex flex-col md:flex-row gap-4 justify-between"
                      >
                        {/* Type & Left Meta */}
                        <div className="flex items-start gap-4">
                          <div className={`p-3 rounded-2xl border ${badgeBg} shrink-0`}>
                            <IconComponent className="w-5 h-5" />
                          </div>
                          
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${badgeBg}`}>
                                {badgeLabel}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {formatDateTimeIndo(log.createdAt)}
                              </span>
                            </div>

                            {/* Render description based on change type */}
                            {log.type === "pertukaran" ? (
                              <div className="text-xs leading-relaxed text-slate-700 pt-1">
                                <p className="font-semibold text-slate-900">
                                  {isCurrentUserInitiator ? "Anda" : <strong className="text-slate-800">{log.userName}</strong>} menukar jadwal tugas khusus dengan {isCurrentUserSwapped ? "Anda" : <strong className="text-slate-800">{log.swapUserName}</strong>}
                                </p>
                                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-150">
                                  <div className="text-[11px] border-r border-slate-200/80 pr-2">
                                    <span className="text-slate-400 block font-bold uppercase tracking-wider text-[9px]">Jadwal Asal ({log.userName})</span>
                                    <span className="font-bold text-slate-700">{formatDateIndo(log.date)}</span>
                                    <span className="text-slate-500 block">Shift: {log.tipeTugas}</span>
                                  </div>
                                  <div className="text-[11px] pl-1">
                                    <span className="text-slate-400 block font-bold uppercase tracking-wider text-[9px]">Jadwal Tujuan ({log.swapUserName})</span>
                                    <span className="font-bold text-slate-700">{formatDateIndo(log.swapDate || "")}</span>
                                    <span className="text-slate-500 block">Shift: {log.swapTipeTugas || "-"}</span>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="text-xs leading-relaxed text-slate-700 pt-1">
                                <p className="font-semibold text-slate-900">
                                  {isCurrentUserInitiator ? "Anda" : <strong className="text-slate-800">{log.userName}</strong>} {log.type === "berhalangan" ? "melaporkan berhalangan hadir" : "melaporkan tugas dibatalkan"} pada tanggal:
                                </p>
                                <p className="font-extrabold text-indigo-700 mt-1 flex items-center gap-1.5 bg-indigo-50/50 border border-indigo-100 w-max px-2.5 py-1 rounded-lg">
                                  <Calendar className="w-3.5 h-3.5" />
                                  {formatDateIndo(log.date)} ({log.tipeTugas})
                                </p>
                                {log.keterangan && (
                                  <div className="mt-2 bg-slate-50 p-2.5 rounded-xl border border-slate-150">
                                    <span className="text-[9px] text-slate-400 font-extrabold uppercase tracking-wider block mb-0.5">Keterangan / Alasan</span>
                                    <span className="text-slate-700 italic font-medium leading-normal block">"{log.keterangan}"</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right Actor Badge */}
                        <div className="md:self-start shrink-0">
                          <div className="bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-slate-500" />
                            <span className="text-[11px] font-bold text-slate-700 truncate max-w-[120px]">
                              {isCurrentUserInitiator ? "Oleh Anda" : log.userName}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* 5. Reporting Modal Dialog */}
      {reportingAssignment && (
        <div className="fixed inset-0 z-[1000] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 font-sans text-left relative">
            
            {/* Uploading progress overlay */}
            {isSubmitting && (
              <div className="absolute inset-0 bg-white/95 backdrop-blur-xs flex flex-col items-center justify-center z-[100] p-6 text-center animate-in fade-in duration-250">
                <div className="relative flex items-center justify-center mb-5">
                  <div className="w-16 h-16 border-4 border-slate-150 border-t-slate-900 rounded-full animate-spin"></div>
                  {uploadStatus.includes("berhasil") ? (
                    <CheckCircle className="w-7 h-7 text-emerald-600 absolute animate-bounce" />
                  ) : (
                    <Upload className="w-7 h-7 text-slate-900 absolute animate-pulse" />
                  )}
                </div>
                <h4 className="text-sm font-extrabold text-slate-900 font-sans mb-1.5">
                  {uploadStatus.includes("berhasil") ? "Proses Selesai!" : "Sedang Memproses Laporan..."}
                </h4>
                <p className="text-[11px] text-slate-500 font-semibold max-w-xs leading-relaxed">
                  {uploadStatus}
                </p>
                {uploadStatus.includes("berhasil") && (
                  <div className="mt-4 px-3 py-1.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded-xl border border-emerald-100 flex items-center gap-1.5 animate-pulse">
                    <CheckCircle className="w-3.5 h-3.5" /> Laporan Berhasil Dikirim & Diperbarui
                  </div>
                )}
              </div>
            )}

            {/* Header */}
            <div className="px-6 py-4.5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  {editReportId ? "Edit Laporan Tugas Khusus" : "Buat Laporan Tugas Khusus"}
                </h3>
                <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                  Penugasan: {reportingAssignment.tipe} • {formatDateIndo(reportingAssignment.date)}
                </p>
              </div>
              <button
                onClick={() => setReportingAssignment(null)}
                className="w-8 h-8 rounded-full bg-slate-105 hover:bg-slate-200/80 text-slate-500 flex items-center justify-center font-bold cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmitReport} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Judul */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                  Judul Kegiatan/Pekerjaan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Misal: Jaga Piket Keamanan Kantor, Rapat Koordinasi internal, dsb"
                  value={formJudul}
                  onChange={(e) => setFormJudul(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-900 bg-slate-50/50"
                />
              </div>

              {/* Tanggal Penyelesaian */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                    Tanggal Selesai <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formTanggalSelesai}
                    onChange={(e) => setFormTanggalSelesai(e.target.value)}
                    className="w-full text-xs font-semibold px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-900 bg-slate-50/50"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                    Tipe Agenda
                  </label>
                  <input
                    type="text"
                    disabled
                    value={reportingAssignment.tipe}
                    className="w-full text-xs font-semibold px-3 py-2.5 border border-slate-100 text-slate-400 bg-slate-100 rounded-xl"
                  />
                </div>
              </div>

              {/* Deskripsi */}
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                    Uraian Kegiatan / Laporan Hasil Jurnal <span className="text-rose-500">*</span>
                  </label>
                  <span className={`text-[10px] font-bold ${formKeterangan.length >= 500 ? 'text-red-500' : 'text-slate-400'}`}>
                    {formKeterangan.length}/500
                  </span>
                </div>
                <textarea
                  required
                  maxLength={500}
                  rows={4}
                  placeholder="Deskripsikan proses pengerjaan, hasil capaian, atau laporan kejadian penting yang ditemui selama melaksanakan penugasan ini..."
                  value={formKeterangan}
                  onChange={(e) => setFormKeterangan(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-900 bg-slate-50/50 leading-relaxed"
                />
              </div>

              {/* File Upload / Image Attachment */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                  Foto Bukti Dokumentasi Kegiatan (Maks 10MB)
                </label>
                
                <div className="flex flex-col gap-3">
                  {formDokumentasi && (
                    <div className="relative w-full h-40 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 group">
                      <img 
                        src={formDokumentasi} 
                        alt="Preview upload" 
                        className="w-full h-full object-cover" 
                        referrerPolicy="no-referrer"
                      />
                      <button
                        type="button"
                        onClick={() => setFormDokumentasi("")}
                        className="absolute top-2 right-2 p-1.5 bg-slate-900/60 hover:bg-slate-900 text-white rounded-full transition-colors cursor-pointer"
                        title="Hapus foto"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-center w-full">
                    <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed border-slate-200 rounded-xl hover:bg-slate-50/50 hover:border-slate-350 cursor-pointer transition-colors select-none">
                      <div className="flex flex-col items-center justify-center pt-5 pb-6">
                        {isCompressing ? (
                          <>
                            <RefreshCw className="w-6 h-6 text-slate-400 mb-1 animate-spin" />
                            <p className="text-[11px] font-bold text-slate-700">Sedang mengompresi gambar...</p>
                            <p className="text-[9px] text-slate-400 mt-0.5">Mohon tunggu sebentar</p>
                          </>
                        ) : (
                          <>
                            <Upload className="w-6 h-6 text-slate-400 mb-1" />
                            <p className="text-[11px] font-bold text-slate-700">Pilih berkas foto kegiatan</p>
                            <p className="text-[9px] text-slate-400 mt-0.5">JPEG, PNG, WEBP up to 20MB</p>
                          </>
                        )}
                      </div>
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={handleFileChange}
                        disabled={isCompressing}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-4 flex gap-2.5 justify-end border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setReportingAssignment(null)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isCompressing}
                  className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-black rounded-xl shadow-xs cursor-pointer transition-colors flex items-center gap-1.5"
                >
                  {isSubmitting || isCompressing ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle className="w-3.5 h-3.5" />
                  )}
                  {isCompressing 
                    ? "Mengompresi..." 
                    : isSubmitting 
                    ? "Mengirim..." 
                    : editReportId 
                    ? "Simpan Perubahan Laporan" 
                    : "Kirim Laporan Penyelesaian"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Photo Zoom Viewer */}
      {selectedPhotoZoom && (
        <div 
          className="fixed inset-0 z-[1100] bg-black/90 flex items-center justify-center p-4 animate-in fade-in duration-250 cursor-zoom-out"
          onClick={() => setSelectedPhotoZoom(null)}
        >
          <button 
            className="absolute top-4 right-4 bg-white/10 hover:bg-white/20 text-white rounded-full p-2 cursor-pointer transition-colors"
            onClick={() => setSelectedPhotoZoom(null)}
          >
            <X className="w-5 h-5" />
          </button>
          <img 
            src={selectedPhotoZoom} 
            alt="Dokumentasi Zoom" 
            className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl" 
            referrerPolicy="no-referrer"
          />
        </div>
      )}

      {/* 7. Perubahan Tugas Khusus Modal */}
      {changeAssignment && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="text-left">
                <h3 className="font-display font-black text-slate-800 text-base flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-sky-500 shrink-0" />
                  Perubahan Tugas Khusus
                </h3>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                  Tanggal Tugas: <strong className="text-slate-700">{formatDateIndo(changeAssignment.date)}</strong> ({changeAssignment.tipe})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChangeAssignment(null)}
                className="text-slate-400 hover:text-slate-600 bg-slate-100 hover:bg-slate-200 p-2 rounded-xl transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Menu / Segmented Tabs Selector */}
            <div className="p-4 bg-slate-50/30 border-b border-slate-150">
              <div className="flex gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => { setChangeMode("pertukaran"); setChangeKeterangan(""); setSelectedSwapAssignmentId(""); }}
                  className={`flex-1 py-2 text-[11px] font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    changeMode === "pertukaran"
                      ? "bg-white text-sky-700 shadow-xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
                  Pertukaran Jadwal
                </button>
                <button
                  type="button"
                  onClick={() => { setChangeMode("berhalangan"); setChangeKeterangan(""); setSelectedSwapAssignmentId(""); }}
                  className={`flex-1 py-2 text-[11px] font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    changeMode === "berhalangan"
                      ? "bg-white text-sky-700 shadow-xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Berhalangan
                </button>
                <button
                  type="button"
                  onClick={() => { setChangeMode("dibatalkan"); setChangeKeterangan(""); setSelectedSwapAssignmentId(""); }}
                  className={`flex-1 py-2 text-[11px] font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    changeMode === "dibatalkan"
                      ? "bg-white text-sky-700 shadow-xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  Tugas Dibatalkan
                </button>
              </div>
            </div>

            {/* Content Area */}
            <div className="p-5 flex-1 overflow-y-auto space-y-4">
              {changeMode === "pertukaran" && (
                <div className="space-y-4">
                  <div className="bg-sky-50 border border-sky-150 p-3 rounded-2xl text-left">
                    <p className="text-[11px] text-sky-850 leading-relaxed font-medium">
                      Pertukaran jadwal tugas ini terdapat pilihan Pegawai yang memiliki jadwal tugas berikutnya dan tidak memiliki tugas Khusus di tanggal yang sama. Jadwal tugas khusus akan otomatis menyesuaikan dan jadwal akan tertukar secara otomatis.
                    </p>
                  </div>

                  {(() => {
                    // Filter assignments based on criteria
                    const eligibleSwapAssignments = allAssignments.filter(a => {
                      if (a.userId === currentUser.id) return false;
                      if (a.isActive === false || a.tipe === "Libur") return false;
                      if (a.date < todayWibStr) return false;

                      // Other employee must not have a task on changeAssignment's date
                      const otherHasTaskOnDateA = allAssignments.some(other => 
                        other.userId === a.userId && 
                        other.date === changeAssignment.date && 
                        other.isActive !== false && 
                        other.tipe !== "Libur"
                      );
                      if (otherHasTaskOnDateA) return false;

                      // Current user must not have a task on other employee's assignment date (dateB)
                      const currentUserHasTaskOnDateB = allAssignments.some(other => 
                        other.userId === currentUser.id && 
                        other.date === a.date && 
                        other.isActive !== false && 
                        other.tipe !== "Libur"
                      );
                      if (currentUserHasTaskOnDateB) return false;

                      return true;
                    });

                    if (eligibleSwapAssignments.length === 0) {
                      return (
                        <div className="text-center py-6 text-slate-400 text-xs font-semibold">
                          Tidak ada jadwal tugas berikutnya dari pegawai lain yang memenuhi syarat untuk pertukaran.
                        </div>
                      );
                    }

                    return (
                      <div className="space-y-4 text-left">
                        <div className="space-y-1.5">
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider">
                            Pilih Pegawai & Jadwal Tugas Berikutnya
                          </label>
                          <select
                            value={selectedSwapAssignmentId}
                            onChange={(e) => setSelectedSwapAssignmentId(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 hover:border-slate-350 focus:border-indigo-500 rounded-xl text-xs font-semibold text-slate-800 transition-colors focus:outline-hidden"
                          >
                            <option value="">-- Pilih Pegawai dan Jadwal --</option>
                            {eligibleSwapAssignments.map(a => {
                              const emp = users.find(u => u.id === a.userId);
                              return (
                                <option key={a.id} value={a.id}>
                                  {emp?.namaLengkap || "Pegawai"} - {a.tipe} ({formatDateIndo(a.date)})
                                </option>
                              );
                            })}
                          </select>
                        </div>

                        {/* Interactive Preview Panel */}
                        {selectedSwapAssignmentId && (() => {
                          const assignmentB = allAssignments.find(a => a.id === selectedSwapAssignmentId);
                          const empB = assignmentB ? users.find(u => u.id === assignmentB.userId) : null;
                          if (!assignmentB || !empB) return null;

                          return (
                            <div className="bg-slate-50 border border-slate-150 rounded-2xl p-4 space-y-3">
                              <h5 className="font-extrabold text-xs text-slate-700 uppercase tracking-wide border-b border-slate-200/80 pb-1.5">
                                Pratinjau Pertukaran Jadwal
                              </h5>
                              
                              <div className="grid grid-cols-2 gap-4 text-xs">
                                <div className="space-y-1.5 border-r border-slate-200 pr-2">
                                  <div className="text-[10px] text-slate-400 font-bold uppercase">TANGGAL: {formatDateIndo(changeAssignment.date)}</div>
                                  <div className="flex flex-col gap-1">
                                    <span className="text-slate-500">Sebelum: <strong className="text-slate-700">Anda</strong> ({changeAssignment.tipe})</span>
                                    <span className="text-sky-650 font-bold">Sesudah: <span className="text-slate-800">{empB.namaLengkap}</span> ({changeAssignment.tipe})</span>
                                  </div>
                                </div>
                                <div className="space-y-1.5 pl-1">
                                  <div className="text-[10px] text-slate-400 font-bold uppercase">TANGGAL: {formatDateIndo(assignmentB.date)}</div>
                                  <div className="flex flex-col gap-1">
                                    <span className="text-slate-500">Sebelum: <strong className="text-slate-700">{empB.namaLengkap}</strong> ({assignmentB.tipe})</span>
                                    <span className="text-sky-650 font-bold">Sesudah: <strong className="text-indigo-750">Anda</strong> ({assignmentB.tipe})</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })()}
                </div>
              )}

              {(changeMode === "berhalangan" || changeMode === "dibatalkan") && (
                <div className="space-y-4 text-left">
                  <div className="bg-sky-50 border border-sky-150 p-3 rounded-2xl">
                    <p className="text-[11px] text-sky-850 leading-relaxed font-medium">
                      {changeMode === "berhalangan" 
                        ? "Jika Anda berhalangan menjalankan tugas khusus hari ini, silakan kirim laporan keterangan di bawah. Anda tidak diwajibkan membuat laporan penyelesaian tugas khusus."
                        : "Jika tugas khusus untuk hari ini dibatalkan oleh pimpinan atau keadaan luar biasa, silakan kirim laporan keterangan di bawah ini."
                      }
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider">
                      Uraian Keterangan / Alasan
                    </label>
                    <textarea
                      value={changeKeterangan}
                      onChange={(e) => setChangeKeterangan(e.target.value)}
                      rows={4}
                      placeholder={changeMode === "berhalangan" 
                        ? "Masukkan keterangan berhalangan (contoh: Sakit, tugas luar kota mendesak, dll.)" 
                        : "Masukkan keterangan pembatalan tugas (contoh: Acara ditunda, dibatalkan pimpinan, dll.)"
                      }
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 hover:border-slate-350 focus:border-indigo-500 rounded-xl text-xs font-semibold text-slate-800 transition-colors focus:outline-hidden resize-none leading-relaxed"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Footer Buttons */}
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setChangeAssignment(null)}
                className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 font-bold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Batal
              </button>
              {changeMode === "pertukaran" ? (
                <button
                  type="button"
                  disabled={!selectedSwapAssignmentId}
                  onClick={() => setShowSwapConfirm(true)}
                  className="px-4 py-2 bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white font-bold text-xs rounded-xl cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm shadow-sky-500/10"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  Tukar Jadwal
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!changeKeterangan.trim()}
                  onClick={() => setShowChangeReportConfirm(true)}
                  className="px-4 py-2 bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white font-bold text-xs rounded-xl cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm shadow-sky-500/10"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  Kirim Laporan
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 8. Custom Popups: Konfirmasi Perubahan & Konfirmasi */}
      {showSwapConfirm && changeAssignment && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 p-6 space-y-5 text-center">
            <div className="mx-auto w-14 h-14 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center">
              <ArrowRightLeft className="w-8 h-8" />
            </div>
            
            <div className="space-y-2">
              <h3 className="font-display font-black text-base text-slate-900">
                Konfirmasi Perubahan
              </h3>
              <p className="text-slate-500 text-[11px] leading-relaxed">
                Apakah Anda yakin ingin melakukan pertukaran jadwal tugas khusus ini? Jadwal penugasan kedua belah pihak akan tertukar secara otomatis.
              </p>
            </div>

            <div className="flex gap-3 pt-1">
              <button
                onClick={() => setShowSwapConfirm(false)}
                className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={executeSwap}
                className="flex-1 px-4 py-2 bg-sky-500 hover:bg-sky-600 text-white rounded-xl font-bold text-xs transition-colors cursor-pointer shadow-xs shadow-sky-500/10"
              >
                Ya, Konfirmasi
              </button>
            </div>
          </div>
        </div>
      )}

      {showChangeReportConfirm && changeAssignment && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 p-6 space-y-5 text-center">
            <div className="mx-auto w-14 h-14 bg-sky-50 text-sky-650 rounded-2xl flex items-center justify-center">
              <AlertCircle className="w-8 h-8 text-sky-600" />
            </div>
            
            <div className="space-y-2">
              <h3 className="font-display font-black text-base text-slate-900">
                Konfirmasi
              </h3>
              <p className="text-slate-500 text-[11px] leading-relaxed">
                Apakah Anda yakin ingin mengirim laporan {changeMode === "berhalangan" ? "Berhalangan Menjalankan Tugas Khusus" : "Tugas Khusus Dibatalkan"} ini? Keterangan ini akan tercatat resmi dan membebaskan Anda dari tugas biasa.
              </p>
            </div>

            <div className="flex gap-3 pt-1">
              <button
                onClick={() => setShowChangeReportConfirm(false)}
                className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={executeChangeReport}
                className="flex-1 px-4 py-2 bg-sky-500 hover:bg-sky-600 text-white rounded-xl font-bold text-xs transition-colors cursor-pointer shadow-xs shadow-sky-500/10"
              >
                Ya, Kirim
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );

  function renderAssignmentCard(assignment: JadwalAssignment, highlightMode = false) {
    const hasReport = completedAssignmentsMap.has(assignment.id);
    const report = completedAssignmentsMap.get(assignment.id);
    const parentJadwal = jadwalDocs.find(d => d.id === assignment.jadwalId);
    const parentSt = parentJadwal?.suratTugasId ? suratTugasDocs.find(s => s.id === parentJadwal.suratTugasId) : null;

    const getTargetSeragam = (date: Date, localRules?: any) => {
      let mode = localRules && localRules.mode ? localRules.mode : (reminderConfig?.seragamRules?.mode || "kustom");
      
      if (mode === "default" || !localRules) {
        mode = reminderConfig?.seragamRules?.mode || "kustom";
        localRules = undefined;
      }
  
      if (mode === "tunggal") {
        if (localRules && localRules.seragamTunggal !== undefined) return localRules.seragamTunggal;
        return reminderConfig?.seragamRules?.seragamTunggal || reminderConfig?.seragam || "";
      }
  
      const rulesToUse = localRules || reminderConfig?.seragamRules;
      if (!rulesToUse) return "";
  
      const tanggalStr = date.getDate().toString();
      if (rulesToUse.specialDates && rulesToUse.specialDates[tanggalStr]) {
        return rulesToUse.specialDates[tanggalStr];
      }
      
      const hariId = date.toLocaleDateString("id-ID", { weekday: 'long' }) as string;
      const mapHari: Record<string, string> = {
         "senin": "Senin", "selasa": "Selasa", "rabu": "Rabu", "kamis": "Kamis", "jumat": "Jumat", "sabtu": "Sabtu", "minggu": "Minggu"
      };
      const key = mapHari[hariId.toLowerCase()] || "";
  
      const weekOfMonth = Math.ceil(date.getDate() / 7).toString(); 
      if (key && rulesToUse.weeklyDays) {
         const wdKey = `${key}_${weekOfMonth}`;
         if (rulesToUse.weeklyDays[wdKey]) {
           return rulesToUse.weeklyDays[wdKey];
         }
      }
      
      if (key && rulesToUse.daily && rulesToUse.daily[key]) {
        return rulesToUse.daily[key];
      }
      
      return ""; 
    };

    const targetDate = new Date(assignment.date);
    const activeSeragam = getTargetSeragam(targetDate, parentJadwal?.seragamRules);

    return (
      <div 
        key={assignment.id} 
        className={`bg-white border rounded-3xl p-5 shadow-xs transition-all flex flex-col justify-between text-left relative ${
          highlightMode ? 'ring-2 ring-amber-400 border-amber-400 shadow-md transform hover:-translate-y-1' : ''
        } ${
          hasReport 
            ? "border-slate-200/80" 
            : "border-amber-300 ring-1 ring-amber-300/10"
        }`}
      >
        {/* Header detail */}
        <div className="border-b border-slate-100 pb-3 mb-3 shrink-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[9px] uppercase tracking-wider font-extrabold text-slate-400 block">Jadwal Tugas</span>
            <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
              hasReport 
                ? "bg-emerald-50 text-emerald-700 border border-emerald-100" 
                : "bg-amber-50 text-amber-700 border border-amber-100 animate-pulse"
            }`}>
              {hasReport ? "Selesai" : "Belum Lapor"}
            </span>
          </div>
          <h4 className="font-extrabold text-slate-800 text-sm leading-snug mb-1">
            {parentJadwal?.judul || "Tanpa Judul Jadwal"}
          </h4>
          {parentJadwal?.uraianTugas && (
            <p className="text-[11px] font-medium text-slate-600 mb-2 whitespace-pre-wrap">
              {parentJadwal.uraianTugas}
            </p>
          )}
          <p className="text-xs text-slate-500 font-medium my-1 flex items-center gap-1.5 font-mono">
            <Calendar className="w-3.5 h-3.5 opacity-70" />
            {formatDateIndo(assignment.date)}
          </p>
          
          {/* Task details bar */}
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span className="text-xs bg-indigo-50 border border-indigo-100 text-indigo-700 font-bold px-2.5 py-0.5 rounded-lg font-mono">
              {assignment.tipe}
            </span>
            {(assignment.seragam || activeSeragam) && (
              <span className="text-xs bg-slate-50 border border-slate-200/60 text-slate-600 font-semibold px-2 py-0.5 rounded-lg font-mono">
                🧥 {assignment.seragam || activeSeragam}
              </span>
            )}
            {parentSt && parentSt.isActive && (
              <a 
                href={parentSt.fileData} 
                download={parentSt.fileName}
                className="text-[10px] bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-bold px-2 py-0.5 rounded-lg font-mono flex items-center gap-1 transition-colors"
              >
                 <Download className="w-3 h-3" /> Unduh ST
              </a>
            )}
            {parentJadwal?.externalLinks && parentJadwal.externalLinks.length > 0 && (
              parentJadwal.externalLinks.map((link, idx) => (
                <a
                  key={idx}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-bold px-2 py-0.5 rounded-lg font-mono flex items-center gap-1 transition-colors"
                >
                  <Briefcase className="w-3 h-3" /> {link.label}
                </a>
              ))
            )}
          </div>
        </div>

        {/* Report Section */}
        <div className="mt-1 space-y-3 flex-1 flex flex-col justify-between">
          {hasReport && report ? (
            <div className="space-y-3">
              <div className="bg-slate-50 border border-slate-200/50 rounded-2xl p-3 text-xs leading-relaxed space-y-2">
                <div className="flex items-start justify-between gap-1 border-b border-slate-200/80 pb-2 mb-2">
                  <h5 className="font-extrabold text-slate-800 font-sans">{report.judul}</h5>
                  <span className="text-[9px] text-slate-400 font-mono block shrink-0">{formatDateIndo(report.tanggalSelesai)}</span>
                </div>
                <p className="text-slate-650 text-[11px] whitespace-pre-wrap leading-relaxed">{report.keterangan}</p>
                
                {report.dokumentasi && (
                  <div className="space-y-1.5">
                    <div className="relative mt-2 rounded-xl overflow-hidden group">
                      <img 
                        src={report.dokumentasi} 
                        alt="Dokumentasi Tugas" 
                        className="w-full h-32 object-cover transition-transform group-hover:scale-105" 
                        referrerPolicy="no-referrer"
                      />
                      <button
                        onClick={() => setSelectedPhotoZoom(report.dokumentasi)}
                        className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold gap-1 cursor-pointer backdrop-blur-sm"
                      >
                        <Eye className="w-3.5 h-3.5" /> Lihat Bukti
                      </button>
                    </div>
                    {report.dokumentasiAsli && (
                      <div className="flex justify-end">
                        <a
                          href={report.dokumentasiAsli}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-[10px] text-slate-500 hover:text-slate-800 transition-colors font-bold mt-1"
                        >
                          <Download className="w-3 h-3" /> Unduh Foto Ukuran Asli
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {report.status === "Dinilai" && (
                <div className="bg-amber-50/50 p-3 rounded-2xl border border-amber-100">
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Penilaian & Catatan</div>
                  <div className="flex items-center text-amber-500 mb-1.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <svg key={i} className={`w-3 h-3 ${i < (report.rating || 0) ? "fill-current" : "text-amber-200 stroke-current fill-transparent"}`} viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                    ))}
                  </div>
                  <p className="text-xs text-slate-600 leading-snug line-clamp-2 italic">
                    {report.ratingNotes || "Tanpa catatan."}
                  </p>
                </div>
              )}

              {/* Edit/Delete Actions */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => handleOpenForm(assignment, report)}
                  className="flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <Edit className="w-3 h-3 text-slate-500" />
                  Edit Laporan
                </button>
                <span className="text-slate-300">•</span>
                <button
                  onClick={() => handleDeleteReport(report.id)}
                  className="flex items-center gap-1 text-[11px] font-bold text-red-650 hover:text-red-800 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3 text-red-400" />
                  Hapus Laporan
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              <div className="flex items-start gap-2 bg-amber-50/50 border border-amber-200/30 p-3 rounded-2xl">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-slate-650 text-[11px] leading-relaxed">
                  Anda diwajibkan menulis laporan penyelesaian untuk penugasan tanggal <strong>{formatDateIndo(assignment.date)}</strong> lengkap dengan bukti dokumentasi.
                </p>
              </div>

              {/* Perubahan Tugas Khusus Button */}
              <button
                onClick={() => handleOpenChangeModal(assignment)}
                className="w-full flex items-center justify-center gap-1.5 py-2.5 bg-sky-100 hover:bg-sky-200 border border-sky-250 text-slate-900 font-bold text-xs rounded-xl cursor-pointer transition-colors"
              >
                <RefreshCw className="w-4 h-4 text-slate-800" />
                Perubahan Tugas Khusus
              </button>
              
              {isEligibleForReport(assignment.date) ? (
                <button
                  onClick={() => handleOpenForm(assignment)}
                  className="w-full flex items-center justify-center gap-1.5 py-2.5 bg-amber-500 hover:bg-amber-600 border border-amber-400 text-slate-950 font-extrabold text-xs rounded-xl shadow-xs cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Buat Laporan
                </button>
              ) : (
                <button
                  disabled
                  className="w-full flex items-center justify-center gap-1.5 py-2.5 bg-slate-100 border border-slate-200 text-slate-400 font-extrabold text-xs rounded-xl shadow-xs cursor-not-allowed"
                >
                  <Clock className="w-4 h-4" />
                  Laporan Aktif Hari H Setelah 15:00 WIB
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
}
