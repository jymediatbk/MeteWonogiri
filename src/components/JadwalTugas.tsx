import React, { useState, useEffect, useContext } from "react";
import {
  Calendar as CalendarIcon,
  Filter,
  Save,
  Plus,
  Trash2,
  Send,
  Download,
  Settings,
  ChevronLeft,
  ChevronRight,
  Check,
  List,
  FilePlus2,
  Play,
  Clock,
  History,
  RefreshCw,
  UploadCloud,
  Upload,
  FileText,
  Sparkles,
} from "lucide-react";
import {
  UserProfile,
  JadwalAssignment,
  JadwalDocument,
  SuratTugasDocument,
  TugasKhususLaporan,
} from "../types";
import {
  loadJadwalAssignments,
  saveJadwalAssignments,
  loadJadwalDocuments,
  saveJadwalDocuments,
  loadSuratTugasDocuments,
  saveSuratTugasDocuments,
  syncToApi,
  safeSetItem,
  loadTugasKhususLaporan,
  saveTugasKhususLaporan,
} from "../utils/storage";
import { NotificationContext } from "../App";
import SeragamEditor from "./SeragamEditor";
import { getAvatarSvg } from "../utils/storage";
import { db } from "../lib/firebase";
import {
  doc,
  deleteDoc,
  setDoc,
  collection,
  onSnapshot,
} from "firebase/firestore";
import { uploadFileToCloud } from "../utils/storageClient";

interface JadwalTugasProps {
  users: UserProfile[];
  currentUser: UserProfile;
}

export interface TipeTugasConfig {
  id: string;
  nama: string;
  warnaBg: string;
  warnaText: string;
}

const DEFAULT_TIPE_TUGAS: TipeTugasConfig[] = [
  {
    id: "Piket",
    nama: "Piket",
    warnaBg: "bg-red-500",
    warnaText: "text-white",
  },
  {
    id: "WFH",
    nama: "WFH",
    warnaBg: "bg-amber-400",
    warnaText: "text-amber-950",
  },
  { id: "WFO", nama: "WFO", warnaBg: "bg-teal-500", warnaText: "text-white" },
  {
    id: "Tugas Khusus",
    nama: "Tugas Khusus",
    warnaBg: "bg-indigo-500",
    warnaText: "text-white",
  },
  {
    id: "Libur",
    nama: "Libur",
    warnaBg: "bg-slate-200",
    warnaText: "text-slate-700",
  },
];

export default function JadwalTugas({
  users,
  currentUser,
}: JadwalTugasProps) {
  const [jadwalDocs, setJadwalDocs] =
    useState<JadwalDocument[]>(loadJadwalDocuments);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [stDeleteConfirmId, setStDeleteConfirmId] = useState<string | null>(
    null,
  );
  const [isDeletingDoc, setIsDeletingDoc] = useState<string | null>(null);

  const [assignments, setAssignments] = useState<JadwalAssignment[]>(
    loadJadwalAssignments,
  );
  const [tipeTugasList, setTipeTugasList] =
    useState<TipeTugasConfig[]>(DEFAULT_TIPE_TUGAS);

  const [viewMode, setViewMode] = useState<
    | "Daftar Jadwal"
    | "Input Jadwal"
    | "Sheet Jadwal"
    | "Penyuntingan Jadwal"
    | "Status Pengingat"
    | "Seragam Default"
    | "Daftar Surat Tugas"
  >("Daftar Jadwal");

  const [currentDate, setCurrentDate] = useState<Date>(new Date());

  // WhatsApp Logs and Sync Queue State
  const [waLogs, setWaLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const fetchWaLogs = async () => {
    setLoadingLogs(true);
    try {
      const token = localStorage.getItem("mete_wonogiri_session_token");
      const res = await fetch("/api/wa/config", {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      });
      if (res.ok) {
        const data = await res.json();
        setWaLogs(data.historyLogs || []);
      }
    } catch (err) {
      console.error("Failed to load WhatsApp logs:", err);
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    if (viewMode === "Status Pengingat") {
      fetchWaLogs();
    }
  }, [viewMode]);

  // Create New form
  const [newJadwalForm, setNewJadwalForm] = useState({
    judul: "",
    uraianTugas: "",
    bulan: new Date().getMonth(),
    tahun: new Date().getFullYear(),
    stMode: "none" as "none" | "existing" | "upload",
    selectedStId: "",
    nomorSt: "",
    tanggalSt: "",
    fileUploadStName: "",
    fileUploadStData: "",
    fileUploadStFile: null as File | null,
    externalLinks: [] as { label: string; url: string }[],
  });

  const [sheetGrid, setSheetGrid] = useState<string[][]>(() => {
    return [
      ["No", "Nama", "1", "2"],
      ["1", "", "", ""],
      ["2", "", "", ""],
    ];
  });

  const handleGridPaste = (
    e: React.ClipboardEvent,
    startRow: number,
    startCol: number,
  ) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData("text");
    if (!pasteData) return;

    const rows = pasteData.split(/\r?\n/).map((r) => r.split("\t"));
    const newGrid = [...sheetGrid.map((r) => [...r])];

    for (let r = 0; r < rows.length; r++) {
      if (!rows[r] || (rows[r].length === 1 && rows[r][0] === "")) continue;
      const targetRow = startRow + r;
      while (newGrid.length <= targetRow) {
        newGrid.push(Array(newGrid[0].length).fill(""));
      }
      for (let c = 0; c < rows[r].length; c++) {
        const targetCol = startCol + c;
        while (newGrid[targetRow].length <= targetCol) {
          newGrid.forEach((row) => row.push(""));
        }
        newGrid[targetRow][targetCol] = rows[r][c] || "";
      }
    }
    setSheetGrid(newGrid);
  };

  const [sheetJadwalForm, setSheetJadwalForm] = useState({
    judul: "",
    uraianTugas: "",
    bulan: new Date().getMonth(),
    tahun: new Date().getFullYear(),
    stMode: "none" as "none" | "existing" | "upload",
    selectedStId: "",
    nomorSt: "",
    tanggalSt: "",
    namaLabel: "X",
    tipeTugas: "Piket",
    seragam: "",
    sheetData: "",
    fileUploadStName: "",
    fileUploadStData: "",
    fileUploadStFile: null as File | null,
    previewMode: false,
    externalLinks: [] as { label: string; url: string }[],
    parsedData: [] as {
      nama: string;
      no: string;
      matches: string[];
      assignments: string[];
      selectedMatch?: string;
    }[],
  });

  // selection & filter
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [selectedDivisi, setSelectedDivisi] = useState<string>("Semua");
  const [selectedTipeTugas, setSelectedTipeTugas] = useState<string>("Piket");
  const [kategoriTab, setKategoriTab] = useState<"Pegawai" | "Pendukung">(
    "Pegawai",
  );
  const [judulJadwal, setJudulJadwal] = useState("");
  const [uraianJadwal, setUraianJadwal] = useState("");
  const [externalLinksJadwal, setExternalLinksJadwal] = useState<{label: string, url: string}[]>([]);

  const [showConfig, setShowConfig] = useState(false);
  const [showLocalSeragamEditor, setShowLocalSeragamEditor] = useState(false);
  const [showSuratTugasConfig, setShowSuratTugasConfig] = useState(false);
  const [editStForm, setEditStForm] = useState({
    stMode: "none" as "none" | "existing" | "upload",
    selectedStId: "",
    nomorSt: "",
    tanggalSt: "",
    fileUploadStName: "",
    fileUploadStData: "",
    fileUploadStFile: null as File | null,
  });

  const [isEditingSeragamDefault, setIsEditingSeragamDefault] = useState(false);
  const [tempSeragamRules, setTempSeragamRules] = useState<any>(null);
  const [hasUnsavedSeragam, setHasUnsavedSeragam] = useState(false);

  const [suratTugasDocs, setSuratTugasDocs] = useState<
    import("../types").SuratTugasDocument[]
  >(loadSuratTugasDocuments);
  const [isUploadingSt, setIsUploadingSt] = useState(false);
  const [stUploadProgress, setStUploadProgress] = useState(0);

  const [isAddingTipeTugas, setIsAddingTipeTugas] = useState(false);
  const [newTipeTugasForm, setNewTipeTugasForm] = useState("");

  const isJadwalArchived = (jDoc: import("../types").JadwalDocument) => {
    if (jDoc.isActive === false) return true;
    const targetDate = new Date(jDoc.tahun, jDoc.bulan + 1, 1);
    return targetDate.getTime() < new Date().getTime();
  };

  const isStArchived = (st: import("../types").SuratTugasDocument) => {
    if (st.isActive === false) return true;
    if (st.jadwalIds && st.jadwalIds.length > 0) {
      const relatedJadwals = jadwalDocs.filter((j) =>
        st.jadwalIds!.includes(j.id),
      );
      if (relatedJadwals.length > 0) {
        return relatedJadwals.every((j) => isJadwalArchived(j));
      }
    }
    return false;
  };

  const showNotification = useContext(NotificationContext);

  const [reminderConfig, setReminderConfig] = useState({
    enabled: true,
    seragam: "",
    daysBefore: 1,
    sendTime: "08:00",
    userSettings: {} as Record<string, boolean>,
    seragamRules: {
      mode: "kustom",
      seragamTunggal: "",
      daily: {
        Senin: "",
        Selasa: "",
        Rabu: "",
        Kamis: "",
        Jumat: "",
        Sabtu: "",
        Minggu: "",
      },
      weeklyDays: {} as Record<string, string>,
      specialDates: {} as Record<string, string>,
    } as any,
  });

  useEffect(() => {
    const getDeletedIds = () => {
      try {
        const str = localStorage.getItem("mete_wonogiri_deleted_ids");
        return new Set(str ? JSON.parse(str) : []);
      } catch (e) {
        return new Set();
      }
    };

    // Registry 4: Workflow & Task (Lazy Loading) - Ditarik hanya saat halaman ini dibuka
    const loadData = async () => {
      try {
        const delSet = getDeletedIds();
        const [resJadwal, resSurat, resAssign] = await Promise.all([
          fetch("/api/db/load?collection=jadwal_documents").then((r) =>
            r.json(),
          ),
          fetch("/api/db/load?collection=surat_tugas_documents").then((r) =>
            r.json(),
          ),
          fetch("/api/db/load?collection=jadwal_assignments").then((r) =>
            r.json(),
          ),
        ]);

        if (resJadwal?.data && Array.isArray(resJadwal.data)) {
          setJadwalDocs(resJadwal.data.filter((d: any) => !delSet.has(d.id)));
        } else if (resJadwal?.data === null) {
          const local = loadJadwalDocuments();
          if (local.length > 0) syncToApi("jadwal_documents", local);
        }

        if (resSurat?.data && Array.isArray(resSurat.data)) {
          setSuratTugasDocs(
            resSurat.data.filter((d: any) => !delSet.has(d.id)),
          );
        } else if (resSurat?.data === null) {
          const local = loadSuratTugasDocuments();
          if (local.length > 0) syncToApi("surat_tugas_documents", local);
        }

        if (resAssign?.data && Array.isArray(resAssign.data)) {
          setAssignments(resAssign.data.filter((d: any) => !delSet.has(d.id)));
        } else if (resAssign?.data === null) {
          const local = loadJadwalAssignments();
          if (local.length > 0) syncToApi("jadwal_assignments", local);
        }
      } catch (e) {
        console.error("Error lazy loading jadwal tugas data", e);
      }
    };

    loadData();
    const interval = setInterval(loadData, 60000); // Polling khusus tab ini

    const savedTipe = localStorage.getItem("mete_wonogiri_jadwal_tipe");
    if (savedTipe) {
      setTipeTugasList(JSON.parse(savedTipe));
    }
    const savedRem = localStorage.getItem("mete_wonogiri_jadwal_reminder");
    if (savedRem) {
      const parsed = JSON.parse(savedRem);
      if (typeof parsed === "object") {
        setReminderConfig((prev) => ({
          ...prev,
          ...parsed,
          seragamRules: {
            ...prev.seragamRules,
            ...(parsed.seragamRules || {}),
            mode: "kustom",
          },
        }));
      }
    }

    return () => clearInterval(interval);
  }, []);


  // Synchronize custom categories found in the loaded schedule's assignments
  useEffect(() => {
    if (!activeDocId || assignments.length === 0) return;
    const docAssignments = assignments.filter(
      (a) => a.jadwalId === activeDocId,
    );
    if (docAssignments.length === 0) return;

    const uniqueTipes = Array.from(
      new Set(docAssignments.map((a) => a.tipe).filter(Boolean)),
    );

    setTipeTugasList((prev) => {
      const missingTipes = uniqueTipes.filter(
        (t) => !prev.some((cfg) => cfg.id === t),
      );
      if (missingTipes.length === 0) return prev;

      const colors = [
        "bg-blue-500 text-white",
        "bg-pink-500 text-white",
        "bg-indigo-500 text-white",
        "bg-emerald-500 text-white",
        "bg-slate-300 text-slate-800",
      ];
      const newTipesToAdd = missingTipes.map((tipe, idx) => {
        const color = colors[(prev.length + idx) % colors.length];
        const [wbg, wtx] = color.split(" ");
        return {
          id: tipe,
          nama: tipe,
          warnaBg: wbg,
          warnaText: wtx,
        };
      });

      const updatedTipeList = [...prev, ...newTipesToAdd];
      safeSetItem("mete_wonogiri_jadwal_tipe", JSON.stringify(updatedTipeList));
      syncToApi("jadwal_tipe", updatedTipeList).catch(console.error);
      return updatedTipeList;
    });
  }, [activeDocId, assignments]);

  const saveReminderConfig = (newConfig: any) => {
    setReminderConfig(newConfig);
    safeSetItem("mete_wonogiri_jadwal_reminder", JSON.stringify(newConfig));
    syncToApi("jadwal_reminder", newConfig).catch(console.error);
  };

  const saveTipeTugasConfig = (newTipe: TipeTugasConfig[]) => {
    setTipeTugasList(newTipe);
    safeSetItem("mete_wonogiri_jadwal_tipe", JSON.stringify(newTipe));
    syncToApi("jadwal_tipe", newTipe).catch(console.error);
  };

  const getUserNameFromPhone = (phone: string) => {
    const cleanPh = phone.replace(/[^0-9]/g, "");
    if (!cleanPh) return null;
    const found = users.find((u) => {
      if (!u.nomorPhone) return false;
      const cleanU = u.nomorPhone.replace(/[^0-9]/g, "");
      return (
        cleanU &&
        (cleanU === cleanPh ||
          cleanU.slice(1) === cleanPh.slice(2) ||
          cleanPh.slice(2) === cleanU.slice(1))
      );
    });
    return found ? found.namaLengkap : null;
  };

  const activeUsers = users.filter((u) => {
    if (u.jabatan === "Operator") return false;
    if (kategoriTab === "Pendukung") return u.jabatan === "Pegawai Pendukung";
    return u.jabatan !== "Pegawai Pendukung";
  });

  const getDaysInMonth = (year: number, month: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getTargetSeragam = (date: Date, localRules?: any) => {
    let mode =
      localRules && localRules.mode
        ? localRules.mode
        : reminderConfig.seragamRules?.mode || "kustom";

    // If local says "default", use global fallback
    if (mode === "default" || !localRules) {
      mode = reminderConfig.seragamRules?.mode || "kustom";
      localRules = undefined;
    }

    if (mode === "tunggal") {
      if (localRules && localRules.seragamTunggal !== undefined)
        return localRules.seragamTunggal;
      return (
        reminderConfig.seragamRules?.seragamTunggal ||
        reminderConfig.seragam ||
        ""
      );
    }

    const rulesToUse = localRules || reminderConfig.seragamRules;
    if (!rulesToUse) return "";

    // 1. Cek Tanggal Khusus
    const tanggalStr = date.getDate().toString();
    if (rulesToUse.specialDates && rulesToUse.specialDates[tanggalStr]) {
      return rulesToUse.specialDates[tanggalStr];
    }

    const hariId = date.toLocaleDateString("id-ID", {
      weekday: "long",
    }) as string;
    const mapHari: Record<string, string> = {
      senin: "Senin",
      selasa: "Selasa",
      rabu: "Rabu",
      kamis: "Kamis",
      jumat: "Jumat",
      sabtu: "Sabtu",
      minggu: "Minggu",
    };
    const key = mapHari[hariId.toLowerCase()] || "";

    // 2. Cek Aturan Perbedaan Hari Pada Minggu Ke-
    const weekOfMonth = Math.ceil(date.getDate() / 7).toString();
    if (key && rulesToUse.weeklyDays) {
      const wdKey = `${key}_${weekOfMonth}`;
      if (rulesToUse.weeklyDays[wdKey]) {
        return rulesToUse.weeklyDays[wdKey];
      }
    }

    // 3. Cek Aturan Harian Default
    if (key && rulesToUse.daily && rulesToUse.daily[key]) {
      return rulesToUse.daily[key];
    }

    return "";
  };

  const handleViewModeChange = (newMode: any) => {
    if (viewMode === "Seragam Default" && hasUnsavedSeragam) {
      if (
        !window.confirm(
          "Pengaturan seragam belum disimpan. Yakin ingin meninggalkan halaman ini?",
        )
      ) {
        return;
      }
      setHasUnsavedSeragam(false);
      setIsEditingSeragamDefault(false);
    }
    setViewMode(newMode);
  };

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedSeragam) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedSeragam]);

  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const handleNext = () => {
    if (viewMode === "Penyuntingan Jadwal") {
      setCurrentDate(new Date(currentYear, currentMonth + 1, 1));
    } else {
      const nextD = new Date(currentDate);
      nextD.setDate(currentDate.getDate() + 1);
      setCurrentDate(nextD);
    }
  };

  const handlePrev = () => {
    if (viewMode === "Penyuntingan Jadwal") {
      setCurrentDate(new Date(currentYear, currentMonth - 1, 1));
    } else {
      const prevD = new Date(currentDate);
      prevD.setDate(currentDate.getDate() - 1);
      setCurrentDate(prevD);
    }
  };

  const toggleAssignment = async (userId: string, dateStr: string) => {
    if (!activeDocId) {
      showNotification(
        "Silakan buat atau pilih dokumen jadwal terlebih dahulu dari Daftar Jadwal",
        "error",
      );
      return;
    }
    const id = `${userId}_${dateStr}_${activeDocId}`;
    const existing = assignments.find(
      (a) =>
        a.userId === userId && a.date === dateStr && a.jadwalId === activeDocId,
    );
    const targetIdToRemove = existing ? existing.id : id;

    let newList;
    if (existing && existing.tipe === selectedTipeTugas) {
      // Toggle off if clicking the same type
      newList = assignments.filter((a) => a.id !== targetIdToRemove);
      try {
        deleteDoc(doc(db, "jadwal_assignments", targetIdToRemove)).catch(
          () => null,
        );
        const tbLaporan = loadTugasKhususLaporan();
        const reportsToDelete = tbLaporan.filter(
          (l) => l.assignmentId === targetIdToRemove,
        );
        if (reportsToDelete.length > 0) {
          const updatedLaporan = tbLaporan.filter(
            (l) => l.assignmentId !== targetIdToRemove,
          );
          saveTugasKhususLaporan(updatedLaporan);
          for (const r of reportsToDelete) {
            deleteDoc(doc(db, "tugas_khusus_laporan", r.id)).catch(() => null);
          }
        }
      } catch (e) {}
    } else {
      const newAssign: JadwalAssignment = {
        id,
        userId,
        jadwalId: activeDocId,
        date: dateStr,
        tipe: selectedTipeTugas,
        isReminderEnabled: true,
        isActive: true,
      };
      newList = [
        ...assignments.filter((a) => a.id !== targetIdToRemove),
        newAssign,
      ];
      try {
        setDoc(doc(db, "jadwal_assignments", newAssign.id), newAssign).catch(
          () => null,
        );
      } catch (e) {}
    }

    setAssignments(newList);
    showNotification(
      "Perubahan belum tersimpan. Jangan lupa klik Simpan Jadwal.",
      "success",
    );
  };

  // Reminder Broadcast
  const handleBroadcastReminders = async (isAuto = false) => {
    if (!reminderConfig.enabled) {
      if (!isAuto)
        showNotification(
          "Fitur pengingat sedang dinonaktifkan di pengaturan.",
          "error",
        );
      return;
    }

    const targetDate = new Date();
    const daysOffset =
      reminderConfig.daysBefore !== undefined
        ? Number(reminderConfig.daysBefore)
        : 1;
    targetDate.setDate(targetDate.getDate() + daysOffset);
    const targetDateStr = targetDate.toLocaleDateString("sv-SE"); // YYYY-MM-DD

    let relativeDay = `${daysOffset} hari lagi`;
    if (daysOffset === 1) relativeDay = "besok";
    else if (daysOffset === 2) relativeDay = "lusa";
    else if (daysOffset === 0) relativeDay = "hari ini";

    const assignTarget = assignments.filter((a) => {
      if (a.date !== targetDateStr) return false;
      if (a.isActive === false) return false;
      if (!activeUsers.some((u) => u.id === a.userId)) return false;
      const userRem = reminderConfig.userSettings[a.userId];
      return userRem === undefined ? true : userRem;
    });
    if (assignTarget.length === 0) {
      if (!isAuto)
        showNotification(
          `Tidak ada pengingat aktif atau jadwal tugas untuk ${relativeDay}`,
          "success",
        );
      return;
    }

    if (!isAuto)
      showNotification(
        `Memulai broadcast pengiriman ke ${assignTarget.length} nomor...`,
        "success",
      );

    let successCount = 0;
    for (const a of assignTarget) {
      const u = users.find((user) => user.id === a.userId);
      if (u) {
        const tipeData = tipeTugasList.find((t) => t.id === a.tipe);
        const jDoc = jadwalDocs.find((d) => d.id === a.jadwalId);
        const activeSeragam = getTargetSeragam(targetDate, jDoc?.seragamRules);
        const teksSeragam = activeSeragam
          ? `\n\nSeragam yang digunakan: *${activeSeragam}*`
          : "";
        const teks = `Halo ${u.namaLengkap}, ini pengingat dari KPU Wonogiri bahwa Anda memiliki jadwal *${tipeData?.nama || a.tipe}* ${relativeDay} tanggal ${targetDate.toLocaleDateString("id-ID")}.${teksSeragam}`;

        let noHp = u.nomorPhone || "";
        if (noHp.startsWith("0")) noHp = "62" + noHp.slice(1);
        if (noHp) {
          try {
            const token = localStorage.getItem("mete_wonogiri_session_token");
            const res = await fetch("/api/wa/send", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: token ? `Bearer ${token}` : "",
              },
              body: JSON.stringify({
                phoneNumber: noHp.replace(/[^0-9]/g, ""),
                message: teks,
              }),
            });
            if (res.ok) {
              successCount++;
            } else {
              console.error(`Gagal mengirim WA ke ${u.namaLengkap}`);
            }
          } catch (e) {
            console.error(`Gagal mengirim WA ke ${u.namaLengkap}`, e);
          }

          // Jeda acak 4 hingga 11 detik untuk mensimulasikan pengetikan manual (anti-spam)
          const delayMs = Math.floor(Math.random() * (11000 - 4000 + 1)) + 4000;
          await new Promise((r) => setTimeout(r, delayMs));
        } else {
          console.log(`User ${u.namaLengkap} tidak memiliki nomor HP`);
        }
      }
    }

    showNotification(
      `${isAuto ? "Auto-Pengingat: " : ""}${successCount} dari ${assignTarget.length} pesan berhasil dikirim.`,
      "success",
    );
  };

  const renderConfig = () => {
    return (
      <div className="space-y-4 mb-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-6">
          <div className="flex-1">
            <h3 className="font-bold text-sm mb-4">Pengaturan Tipe Tugas</h3>
            <div className="flex flex-wrap gap-2">
              {tipeTugasList.map((t) => (
                <div
                  key={t.id}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold ${t.warnaBg} ${t.warnaText}`}
                >
                  <span>{t.nama}</span>
                  <button
                    onClick={() =>
                      saveTipeTugasConfig(
                        tipeTugasList.filter((ti) => ti.id !== t.id),
                      )
                    }
                    className="opacity-70 hover:opacity-100"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {isAddingTipeTugas ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={newTipeTugasForm}
                    onChange={(e) => setNewTipeTugasForm(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newTipeTugasForm.trim()) {
                        const name = newTipeTugasForm.trim();
                        const colors = [
                          "bg-blue-500 text-white",
                          "bg-pink-500 text-white",
                          "bg-indigo-500 text-white",
                          "bg-emerald-500 text-white",
                          "bg-slate-300 text-slate-800",
                        ];
                        const color =
                          colors[tipeTugasList.length % colors.length];
                        const [wbg, wtx] = color.split(" ");
                        saveTipeTugasConfig([
                          ...tipeTugasList,
                          {
                            id: name,
                            nama: name,
                            warnaBg: wbg,
                            warnaText: wtx,
                          },
                        ]);
                        setNewTipeTugasForm("");
                        setIsAddingTipeTugas(false);
                      } else if (e.key === "Escape") {
                        setIsAddingTipeTugas(false);
                        setNewTipeTugasForm("");
                      }
                    }}
                    className="bg-white border text-xs border-indigo-400 rounded-lg px-2 py-1.5 focus:border-indigo-500 outline-none w-28"
                    placeholder="Nama tipe..."
                  />
                  <button
                    onClick={() => {
                      if (newTipeTugasForm.trim()) {
                        const name = newTipeTugasForm.trim();
                        const colors = [
                          "bg-blue-500 text-white",
                          "bg-pink-500 text-white",
                          "bg-indigo-500 text-white",
                          "bg-emerald-500 text-white",
                          "bg-slate-300 text-slate-800",
                        ];
                        const color =
                          colors[tipeTugasList.length % colors.length];
                        const [wbg, wtx] = color.split(" ");
                        saveTipeTugasConfig([
                          ...tipeTugasList,
                          {
                            id: name,
                            nama: name,
                            warnaBg: wbg,
                            warnaText: wtx,
                          },
                        ]);
                        setNewTipeTugasForm("");
                        setIsAddingTipeTugas(false);
                      }
                    }}
                    className="p-1.5 bg-indigo-100 text-indigo-700 rounded-lg hover:bg-indigo-200"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsAddingTipeTugas(true)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300 transition-colors"
                >
                  <Plus className="w-3 h-3" /> Tambah Baru
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 border-t md:border-t-0 md:border-l border-slate-200 pt-5 md:pt-0 md:pl-6">
            <h3 className="font-bold text-sm mb-4">
              Pengaturan Pesan WhatsApp
            </h3>

            <div className="flex items-center justify-between mb-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                <p className="text-xs font-bold text-slate-800">
                  Aktifkan Fitur Pengingat
                </p>
                <p className="text-[10px] text-slate-500">
                  Kirim pesan pengingat jadwal tugas
                </p>
              </div>
              <button
                onClick={() =>
                  saveReminderConfig({
                    ...reminderConfig,
                    enabled: !reminderConfig.enabled,
                  })
                }
                className={`w-10 h-5 rounded-full relative transition-colors ${reminderConfig.enabled ? "bg-green-500" : "bg-slate-300"}`}
              >
                <div
                  className={`w-3.5 h-3.5 bg-white rounded-full absolute top-[3px] transition-all duration-200 ${reminderConfig.enabled ? "left-[22px]" : "left-[3px]"}`}
                ></div>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="text-xs font-bold text-slate-800 block mb-1.5">
                  Kirim Pada (H-X)
                </label>
                <select
                  value={
                    reminderConfig.daysBefore !== undefined
                      ? reminderConfig.daysBefore
                      : 1
                  }
                  onChange={(e) =>
                    saveReminderConfig({
                      ...reminderConfig,
                      daysBefore: Number(e.target.value),
                    })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-indigo-500"
                >
                  <option value={0}>Hari H (D-0)</option>
                  <option value={1}>Sehari Sebelum (H-1)</option>
                  <option value={2}>Dua Hari Sebelum (H-2)</option>
                  <option value={3}>Tiga Hari Sebelum (H-3)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-800 block mb-1.5">
                  Waktu Pengiriman (Format 24 Jam)
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={(reminderConfig.sendTime || "08:00").split(":")[0]}
                    onChange={(e) =>
                      saveReminderConfig({
                        ...reminderConfig,
                        sendTime: `${e.target.value}:${(reminderConfig.sendTime || "08:00").split(":")[1] || "00"}`,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-2 text-xs focus:outline-none focus:border-indigo-500 font-medium"
                  >
                    {Array.from({ length: 24 }).map((_, i) => (
                      <option key={i} value={i.toString().padStart(2, "0")}>
                        {i.toString().padStart(2, "0")}
                      </option>
                    ))}
                  </select>
                  <span className="font-bold text-slate-500">:</span>
                  <select
                    value={
                      (reminderConfig.sendTime || "08:00").split(":")[1] || "00"
                    }
                    onChange={(e) =>
                      saveReminderConfig({
                        ...reminderConfig,
                        sendTime: `${(reminderConfig.sendTime || "08:00").split(":")[0] || "08"}:${e.target.value}`,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-2 text-xs focus:outline-none focus:border-indigo-500 font-medium"
                  >
                    {Array.from({ length: 60 }).map((_, i) => (
                      <option key={i} value={i.toString().padStart(2, "0")}>
                        {i.toString().padStart(2, "0")}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white mb-4">
              <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex justify-between items-center">
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    Daftar Penerima Notifikasi WhatsApp
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Centang pegawai yang akan mendapat pesan WA
                  </p>
                </div>
                <button
                  onClick={() => {
                    const allHas = activeUsers.every(
                      (u) => reminderConfig.userSettings[u.id] !== false,
                    );
                    const newSet = { ...reminderConfig.userSettings };
                    activeUsers.forEach((u) => {
                      newSet[u.id] = !allHas;
                    });
                    saveReminderConfig({
                      ...reminderConfig,
                      userSettings: newSet,
                    });
                  }}
                  className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800"
                >
                  Pilih Semua
                </button>
              </div>
              <div className="max-h-[200px] overflow-y-auto divide-y divide-slate-100 p-1">
                {activeUsers.map((u) => {
                  const isEnabled =
                    reminderConfig.userSettings[u.id] === undefined
                      ? true
                      : reminderConfig.userSettings[u.id];
                  return (
                    <label
                      key={u.id}
                      className="flex items-center gap-3 px-2 py-1.5 hover:bg-slate-50 cursor-pointer rounded-lg transition-colors"
                    >
                      <input
                        type="checkbox"
                        className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                        checked={isEnabled}
                        onChange={(e) => {
                          const newSet = { ...reminderConfig.userSettings };
                          newSet[u.id] = e.target.checked;
                          saveReminderConfig({
                            ...reminderConfig,
                            userSettings: newSet,
                          });
                        }}
                      />
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-5 h-5 rounded-full overflow-hidden shrink-0 bg-slate-200">
                          <img
                            src={
                              u.fotoProfile ||
                              u.fotoProfileAsli ||
                              getAvatarSvg("U", "#334155")
                            }
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="truncate">
                          <p className="text-xs font-bold text-slate-800 truncate leading-none">
                            {u.namaLengkap}
                          </p>
                          <p className="text-[9px] text-slate-500 truncate mt-0.5">
                            {u.divisi}
                          </p>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <SeragamEditor
          isGlobal={true}
          value={reminderConfig.seragamRules}
          onChange={(val) =>
            saveReminderConfig({ ...reminderConfig, seragamRules: val })
          }
        />
      </div>
    );
  };

  const renderSuratTugasConfig = () => {
    return (
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm mb-6 space-y-4">
        <h3 className="font-bold text-sm text-slate-800">
          Kelola Surat Tugas Terkait Jadwal
        </h3>
        <select
          value={editStForm.stMode}
          onChange={(e) =>
            setEditStForm({ ...editStForm, stMode: e.target.value as any })
          }
          className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-medium"
        >
          <option value="none">Tanpa Surat Tugas</option>
          <option value="existing">Pilih Surat Tugas Yang Ada</option>
          <option value="upload">Unggah Surat Tugas Baru (Manual)</option>
        </select>

        {editStForm.stMode === "existing" && (
          <select
            value={editStForm.selectedStId}
            onChange={(e) =>
              setEditStForm({ ...editStForm, selectedStId: e.target.value })
            }
            className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-medium"
          >
            <option value="">-- Pilih Surat Tugas --</option>
            {suratTugasDocs.map((st) => (
              <option key={st.id} value={st.id}>
                {st.judul} ({st.nomor})
              </option>
            ))}
          </select>
        )}

        {editStForm.stMode === "upload" && (
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Nomor Surat Tugas"
              value={editStForm.nomorSt}
              onChange={(e) =>
                setEditStForm({ ...editStForm, nomorSt: e.target.value })
              }
              className="w-full border border-slate-300 rounded-xl p-3 font-medium"
            />
            <input
              type="date"
              value={editStForm.tanggalSt}
              onChange={(e) =>
                setEditStForm({ ...editStForm, tanggalSt: e.target.value })
              }
              className="w-full border border-slate-300 rounded-xl p-3 font-medium"
            />
            <div className="border-2 border-dashed border-slate-300 p-6 rounded-xl text-center bg-slate-50">
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                id="edit-st-upload"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setEditStForm({
                      ...editStForm,
                      fileUploadStName: file.name,
                      fileUploadStData: "uploading",
                      fileUploadStFile: file,
                    });
                    const reader = new FileReader();
                    reader.onload = (re) => {
                      setEditStForm((prev) => ({
                        ...prev,
                        fileUploadStData: (re.target?.result as string) || "",
                        fileUploadStFile: file,
                      }));
                    };
                    reader.readAsDataURL(file);
                  }
                }}
              />
              <label
                htmlFor="edit-st-upload"
                className="cursor-pointer flex flex-col items-center"
              >
                <Upload className="w-8 h-8 text-indigo-400 mb-2" />
                <span className="text-sm font-bold text-slate-700">
                  {editStForm.fileUploadStName ||
                    "Pilih / Ganti File PDF Surat Tugas"}
                </span>
                <span className="text-xs text-slate-500 mt-1">
                  Hanya file PDF (Maks 5MB)
                </span>
              </label>
            </div>
          </div>
        )}

        <div className="flex justify-end mt-4">
          <button
            onClick={async () => {
              let assignedStId = "";
              let finalStData: string | undefined = undefined;

              if (
                editStForm.stMode === "upload" &&
                editStForm.fileUploadStFile
              ) {
                setIsUploadingSt(true);
                setStUploadProgress(0);
                try {
                  const uploadRes = await uploadFileToCloud(
                    editStForm.fileUploadStName,
                    editStForm.fileUploadStFile,
                    (progress) => setStUploadProgress(progress),
                  );
                  finalStData = uploadRes.directUrl || uploadRes.webViewLink;
                } catch (err: any) {
                  showNotification(
                    "Gagal mengunggah berkas Surat Tugas.",
                    "error",
                  );
                  setIsUploadingSt(false);
                  return;
                }
              }

              const jadwalDoc = jadwalDocs.find((d) => d.id === activeDocId);
              if (!jadwalDoc) {
                setIsUploadingSt(false);
                return;
              }

              const oldStId = jadwalDoc.suratTugasId;

              if (editStForm.stMode === "existing") {
                if (!editStForm.selectedStId) {
                  setIsUploadingSt(false);
                  return showNotification(
                    "Pilih surat tugas yang ada",
                    "error",
                  );
                }
                assignedStId = editStForm.selectedStId;
              } else if (editStForm.stMode === "upload") {
                if (
                  !editStForm.nomorSt ||
                  (!editStForm.fileUploadStData &&
                    !editStForm.fileUploadStFile) ||
                  editStForm.fileUploadStData === "uploading"
                ) {
                  return showNotification(
                    "Lengkapi nomor ST dan unggah filenya dengan benar.",
                    "error",
                  );
                }
                assignedStId = "st_" + Date.now();
                const newSt: import("../types").SuratTugasDocument = {
                  id: assignedStId,
                  judul: jadwalDoc.judul,
                  nomor: editStForm.nomorSt,
                  tanggal:
                    editStForm.tanggalSt ||
                    new Date().toLocaleDateString("sv-SE"),
                  fileName: editStForm.fileUploadStName,
                  fileData: finalStData || editStForm.fileUploadStData,
                  jadwalIds: [activeDocId as string],
                  createdAt: Date.now(),
                  isActive: true,
                };
                const ds = [...suratTugasDocs, newSt];
                setSuratTugasDocs(ds);
                saveSuratTugasDocuments(ds).catch(console.error);
                try {
                  const { doc: fireDoc, setDoc } =
                    await import("firebase/firestore");
                  const appDb = (window as any).db;
                  if (appDb) {
                    await setDoc(
                      fireDoc(appDb, "surat_tugas_documents", assignedStId),
                      newSt,
                    );
                  }
                } catch (e) {}
              }

              const oldStDoc = oldStId
                ? suratTugasDocs.find((s) => s.id === oldStId)
                : null;

              if (oldStId && oldStId !== assignedStId) {
                setSuratTugasDocs((prevDocs) => {
                  const next = prevDocs.map((s) => {
                    if (s.id === oldStId) {
                      const newJadwalIds = (s.jadwalIds || []).filter(
                        (j) => j !== activeDocId,
                      );
                      return {
                        ...s,
                        jadwalIds: newJadwalIds,
                        isActive: newJadwalIds.length > 0 ? s.isActive : false,
                      };
                    }
                    if (
                      s.id === assignedStId &&
                      editStForm.stMode === "existing"
                    ) {
                      return {
                        ...s,
                        jadwalIds: [
                          ...(s.jadwalIds || []).filter(
                            (j) => j !== activeDocId,
                          ),
                          activeDocId as string,
                        ],
                      };
                    }
                    return s;
                  });
                  saveSuratTugasDocuments(next).catch(console.error);
                  try {
                    import("firebase/firestore").then(
                      ({ doc: fireDoc, updateDoc }) => {
                        const appDb = (window as any).db;
                        if (appDb) {
                          const old_s = next.find((s) => s.id === oldStId);
                          const new_s = next.find((s) => s.id === assignedStId);
                          if (old_s)
                            updateDoc(
                              fireDoc(appDb, "surat_tugas_documents", oldStId),
                              {
                                jadwalIds: old_s.jadwalIds,
                                isActive: old_s.isActive,
                              },
                            ).catch(() => null);
                          if (new_s && editStForm.stMode === "existing")
                            updateDoc(
                              fireDoc(
                                appDb,
                                "surat_tugas_documents",
                                assignedStId,
                              ),
                              { jadwalIds: new_s.jadwalIds },
                            ).catch(() => null);
                        }
                      },
                    );
                  } catch (e) {}
                  return next;
                });
              } else if (
                !oldStId &&
                assignedStId &&
                editStForm.stMode === "existing"
              ) {
                setSuratTugasDocs((prevDocs) => {
                  const next = prevDocs.map((s) => {
                    if (s.id === assignedStId)
                      return {
                        ...s,
                        jadwalIds: [
                          ...(s.jadwalIds || []),
                          activeDocId as string,
                        ],
                      };
                    return s;
                  });
                  saveSuratTugasDocuments(next).catch(console.error);
                  try {
                    import("firebase/firestore").then(
                      ({ doc: fireDoc, updateDoc }) => {
                        const appDb = (window as any).db;
                        if (appDb) {
                          const new_s = next.find((s) => s.id === assignedStId);
                          if (new_s)
                            updateDoc(
                              fireDoc(
                                appDb,
                                "surat_tugas_documents",
                                assignedStId,
                              ),
                              { jadwalIds: new_s.jadwalIds },
                            ).catch(() => null);
                        }
                      },
                    );
                  } catch (e) {}
                  return next;
                });
              }

              if (editStForm.stMode === "none") {
                assignedStId = "";
              }

              const updatedDocs = jadwalDocs.map((d) =>
                d.id === activeDocId
                  ? {
                      ...d,
                      suratTugasId:
                        assignedStId !== "" ? assignedStId : undefined,
                    }
                  : d,
              );
              setJadwalDocs(updatedDocs);
              saveJadwalDocuments(updatedDocs).catch(console.error);
              try {
                const { doc: fireDoc, updateDoc } =
                  await import("firebase/firestore");
                const appDb = (window as any).db;
                if (appDb) {
                  if (assignedStId) {
                    await updateDoc(
                      fireDoc(appDb, "jadwal_documents", activeDocId as string),
                      { suratTugasId: assignedStId },
                    );
                  } else {
                    const { deleteField } = await import("firebase/firestore");
                    await updateDoc(
                      fireDoc(appDb, "jadwal_documents", activeDocId as string),
                      { suratTugasId: deleteField() },
                    );
                  }
                }
              } catch (e) {}

              showNotification(
                "Pengaturan Surat Tugas Berhasil Disimpan",
                "success",
              );
              setShowSuratTugasConfig(false);
              setIsUploadingSt(false);
            }}
            disabled={isUploadingSt}
            className="px-6 py-2 bg-indigo-600 disabled:bg-slate-400 disabled:cursor-not-allowed hover:bg-indigo-700 text-white rounded-lg text-sm font-bold flex items-center gap-2"
          >
            {isUploadingSt ? (
              `Menyimpan (${Math.round(stUploadProgress)}%)...`
            ) : (
              <>
                <Save className="w-4 h-4" /> Simpan Perubahan ST
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 md:p-6 space-y-6 w-full min-h-screen relative">
      {/* Application Tabs */}
      <div className="flex overflow-x-auto no-scrollbar bg-slate-200/50 p-1 rounded-2xl max-w-full border border-slate-200/60 shadow-inner mt-2 mb-4">
        <div className="flex gap-1 min-w-max">
          {[
            "Input Jadwal",
            "Sheet Jadwal",
            "Daftar Surat Tugas",
            "Daftar Jadwal",
            "Status Pengingat",
            ...(activeDocId ? ["Penyuntingan Jadwal"] : []),
            "Seragam Default",
          ].map((v) => (
            <button
              key={v}
              onClick={() => handleViewModeChange(v)}
              className={`px-4 md:px-5 py-2 md:py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all whitespace-nowrap ${viewMode === v ? "bg-white text-indigo-700 shadow-sm border border-slate-200" : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"}`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {viewMode === "Daftar Surat Tugas" ? (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <History className="w-6 h-6 text-indigo-600" />
                Daftar Surat Tugas (ST)
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Daftar ST Aktif dan ST Arsip yang telah diunggah dan dianalisis.
              </p>
            </div>
          </div>

          {suratTugasDocs.length === 0 ? (
            <div className="text-center py-20 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200">
              <FilePlus2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-700 mb-1">
                Belum ada Surat Tugas (ST)
              </h3>
              <p className="text-sm text-slate-500 mb-6">
                Buat dokumen ST baru dari input manual.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Aktif */}
              <div>
                <h3 className="text-lg font-bold text-slate-800 mb-4 border-b border-slate-100 pb-2">
                  ST Aktif
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {suratTugasDocs
                    .filter((st) => !isStArchived(st))
                    .map((st) => (
                      <div
                        key={st.id}
                        className="group relative bg-slate-50 rounded-xl border border-slate-200 p-5 hover:shadow-md transition-shadow"
                      >
                        <div className="absolute top-4 right-4 flex items-center gap-2">
                          {stDeleteConfirmId === st.id ? (
                            <div className="flex bg-white shadow py-1 px-2 rounded gap-2 border border-red-200 shrink-0 z-10 w-max absolute right-0 top-0">
                              <span className="text-[10px] text-red-500 font-bold self-center pr-1">
                                Yakin?
                              </span>
                              <button
                                onClick={() => {
                                  const updated = suratTugasDocs.filter(
                                    (d) => d.id !== st.id,
                                  );
                                  setSuratTugasDocs(updated);
                                  saveSuratTugasDocuments(updated);

                                  const updatedJadwal = jadwalDocs.map((j) =>
                                    j.suratTugasId === st.id
                                      ? { ...j, suratTugasId: undefined }
                                      : j,
                                  );
                                  if (
                                    jadwalDocs.some(
                                      (j) => j.suratTugasId === st.id,
                                    )
                                  ) {
                                    setJadwalDocs(updatedJadwal);
                                    saveJadwalDocuments(updatedJadwal);
                                  }

                                  if ((window as any).db) {
                                    import("firebase/firestore").then(
                                      ({
                                        doc,
                                        deleteDoc,
                                        updateDoc,
                                        deleteField,
                                      }) => {
                                        deleteDoc(
                                          doc(
                                            (window as any).db,
                                            "surat_tugas_documents",
                                            st.id,
                                          ),
                                        ).catch(() => null);
                                        jadwalDocs.forEach((j) => {
                                          if (j.suratTugasId === st.id) {
                                            updateDoc(
                                              doc(
                                                (window as any).db,
                                                "jadwal_documents",
                                                j.id,
                                              ),
                                              { suratTugasId: deleteField() },
                                            ).catch(() => null);
                                          }
                                        });
                                      },
                                    );
                                  }
                                  setStDeleteConfirmId(null);
                                }}
                                className="text-[10px] font-bold text-red-600 bg-red-50 hover:bg-red-100 px-3 py-1 rounded"
                              >
                                Hapus
                              </button>
                              <button
                                onClick={() => setStDeleteConfirmId(null)}
                                className="text-[10px] font-bold text-slate-500 hover:bg-slate-100 px-2 py-1 rounded border border-slate-200"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                onClick={() => setStDeleteConfirmId(st.id)}
                                className="text-[10px] uppercase font-bold tracking-wider text-red-500 border border-red-200 px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50"
                              >
                                Hapus
                              </button>
                              <button
                                onClick={() => {
                                  const updated = suratTugasDocs.map((d) =>
                                    d.id === st.id
                                      ? { ...d, isActive: false }
                                      : d,
                                  );
                                  setSuratTugasDocs(updated);
                                  saveSuratTugasDocuments(updated);
                                  if ((window as any).db) {
                                    import("firebase/firestore").then(
                                      ({ doc, updateDoc }) => {
                                        updateDoc(
                                          doc(
                                            (window as any).db,
                                            "surat_tugas_documents",
                                            st.id,
                                          ),
                                          { isActive: false },
                                        ).catch(() => null);
                                      },
                                    );
                                  }
                                }}
                                className="text-[10px] uppercase font-bold tracking-wider text-slate-400 border border-slate-200 px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-slate-200"
                              >
                                Arsipkan
                              </button>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mb-4 pr-16">
                          <div className="w-10 h-10 rounded bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                            <FilePlus2 className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs text-slate-500 font-bold uppercase">
                              {st.nomor}
                            </p>
                            <p className="text-xs text-slate-400">
                              {st.tanggal}
                            </p>
                          </div>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 leading-tight mb-4">
                          {st.judul}
                        </h4>
                        <a
                          href={st.fileData}
                          download={st.fileName}
                          target="_blank"
                          rel="noreferrer"
                          className="w-full py-2 bg-white border border-slate-200 hover:border-indigo-500 hover:text-indigo-700 text-slate-700 font-bold text-sm rounded-lg flex items-center justify-center gap-2 transition-colors duration-200"
                        >
                          <Download className="w-4 h-4" /> Unduh ST
                        </a>
                      </div>
                    ))}
                  {suratTugasDocs.filter((st) => !isStArchived(st)).length ===
                    0 && (
                    <p className="text-sm text-slate-500">
                      Tidak ada ST Aktif.
                    </p>
                  )}
                </div>
              </div>

              {/* Arsip */}
              <div>
                <h3 className="text-lg font-bold text-slate-800 mb-4 border-b border-slate-100 pb-2 flex items-center gap-2">
                  <History className="w-5 h-5 text-slate-400" /> ST Arsip
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {suratTugasDocs
                    .filter((st) => isStArchived(st))
                    .map((st) => (
                      <div
                        key={st.id}
                        className="group relative bg-white opacity-70 hover:opacity-100 rounded-xl border border-slate-200 p-5 transition-opacity"
                      >
                        <div className="absolute top-4 right-4 flex items-center gap-2">
                          {stDeleteConfirmId === st.id ? (
                            <div className="flex bg-white shadow py-1 px-2 rounded gap-2 border border-red-200 shrink-0 z-10 w-max absolute right-0 top-0">
                              <span className="text-[10px] text-red-500 font-bold self-center pr-1">
                                Yakin?
                              </span>
                              <button
                                onClick={() => {
                                  const updated = suratTugasDocs.filter(
                                    (d) => d.id !== st.id,
                                  );
                                  setSuratTugasDocs(updated);
                                  saveSuratTugasDocuments(updated);

                                  const updatedJadwal = jadwalDocs.map((j) =>
                                    j.suratTugasId === st.id
                                      ? { ...j, suratTugasId: undefined }
                                      : j,
                                  );
                                  if (
                                    jadwalDocs.some(
                                      (j) => j.suratTugasId === st.id,
                                    )
                                  ) {
                                    setJadwalDocs(updatedJadwal);
                                    saveJadwalDocuments(updatedJadwal);
                                  }

                                  if ((window as any).db) {
                                    import("firebase/firestore").then(
                                      ({
                                        doc,
                                        deleteDoc,
                                        updateDoc,
                                        deleteField,
                                      }) => {
                                        deleteDoc(
                                          doc(
                                            (window as any).db,
                                            "surat_tugas_documents",
                                            st.id,
                                          ),
                                        ).catch(() => null);
                                        jadwalDocs.forEach((j) => {
                                          if (j.suratTugasId === st.id) {
                                            updateDoc(
                                              doc(
                                                (window as any).db,
                                                "jadwal_documents",
                                                j.id,
                                              ),
                                              { suratTugasId: deleteField() },
                                            ).catch(() => null);
                                          }
                                        });
                                      },
                                    );
                                  }
                                  setStDeleteConfirmId(null);
                                }}
                                className="text-[10px] font-bold text-red-600 bg-red-50 hover:bg-red-100 px-3 py-1 rounded"
                              >
                                Hapus
                              </button>
                              <button
                                onClick={() => setStDeleteConfirmId(null)}
                                className="text-[10px] font-bold text-slate-500 hover:bg-slate-100 px-2 py-1 rounded border border-slate-200"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                onClick={() => setStDeleteConfirmId(st.id)}
                                className="text-[10px] uppercase font-bold tracking-wider text-red-500 border border-red-200 px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50"
                              >
                                Hapus
                              </button>
                              <button
                                onClick={() => {
                                  const updated = suratTugasDocs.map((d) =>
                                    d.id === st.id
                                      ? { ...d, isActive: true }
                                      : d,
                                  );
                                  setSuratTugasDocs(updated);
                                  saveSuratTugasDocuments(updated);
                                  if ((window as any).db) {
                                    import("firebase/firestore").then(
                                      ({ doc, updateDoc }) => {
                                        updateDoc(
                                          doc(
                                            (window as any).db,
                                            "surat_tugas_documents",
                                            st.id,
                                          ),
                                          { isActive: true },
                                        ).catch(() => null);
                                      },
                                    );
                                  }
                                }}
                                className="text-[10px] uppercase font-bold tracking-wider text-slate-400 border border-slate-200 px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-slate-200"
                              >
                                Aktifkan
                              </button>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mb-4 pr-16">
                          <div className="w-10 h-10 rounded bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                            <FilePlus2 className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs text-slate-500 font-bold uppercase">
                              {st.nomor}
                            </p>
                            <p className="text-xs text-slate-400">
                              {st.tanggal}
                            </p>
                          </div>
                        </div>
                        <h4 className="text-sm font-bold text-slate-700 leading-tight mb-4">
                          {st.judul}
                        </h4>
                        <a
                          href={st.fileData}
                          download={st.fileName}
                          target="_blank"
                          rel="noreferrer"
                          className="w-full py-2 bg-slate-50 border border-slate-200 hover:border-slate-400 text-slate-600 font-bold text-sm rounded-lg flex items-center justify-center gap-2 transition-colors duration-200"
                        >
                          <Download className="w-4 h-4" /> Unduh ST
                        </a>
                      </div>
                    ))}
                  {suratTugasDocs.filter((st) => isStArchived(st)).length ===
                    0 && (
                    <p className="text-sm text-slate-500">
                      Tidak ada ST Arsip.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : viewMode === "Daftar Jadwal" ? (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <List className="w-6 h-6 text-indigo-600" />
                Daftar Jadwal Aktif
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Kelola atau buat dokumen jadwal baru untuk bulan tertentu.
              </p>
            </div>
            <button
              onClick={() => {
                setNewJadwalForm({
                  ...newJadwalForm,
                  judul: `Jadwal Baru ${new Date().toLocaleDateString("id-ID")}`,
                  bulan: new Date().getMonth(),
                  tahun: new Date().getFullYear(),
                });
                setViewMode("Input Jadwal");
              }}
              className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold transition-colors shadow-sm"
            >
              <FilePlus2 className="w-5 h-5" /> Buat Jadwal Baru
            </button>
          </div>

          {jadwalDocs.length === 0 ? (
            <div className="text-center py-16 bg-slate-50 rounded-xl border border-dashed border-slate-300">
              <CalendarIcon className="w-12 h-12 text-slate-400 mx-auto mb-4 opacity-50" />
              <p className="text-slate-500 font-bold">
                Belum ada dokumen jadwal yang dibuat.
              </p>
              <p className="text-sm text-slate-400 mt-1">
                Klik tombol di atas untuk membuat jadwal baru.
              </p>
            </div>
          ) : (
            (() => {
              const activeDocs = jadwalDocs
                .filter((j) => !isJadwalArchived(j))
                .sort((a, b) => b.createdAt - a.createdAt);
              const archiveDocs = jadwalDocs
                .filter((j) => isJadwalArchived(j))
                .sort((a, b) => b.createdAt - a.createdAt);

              const renderJadwalCard = (
                jDoc: import("../types").JadwalDocument,
                isArchive: boolean,
              ) => (
                <div
                  key={jDoc.id}
                  className={`p-5 border border-slate-200 rounded-xl hover:border-indigo-300 hover:shadow-md transition-all relative group ${isArchive ? "bg-white opacity-70 hover:opacity-100" : "bg-slate-50"}`}
                >
                  <div className="absolute top-4 right-4 flex items-center gap-2">
                    <button
                      onClick={() => {
                        const newIsActive = isArchive ? true : false;
                        const updated = jadwalDocs.map((d) =>
                          d.id === jDoc.id
                            ? { ...d, isActive: newIsActive }
                            : d,
                        );
                        setJadwalDocs(updated);
                        saveJadwalDocuments(updated);

                        if (jDoc.suratTugasId) {
                          const changedSts = suratTugasDocs.map((s) => {
                            if (s.id === jDoc.suratTugasId) {
                              return { ...s, isActive: newIsActive };
                            }
                            return s;
                          });
                          setSuratTugasDocs(changedSts);
                          saveSuratTugasDocuments(changedSts);
                        }

                        if ((window as any).db) {
                          import("firebase/firestore").then(
                            ({ doc, updateDoc }) => {
                              const appDb = (window as any).db;
                              updateDoc(
                                doc(appDb, "jadwal_documents", jDoc.id),
                                { isActive: newIsActive },
                              ).catch(() => null);
                              if (jDoc.suratTugasId) {
                                updateDoc(
                                  doc(
                                    appDb,
                                    "surat_tugas_documents",
                                    jDoc.suratTugasId,
                                  ),
                                  { isActive: newIsActive },
                                ).catch(() => null);
                              }
                            },
                          );
                        }
                      }}
                      className="text-[10px] uppercase font-bold tracking-wider text-slate-400 border border-slate-200 px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-slate-200"
                    >
                      {isArchive ? "Aktifkan" : "Arsipkan"}
                    </button>
                  </div>
                  <div className="flex justify-between items-start mb-4 pr-16">
                    <h3 className="font-bold text-slate-800 text-lg leading-tight w-full">
                      {jDoc.judul}
                    </h3>
                  </div>

                  {isDeletingDoc === jDoc.id ? (
                    <div className="flex gap-2 items-center bg-red-50 text-red-600 px-3 py-1.5 rounded-lg border border-red-100 mb-4 max-w-max">
                      <div className="w-3 h-3 border-2 border-red-600 border-t-transparent rounded-full animate-spin"></div>
                      <span className="text-[10px] font-bold">
                        Menghapus...
                      </span>
                    </div>
                  ) : deleteConfirmId === jDoc.id ? (
                    <div className="flex flex-col gap-2 mb-4 p-3 bg-red-50/50 rounded-xl border border-red-100">
                      {jDoc.suratTugasId &&
                        suratTugasDocs.find(
                          (s) => s.id === jDoc.suratTugasId,
                        ) && (
                          <div className="text-xs text-red-600 font-medium mb-1">
                            ⚠️ Peringatan: Jika anda menghapus jadwal ini, maka
                            Dokumen ST (
                            {suratTugasDocs.find(
                              (s) => s.id === jDoc.suratTugasId,
                            )?.nomor || "Tidak diketahui"}
                            ) juga akan ikut terhapus secara permanen.
                          </div>
                        )}
                      <div className="flex gap-2">
                        <button
                          onClick={async () => {
                            setIsDeletingDoc(jDoc.id);
                            const assignmentsToDelete = assignments.filter(
                              (a) => a.jadwalId === jDoc.id,
                            );

                            try {
                              const dbObj = (window as any).db || db;
                              await deleteDoc(
                                doc(dbObj, "jadwal_documents", jDoc.id),
                              );
                              for (const a of assignmentsToDelete) {
                                await deleteDoc(
                                  doc(dbObj, "jadwal_assignments", a.id),
                                );
                              }

                              const tbLaporan = loadTugasKhususLaporan();
                              const assignmentsToDeleteIds = new Set(
                                assignmentsToDelete.map((a) => a.id),
                              );
                              const laporanToDelete = tbLaporan.filter((l) =>
                                assignmentsToDeleteIds.has(l.assignmentId),
                              );
                              for (const l of laporanToDelete) {
                                await deleteDoc(
                                  doc(dbObj, "tugas_khusus_laporan", l.id),
                                ).catch(() => null);
                              }

                              if (jDoc.suratTugasId) {
                                const stToDel = suratTugasDocs.find(
                                  (s) => s.id === jDoc.suratTugasId,
                                );
                                if (stToDel) {
                                  await deleteDoc(
                                    doc(
                                      dbObj,
                                      "surat_tugas_documents",
                                      jDoc.suratTugasId,
                                    ),
                                  );
                                }
                              }
                            } catch (e) {
                              console.warn(
                                "Failed to delete from Firestore gracefully",
                                e,
                              );
                            } finally {
                              const newDocs = jadwalDocs.filter(
                                (d) => d.id !== jDoc.id,
                              );
                              setJadwalDocs(newDocs);
                              saveJadwalDocuments(newDocs);

                              const newAssigns = assignments.filter(
                                (a) => a.jadwalId !== jDoc.id,
                              );
                              setAssignments(newAssigns);
                              saveJadwalAssignments(newAssigns);

                              // Delete the related reports from TugasKhususLaporan
                              const tbLaporan = loadTugasKhususLaporan();
                              const assignmentsToDeleteIds = new Set(
                                assignmentsToDelete.map((a) => a.id),
                              );
                              const updatedLaporan = tbLaporan.filter(
                                (l) =>
                                  !assignmentsToDeleteIds.has(l.assignmentId),
                              );
                              if (updatedLaporan.length !== tbLaporan.length) {
                                saveTugasKhususLaporan(updatedLaporan);
                              }

                              if (jDoc.suratTugasId) {
                                const newStDocs = suratTugasDocs.filter(
                                  (s) => s.id !== jDoc.suratTugasId,
                                );
                                setSuratTugasDocs(newStDocs);
                                saveSuratTugasDocuments(newStDocs);
                              }

                              if (activeDocId === jDoc.id) setActiveDocId(null);
                              setIsDeletingDoc(null);
                              setDeleteConfirmId(null);
                            }
                          }}
                          className="bg-red-500 hover:bg-red-600 text-white text-xs px-2 py-1.5 font-bold rounded"
                        >
                          Yakin Hapus?
                        </button>
                        <button
                          onClick={() => setDeleteConfirmId(null)}
                          className="text-slate-500 hover:text-slate-700 font-bold text-xs px-2 py-1.5 rounded border border-slate-300 bg-white"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <div className="flex gap-4 text-xs font-bold text-slate-500 mb-2">
                    <div className="flex flex-col gap-1">
                      <span className="uppercase text-[9px] tracking-wider text-slate-400">
                        Periode
                      </span>
                      <span>
                        {new Date(jDoc.tahun, jDoc.bulan, 1).toLocaleDateString(
                          "id-ID",
                          { month: "long", year: "numeric" },
                        )}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="uppercase text-[9px] tracking-wider text-slate-400">
                        Total Tugas
                      </span>
                      <span>
                        {
                          assignments.filter((a) => a.jadwalId === jDoc.id)
                            .length
                        }{" "}
                        data
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 text-xs font-bold text-slate-500 mb-6">
                    <span className="uppercase text-[9px] tracking-wider text-slate-400">
                      Aturan Seragam
                    </span>
                    <span className="text-indigo-600 truncate">
                      {!jDoc.seragamRules ||
                      jDoc.seragamRules?.mode === "default"
                        ? "Standar Bawaan Sistem"
                        : jDoc.seragamRules?.seragamTunggal
                          ? jDoc.seragamRules.seragamTunggal
                          : "Aturan Harian (Kustom per Hari)"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setActiveDocId(jDoc.id);
                        setJudulJadwal(jDoc.judul);
                        setUraianJadwal(jDoc.uraianTugas || "");
                        setExternalLinksJadwal(jDoc.externalLinks || []);
                        setCurrentDate(new Date(jDoc.tahun, jDoc.bulan, 1));
                        setViewMode("Penyuntingan Jadwal");
                      }}
                      className={`flex-1 py-2.5 bg-indigo-50 border border-indigo-200 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 text-indigo-700 font-bold text-sm rounded-lg flex items-center justify-center gap-2 transition-colors duration-200 ${isArchive ? "bg-slate-50 border-slate-200 text-slate-600" : ""}`}
                    >
                      <Play className="w-4 h-4" /> Buka Jadwal
                    </button>
                    {!deleteConfirmId && !isDeletingDoc && (
                      <button
                        onClick={() => setDeleteConfirmId(jDoc.id)}
                        className="text-slate-400 hover:text-red-500 hover:bg-red-50 p-2.5 bg-white border border-slate-200 rounded-lg transition-colors"
                        title="Hapus Dokumen"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );

              return (
                <div className="space-y-8">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800 mb-4 border-b border-slate-100 pb-2">
                      Jadwal Aktif
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {activeDocs.map((jDoc) => renderJadwalCard(jDoc, false))}
                      {activeDocs.length === 0 && (
                        <p className="text-sm text-slate-500 max-w-sm">
                          Tidak ada jadwal aktif.
                        </p>
                      )}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-800 mb-4 border-b border-slate-100 pb-2 flex items-center gap-2">
                      <History className="w-5 h-5 text-slate-400" /> Jadwal
                      Arsip
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {archiveDocs.map((jDoc) => renderJadwalCard(jDoc, true))}
                      {archiveDocs.length === 0 && (
                        <p className="text-sm text-slate-500 max-w-sm">
                          Tidak ada jadwal arsip.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()
          )}
        </div>
            ) : viewMode === "Input Jadwal" ? (
        <div className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 shadow-sm max-w-2xl mx-auto mt-10">
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2 mb-6 border-b border-slate-100 pb-4">
            <FilePlus2 className="w-6 h-6 text-indigo-600" />
            Input Jadwal Manual
          </h2>

          <div className="space-y-5">
            <div>
              <label className="text-sm font-bold text-slate-700 block mb-1.5">
                Judul Jadwal
              </label>
              <input
                type="text"
                value={newJadwalForm.judul}
                onChange={(e) =>
                  setNewJadwalForm({ ...newJadwalForm, judul: e.target.value })
                }
                className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-medium"
                placeholder="Misal: Jadwal Pengamanan Pilkada 2024"
              />
            </div>

            <div>
              <label className="text-sm font-bold text-slate-700 block mb-1.5">
                Uraian Tugas
              </label>
              <textarea
                value={newJadwalForm.uraianTugas}
                onChange={(e) =>
                  setNewJadwalForm({
                    ...newJadwalForm,
                    uraianTugas: e.target.value,
                  })
                }
                className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-medium h-24 resize-none"
                placeholder="Misal: Bertugas menjaga pintu masuk, mencatat tamu, dll."
              ></textarea>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-bold text-slate-700 block mb-1.5">
                  Periode Bulan
                </label>
                <select
                  value={newJadwalForm.bulan}
                  onChange={(e) =>
                    setNewJadwalForm({
                      ...newJadwalForm,
                      bulan: parseInt(e.target.value),
                    })
                  }
                  className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-medium"
                >
                  {Array.from({ length: 12 }).map((_, i) => (
                    <option key={i} value={i}>
                      {new Date(2024, i, 1).toLocaleDateString("id-ID", {
                        month: "long",
                      })}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm font-bold text-slate-700 block mb-1.5">
                  Tahun
                </label>
                <input
                  type="number"
                  value={newJadwalForm.tahun}
                  onChange={(e) =>
                    setNewJadwalForm({
                      ...newJadwalForm,
                      tahun: parseInt(e.target.value),
                    })
                  }
                  className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-medium"
                />
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 mt-4 space-y-4">
              <label className="text-sm font-bold text-slate-700 block">
                Surat Tugas Terkait
              </label>
              <select
                value={newJadwalForm.stMode}
                onChange={(e) =>
                  setNewJadwalForm({
                    ...newJadwalForm,
                    stMode: e.target.value as any,
                  })
                }
                className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-medium"
              >
                <option value="none">Tanpa Surat Tugas</option>
                <option value="existing">Pilih Surat Tugas Yang Ada</option>
                <option value="upload">Unggah Surat Tugas Baru (Manual)</option>
              </select>

              {newJadwalForm.stMode === "existing" && (
                <select
                  value={newJadwalForm.selectedStId}
                  onChange={(e) =>
                    setNewJadwalForm({
                      ...newJadwalForm,
                      selectedStId: e.target.value,
                    })
                  }
                  className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-medium"
                >
                  <option value="">-- Pilih ST --</option>
                  {suratTugasDocs
                    .filter((d) => d.isActive)
                    .map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.judul} ({st.nomor})
                      </option>
                    ))}
                </select>
              )}

              {newJadwalForm.stMode === "upload" && (
                <div className="space-y-3">
                  <input
                    type="text"
                    placeholder="Nomor Surat Tugas"
                    value={newJadwalForm.nomorSt}
                    onChange={(e) =>
                      setNewJadwalForm({
                        ...newJadwalForm,
                        nomorSt: e.target.value,
                      })
                    }
                    className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                  />
                  <input
                    type="date"
                    value={newJadwalForm.tanggalSt}
                    onChange={(e) =>
                      setNewJadwalForm({
                        ...newJadwalForm,
                        tanggalSt: e.target.value,
                      })
                    }
                    className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                  />
                  <input
                    type="file"
                    accept="application/pdf,image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        setNewJadwalForm({
                          ...newJadwalForm,
                          fileUploadStName: file.name,
                          fileUploadStData: reader.result as string,
                          fileUploadStFile: file,
                        });
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="w-full border border-slate-300 rounded-xl p-3 bg-white text-sm"
                  />
                  {newJadwalForm.fileUploadStName && (
                    <p className="text-xs font-bold text-emerald-600">
                      File siap: {newJadwalForm.fileUploadStName}
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 mt-4 space-y-4">
              <label className="text-sm font-bold text-slate-700 block">
                Link External (Opsional)
              </label>
              {newJadwalForm.externalLinks.map((link, idx) => (
                <div key={idx} className="flex items-center gap-2 mb-2">
                  <input
                    type="text"
                    placeholder="Nama Label Link"
                    value={link.label}
                    onChange={(e) => {
                      const newLinks = [...newJadwalForm.externalLinks];
                      newLinks[idx].label = e.target.value;
                      setNewJadwalForm({ ...newJadwalForm, externalLinks: newLinks });
                    }}
                    className="w-1/3 border border-slate-300 rounded-xl p-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                  <input
                    type="url"
                    placeholder="URL Link"
                    value={link.url}
                    onChange={(e) => {
                      const newLinks = [...newJadwalForm.externalLinks];
                      newLinks[idx].url = e.target.value;
                      setNewJadwalForm({ ...newJadwalForm, externalLinks: newLinks });
                    }}
                    className="flex-1 border border-slate-300 rounded-xl p-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                  <button
                    onClick={() => {
                      const newLinks = newJadwalForm.externalLinks.filter((_, i) => i !== idx);
                      setNewJadwalForm({ ...newJadwalForm, externalLinks: newLinks });
                    }}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-xl"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <button
                onClick={() => {
                  setNewJadwalForm({
                    ...newJadwalForm,
                    externalLinks: [...newJadwalForm.externalLinks, { label: "", url: "" }],
                  });
                }}
                className="text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Tambah Link External
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-8 pt-5 border-t border-slate-100">
            <button
              onClick={() => setViewMode("Daftar Jadwal")}
              className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              Batal
            </button>
            <button
              onClick={async () => {
                if (!newJadwalForm.judul.trim()) {
                  showNotification("Judul jadwal harus diisi.", "error");
                  return;
                }

                let assignedStId: string | undefined = undefined;
                let finalFileData = newJadwalForm.fileUploadStData;

                if (
                  newJadwalForm.stMode === "existing" &&
                  newJadwalForm.selectedStId
                ) {
                  assignedStId = newJadwalForm.selectedStId;
                } else if (newJadwalForm.stMode === "upload") {
                  if (
                    !newJadwalForm.nomorSt ||
                    (!newJadwalForm.fileUploadStData &&
                      !newJadwalForm.fileUploadStFile)
                  ) {
                    showNotification(
                      "Harap lengkapi nomor ST dan unggah filenya.",
                      "error",
                    );
                    return;
                  }

                  if (newJadwalForm.fileUploadStFile) {
                    setIsUploadingSt(true);
                    setStUploadProgress(0);
                    try {
                      const uploadRes = await uploadFileToCloud(
                        newJadwalForm.fileUploadStName,
                        newJadwalForm.fileUploadStFile,
                        (progress) => setStUploadProgress(progress),
                      );
                      finalFileData =
                        uploadRes.directUrl || uploadRes.webViewLink;
                    } catch (err: any) {
                      showNotification(
                        "Gagal mengunggah dokumen ke Cloud Storage.",
                        "error",
                      );
                      setIsUploadingSt(false);
                      return;
                    }
                  }

                  assignedStId = "st_" + Date.now();
                  const newStDoc: import("../types").SuratTugasDocument = {
                    id: assignedStId,
                    judul: newJadwalForm.judul.trim(),
                    nomor: newJadwalForm.nomorSt,
                    tanggal: newJadwalForm.tanggalSt, // YYYY-MM-DD
                    fileName: newJadwalForm.fileUploadStName,
                    fileData: finalFileData,
                    jadwalIds: [],
                    createdAt: Date.now(),
                    isActive: true,
                  };
                  const ds = [...suratTugasDocs, newStDoc];
                  setSuratTugasDocs(ds);
                  saveSuratTugasDocuments(ds);
                  try {
                    setDoc(
                      doc(db, "surat_tugas_documents", newStDoc.id),
                      newStDoc,
                    ).catch(() => null);
                  } catch (e) {}
                }

                const newId = "jdw_" + Date.now();
                const newDoc: JadwalDocument = {
                  id: newId,
                  judul: newJadwalForm.judul.trim(),
                  uraianTugas: newJadwalForm.uraianTugas.trim(),
                  bulan: newJadwalForm.bulan,
                  tahun: newJadwalForm.tahun,
                  createdAt: Date.now(),
                  suratTugasId: assignedStId,
                  externalLinks: newJadwalForm.externalLinks.filter(l => l.label.trim() && l.url.trim()),
                };
                const newDocs = [...jadwalDocs, newDoc];
                setJadwalDocs(newDocs);
                saveJadwalDocuments(newDocs);

                if (assignedStId) {
                  const updatedSt = suratTugasDocs.map((s) => {
                    if (s.id === assignedStId) {
                      return {
                        ...s,
                        jadwalIds: [...(s.jadwalIds || []), newId],
                      };
                    }
                    return s;
                  });
                  // If we are creating a *new* ST, we already appended it above, so we must map over the *new* state
                  const ds2 =
                    newJadwalForm.stMode === "upload"
                      ? [
                          ...suratTugasDocs,
                          {
                            id: assignedStId,
                            judul: newJadwalForm.judul.trim(),
                            nomor: newJadwalForm.nomorSt,
                            tanggal: newJadwalForm.tanggalSt,
                            fileName: newJadwalForm.fileUploadStName,
                            fileData: finalFileData,
                            jadwalIds: [newId],
                            createdAt: Date.now(),
                            isActive: true,
                          },
                        ]
                      : updatedSt;

                  setSuratTugasDocs(ds2);
                  saveSuratTugasDocuments(ds2);
                  try {
                    const updDoc = ds2.find((d) => d.id === assignedStId);
                    if (updDoc)
                      setDoc(
                        doc(db, "surat_tugas_documents", assignedStId),
                        updDoc,
                      ).catch(() => null);
                  } catch (e) {}
                }

                try {
                  setDoc(doc(db, "jadwal_documents", newId), newDoc).catch(
                    () => null,
                  );
                } catch (e) {}
                setActiveDocId(newId);
                setJudulJadwal(newDoc.judul);
                setUraianJadwal(newDoc.uraianTugas || "");
                setExternalLinksJadwal(newDoc.externalLinks || []);
                setCurrentDate(new Date(newDoc.tahun, newDoc.bulan, 1));
                setNewJadwalForm({
                  judul: "",
                  uraianTugas: "",
                  bulan: new Date().getMonth(),
                  tahun: new Date().getFullYear(),
                  stMode: "none",
                  selectedStId: "",
                  nomorSt: "",
                  tanggalSt: "",
                  fileUploadStName: "",
                  fileUploadStData: "",
                  fileUploadStFile: null,
                  externalLinks: [],
                });
                setIsUploadingSt(false);
                setViewMode("Penyuntingan Jadwal");
              }}
              disabled={isUploadingSt}
              className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-indigo-600 disabled:bg-slate-400 disabled:cursor-not-allowed hover:bg-indigo-700 shadow-sm transition-colors flex items-center gap-2"
            >
              {isUploadingSt ? (
                `Menyimpan (${Math.round(stUploadProgress)}%)...`
              ) : (
                <>
                  <Check className="w-4 h-4" /> Simpan & Lanjutkan
                </>
              )}
            </button>
          </div>
        </div>
      ) : viewMode === "Sheet Jadwal" ? (
        <div className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 shadow-sm w-full mt-10">
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2 mb-6 border-b border-slate-100 pb-4">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-emerald-600"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6" />
              <path d="M8 13h8" />
              <path d="M8 17h8" />
              <path d="M10 9h4" />
            </svg>
            Input Jadwal via Copy-Paste (Spreadsheet)
          </h2>

          {!sheetJadwalForm.previewMode ? (
            <>
              <div className="space-y-5 mb-6">
                <div>
                  <label className="text-sm font-bold text-slate-700 block mb-1.5">
                    Judul Jadwal
                  </label>
                  <input
                    type="text"
                    value={sheetJadwalForm.judul}
                    onChange={(e) =>
                      setSheetJadwalForm({
                        ...sheetJadwalForm,
                        judul: e.target.value,
                      })
                    }
                    className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 font-medium"
                    placeholder="Misal: Jadwal Pengamanan Pilkada"
                  />
                </div>

                <div>
                  <label className="text-sm font-bold text-slate-700 block mb-1.5">
                    Uraian Tugas
                  </label>
                  <textarea
                    value={sheetJadwalForm.uraianTugas}
                    onChange={(e) =>
                      setSheetJadwalForm({
                        ...sheetJadwalForm,
                        uraianTugas: e.target.value,
                      })
                    }
                    className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 font-medium h-24 resize-none"
                    placeholder="Opsional: Keterangan singkat"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
                <div>
                  <label className="text-sm font-bold text-slate-700 block mb-1.5">
                    Periode Bulan
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={sheetJadwalForm.bulan}
                      onChange={(e) =>
                        setSheetJadwalForm({
                          ...sheetJadwalForm,
                          bulan: parseInt(e.target.value),
                        })
                      }
                      className="flex-1 border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 font-medium"
                    >
                      {Array.from({ length: 12 }).map((_, i) => (
                        <option key={i} value={i}>
                          {new Date(2024, i, 1).toLocaleDateString("id-ID", {
                            month: "long",
                          })}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      value={sheetJadwalForm.tahun}
                      onChange={(e) =>
                        setSheetJadwalForm({
                          ...sheetJadwalForm,
                          tahun: parseInt(e.target.value),
                        })
                      }
                      className="w-24 border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-bold text-slate-700 block mb-1.5">
                    Tipe Tugas & Nama Label
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={sheetJadwalForm.tipeTugas}
                      onChange={(e) =>
                        setSheetJadwalForm({
                          ...sheetJadwalForm,
                          tipeTugas: e.target.value,
                        })
                      }
                      className="flex-1 border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 font-medium"
                    >
                      {tipeTugasList.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.nama}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={sheetJadwalForm.namaLabel}
                      onChange={(e) =>
                        setSheetJadwalForm({
                          ...sheetJadwalForm,
                          namaLabel: e.target.value,
                        })
                      }
                      title="Karakter dalam sel spreadsheet yang menandakan jadwal aktif (misal: X)"
                      className="w-20 border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 font-medium text-center"
                      placeholder="X"
                    />
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 mb-6">
                <label className="text-sm font-bold text-slate-700 block mb-2">
                  Surat Tugas Pengantar (Opsional)
                </label>

                <select
                  value={sheetJadwalForm.stMode}
                  onChange={(e) =>
                    setSheetJadwalForm({
                      ...sheetJadwalForm,
                      stMode: e.target.value as any,
                    })
                  }
                  className="w-full border border-slate-300 rounded-xl p-3 mb-4 focus:ring-2 focus:ring-indigo-500 font-medium text-sm"
                >
                  <option value="none">Tanpa Surat Tugas</option>
                  <option value="existing">Pilih Surat Tugas Yang Ada</option>
                  <option value="upload">
                    Unggah Surat Tugas Baru (Manual)
                  </option>
                </select>

                {sheetJadwalForm.stMode === "existing" && (
                  <select
                    value={sheetJadwalForm.selectedStId}
                    onChange={(e) =>
                      setSheetJadwalForm({
                        ...sheetJadwalForm,
                        selectedStId: e.target.value,
                      })
                    }
                    className="w-full border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-medium text-sm"
                  >
                    <option value="">-- Pilih Surat Tugas --</option>
                    {suratTugasDocs
                      .filter((d) => d.isActive)
                      .map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.judul} ({st.nomor})
                        </option>
                      ))}
                  </select>
                )}

                {sheetJadwalForm.stMode === "upload" && (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                      <input
                        type="text"
                        placeholder="Nomor Surat Tugas"
                        value={sheetJadwalForm.nomorSt}
                        onChange={(e) =>
                          setSheetJadwalForm({
                            ...sheetJadwalForm,
                            nomorSt: e.target.value,
                          })
                        }
                        className="w-full border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-emerald-500 text-sm"
                      />
                      <input
                        type="date"
                        value={sheetJadwalForm.tanggalSt}
                        onChange={(e) =>
                          setSheetJadwalForm({
                            ...sheetJadwalForm,
                            tanggalSt: e.target.value,
                          })
                        }
                        className="w-full border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-emerald-500 text-sm"
                      />
                    </div>
                    <input
                      type="file"
                      accept="application/pdf,image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onloadend = () => {
                          setSheetJadwalForm({
                            ...sheetJadwalForm,
                            fileUploadStName: file.name,
                            fileUploadStData: reader.result as string,
                            fileUploadStFile: file,
                          });
                        };
                        reader.readAsDataURL(file);
                      }}
                      className="w-full border border-slate-300 rounded-lg p-2 bg-white text-sm"
                    />
                    {sheetJadwalForm.fileUploadStName && (
                      <p className="text-xs font-bold text-emerald-600 mt-2">
                        File siap: {sheetJadwalForm.fileUploadStName}
                      </p>
                    )}
                  </>
                )}
              </div>

              <div className="border border-emerald-200 rounded-xl p-4 bg-emerald-50 mt-4 space-y-4">
                <label className="text-sm font-bold text-emerald-900 block">
                  Link External (Opsional)
                </label>
                {sheetJadwalForm.externalLinks.map((link, idx) => (
                  <div key={idx} className="flex items-center gap-2 mb-2">
                    <input
                      type="text"
                      placeholder="Nama Label Link"
                      value={link.label}
                      onChange={(e) => {
                        const newLinks = [...sheetJadwalForm.externalLinks];
                        newLinks[idx].label = e.target.value;
                        setSheetJadwalForm({ ...sheetJadwalForm, externalLinks: newLinks });
                      }}
                      className="w-1/3 border border-emerald-300 rounded-xl p-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                    />
                    <input
                      type="url"
                      placeholder="URL Link"
                      value={link.url}
                      onChange={(e) => {
                        const newLinks = [...sheetJadwalForm.externalLinks];
                        newLinks[idx].url = e.target.value;
                        setSheetJadwalForm({ ...sheetJadwalForm, externalLinks: newLinks });
                      }}
                      className="flex-1 border border-emerald-300 rounded-xl p-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                    />
                    <button
                      onClick={() => {
                        const newLinks = sheetJadwalForm.externalLinks.filter((_, i) => i !== idx);
                        setSheetJadwalForm({ ...sheetJadwalForm, externalLinks: newLinks });
                      }}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-xl"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => {
                    setSheetJadwalForm({
                      ...sheetJadwalForm,
                      externalLinks: [...sheetJadwalForm.externalLinks, { label: "", url: "" }],
                    });
                  }}
                  className="text-xs font-bold text-emerald-700 bg-emerald-100 hover:bg-emerald-200 px-3 py-1.5 rounded-lg flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Tambah Link External
                </button>
              </div>

              <div>
                <label className="text-sm font-bold text-slate-700 flex items-center justify-between mb-1.5">
                  <span>Data Spreadsheet (Tabel Interaktif)</span>
                  <span className="font-normal text-xs text-slate-500">
                    Klik salah satu kotak lalu tekan{" "}
                    <kbd className="bg-slate-100 border border-slate-300 rounded px-1.5 py-0.5 font-sans font-bold">
                      Ctrl+V
                    </kbd>{" "}
                    untuk menempel data
                  </span>
                </label>

                <div className="w-full overflow-x-auto border border-slate-300 rounded-xl max-h-96">
                  <table className="w-max min-w-full text-xs font-mono border-collapse">
                    <tbody>
                      {sheetGrid.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className="p-0 border border-slate-200"
                            >
                              <input
                                type="text"
                                value={cell}
                                onChange={(e) => {
                                  const newGrid = [...sheetGrid];
                                  newGrid[rIdx][cIdx] = e.target.value;
                                  setSheetGrid(newGrid);
                                }}
                                onPaste={(e) => handleGridPaste(e, rIdx, cIdx)}
                                className={`w-full px-2 py-1.5 outline-none focus:ring-1 focus:ring-emerald-500 ${rIdx === 0 ? "bg-slate-100 font-bold" : "bg-white"} ${cIdx > 1 ? "w-10 text-center" : cIdx === 1 ? "w-40" : "w-12"}`}
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex gap-2 mt-2">
                  <button
                    onClick={() =>
                      setSheetGrid([
                        ...sheetGrid,
                        Array(sheetGrid[0].length).fill(""),
                      ])
                    }
                    className="px-3 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    + Tambah Baris
                  </button>
                  <button
                    onClick={() =>
                      setSheetGrid(
                        sheetGrid.map((row, rIdx) => [
                          ...row,
                          rIdx === 0 ? String(row.length - 1) : "",
                        ]),
                      )
                    }
                    className="px-3 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    + Tambah Kolom
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6 pt-5 border-t border-slate-100">
                <button
                  onClick={() => setViewMode("Daftar Jadwal")}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  onClick={() => {
                    if (!sheetJadwalForm.judul.trim())
                      return showNotification(
                        "Judul jadwal wajib diisi.",
                        "error",
                      );

                    const rows = sheetGrid;
                    if (rows.length < 2)
                      return showNotification(
                        "Format tidak valid. Harus ada baris header dan data.",
                        "error",
                      );

                    const headers = rows[0].map((h) => h.trim());
                    const dateColumns: { index: number; dateStr: string }[] =
                      [];
                    headers.forEach((h, i) => {
                      if (i > 1) {
                        // pastikan melewati kolom No dan Nama
                        const match = h.match(/\d+/);
                        if (match) {
                          const d = parseInt(match[0]);
                          if (!isNaN(d) && d >= 1 && d <= 31) {
                            const dateStr = `${sheetJadwalForm.tahun}-${String(sheetJadwalForm.bulan + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                            dateColumns.push({ index: i, dateStr });
                          }
                        }
                      }
                    });

                    if (dateColumns.length === 0)
                      return showNotification(
                        "Gagal mendeteksi kolom tanggal (1-31) di baris pertama.",
                        "error",
                      );

                    const parsedData = [];
                    let rowErrors = 0;
                    let matchedNames = 0;
                    let matchedAssignments = 0;

                    for (let r = 1; r < rows.length; r++) {
                      const cols = rows[r];
                      if (cols.length < 2) continue;

                      const nama = (cols[1] || "").trim();
                      const no = (cols[0] || "").trim();
                      if (!nama) continue;

                      const checkSimilarity = (str1: string, str2: string) => {
                        const s1 = str1
                          .toLowerCase()
                          .replace(/[^a-z0-9\s]/g, "")
                          .trim();
                        const s2 = str2
                          .toLowerCase()
                          .replace(/[^a-z0-9\s]/g, "")
                          .trim();
                        if (s1 === s2) return 1.0;

                        const w1 = s1.split(/\s+/);
                        const w2 = s2.split(/\s+/);
                        let wordMatches = 0;
                        for (const w of w1) {
                          if (
                            w2.some(
                              (w2Word) =>
                                w === w2Word ||
                                (w.length >= 3 && w2Word.includes(w)) ||
                                (w2Word.length >= 3 && w.includes(w2Word)),
                            )
                          ) {
                            wordMatches++;
                          }
                        }
                        const wordScore =
                          wordMatches / Math.max(w1.length, w2.length);

                        const c1 = s1.replace(/\s+/g, "");
                        const c2 = s2.replace(/\s+/g, "");
                        let charScore = 0;
                        if (c1.includes(c2) || c2.includes(c1)) {
                          const lenRatio =
                            Math.min(c1.length, c2.length) /
                            Math.max(c1.length, c2.length);
                          charScore = 0.7 + 0.3 * lenRatio;
                        } else {
                          const getLevenshteinDistance = (
                            a: string,
                            b: string,
                          ) => {
                            const matrix: number[][] = [];
                            for (let i = 0; i <= b.length; i++) matrix[i] = [i];
                            for (let j = 0; j <= a.length; j++)
                              matrix[0][j] = j;
                            for (let i = 1; i <= b.length; i++) {
                              for (let j = 1; j <= a.length; j++) {
                                if (b.charAt(i - 1) === a.charAt(j - 1)) {
                                  matrix[i][j] = matrix[i - 1][j - 1];
                                } else {
                                  matrix[i][j] = Math.min(
                                    matrix[i - 1][j - 1] + 1,
                                    matrix[i][j - 1] + 1,
                                    matrix[i - 1][j] + 1,
                                  );
                                }
                              }
                            }
                            return matrix[b.length][a.length];
                          };
                          const dist = getLevenshteinDistance(c1, c2);
                          charScore =
                            (Math.max(c1.length, c2.length) - dist) /
                            Math.max(c1.length, c2.length);
                        }
                        return Math.max(wordScore * 0.95, charScore);
                      };

                      const scoredUsers = activeUsers
                        .map((u) => ({
                          user: u,
                          score: checkSimilarity(u.namaLengkap, nama),
                        }))
                        .filter((su) => su.score >= 0.7)
                        .sort((a, b) => b.score - a.score);

                      let matches = scoredUsers.map((su) => su.user);
                      let exactMatch = scoredUsers.find(
                        (su) => su.score >= 0.95,
                      )?.user;
                      let defaultMatch = exactMatch
                        ? exactMatch.id
                        : matches.length > 0
                          ? matches[0].id
                          : "";
                      if (defaultMatch) matchedNames++;

                      const assigns: string[] = [];
                      const labelCompare = sheetJadwalForm.namaLabel
                        .trim()
                        .toLowerCase();
                      dateColumns.forEach((dc) => {
                        const cellVal = (cols[dc.index] || "")
                          .trim()
                          .toLowerCase();
                        if (
                          cellVal === labelCompare ||
                          (labelCompare === "x" && cellVal === "x") ||
                          (cellVal !== "" && labelCompare === "")
                        )
                          assigns.push(dc.dateStr);
                      });

                      if (assigns.length > 0) {
                        matchedAssignments += assigns.length;
                        parsedData.push({
                          nama,
                          no,
                          matches: matches.map((m) => m.id),
                          assignments: assigns,
                          selectedMatch: defaultMatch,
                        });
                      } else {
                        rowErrors++;
                      }
                    }

                    if (parsedData.length === 0) {
                      if (rowErrors > 0 && matchedNames === 0) {
                        return showNotification(
                          `Gagal memproses: Terdapat ${rowErrors} baris dengan nama yang tidak ditemukan di sistem, dan tidak ada tanda jadwal ("${sheetJadwalForm.namaLabel}") yang valid.`,
                          "error",
                        );
                      } else if (rowErrors > 0) {
                        return showNotification(
                          `Gagal memproses: Tidak ada tanda jadwal ("${sheetJadwalForm.namaLabel}") yang ditemukan pada kolom tanggal untuk nama-nama yang ada.`,
                          "error",
                        );
                      }
                      return showNotification(
                        "Tidak ada baris data jadwal yang valid untuk diproses.",
                        "error",
                      );
                    }
                    setSheetJadwalForm({
                      ...sheetJadwalForm,
                      parsedData,
                      previewMode: true,
                    });
                  }}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 flex items-center gap-2"
                >
                  Proses Pencocokan
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-6">
                <h3 className="font-bold text-emerald-800 mb-2">
                  Pratinjau & Pencocokan Pegawai
                </h3>
                <p className="text-sm text-emerald-700">
                  Pastikan nama dari sheet cocok dengan data pegawai di sistem.
                  Jika tidak cocok, pilih manual di dropdown.
                </p>
              </div>

              <div className="max-h-96 overflow-y-auto border border-slate-200 rounded-xl mb-6">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 sticky top-0">
                    <tr>
                      <th className="p-3 border-b font-bold text-slate-700">
                        Nama (Sheet)
                      </th>
                      <th className="p-3 border-b font-bold text-slate-700">
                        Cocokkan ke Pegawai
                      </th>
                      <th className="p-3 border-b font-bold text-slate-700">
                        Jumlah Jadwal
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sheetJadwalForm.parsedData.map((row, idx) => (
                      <tr key={idx} className="border-b last:border-b-0">
                        <td className="p-3 text-slate-600">
                          {row.no && `${row.no}. `}
                          {row.nama}
                        </td>
                        <td className="p-3">
                          <select
                            value={row.selectedMatch}
                            onChange={(e) => {
                              const nd = [...sheetJadwalForm.parsedData];
                              nd[idx].selectedMatch = e.target.value;
                              setSheetJadwalForm({
                                ...sheetJadwalForm,
                                parsedData: nd,
                              });
                            }}
                            className={`w-full p-2 border rounded-lg ${!row.selectedMatch ? "border-red-300 bg-red-50 text-red-700 font-bold" : "border-slate-300"}`}
                          >
                            <option value="">
                              -- Abaikan (Tidak Dicocokkan) --
                            </option>
                            {activeUsers.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.namaLengkap}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-3 text-slate-600 font-mono font-bold">
                          {row.assignments.length} hari
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-3 mt-6 pt-5 border-t border-slate-100">
                <button
                  onClick={() =>
                    setSheetJadwalForm({
                      ...sheetJadwalForm,
                      previewMode: false,
                    })
                  }
                  className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Kembali
                </button>
                <button
                  onClick={async () => {
                    let assignedStId: string | undefined = undefined;

                    if (sheetJadwalForm.stMode === "existing") {
                      if (!sheetJadwalForm.selectedStId) {
                        showNotification(
                          "Harap pilih surat tugas yang sudah ada.",
                          "error",
                        );
                        return;
                      }
                      assignedStId = sheetJadwalForm.selectedStId;
                    } else if (sheetJadwalForm.stMode === "upload") {
                      let finalFileData = sheetJadwalForm.fileUploadStData;

                      if (
                        !sheetJadwalForm.nomorSt ||
                        (!sheetJadwalForm.fileUploadStData &&
                          !sheetJadwalForm.fileUploadStFile)
                      ) {
                        showNotification(
                          "Harap lengkapi nomor ST dan unggah filenya.",
                          "error",
                        );
                        return;
                      }
                      if (sheetJadwalForm.fileUploadStFile) {
                        setIsUploadingSt(true);
                        setStUploadProgress(0);
                        try {
                          const uploadRes = await uploadFileToCloud(
                            sheetJadwalForm.fileUploadStName,
                            sheetJadwalForm.fileUploadStFile,
                            (progress) => setStUploadProgress(progress),
                          );
                          finalFileData =
                            uploadRes.directUrl || uploadRes.webViewLink;
                        } catch (err: any) {
                          showNotification(
                            "Gagal mengunggah dokumen ST.",
                            "error",
                          );
                          setIsUploadingSt(false);
                          return;
                        }
                      }

                      assignedStId = "st_" + Date.now();
                      const newStDoc: import("../types").SuratTugasDocument = {
                        id: assignedStId,
                        judul: sheetJadwalForm.judul.trim(),
                        nomor: sheetJadwalForm.nomorSt,
                        tanggal: sheetJadwalForm.tanggalSt,
                        fileName: sheetJadwalForm.fileUploadStName,
                        fileData: finalFileData,
                        jadwalIds: [],
                        createdAt: Date.now(),
                        isActive: true,
                      };
                      const ds = [...suratTugasDocs, newStDoc];
                      setSuratTugasDocs(ds);
                      saveSuratTugasDocuments(ds);
                      try {
                        setDoc(
                          doc(db, "surat_tugas_documents", newStDoc.id),
                          newStDoc,
                        ).catch(() => null);
                      } catch (e) {}
                    }

                    const newId = "jdw_" + Date.now();
                    const newDoc: import("../types").JadwalDocument = {
                      id: newId,
                      judul: sheetJadwalForm.judul.trim(),
                      uraianTugas: sheetJadwalForm.uraianTugas.trim(),
                      bulan: sheetJadwalForm.bulan,
                      tahun: sheetJadwalForm.tahun,
                      createdAt: Date.now(),
                      suratTugasId: assignedStId,
                      externalLinks: sheetJadwalForm.externalLinks.filter(l => l.label.trim() && l.url.trim()),
                    };

                    const newDocs = [...jadwalDocs, newDoc];
                    setJadwalDocs(newDocs);
                    saveJadwalDocuments(newDocs);

                    if (assignedStId) {
                      const ds2 = suratTugasDocs.map((s) =>
                        s.id === assignedStId
                          ? { ...s, jadwalIds: [...(s.jadwalIds || []), newId] }
                          : s,
                      );
                      setSuratTugasDocs(ds2);
                      saveSuratTugasDocuments(ds2);
                      try {
                        const updDoc = ds2.find((d) => d.id === assignedStId);
                        if (updDoc)
                          setDoc(
                            doc(db, "surat_tugas_documents", assignedStId),
                            updDoc,
                          ).catch(() => null);
                      } catch (e) {}
                    }
                    try {
                      setDoc(doc(db, "jadwal_documents", newId), newDoc).catch(
                        () => null,
                      );
                    } catch (e) {}

                    const newlyAssigned: import("../types").JadwalAssignment[] =
                      [];
                    sheetJadwalForm.parsedData.forEach((row) => {
                      if (row.selectedMatch) {
                        row.assignments.forEach((dateStr) => {
                          newlyAssigned.push({
                            id: `${row.selectedMatch}_${dateStr}_${newId}`,
                            userId: row.selectedMatch as string,
                            jadwalId: newId,
                            date: dateStr,
                            tipe: sheetJadwalForm.tipeTugas,
                            isReminderEnabled: true,
                            isActive: true,
                          });
                        });
                      }
                    });

                    const finalAssigns = [...assignments, ...newlyAssigned];
                    setAssignments(finalAssigns);
                    await saveJadwalAssignments(finalAssigns);

                    showNotification(
                      `Berhasil memproses jadwal untuk ${newlyAssigned.length} titik tugas.`,
                      "success",
                    );

                    setSheetJadwalForm({
                      judul: "",
                      uraianTugas: "",
                      bulan: new Date().getMonth(),
                      tahun: new Date().getFullYear(),
                      nomorSt: "",
                      tanggalSt: "",
                      namaLabel: "X",
                      tipeTugas: "Piket",
                      seragam: "",
                      sheetData: "",
                      fileUploadStName: "",
                      fileUploadStData: "",
                      fileUploadStFile: null,
                      previewMode: false,
                      parsedData: [],
                      externalLinks: [],
                      stMode: "none",
                      selectedStId: "",
                    });
                    setIsUploadingSt(false);
                    setActiveDocId(newId);
                    setJudulJadwal(newDoc.judul);
                    setUraianJadwal(newDoc.uraianTugas || "");
                    setExternalLinksJadwal(newDoc.externalLinks || []);
                    setCurrentDate(new Date(newDoc.tahun, newDoc.bulan, 1));
                    setViewMode("Penyuntingan Jadwal");
                  }}
                  disabled={isUploadingSt}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-emerald-600 disabled:bg-slate-400 hover:bg-emerald-700 flex items-center gap-2 shadow-sm"
                >
                  {isUploadingSt ? (
                    `Menyimpan (${Math.round(stUploadProgress)}%)...`
                  ) : (
                    <>
                      <Check className="w-4 h-4" /> Simpan Jadwal
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      ) : viewMode === "Status Pengingat" ? (
        <div className="space-y-6">
          {/* Header Card */}
          <div className="bg-gradient-to-r from-indigo-700 to-indigo-900 text-white p-6 md:p-8 rounded-2xl shadow-md border border-indigo-950 relative overflow-hidden">
            <div className="absolute right-0 bottom-0 opacity-10 leading-none select-none translate-y-1/4 translate-x-1/4">
              <Clock className="w-64 h-64" />
            </div>
            <div className="relative z-10">
              <span className="bg-white/20 text-white/95 px-3 py-1 rounded-full text-xs font-semibold tracking-wider uppercase backdrop-blur-xs">
                Monitoring Sistem
              </span>
              <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight mt-3">
                Status Pengingat & Histori WhatsApp
              </h2>
              <p className="text-indigo-100 font-medium text-sm md:text-base mt-2 max-w-2xl">
                Pantau antrean pengingat tugas harian yang dijadwalkan dan lacak
                status laporan pengiriman pesan WhatsApp secara real-time ke
                semua pegawai KPU Kabupaten Wonogiri.
              </p>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mt-6 pt-4 border-t border-white/10 text-xs md:text-sm text-indigo-100">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-2.5 h-2.5 rounded-full ${reminderConfig.enabled ? "bg-emerald-400 animate-pulse" : "bg-red-400"}`}
                  />
                  <span>
                    Sistem Pengingat Mandiri:{" "}
                    <strong>
                      {reminderConfig.enabled ? "Aktif" : "Nonaktif"}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-300" />
                  <span>
                    Waktu Pengiriman:{" "}
                    <strong>{reminderConfig.sendTime || "08:00"} WIB</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-indigo-300" />
                  <span>
                    Sela Pengingat:{" "}
                    <strong>
                      {reminderConfig.daysBefore !== undefined
                        ? reminderConfig.daysBefore
                        : 1}{" "}
                      hari sebelum tugas
                    </strong>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Panel 1: Antrean Pengingat Mendatang */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col">
              <div className="flex items-center justify-between mb-5 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
                    <Clock className="w-5 h-5 text-indigo-600" />
                    Antrean Pengingat Mendatang
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Dihitung otomatis berdasarkan jadwal aktif & konfigurasi
                    waktu.
                  </p>
                </div>
                <span className="bg-indigo-50 text-indigo-700 font-bold text-xs px-2.5 py-1 rounded-lg">
                  {(() => {
                    // count upcoming
                    const now = new Date();
                    // WIB formatter
                    const formatterTime = new Intl.DateTimeFormat("en-US", {
                      timeZone: "Asia/Jakarta",
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    });
                    const timeParts = formatterTime.formatToParts(now);
                    const hPart =
                      timeParts.find((p) => p.type === "hour")?.value || "00";
                    const mPart =
                      timeParts.find((p) => p.type === "minute")?.value || "00";
                    const wibHours = hPart === "24" ? "00" : hPart;
                    const wibMinutes = mPart;
                    const wibTimeStr = `${wibHours}:${wibMinutes}`;

                    const formatterDate = new Intl.DateTimeFormat("en-US", {
                      timeZone: "Asia/Jakarta",
                      year: "numeric",
                      month: "2-digit",
                      day: "2-digit",
                    });
                    const dateParts = formatterDate.formatToParts(now);
                    const yStr = dateParts.find(
                      (p) => p.type === "year",
                    )?.value;
                    const mStr = dateParts.find(
                      (p) => p.type === "month",
                    )?.value;
                    const dStr = dateParts.find((p) => p.type === "day")?.value;
                    const todayStr = `${yStr}-${mStr}-${dStr}`;
                    const todayWib = new Date(
                      Number(yStr),
                      Number(mStr) - 1,
                      Number(dStr),
                    );

                    const daysOffset =
                      reminderConfig.daysBefore !== undefined
                        ? Number(reminderConfig.daysBefore)
                        : 1;
                    const sendTime = reminderConfig.sendTime || "08:00";

                    const validJadwalIds = new Set(jadwalDocs.map((d) => d.id));
                    const validAssignments = assignments.filter(
                      (a) => a.jadwalId && validJadwalIds.has(a.jadwalId),
                    );

                    const relevantAssignments = activeDocId
                      ? validAssignments.filter(
                          (a) =>
                            a.jadwalId === activeDocId && a.tipe !== "Libur",
                        )
                      : validAssignments.filter((a) => a.tipe !== "Libur");

                    const count = relevantAssignments.filter((a) => {
                      if (a.isActive === false) return false;
                      const isUserSettingEnabled =
                        reminderConfig.userSettings &&
                        reminderConfig.userSettings[a.userId];
                      if (
                        isUserSettingEnabled !== undefined &&
                        !isUserSettingEnabled
                      )
                        return false;

                      const u = users.find((user) => user.id === a.userId);
                      if (!u) return false;

                      const parts = a.date.split("-");
                      if (parts.length !== 3) return false;
                      const taskDate = new Date(
                        Number(parts[0]),
                        Number(parts[1]) - 1,
                        Number(parts[2]),
                      );

                      const sendDate = new Date(taskDate);
                      sendDate.setDate(taskDate.getDate() - daysOffset);

                      const sy = sendDate.getFullYear();
                      const sm = (sendDate.getMonth() + 1)
                        .toString()
                        .padStart(2, "0");
                      const sd = sendDate.getDate().toString().padStart(2, "0");
                      const sendDateStr = `${sy}-${sm}-${sd}`;

                      const isPast = sendDate.getTime() < todayWib.getTime();
                      const isToday = sendDateStr === todayStr;
                      const isTodayPassed = isToday && wibTimeStr >= sendTime;

                      return !isPast && !isTodayPassed;
                    }).length;

                    return `${count} Pengingat Aktif`;
                  })()}
                </span>
              </div>

              {(() => {
                const now = new Date();
                const formatterTime = new Intl.DateTimeFormat("en-US", {
                  timeZone: "Asia/Jakarta",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                });
                const timeParts = formatterTime.formatToParts(now);
                const hPart =
                  timeParts.find((p) => p.type === "hour")?.value || "00";
                const mPart =
                  timeParts.find((p) => p.type === "minute")?.value || "00";
                const wibHours = hPart === "24" ? "00" : hPart;
                const wibMinutes = mPart;
                const wibTimeStr = `${wibHours}:${wibMinutes}`;

                const formatterDate = new Intl.DateTimeFormat("en-US", {
                  timeZone: "Asia/Jakarta",
                  year: "numeric",
                  month: "2-digit",
                  day: "2-digit",
                });
                const dateParts = formatterDate.formatToParts(now);
                const yStr = dateParts.find((p) => p.type === "year")?.value;
                const mStr = dateParts.find((p) => p.type === "month")?.value;
                const dStr = dateParts.find((p) => p.type === "day")?.value;
                const todayStr = `${yStr}-${mStr}-${dStr}`;
                const todayWib = new Date(
                  Number(yStr),
                  Number(mStr) - 1,
                  Number(dStr),
                );

                const daysOffset =
                  reminderConfig.daysBefore !== undefined
                    ? Number(reminderConfig.daysBefore)
                    : 1;
                const sendTime = reminderConfig.sendTime || "08:00";

                const validJadwalIds = new Set(jadwalDocs.map((d) => d.id));
                const validAssignments = assignments.filter(
                  (a) => a.jadwalId && validJadwalIds.has(a.jadwalId),
                );

                const relevantAssignments = activeDocId
                  ? validAssignments.filter(
                      (a) => a.jadwalId === activeDocId && a.tipe !== "Libur",
                    )
                  : validAssignments.filter((a) => a.tipe !== "Libur");

                const upcomingList: any[] = [];

                relevantAssignments.forEach((a) => {
                  if (a.isActive === false) return;
                  const isUserSettingEnabled =
                    reminderConfig.userSettings &&
                    reminderConfig.userSettings[a.userId];
                  if (
                    isUserSettingEnabled !== undefined &&
                    !isUserSettingEnabled
                  )
                    return;

                  const u = users.find((user) => user.id === a.userId);
                  if (!u) return;

                  const parts = a.date.split("-");
                  if (parts.length !== 3) return;
                  const taskDate = new Date(
                    Number(parts[0]),
                    Number(parts[1]) - 1,
                    Number(parts[2]),
                  );

                  const sendDate = new Date(taskDate);
                  sendDate.setDate(taskDate.getDate() - daysOffset);

                  const sy = sendDate.getFullYear();
                  const sm = (sendDate.getMonth() + 1)
                    .toString()
                    .padStart(2, "0");
                  const sd = sendDate.getDate().toString().padStart(2, "0");
                  const sendDateStr = `${sy}-${sm}-${sd}`;

                  const isPast = sendDate.getTime() < todayWib.getTime();
                  const isToday = sendDateStr === todayStr;
                  const isTodayPassed = isToday && wibTimeStr >= sendTime;

                  if (isPast || isTodayPassed) return;

                  let statusText = "Menunggu Jadwal";
                  if (isToday) {
                    statusText = "Akan dikirim Hari Ini";
                  } else {
                    const diffMs = sendDate.getTime() - todayWib.getTime();
                    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
                    statusText = `Sisa ${diffDays} hari lagi`;
                  }

                  const tipeData = tipeTugasList.find((t) => t.id === a.tipe);

                  upcomingList.push({
                    userId: a.userId,
                    namaPegawai: u.namaLengkap,
                    nomorPhone: u.nomorPhone || "-",
                    tipeTugas: tipeData?.nama || a.tipe,
                    tanggalTugas: a.date,
                    tanggalKirim: sendDateStr,
                    waktuKirim: `${sendTime} WIB`,
                    statusText,
                  });
                });

                const sortedUpcoming = upcomingList.sort((x, y) =>
                  x.tanggalKirim.localeCompare(y.tanggalKirim),
                );

                if (!reminderConfig.enabled) {
                  return (
                    <div className="flex-1 flex flex-col items-center justify-center py-12 text-center text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                      <Clock className="w-10 h-10 text-slate-300 mb-2" />
                      <p className="font-bold text-slate-700">
                        Layanan Otomatis Nonaktif
                      </p>
                      <p className="text-xs text-slate-400 mt-1 max-w-sm">
                        Daftar antrean tidak dimunculkan karena sistem pengingat
                        dalam status dinonaktifkan.
                      </p>
                    </div>
                  );
                }

                if (sortedUpcoming.length === 0) {
                  return (
                    <div className="flex-1 flex flex-col items-center justify-center py-12 text-center text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                      <Check className="w-10 h-10 text-emerald-500 bg-emerald-50 p-2 rounded-full mb-2" />
                      <p className="font-bold text-slate-700">
                        Tidak Ada Antrean Aktif
                      </p>
                      <p className="text-xs text-slate-400 mt-1 max-w-sm">
                        Semua jadwal pengingat masa lalu telah terkirim, atau
                        tidak ada tugas masa depan yang terkonfigurasi.
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="flex-1 overflow-y-auto max-h-[480px] pr-1 space-y-3">
                    {sortedUpcoming.map((item, index) => (
                      <div
                        key={index}
                        className="p-4 border border-slate-100 rounded-xl hover:border-slate-300 hover:bg-slate-50/50 transition-all flex justify-between items-center bg-white shadow-xs"
                      >
                        <div className="space-y-1.5 flex-1 min-w-0 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800 truncate text-sm">
                              {item.namaPegawai}
                            </span>
                            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-mono font-medium">
                              {item.nomorPhone}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-500 text-xs text-nowrap">
                            <span className="bg-indigo-50/60 text-indigo-700 px-1.5 py-0.5 rounded font-bold text-[10px]">
                              {item.tipeTugas}
                            </span>
                            <span>
                              Tugas:{" "}
                              <strong>
                                {new Date(item.tanggalTugas).toLocaleDateString(
                                  "id-ID",
                                  { day: "numeric", month: "short" },
                                )}
                              </strong>
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-xs font-bold text-slate-800">
                            {new Date(item.tanggalKirim).toLocaleDateString(
                              "id-ID",
                              { day: "numeric", month: "short" },
                            )}
                          </p>
                          <p className="text-[10px] text-indigo-600 font-bold mt-0.5">
                            {item.waktuKirim}
                          </p>
                          <span
                            className={`inline-block text-[9px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 mt-1.5 rounded-sm ${
                              item.statusText.includes("Hari Ini")
                                ? "bg-amber-100 text-amber-800 animate-pulse"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {item.statusText}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            {/* Panel 2: Histori Pengiriman Pesan */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col">
              <div className="flex items-center justify-between mb-5 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
                    <History className="w-5 h-5 text-indigo-600" />
                    Histori Pengiriman Pesan
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Laporan instan transmisi pesan otomatis dari gateway server.
                  </p>
                </div>

                <button
                  onClick={fetchWaLogs}
                  disabled={loadingLogs}
                  className="p-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 hover:text-slate-900 transition-colors shrink-0 flex items-center gap-1.5"
                  title="Segarkan Histori Log"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${loadingLogs ? "animate-spin text-indigo-600" : ""}`}
                  />
                  <span className="text-[11px] font-bold pr-1">Segarkan</span>
                </button>
              </div>

              {loadingLogs ? (
                <div className="flex-1 flex flex-col items-center justify-center py-20">
                  <RefreshCw className="w-8 h-8 animate-spin text-indigo-600 mb-2" />
                  <p className="text-xs font-bold text-slate-500">
                    Membaca histori log pengiriman server...
                  </p>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto max-h-[480px] pr-1 space-y-3">
                  {waLogs.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-12 text-center text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                      <History className="w-10 h-10 text-slate-300 mb-2" />
                      <p className="font-bold text-slate-700">
                        Belum Ada Histori Pengiriman
                      </p>
                      <p className="text-xs text-slate-400 mt-1 max-w-sm">
                        Aktivitas transmisi pesan otomatis atau manual belum
                        terekam di log server.
                      </p>
                    </div>
                  ) : (
                    waLogs.map((log: any, index: number) => {
                      const isSuccess =
                        log.status?.toUpperCase().includes("SUCCESS") ||
                        log.status?.toUpperCase().includes("TERKIRIM");
                      const matchedName = getUserNameFromPhone(log.recipient);
                      const displayTime = log.timestamp
                        ? new Date(log.timestamp).toLocaleString("id-ID", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "-";

                      return (
                        <div
                          key={log.id || index}
                          className="p-4 border border-slate-100 rounded-xl hover:border-slate-300 bg-white transition-all shadow-2xs"
                        >
                          <div className="flex justify-between items-start mb-2">
                            <div className="min-w-0 pr-3">
                              <p className="font-bold text-sm text-slate-800 truncate">
                                {matchedName || "Penerima Mandiri / Luar"}
                              </p>
                              <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                                Tlp: {log.recipient || "-"}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  isSuccess
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                                    : "bg-red-50 text-red-700 border border-red-100"
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${isSuccess ? "bg-emerald-500" : "bg-red-500"}`}
                                />
                                {isSuccess
                                  ? "Berhasil (Tugas Selesai)"
                                  : "Gagal"}
                              </span>
                              <p className="text-[9px] text-slate-400 mt-1 font-medium">
                                {displayTime}
                              </p>
                            </div>
                          </div>

                          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 mt-2">
                            <p className="text-xs text-slate-600 leading-relaxed font-medium whitespace-pre-wrap">
                              {log.content}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : viewMode === "Seragam Default" ? (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm w-full mt-6">
          <div className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Settings className="w-6 h-6 text-indigo-600" />
                Pengaturan Seragam Default
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Konfigurasi ini akan menjadi standar (default) seragam yang
                otomatis digunakan pada setiap jadwal baru saat dicetak atau
                dikirim pesannya, kecuali jadwal tersebut memiliki aturan
                seragam sendiri.
              </p>
            </div>

            {!isEditingSeragamDefault ? (
              <button
                onClick={() => {
                  setTempSeragamRules(reminderConfig.seragamRules);
                  setIsEditingSeragamDefault(true);
                }}
                className="shrink-0 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-indigo-700 transition-colors"
              >
                Edit Pengaturan
              </button>
            ) : (
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => {
                    setIsEditingSeragamDefault(false);
                    setHasUnsavedSeragam(false);
                  }}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-bold hover:bg-slate-200 transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={() => {
                    saveReminderConfig({
                      ...reminderConfig,
                      seragamRules: tempSeragamRules,
                    });
                    setIsEditingSeragamDefault(false);
                    setHasUnsavedSeragam(false);
                    showNotification(
                      "Pengaturan seragam default berhasil disimpan",
                      "success",
                    );
                  }}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-emerald-700 transition-colors"
                >
                  <Save className="w-4 h-4" /> Simpan
                </button>
              </div>
            )}
          </div>
          <SeragamEditor
            isGlobal={true}
            readonly={!isEditingSeragamDefault}
            value={
              isEditingSeragamDefault
                ? tempSeragamRules
                : reminderConfig.seragamRules
            }
            onChange={(val) => {
              if (isEditingSeragamDefault) {
                setTempSeragamRules(val);
                setHasUnsavedSeragam(true);
              }
            }}
          />
        </div>
      ) : (
        <>
          {/* Judul & Uraian Form */}
          <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-200 shadow-sm mb-4">
            <div className="flex items-start gap-4">
              <div className="bg-indigo-100 p-3 rounded-2xl shrink-0 mt-1">
                <CalendarIcon className="w-6 h-6 text-indigo-600" />
              </div>
              <div className="flex flex-col w-full gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">
                    Judul Jadwal
                  </label>
                  <input
                    type="text"
                    value={judulJadwal}
                    onChange={(e) => {
                      setJudulJadwal(e.target.value);
                    }}
                    placeholder="Masukkan Judul Jadwal..."
                    className="w-full text-lg font-bold text-slate-900 border border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 rounded-xl py-2.5 px-4 transition-all outline-none bg-slate-50 hover:bg-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">
                    Uraian Tugas Pokok
                  </label>
                  <textarea
                    value={uraianJadwal}
                    onChange={(e) => setUraianJadwal(e.target.value)}
                    placeholder="Masukkan Uraian Tugas Pokok Jadwal Ini..."
                    className="w-full text-sm font-medium text-slate-700 border border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 rounded-xl py-2.5 px-4 transition-all outline-none bg-slate-50 hover:bg-white h-20 resize-none"
                  />
                </div>
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 block">
                    Link External (Opsional)
                  </label>
                  {externalLinksJadwal.map((link, idx) => (
                    <div key={idx} className="flex items-center gap-2 mb-2">
                      <input
                        type="text"
                        placeholder="Nama Label Link"
                        value={link.label}
                        onChange={(e) => {
                          const newLinks = [...externalLinksJadwal];
                          newLinks[idx].label = e.target.value;
                          setExternalLinksJadwal(newLinks);
                        }}
                        className="w-1/3 border border-slate-300 rounded-xl p-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      />
                      <input
                        type="url"
                        placeholder="URL Link"
                        value={link.url}
                        onChange={(e) => {
                          const newLinks = [...externalLinksJadwal];
                          newLinks[idx].url = e.target.value;
                          setExternalLinksJadwal(newLinks);
                        }}
                        className="flex-1 border border-slate-300 rounded-xl p-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      />
                      <button
                        onClick={() => {
                          const newLinks = externalLinksJadwal.filter((_, i) => i !== idx);
                          setExternalLinksJadwal(newLinks);
                        }}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-xl"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => {
                      setExternalLinksJadwal([
                        ...externalLinksJadwal,
                        { label: "", url: "" },
                      ]);
                    }}
                    className="text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg flex items-center gap-1 mt-2"
                  >
                    <Plus className="w-4 h-4" /> Tambah Link External
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm mb-6">
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
              <button
                onClick={() =>
                  setShowLocalSeragamEditor(!showLocalSeragamEditor)
                }
                className={`flex-1 p-2.5 rounded-xl transition-colors flex items-center justify-center gap-2 font-bold text-xs ${showLocalSeragamEditor ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
              >
                <Settings className="w-4 h-4" /> Seragam Khusus
              </button>
              <button
                onClick={() => setShowConfig(!showConfig)}
                className="flex-1 p-2.5 bg-slate-100 text-slate-600 hover:bg-slate-200 rounded-xl transition-colors flex items-center justify-center gap-2 font-bold text-xs"
              >
                <Settings className="w-4 h-4" /> Pengaturan Data
              </button>
              <button
                onClick={() => {
                  const doc = jadwalDocs.find((d) => d.id === activeDocId);
                  setEditStForm({
                    stMode: doc?.suratTugasId ? "existing" : "none",
                    selectedStId: doc?.suratTugasId || "",
                    nomorSt: "",
                    tanggalSt: "",
                    fileUploadStName: "",
                    fileUploadStData: "",
                    fileUploadStFile: null,
                  });
                  setShowSuratTugasConfig(!showSuratTugasConfig);
                }}
                className={`flex-1 p-2.5 rounded-xl transition-colors flex items-center justify-center gap-2 font-bold text-xs ${showSuratTugasConfig ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
              >
                <FileText className="w-4 h-4" /> Kelola ST
              </button>
            </div>
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
              <button
                onClick={() => handleBroadcastReminders()}
                className="flex-1 py-2.5 px-4 bg-green-500 hover:bg-green-600 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 shadow-sm"
              >
                <Send className="w-4 h-4" /> Broadcast
              </button>
              <button
                onClick={async () => {
                  // Reload to discard local changes
                  const savedAssignments = await loadJadwalAssignments();
                  setAssignments(savedAssignments);
                  setActiveDocId(null);
                  handleViewModeChange("Daftar Jadwal");
                }}
                className="flex-1 md:flex-none py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-colors flex items-center justify-center shadow-sm"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  if (activeDocId) {
                    const updatedDoc = jadwalDocs.find(
                      (d) => d.id === activeDocId,
                    );
                    const newDocs = jadwalDocs.map((d) =>
                      d.id === activeDocId
                        ? {
                            ...d,
                            judul: judulJadwal,
                            uraianTugas: uraianJadwal,
                            externalLinks: externalLinksJadwal.filter(l => l.label.trim() && l.url.trim()),
                          }
                        : d,
                    );
                    setJadwalDocs(newDocs);
                    saveJadwalDocuments(newDocs).catch(console.error);
                    if (updatedDoc) {
                      const finalDoc = {
                        ...updatedDoc,
                        judul: judulJadwal,
                        uraianTugas: uraianJadwal,
                        externalLinks: externalLinksJadwal.filter(l => l.label.trim() && l.url.trim()),
                      };
                      try {
                        setDoc(
                          doc(db, "jadwal_documents", activeDocId),
                          finalDoc,
                        ).catch(() => null);
                      } catch (e) {}
                    }
                  }
                  const capturedAssignments = [...assignments];
                  saveJadwalAssignments(capturedAssignments)
                    .then(() => {
                      showNotification(
                        "Jadwal dan judul berhasil disimpan.",
                        "success",
                      );
                      setActiveDocId(null);
                      handleViewModeChange("Daftar Jadwal");
                    })
                    .catch(() =>
                      showNotification(
                        "Gagal menyimpan jadwal tugas.",
                        "error",
                      ),
                    );
                }}
                className="flex-1 md:flex-none py-2.5 px-6 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 shadow-sm"
              >
                <Save className="w-4 h-4" /> Simpan & Tutup
              </button>
            </div>
          </div>

          <div className="flex bg-slate-100 p-1 rounded-xl w-max border border-slate-200 shadow-inner">
            <button
              onClick={() => {
                setKategoriTab("Pegawai");
                setSelectedDivisi("Semua");
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${kategoriTab === "Pegawai" ? "bg-white text-indigo-700 shadow-sm border border-slate-200" : "text-slate-600 hover:text-slate-900"}`}
            >
              Pegawai KPU
            </button>
            <button
              onClick={() => {
                setKategoriTab("Pendukung");
                setSelectedDivisi("Semua");
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${kategoriTab === "Pendukung" ? "bg-white text-indigo-700 shadow-sm border border-slate-200" : "text-slate-600 hover:text-slate-900"}`}
            >
              Pegawai Pendukung
            </button>
          </div>

          {showConfig && renderConfig()}
          {showSuratTugasConfig && renderSuratTugasConfig()}
          {showLocalSeragamEditor && activeDocId && (
            <div className="mb-6">
              <SeragamEditor
                isGlobal={false}
                value={
                  jadwalDocs.find((d) => d.id === activeDocId)
                    ?.seragamRules || { mode: "default" }
                }
                onChange={(val) => {
                  const newDocs = jadwalDocs.map((d) =>
                    d.id === activeDocId ? { ...d, seragamRules: val } : d,
                  );
                  setJadwalDocs(newDocs);
                }}
              />
            </div>
          )}

          {/* Control Panel */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl overflow-hidden px-1">
                <button
                  onClick={handlePrev}
                  className="p-1.5 hover:bg-slate-100 rounded-lg"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-bold text-sm min-w-[140px] text-center">
                  {viewMode === "Penyuntingan Jadwal"
                    ? currentDate.toLocaleDateString("id-ID", {
                        month: "long",
                        year: "numeric",
                      })
                    : currentDate.toLocaleDateString("id-ID", {
                        weekday: "long",
                        day: "numeric",
                        month: "short",
                      })}
                </span>
                <button
                  onClick={handleNext}
                  className="p-1.5 hover:bg-slate-100 rounded-lg"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 pb-md-0">
              <div className="flex items-center gap-2 pr-4 border-r border-slate-200">
                <Filter className="w-4 h-4 text-slate-400" />
                <select
                  value={selectedDivisi}
                  onChange={(e) => setSelectedDivisi(e.target.value)}
                  className="text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 focus:outline-none"
                >
                  <option value="Semua">Semua Divisi</option>
                  {Array.from(
                    new Set(activeUsers.map((u) => u.divisi).filter(Boolean)),
                  ).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[10px] uppercase font-bold text-slate-500 mr-2">
                  Pilih Tugas (Klik Tabel):
                </span>
                {tipeTugasList.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setSelectedTipeTugas(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs space-x-1 font-bold flex items-center transition-all ${
                      selectedTipeTugas === t.id
                        ? `${t.warnaBg} ${t.warnaText} ring-2 ring-indigo-500/50 ring-offset-1`
                        : "bg-slate-100 text-slate-500 hover:bg-slate-200 border-transparent border"
                    }`}
                  >
                    {selectedTipeTugas === t.id && (
                      <Check className="w-3 h-3" />
                    )}
                    <span>{t.nama}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Grid Canvas */}
          <div className="bg-white border text-center border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            {/* Kontrol Scroll */}
            <div className="flex justify-between items-center bg-slate-50 border-b border-slate-200 p-2">
              <button
                onClick={() => {
                  const tableContainer = document.getElementById(
                    "jadwal-table-container",
                  );
                  if (tableContainer)
                    tableContainer.scrollBy({ left: -300, behavior: "smooth" });
                }}
                className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg shadow-sm hover:bg-slate-50 flex items-center gap-1.5 text-xs font-bold text-slate-700"
              >
                <ChevronLeft className="w-4 h-4" /> Geser Kiri
              </button>
              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest hidden sm:block">
                Gulir Horizontal & Vertikal Tersedia
              </div>
              <button
                onClick={() => {
                  const tableContainer = document.getElementById(
                    "jadwal-table-container",
                  );
                  if (tableContainer)
                    tableContainer.scrollBy({ left: 300, behavior: "smooth" });
                }}
                className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg shadow-sm hover:bg-slate-50 flex items-center gap-1.5 text-xs font-bold text-slate-700"
              >
                Geser Kanan <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div
              id="jadwal-table-container"
              className="overflow-auto max-h-[65vh] no-scrollbar"
            >
              {viewMode === "Penyuntingan Jadwal" && (
                <table className="w-full text-left border-separate border-spacing-0">
                  <thead>
                    <tr className="bg-slate-50">
                      <th className="sticky top-0 left-0 bg-slate-50 p-3 border-r border-b border-slate-200 font-bold text-xs text-slate-700 min-w-[260px] md:min-w-[320px] z-30 shadow-[2px_2px_5px_rgba(0,0,0,0.05)]">
                        Nama Pegawai & Aksi
                      </th>
                      {Array.from({
                        length: getDaysInMonth(currentYear, currentMonth),
                      }).map((_, i) => {
                        const d = i + 1;
                        const dateObj = new Date(currentYear, currentMonth, d);
                        dateObj.setHours(0, 0, 0, 0);
                        const isPast = dateObj.getTime() < today.getTime();
                        const isWeekend =
                          dateObj.getDay() === 0 || dateObj.getDay() === 6;

                        let bgClass = "bg-slate-50 text-slate-600";
                        if (isPast) {
                          bgClass =
                            "bg-slate-100 text-slate-300 font-normal line-through opacity-50";
                        } else if (isWeekend) {
                          bgClass = "bg-red-50 text-red-600";
                        } else {
                          bgClass = "bg-slate-50 text-slate-700";
                        }

                        return (
                          <th
                            key={i}
                            className={`sticky top-0 p-2 border-b text-center border-slate-200 border-r last:border-r-0 min-w-[70px] md:min-w-[90px] text-xs font-mono font-bold z-20 ${bgClass}`}
                            title={
                              isPast
                                ? "Tanggal sudah berlalu (Arsip)"
                                : undefined
                            }
                          >
                            {d}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeUsers
                      .filter(
                        (u) =>
                          selectedDivisi === "Semua" ||
                          u.divisi === selectedDivisi,
                      )
                      .map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50/50 group">
                          <td className="sticky left-0 bg-white group-hover:bg-slate-50/50 p-2.5 border-r border-b border-slate-200 z-10 shadow-[2px_0_5px_rgba(0,0,0,0.02)]">
                            <div className="flex items-center justify-between gap-2 min-w-[240px] md:min-w-[300px]">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-6 h-6 rounded-full overflow-hidden bg-slate-100 shrink-0">
                                  <img
                                    src={
                                      u.fotoProfile ||
                                      u.fotoProfileAsli ||
                                      getAvatarSvg("U", "#334155")
                                    }
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="font-bold text-xs text-slate-800 truncate">
                                    {u.namaLengkap}
                                  </p>
                                  <p className="text-[9px] text-slate-500 truncate">
                                    {u.divisi}
                                  </p>
                                </div>
                              </div>
                              <button
                                onClick={() => {
                                  if (!reminderConfig.enabled) {
                                    showNotification(
                                      "Fitur pengingat sedang dinonaktifkan di pengaturan.",
                                      "error",
                                    );
                                    return;
                                  }
                                  const tomorrow = new Date();
                                  tomorrow.setDate(tomorrow.getDate() + 1);
                                  const tomorrowStr =
                                    tomorrow.toLocaleDateString("sv-SE");
                                  const assign = assignments.find(
                                    (a) =>
                                      a.userId === u.id &&
                                      a.date === tomorrowStr &&
                                      a.jadwalId === activeDocId,
                                  );

                                  if (assign && assign.isActive !== false) {
                                    const tData = tipeTugasList.find(
                                      (t) => t.id === assign.tipe,
                                    );
                                    const jDoc = activeDocId
                                      ? jadwalDocs.find(
                                          (d) => d.id === activeDocId,
                                        )
                                      : undefined;
                                    const activeS = getTargetSeragam(
                                      tomorrow,
                                      jDoc?.seragamRules,
                                    );
                                    const teksSeragam = activeS
                                      ? `\n\nSeragam yang digunakan: *${activeS}*`
                                      : "";
                                    const teks = `Halo ${u.namaLengkap}, ini pengingat dari KPU Wonogiri bahwa Anda memiliki jadwal *${tData?.nama || assign.tipe}* besok tanggal ${tomorrow.toLocaleDateString("id-ID")}.${teksSeragam}`;

                                    let noHp = u.nomorPhone || "";
                                    if (noHp.startsWith("0"))
                                      noHp = "62" + noHp.slice(1);

                                    if (noHp) {
                                      const cleanHp = noHp.replace(
                                        /[^0-9]/g,
                                        "",
                                      );
                                      showNotification(
                                        `Mengirim pesan WhatsApp ke ${u.namaLengkap}...`,
                                        "success",
                                      );
                                      const token = localStorage.getItem(
                                        "mete_wonogiri_session_token",
                                      );
                                      fetch("/api/wa/send", {
                                        method: "POST",
                                        headers: {
                                          "Content-Type": "application/json",
                                          Authorization: token
                                            ? `Bearer ${token}`
                                            : "",
                                        },
                                        body: JSON.stringify({
                                          phoneNumber: cleanHp,
                                          message: teks,
                                        }),
                                      })
                                        .then((res) => {
                                          if (res.ok) {
                                            showNotification(
                                              "Pesan WhatsApp berhasil terkirim!",
                                              "success",
                                            );
                                          } else {
                                            showNotification(
                                              "Gagal memanggil API gateway WA.",
                                              "error",
                                            );
                                          }
                                        })
                                        .catch((e) => {
                                          showNotification(
                                            "Kesalahan jaringan WA API.",
                                            "error",
                                          );
                                        });
                                    } else {
                                      showNotification(
                                        "Nomor HP pegawai ini tidak tersedia.",
                                        "error",
                                      );
                                    }
                                  } else if (
                                    assign &&
                                    assign.isActive === false
                                  ) {
                                    showNotification(
                                      `Jadwal ${u.namaLengkap} besok sedang non-aktif.`,
                                      "error",
                                    );
                                  } else {
                                    showNotification(
                                      `${u.namaLengkap} tidak memiliki jadwal tugas besok.`,
                                      "error",
                                    );
                                  }
                                }}
                                title="Kirim pengingat manual H-1 via WA"
                                className="p-1.5 bg-green-50 text-green-600 hover:bg-green-600 hover:text-white rounded-md transition-colors shrink-0 border border-green-200 shadow-sm"
                              >
                                <Send className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          {Array.from({
                            length: getDaysInMonth(currentYear, currentMonth),
                          }).map((_, i) => {
                            const d = i + 1;
                            const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                            const cellDate = new Date(
                              currentYear,
                              currentMonth,
                              d,
                            );
                            cellDate.setHours(0, 0, 0, 0);
                            const isPast = cellDate.getTime() < today.getTime();

                            const assign = assignments.find(
                              (a) =>
                                a.userId === u.id &&
                                a.date === dateStr &&
                                a.jadwalId === activeDocId,
                            );
                            const tData = assign
                              ? tipeTugasList.find((t) => t.id === assign.tipe)
                              : null;

                            return (
                              <td
                                key={i}
                                onClick={() => {
                                  if (isPast) {
                                    showNotification(
                                      "Tanggal ini sudah berlalu. Jadwal masa lampau sudah dikunci dan tidak dapat diubah.",
                                      "error",
                                    );
                                    return;
                                  }
                                  toggleAssignment(u.id, dateStr);
                                }}
                                className={`p-1 border-r border-b border-slate-100 last:border-r-0 transition-colors relative group/cell ${isPast ? "bg-slate-200/40 cursor-not-allowed text-slate-300" : "cursor-pointer"}`}
                                title={
                                  isPast
                                    ? "Tanggal Lampau (Terkunci)"
                                    : undefined
                                }
                              >
                                <div
                                  className={`w-full h-10 md:h-12 rounded drop-shadow-sm flex items-center justify-center border-b-[2px] transition-all ${
                                    tData
                                      ? isPast
                                        ? `bg-slate-300 text-slate-500 border-slate-400/30 opacity-40 select-none`
                                        : `${tData.warnaBg} ${tData.warnaText} border-black/20 hover:-translate-y-0.5 hover:shadow-md ${assign?.isActive === false ? "opacity-40" : ""}`
                                      : isPast
                                        ? "bg-slate-150/30 border-transparent select-none"
                                        : "bg-transparent border-transparent hover:bg-slate-100 hover:-translate-y-0.5 hover:shadow-md"
                                  }`}
                                >
                                  {tData && (
                                    <span
                                      className={`text-[10px] md:text-xs font-bold tracking-tight uppercase px-1 overflow-hidden truncate block max-w-full ${isPast ? "font-normal text-slate-400 line-through" : ""} ${assign?.isActive === false ? "line-through" : ""}`}
                                      title={tData.nama}
                                    >
                                      {tData.id.slice(0, 3)}
                                    </span>
                                  )}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
