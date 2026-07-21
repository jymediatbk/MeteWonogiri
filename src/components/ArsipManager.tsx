import React, { useState, useEffect } from "react";
import { ArsipData, KategoriArsip, UserProfile, LinkArsip } from "../types";
import { loadArsip, saveArsip, loadKategoriArsip, saveKategoriArsip, loadArsipLinks, saveArsipLinks } from "../utils/storage";
import { uploadFileToCloud } from "../utils/storageClient";
import { safeSetItem } from "../utils/storage";
import { 
  Archive, Plus, Search, Tag, Trash2, Download, Filter, 
  FileText, Upload, Calendar, AlertCircle, Eye, ShieldCheck, X, Clock,
  MoreVertical, CheckCircle2, AlertTriangle, FileBox, LayoutGrid, Edit, Loader2, Link as LinkIcon, ExternalLink
} from "lucide-react";
import { NotificationContext } from "../App";

interface ArsipManagerProps {
  currentUser: UserProfile | null;
  isSuperadmin: boolean;
}

export default function ArsipManager({ currentUser, isSuperadmin }: ArsipManagerProps) {
  const [activeTab, setActiveTab] = useState<"dokumen" | "link">("dokumen");
  const [arsipList, setArsipList] = useState<ArsipData[]>([]);
  const [kategoris, setKategoris] = useState<KategoriArsip[]>([]);
  const [linkList, setLinkList] = useState<LinkArsip[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters & Grouping States
  const [search, setSearch] = useState("");
  const [filterKategori, setFilterKategori] = useState<string>("");
  const [filterDivisi, setFilterDivisi] = useState<string>("");
  const [filterBulan, setFilterBulan] = useState<string>("");
  const [filterTahun, setFilterTahun] = useState<string>("");
  const [groupBy, setGroupBy] = useState<"none" | "divisi" | "klasifikasi" | "bulan" | "tahun">("none");

  const showNotification = React.useContext(NotificationContext);
  
  // Modals
  const [showFormModal, setShowFormModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: "arsip" | "link" | "kategori";
    id: string;
    title: string;
  } | null>(null);
  
  // Form State
  const [newArsip, setNewArsip] = useState<Partial<ArsipData>>({
    tanggalDibuat: new Date().toISOString().split('T')[0],
    kategoriIds: [],
    retensiAktifTahun: undefined,
    retensiInaktifTahun: undefined,
    keteranganAkhir: "",
    statusAktifKet: "",
    statusInaktifKet: "",
    nasibAkhir: "",
    subbagian: "",
    files: [],
    externalLinks: []
  });
  
  const [newLink, setNewLink] = useState<Partial<LinkArsip>>({
    tanggalDibuat: new Date().toISOString().split('T')[0],
    links: []
  });

  const [uploadingFiles, setUploadingFiles] = useState<string[]>([]);
  const [newKategoriName, setNewKategoriName] = useState("");

  const months = [
    { value: "01", label: "Januari" },
    { value: "02", label: "Februari" },
    { value: "03", label: "Maret" },
    { value: "04", label: "April" },
    { value: "05", label: "Mei" },
    { value: "06", label: "Juni" },
    { value: "07", label: "Juli" },
    { value: "08", label: "Agustus" },
    { value: "09", label: "September" },
    { value: "10", label: "Oktober" },
    { value: "11", label: "November" },
    { value: "12", label: "Desember" }
  ];

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const { fetchFromFirestore } = await import("../utils/storage");
      
      const [resArsip, resKat, resLinks, resUsers] = await Promise.all([
        fetchFromFirestore("arsip"),
        fetchFromFirestore("kategori_arsip"),
        fetchFromFirestore("arsip_links"),
        fetchFromFirestore("users")
      ]);

      const fetchedArsip = Array.isArray(resArsip) ? resArsip : [];
      const fetchedKat = Array.isArray(resKat) ? resKat : [];
      const fetchedLinks = Array.isArray(resLinks) ? resLinks : [];
      const fetchedUsers = Array.isArray(resUsers) ? resUsers : [];

      // Save to local persistence to stay in sync
      safeSetItem("mete_wonogiri_arsip", JSON.stringify(fetchedArsip));
      safeSetItem("mete_wonogiri_kategori_arsip", JSON.stringify(fetchedKat));
      safeSetItem("mete_wonogiri_arsip_links", JSON.stringify(fetchedLinks));

      setArsipList(fetchedArsip);
      setKategoris(fetchedKat);
      setLinkList(fetchedLinks);
      setUsersList(fetchedUsers);
    } catch (error) {
      console.error("Gagal mengambil data arsip:", error);
      setArsipList(loadArsip() || []);
      setKategoris(loadKategoriArsip() || []);
      setLinkList(loadArsipLinks() || []);
    } finally {
      setIsLoading(false);
    }
  };

  // Format word to Proper Case
  const toProperCase = (str: string): string => {
    return str
      .toLowerCase()
      .split(" ")
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  // Add classification inline and auto-select
  const handleAddClassificationInline = async (namaInput: string) => {
    const formatted = toProperCase(namaInput.trim());
    if (!formatted) return;

    // Check if duplicate (case insensitive)
    const exists = kategoris.find(k => k.nama.toLowerCase() === formatted.toLowerCase());
    let targetId = "";
    
    if (exists) {
      targetId = exists.id;
    } else {
      targetId = "kat_" + Date.now();
      const newKat: KategoriArsip = {
        id: targetId,
        nama: formatted
      };
      const updated = [...kategoris, newKat];
      
      saveKategoriArsip(updated);
      setKategoris(updated);
    }

    // Automatically select the newly added classification for the current document
    const currentSelected = newArsip.kategoriIds || [];
    if (!currentSelected.includes(targetId)) {
      setNewArsip(prev => ({
        ...prev,
        kategoriIds: [...currentSelected, targetId]
      }));
    }
    
    showNotification?.(`Klasifikasi "${formatted}" berhasil ditambahkan dan dipilih.`, "success");
  };

  const handleSaveKategori = () => {
    if (!newKategoriName.trim()) return;
    const formatted = toProperCase(newKategoriName.trim());

    const exists = kategoris.find(k => k.nama.toLowerCase() === formatted.toLowerCase());
    if (exists) {
      showNotification?.("Klasifikasi ini sudah terdaftar.", "error");
      return;
    }

    const newKat: KategoriArsip = {
      id: "kat_" + Date.now(),
      nama: formatted
    };
    const updated = [...kategoris, newKat];
    saveKategoriArsip(updated);
    setKategoris(updated);
    setNewKategoriName("");
    showNotification?.("Klasifikasi baru berhasil ditambahkan", "success");
  };

  const handleDeleteKategori = (id: string) => {
    const item = kategoris.find(k => k.id === id);
    if (item) {
      setDeleteConfirm({
        type: "kategori",
        id: id,
        title: item.nama
      });
    }
  };

  // Handle Drag-and-Drop and Selection of files
  const handleFilesUpload = async (files: FileList) => {
    const fileList = Array.from(files);
    if (fileList.length === 0) return;

    for (const file of fileList) {
      setUploadingFiles(prev => [...prev, file.name]);
      try {
        const uploadRes = await uploadFileToCloud(file.name, file);
        const fileUrl = uploadRes.directUrl || uploadRes.webViewLink;
        
        setNewArsip(prev => ({
          ...prev,
          files: [...(prev.files || []), { name: file.name, url: fileUrl }]
        }));
        showNotification?.(`Berhasil mengunggah "${file.name}"`, "success");
      } catch (err) {
        showNotification?.(`Gagal mengunggah "${file.name}"`, "error");
      } finally {
        setUploadingFiles(prev => prev.filter(name => name !== file.name));
      }
    }
  };

  const handleSaveArsip = async () => {
    if (!newArsip.nomor || !newArsip.nama || !newArsip.subbagian || !newArsip.tanggalDibuat) {
      showNotification?.("Lengkapi semua field wajib (*)", "error");
      return;
    }

    // Set fallback creator if none exists (new document)
    const payload: ArsipData = {
      ...newArsip,
      id: newArsip.id || "arsip_" + Date.now(),
      nomor: newArsip.nomor!,
      nama: newArsip.nama!,
      subbagian: newArsip.subbagian!,
      tanggalDibuat: newArsip.tanggalDibuat!,
      kategoriIds: newArsip.kategoriIds || [],
      retensiAktifTahun: newArsip.retensiAktifTahun,
      retensiInaktifTahun: newArsip.retensiInaktifTahun,
      keteranganAkhir: newArsip.keteranganAkhir || "",
      statusAktifKet: newArsip.statusAktifKet || "",
      statusInaktifKet: newArsip.statusInaktifKet || "",
      nasibAkhir: newArsip.nasibAkhir || "",
      userId: newArsip.userId || currentUser?.id || "unknown",
      files: newArsip.files || [],
      externalLinks: newArsip.externalLinks || []
    };

    let updatedList;
    if (newArsip.id) {
      updatedList = arsipList.map(a => a.id === newArsip.id ? payload : a);
    } else {
      updatedList = [payload, ...arsipList];
    }

    await saveArsip(updatedList);
    setArsipList(updatedList);
    setShowFormModal(false);
    setNewArsip({
      tanggalDibuat: new Date().toISOString().split('T')[0],
      kategoriIds: [],
      retensiAktifTahun: undefined,
      retensiInaktifTahun: undefined,
      keteranganAkhir: "",
      statusAktifKet: "",
      statusInaktifKet: "",
      nasibAkhir: "",
      subbagian: "",
      files: [],
      externalLinks: []
    });
    showNotification?.("Data arsip berhasil disimpan.", "success");
  };

  const handleSaveLink = () => {
    if (!newLink.judul || !newLink.links || newLink.links.length === 0) {
      showNotification?.("Lengkapi Judul dan minimal satu Link", "error");
      return;
    }

    const payload: LinkArsip = {
      id: newLink.id || "link_" + Date.now(),
      judul: newLink.judul!,
      keterangan: newLink.keterangan || "",
      links: newLink.links.map(l => {
        let validUrl = l.url;
        if (validUrl && !validUrl.startsWith("http://") && !validUrl.startsWith("https://")) {
          validUrl = "https://" + validUrl;
        }
        return { nama: l.nama, url: validUrl };
      }),
      userId: newLink.userId || currentUser?.id,
      tanggalDibuat: newLink.tanggalDibuat || new Date().toISOString().split('T')[0]
    };

    let updated;
    if (newLink.id) {
      updated = linkList.map(l => l.id === newLink.id ? payload : l);
    } else {
      updated = [payload, ...linkList];
    }

    saveArsipLinks(updated);
    setLinkList(updated);
    setShowLinkModal(false);
    setNewLink({ tanggalDibuat: new Date().toISOString().split('T')[0], links: [] });
    showNotification?.("Link rujukan berhasil disimpan.", "success");
  };

  const handleDeleteArsip = (id: string) => {
    const item = arsipList.find(a => a.id === id);
    if (item) {
      setDeleteConfirm({
        type: "arsip",
        id: id,
        title: item.nama
      });
    }
  };

  const handleDeleteLink = (id: string) => {
    const item = linkList.find(l => l.id === id);
    if (item) {
      setDeleteConfirm({
        type: "link",
        id: id,
        title: item.judul
      });
    }
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    const { type, id } = deleteConfirm;

    try {
      if (type === "arsip") {
        const updated = arsipList.filter(a => a.id !== id);
        await saveArsip(updated);
        setArsipList(updated);
        showNotification?.("Arsip berhasil dihapus secara permanen.", "success");
      } else if (type === "link") {
        const updated = linkList.filter(l => l.id !== id);
        await saveArsipLinks(updated);
        setLinkList(updated);
        showNotification?.("Link rujukan berhasil dihapus.", "success");
      } else if (type === "kategori") {
        const updated = kategoris.filter(k => k.id !== id);
        await saveKategoriArsip(updated);
        setKategoris(updated);
        showNotification?.("Klasifikasi berhasil dihapus.", "success");
      }
    } catch (error) {
      console.error("Gagal menghapus data:", error);
      showNotification?.("Gagal menghapus data.", "error");
    } finally {
      setDeleteConfirm(null);
    }
  };

  const getEditorName = (arsip: ArsipData) => {
    if (!arsip.userId) return "Sistem";
    const editor = usersList.find(u => u.id === arsip.userId);
    return editor ? editor.namaLengkap : "Editor Arsip";
  };

  // Filter Logic
  const filteredArsip = arsipList.filter(a => {
    const matchSearch = a.nama.toLowerCase().includes(search.toLowerCase()) || 
                       a.nomor.toLowerCase().includes(search.toLowerCase()) ||
                       (a.deskripsi || "").toLowerCase().includes(search.toLowerCase());
    
    const matchCat = filterKategori ? a.kategoriIds?.includes(filterKategori) : true;
    const matchDiv = filterDivisi ? a.subbagian === filterDivisi : true;
    
    let matchBulan = true;
    if (filterBulan && a.tanggalDibuat) {
      const parts = a.tanggalDibuat.split("-");
      matchBulan = parts.length >= 2 && parts[1] === filterBulan;
    }
    
    let matchTahun = true;
    if (filterTahun && a.tanggalDibuat) {
      const parts = a.tanggalDibuat.split("-");
      matchTahun = parts.length >= 1 && parts[0] === filterTahun;
    }

    return matchSearch && matchCat && matchDiv && matchBulan && matchTahun;
  });

  const filteredLinks = linkList.filter(l => l.judul?.toLowerCase().includes(search.toLowerCase()));

  // Dynamic values extraction
  const availableYears = Array.from(
    new Set(
      arsipList
        .map(a => {
          if (!a.tanggalDibuat) return "";
          return a.tanggalDibuat.split("-")[0];
        })
        .filter(y => !!y)
    )
  ).sort((a, b) => b.localeCompare(a));

  const getMonthName = (dateStr: string) => {
    try {
      const parts = dateStr.split("-");
      if (parts.length >= 2) {
        const m = parts[1];
        const match = months.find(item => item.value === m);
        return match ? match.label : "Bulan Tidak Valid";
      }
    } catch (e) {}
    return "Tanpa Bulan";
  };

  const getYearName = (dateStr: string) => {
    try {
      const parts = dateStr.split("-");
      if (parts.length >= 1) return parts[0];
    } catch (e) {}
    return "Tanpa Tahun";
  };

  // Grouping Logic
  const groupedArsip: Record<string, ArsipData[]> = {};
  
  if (groupBy === "none") {
    groupedArsip["Daftar Dokumen"] = filteredArsip;
  } else if (groupBy === "divisi") {
    filteredArsip.forEach(a => {
      const key = a.subbagian || "Tanpa Divisi";
      if (!groupedArsip[key]) groupedArsip[key] = [];
      groupedArsip[key].push(a);
    });
  } else if (groupBy === "klasifikasi") {
    filteredArsip.forEach(a => {
      if (!a.kategoriIds || a.kategoriIds.length === 0) {
        const key = "Tanpa Klasifikasi";
        if (!groupedArsip[key]) groupedArsip[key] = [];
        groupedArsip[key].push(a);
      } else {
        a.kategoriIds.forEach(kid => {
          const kat = kategoris.find(k => k.id === kid);
          const key = kat ? kat.nama : "Tanpa Klasifikasi";
          if (!groupedArsip[key]) groupedArsip[key] = [];
          groupedArsip[key].push(a);
        });
      }
    });
  } else if (groupBy === "bulan") {
    filteredArsip.forEach(a => {
      const key = a.tanggalDibuat ? getMonthName(a.tanggalDibuat) : "Tanpa Bulan";
      if (!groupedArsip[key]) groupedArsip[key] = [];
      groupedArsip[key].push(a);
    });
  } else if (groupBy === "tahun") {
    filteredArsip.forEach(a => {
      const key = a.tanggalDibuat ? getYearName(a.tanggalDibuat) : "Tanpa Tahun";
      if (!groupedArsip[key]) groupedArsip[key] = [];
      groupedArsip[key].push(a);
    });
  }

  const stats = {
    total: arsipList.length,
    filtered: filteredArsip.length,
    links: linkList.length
  };

  if (isLoading) {
    return (
      <div className="w-full p-4 md:p-8 flex flex-col items-center justify-center min-h-[60vh] space-y-4 animate-fade-in">
        <Loader2 className="w-12 h-12 text-emerald-600 animate-spin" />
        <h2 className="text-xl font-bold font-display text-slate-800">Memuat Data Arsip...</h2>
        <p className="text-slate-500">Menyinkronkan dokumen dari database pusat.</p>
      </div>
    );
  }

  return (
    <div className="w-full p-4 md:p-8 space-y-8 animate-fade-in pb-24">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <div className="flex items-center gap-3 text-emerald-600 mb-2">
            <div className="p-2.5 bg-emerald-100 rounded-xl">
              <Archive className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">Sistem Informasi Manajemen Arsip</h1>
          </div>
          <p className="text-slate-500 max-w-2xl text-sm">Penyimpanan arsip digital secara aman dan terstruktur berbasis Cloud Storage, dilengkapi dengan pembagian klasifikasi proper case, kepemilikan Editor Arsip, dan pengelompokan pencarian dinamis.</p>
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto">
          <button 
            onClick={() => setShowCategoryModal(true)}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl font-medium transition-all shadow-sm"
          >
            <Tag className="w-4 h-4" /> Klasifikasi
          </button>
          {activeTab === "dokumen" ? (
            <button 
              onClick={() => setShowFormModal(true)}
              className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-medium transition-all shadow-md shadow-emerald-900/10"
            >
              <Plus className="w-4 h-4" /> Tambah Arsip
            </button>
          ) : (
            <button 
              onClick={() => setShowLinkModal(true)}
              className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-all shadow-md shadow-blue-900/10"
            >
              <Plus className="w-4 h-4" /> Tambah Link
            </button>
          )}
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-4 bg-slate-50 rounded-2xl text-slate-500">
            <FileBox className="w-7 h-7" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Total Arsip Terdaftar</p>
            <p className="text-3xl font-bold text-slate-900 font-display">{stats.total}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-4 bg-emerald-50 rounded-2xl text-emerald-600">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <p className="text-sm font-medium text-emerald-600">Arsip Hasil Saring</p>
            <p className="text-3xl font-bold text-slate-900 font-display">{stats.filtered}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-4 bg-blue-50 rounded-2xl text-blue-600">
            <LinkIcon className="w-7 h-7" />
          </div>
          <div>
            <p className="text-sm font-medium text-blue-600">Tautan Rujukan</p>
            <p className="text-3xl font-bold text-slate-900 font-display">{stats.links}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-slate-100 p-1.5 rounded-xl border border-slate-200 w-fit">
        <button 
          onClick={() => setActiveTab("dokumen")}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === "dokumen" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <FileText className="w-4 h-4" /> Dokumen Arsip
        </button>
        <button 
          onClick={() => setActiveTab("link")}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === "link" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <LinkIcon className="w-4 h-4" /> Daftar Link Eksternal
        </button>
      </div>

      {/* Dynamic Search, Filters, and Grouping Dashboard */}
      {activeTab === "dokumen" && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-6 animate-fade-in">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-emerald-600" />
              <h2 className="font-display font-bold text-slate-800">Pencarian & Penyaringan Terintegrasi</h2>
            </div>
            <button 
              onClick={() => {
                setSearch("");
                setFilterKategori("");
                setFilterDivisi("");
                setFilterBulan("");
                setFilterTahun("");
                setGroupBy("none");
              }}
              className="text-xs text-emerald-600 hover:text-emerald-800 font-semibold flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-xl transition-all"
            >
              Bersihkan Filter
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* 1. Search */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Kata Kunci</label>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Cari nomor, judul..." 
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                />
              </div>
            </div>

            {/* 2. Divisi */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Divisi / Subbagian</label>
              <select 
                value={filterDivisi}
                onChange={e => setFilterDivisi(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-sm appearance-none"
              >
                <option value="">Semua Divisi</option>
                <option value="Hukum dan SDM">Hukum dan SDM</option>
                <option value="Teknis Penyelenggaraan Pemilu">Teknis Penyelenggaraan Pemilu</option>
                <option value="Perencanaan, Data dan Informasi">Perencanaan, Data dan Informasi</option>
                <option value="Keuangan, Umum, dan Logistik">Keuangan, Umum, dan Logistik</option>
              </select>
            </div>

            {/* 3. Klasifikasi */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Klasifikasi</label>
              <select 
                value={filterKategori}
                onChange={e => setFilterKategori(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-sm appearance-none"
              >
                <option value="">Semua Klasifikasi</option>
                {kategoris.map(k => (
                  <option key={k.id} value={k.id}>{k.nama}</option>
                ))}
              </select>
            </div>

            {/* 4. Bulan Dibuat */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Bulan Dibuat</label>
              <select 
                value={filterBulan}
                onChange={e => setFilterBulan(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-sm appearance-none"
              >
                <option value="">Semua Bulan</option>
                {months.map(m => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>

            {/* 5. Tahun Dibuat */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tahun Dibuat</label>
              <select 
                value={filterTahun}
                onChange={e => setFilterTahun(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-sm appearance-none"
              >
                <option value="">Semua Tahun</option>
                {availableYears.map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Group By Selector */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-4 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-slate-400" />
              <span className="text-xs font-semibold text-slate-500">Kelompokkan Berdasarkan:</span>
              <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl">
                <button 
                  onClick={() => setGroupBy("none")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${groupBy === "none" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                >
                  Tanpa Pengelompokan
                </button>
                <button 
                  onClick={() => setGroupBy("divisi")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${groupBy === "divisi" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                >
                  Divisi
                </button>
                <button 
                  onClick={() => setGroupBy("klasifikasi")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${groupBy === "klasifikasi" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                >
                  Klasifikasi
                </button>
                <button 
                  onClick={() => setGroupBy("bulan")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${groupBy === "bulan" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                >
                  Bulan Dibuat
                </button>
                <button 
                  onClick={() => setGroupBy("tahun")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${groupBy === "tahun" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                >
                  Tahun Dibuat
                </button>
              </div>
            </div>

            <div className="text-xs text-slate-500 font-medium">
              Menampilkan <span className="font-semibold text-slate-800">{filteredArsip.length}</span> dari <span className="font-semibold text-slate-800">{arsipList.length}</span> dokumen
            </div>
          </div>
        </div>
      )}

      {/* Simple search for Link tab */}
      {activeTab === "link" && (
        <div className="relative">
          <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input 
            type="text" 
            placeholder="Cari judul link rujukan..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all shadow-sm"
          />
        </div>
      )}

      {/* Content Area */}
      {activeTab === "dokumen" ? (
        <div className="space-y-8 animate-fade-in">
          {Object.keys(groupedArsip).every(key => groupedArsip[key].length === 0) ? (
            <div className="bg-white border border-slate-200 rounded-3xl py-16 text-center text-slate-500">
              <div className="flex flex-col items-center max-w-sm mx-auto">
                <Archive className="w-14 h-14 text-slate-200 mb-4" />
                <h3 className="font-bold text-slate-800 text-lg mb-1">Tidak Ada Arsip Ditemukan</h3>
                <p className="text-sm text-slate-500">Cobalah untuk menyesuaikan parameter filter pencarian atau buat registrasi arsip baru.</p>
              </div>
            </div>
          ) : (
            Object.keys(groupedArsip).map(groupKey => {
              const listInGroup = groupedArsip[groupKey];
              if (listInGroup.length === 0) return null;

              return (
                <div key={groupKey} className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                  {/* Group Header */}
                  <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="p-1.5 bg-emerald-100 text-emerald-800 rounded-lg">
                        <Archive className="w-4 h-4" />
                      </div>
                      <h3 className="font-display font-bold text-slate-800">{groupKey}</h3>
                    </div>
                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                      {listInGroup.length} Dokumen
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50/50 border-b border-slate-200">
                          <th className="px-6 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">Identitas Arsip</th>
                          <th className="px-6 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider font-sans">Divisi & Klasifikasi</th>
                          <th className="px-6 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">Lampiran Dokumen / Link</th>
                          <th className="px-6 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">Keterangan Tambahan</th>
                          <th className="px-6 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {listInGroup.map((arsip) => {
                          const isCreator = arsip.userId === currentUser?.id;
                          const canEditOrDelete = isCreator || isSuperadmin;
                          
                          return (
                            <tr key={arsip.id} className="hover:bg-slate-50/70 transition-colors group">
                              {/* 1. Identitas */}
                              <td className="px-6 py-4 max-w-[280px]">
                                <div className="flex flex-col">
                                  <span className="font-bold text-slate-900 leading-tight">{arsip.nama}</span>
                                  <span className="text-xs font-mono font-semibold text-slate-500 mt-1">{arsip.nomor}</span>
                                  <span className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                                    <Calendar className="w-3 h-3 text-slate-400" /> {new Date(arsip.tanggalDibuat).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                                  </span>
                                  <span className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1">
                                    Editor: <span className="text-emerald-700 font-semibold">{getEditorName(arsip)}</span>
                                  </span>
                                </div>
                              </td>

                              {/* 2. Divisi & Klasifikasi */}
                              <td className="px-6 py-4">
                                <div className="flex flex-col items-start gap-1.5">
                                  <span className="text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-xl">
                                    {arsip.subbagian || "Umum"}
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {arsip.kategoriIds?.map(kid => {
                                      const kat = kategoris.find(k => k.id === kid);
                                      return kat ? (
                                        <span key={kid} className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-lg flex items-center gap-1">
                                          <Tag className="w-2.5 h-2.5" /> {kat.nama}
                                        </span>
                                      ) : null;
                                    })}
                                    {(!arsip.kategoriIds || arsip.kategoriIds.length === 0) && (
                                      <span className="text-xs text-slate-400 italic">Tanpa Klasifikasi</span>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* 3. Lampiran Files & Links */}
                              <td className="px-6 py-4 max-w-[240px]">
                                <div className="flex flex-col gap-2">
                                  {/* Multi GCS Files */}
                                  {arsip.files && arsip.files.length > 0 && (
                                    <div className="flex flex-col gap-1">
                                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">File Digital:</span>
                                      <div className="flex flex-wrap gap-1.5">
                                        {arsip.files.map((file, i) => (
                                          <a 
                                            key={i} 
                                            href={file.url} 
                                            target="_blank" 
                                            rel="noopener noreferrer" 
                                            className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-100 rounded-lg px-2 py-1 text-xs font-semibold max-w-full truncate"
                                            title={file.name}
                                          >
                                            <Download className="w-3 h-3 text-emerald-600 shrink-0" />
                                            <span className="truncate max-w-[120px]">{file.name}</span>
                                          </a>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/* Multi External Links */}
                                  {arsip.externalLinks && arsip.externalLinks.length > 0 && (
                                    <div className="flex flex-col gap-1">
                                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tautan Eksternal:</span>
                                      <div className="flex flex-wrap gap-1.5">
                                        {arsip.externalLinks.map((link, i) => {
                                          let hrefUrl = link.url;
                                          if (hrefUrl && !hrefUrl.startsWith("http://") && !hrefUrl.startsWith("https://")) {
                                            hrefUrl = "https://" + hrefUrl;
                                          }
                                          return (
                                            <a 
                                              key={i} 
                                              href={hrefUrl} 
                                              target="_blank" 
                                              rel="noopener noreferrer" 
                                              className="inline-flex items-center gap-1 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-100 rounded-lg px-2 py-1 text-xs font-semibold max-w-full truncate"
                                              title={link.nama || link.url}
                                            >
                                              <ExternalLink className="w-3 h-3 text-blue-600 shrink-0" />
                                              <span className="truncate max-w-[120px]">{link.nama || link.url}</span>
                                            </a>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}

                                  {/* Fallback old single file */}
                                  {!arsip.files?.length && !arsip.externalLinks?.length && arsip.fileData && (
                                    <a 
                                      href={arsip.fileData} 
                                      target="_blank" 
                                      rel="noopener noreferrer" 
                                      className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold max-w-full truncate"
                                      title={arsip.originalFileName || arsip.fileName || "File"}
                                    >
                                      <Download className="w-3 h-3 text-slate-600 shrink-0" />
                                      <span className="truncate max-w-[120px]">{arsip.originalFileName || arsip.fileName || "Unduh File"}</span>
                                    </a>
                                  )}

                                  {/* Empty */}
                                  {!arsip.files?.length && !arsip.externalLinks?.length && !arsip.fileData && (
                                    <span className="text-xs text-slate-400 italic">Tidak ada lampiran</span>
                                  )}
                                </div>
                              </td>

                              {/* 4. Keterangan Tambahan */}
                              <td className="px-6 py-4 max-w-[200px]">
                                <div className="flex flex-col gap-1 text-xs">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-slate-400 shrink-0">Aktif:</span>
                                    <span className="text-slate-700 bg-emerald-50 text-emerald-800 border border-emerald-100 px-1.5 py-0.5 rounded text-[11px] font-semibold truncate max-w-full">
                                      {arsip.statusAktifKet || (arsip.retensiAktifTahun ? `${arsip.retensiAktifTahun} Tahun` : "-")}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-slate-400 shrink-0">Inaktif:</span>
                                    <span className="text-slate-700 bg-amber-50 text-amber-800 border border-amber-100 px-1.5 py-0.5 rounded text-[11px] font-semibold truncate max-w-full">
                                      {arsip.statusInaktifKet || (arsip.retensiInaktifTahun ? `${arsip.retensiInaktifTahun} Tahun` : "-")}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-slate-400 shrink-0">Akhir:</span>
                                    <span className="text-slate-700 bg-slate-100 text-slate-700 border border-slate-200 px-1.5 py-0.5 rounded text-[11px] font-semibold truncate max-w-full">
                                      {arsip.nasibAkhir || arsip.keteranganAkhir || "-"}
                                    </span>
                                  </div>
                                </div>
                              </td>

                              {/* 5. Aksi */}
                              <td className="px-6 py-4 text-right">
                                <div className="flex items-center justify-end gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                                  {canEditOrDelete ? (
                                    <>
                                      <button 
                                        onClick={() => {
                                          setNewArsip({
                                            ...arsip,
                                            files: arsip.files || [],
                                            externalLinks: arsip.externalLinks || []
                                          });
                                          setShowFormModal(true);
                                        }}
                                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors"
                                        title="Edit Arsip"
                                      >
                                        <Edit className="w-4 h-4" />
                                      </button>
                                      <button 
                                        onClick={() => handleDeleteArsip(arsip.id)}
                                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                                        title="Hapus Arsip"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </>
                                  ) : (
                                    <span className="text-[11px] text-slate-400 italic bg-slate-100 px-2 py-1 rounded">View Only</span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in">
          {filteredLinks.length === 0 ? (
             <div className="col-span-full py-16 text-center text-slate-500 bg-white border border-slate-200 rounded-2xl">
               <div className="flex flex-col items-center">
                 <LinkIcon className="w-12 h-12 text-slate-200 mb-3" />
                 <p className="font-bold text-slate-700">Tidak ada link ditemukan</p>
                 <p className="text-sm">Klik tombol Tambah Link untuk membuat rujukan arsip.</p>
               </div>
             </div>
          ) : (
            filteredLinks.map(link => {
              const isCreator = link.userId === currentUser?.id;
              const canEditOrDelete = isCreator || isSuperadmin;
              
              return (
                <div key={link.id} className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm hover:shadow-md transition-shadow group flex flex-col h-full relative">
                  <div className="flex items-start justify-between mb-4">
                    <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
                      <LinkIcon className="w-5 h-5" />
                    </div>
                    {canEditOrDelete && (
                      <div className="flex gap-1">
                        <button 
                          onClick={() => { setNewLink(link); setShowLinkModal(true); }}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDeleteLink(link.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  <h3 className="font-bold text-slate-800 text-lg mb-1">{link.judul}</h3>
                  {link.keterangan && <p className="text-sm text-slate-600 mb-4">{link.keterangan}</p>}
                  
                  <div className="space-y-2 mb-4 mt-2">
                    {link.links && link.links.length > 0 ? (
                      link.links.map((l, i) => (
                        <a 
                          key={i}
                          href={l.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/50 transition-colors group/link"
                        >
                          <div className="bg-slate-100 group-hover/link:bg-blue-100 p-2 rounded-lg text-slate-500 group-hover/link:text-blue-600">
                            <ExternalLink className="w-4 h-4" />
                          </div>
                          <span className="text-sm font-semibold text-slate-700 group-hover/link:text-blue-700 truncate">{l.nama || l.url}</span>
                        </a>
                      ))
                    ) : null}
                  </div>

                  <div className="mt-auto pt-4 flex items-center justify-between border-t border-slate-100">
                    <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {new Date(link.tanggalDibuat).toLocaleDateString('id-ID')}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Form Modal (Dokumen) */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden my-8 border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="font-display font-bold text-lg text-slate-800">
                {newArsip.id ? "Edit Data Arsip" : "Registrasi Arsip Baru"}
              </h3>
              <button onClick={() => {
                  setShowFormModal(false);
                  setNewArsip({
                    tanggalDibuat: new Date().toISOString().split('T')[0],
                    kategoriIds: [],
                    retensiAktifTahun: undefined,
                    retensiInaktifTahun: undefined,
                    keteranganAkhir: "",
                    statusAktifKet: "",
                    statusInaktifKet: "",
                    nasibAkhir: "",
                    subbagian: "",
                    files: [],
                    externalLinks: []
                  });
                }} 
                className="p-2 hover:bg-slate-200 rounded-full text-slate-500 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">Nomor Arsip <span className="text-rose-500">*</span></label>
                    <input type="text" 
                      value={newArsip.nomor || ""} onChange={e => setNewArsip({...newArsip, nomor: e.target.value})} 
                      placeholder="e.g. 001/KPU/2026"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm font-semibold" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">Judul Dokumen <span className="text-rose-500">*</span></label>
                    <input type="text" 
                      value={newArsip.nama || ""} onChange={e => setNewArsip({...newArsip, nama: e.target.value})} 
                      placeholder="Nama Dokumen"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm font-semibold" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">Divisi / Subbagian <span className="text-rose-500">*</span></label>
                    <select 
                      value={newArsip.subbagian || ""} onChange={e => setNewArsip({...newArsip, subbagian: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all appearance-none text-sm font-semibold"
                    >
                      <option value="">Pilih Subbagian...</option>
                      <option value="Hukum dan SDM">Hukum dan SDM</option>
                      <option value="Teknis Penyelenggaraan Pemilu">Teknis Penyelenggaraan Pemilu</option>
                      <option value="Perencanaan, Data dan Informasi">Perencanaan, Data dan Informasi</option>
                      <option value="Keuangan, Umum, dan Logistik">Keuangan, Umum, dan Logistik</option>
                    </select>
                  </div>
                  
                  {/* Classification with inline adder */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">Klasifikasi (Multiple)</label>
                    
                    {/* Inline Quick Add */}
                    <div className="flex gap-2 mb-3">
                      <input 
                        type="text" 
                        id="inline-class-input"
                        placeholder="Tambah Klasifikasi baru..." 
                        className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none font-semibold"
                        onKeyDown={async (e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            const val = (e.target as HTMLInputElement).value;
                            if (val.trim()) {
                              await handleAddClassificationInline(val);
                              (e.target as HTMLInputElement).value = "";
                            }
                          }
                        }}
                      />
                      <button 
                        type="button"
                        onClick={async () => {
                          const el = document.getElementById("inline-class-input") as HTMLInputElement;
                          if (el && el.value.trim()) {
                            await handleAddClassificationInline(el.value);
                            el.value = "";
                          }
                        }}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow transition-colors"
                      >
                        Tambah
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl max-h-32 overflow-y-auto">
                      {kategoris.map(k => (
                        <label key={k.id} className="flex items-center gap-2 cursor-pointer bg-white px-2 py-1 rounded border border-slate-200 hover:border-emerald-300 transition-colors">
                          <input type="checkbox" 
                            className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 border-slate-300"
                            checked={newArsip.kategoriIds?.includes(k.id) || false}
                            onChange={(e) => {
                              const current = newArsip.kategoriIds || [];
                              if (e.target.checked) setNewArsip({...newArsip, kategoriIds: [...current, k.id]});
                              else setNewArsip({...newArsip, kategoriIds: current.filter(id => id !== k.id)});
                            }}
                          />
                          <span className="text-xs font-semibold text-slate-700">{k.nama}</span>
                        </label>
                      ))}
                      {kategoris.length === 0 && <span className="text-xs text-slate-400 italic">Belum ada klasifikasi. Ketik di atas untuk membuat.</span>}
                    </div>
                  </div>

                  {/* Multi File Attachment Section */}
                  <div className="pt-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">File Digital (GCS) <span className="text-slate-400 font-normal">(Bisa banyak file)</span></label>
                    <div 
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={async (e) => {
                        e.preventDefault();
                        if (e.dataTransfer.files) {
                          await handleFilesUpload(e.dataTransfer.files);
                        }
                      }}
                      className="relative border-2 border-dashed border-slate-200 rounded-xl p-4 bg-slate-50 flex flex-col items-center justify-center hover:bg-slate-100 hover:border-emerald-300 transition-all group cursor-pointer"
                    >
                      <input 
                        type="file" 
                        multiple 
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" 
                        onChange={async (e) => {
                          if (e.target.files) {
                            await handleFilesUpload(e.target.files);
                          }
                        }} 
                      />
                      <Upload className="w-6 h-6 text-slate-400 group-hover:text-emerald-500 transition-colors mb-2" />
                      <p className="text-xs font-bold text-slate-600 text-center">
                        Pilih File atau Seret ke Sini
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">Disimpan di Google Cloud Storage</p>
                    </div>

                    {/* Progress upload queue */}
                    {uploadingFiles.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        {uploadingFiles.map((fname, idx) => (
                          <div key={idx} className="flex items-center gap-2 text-[10px] text-amber-600 bg-amber-50 p-2 rounded-lg border border-amber-100 animate-pulse">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Mengunggah "{fname}"...</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Display attached files list */}
                    {newArsip.files && newArsip.files.length > 0 && (
                      <div className="mt-2.5 space-y-1.5">
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">File Terlampir ({newArsip.files.length}):</p>
                        <div className="space-y-1.5 max-h-32 overflow-y-auto">
                          {newArsip.files.map((file, idx) => (
                            <div key={idx} className="flex items-center justify-between p-2 bg-emerald-50 border border-emerald-100 rounded-lg text-xs font-semibold">
                              <a 
                                href={file.url} 
                                target="_blank" 
                                rel="noopener noreferrer" 
                                className="flex items-center gap-1.5 text-emerald-800 hover:underline truncate max-w-[85%]"
                              >
                                <FileText className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                                <span className="truncate">{file.name}</span>
                              </a>
                              <button 
                                type="button"
                                onClick={() => {
                                  setNewArsip(prev => ({
                                    ...prev,
                                    files: (prev.files || []).filter((_, i) => i !== idx)
                                  }));
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">Tanggal Dibuat <span className="text-rose-500">*</span></label>
                    <input type="date" 
                      value={newArsip.tanggalDibuat || ""} onChange={e => setNewArsip({...newArsip, tanggalDibuat: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm font-semibold" />
                  </div>

                  {/* Optional Status Fields */}
                  <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-200/60 space-y-3">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wide border-b border-slate-200/55 pb-1">Keterangan Status Tambahan (Bisa Kosong)</p>
                    
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1 uppercase tracking-wider">Status Aktif</label>
                      <input 
                        type="text" 
                        value={newArsip.statusAktifKet || ""} 
                        onChange={e => setNewArsip({...newArsip, statusAktifKet: e.target.value})} 
                        placeholder="Contoh: Aktif s/d 2028"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-xs font-semibold" 
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1 uppercase tracking-wider">Status Inaktif</label>
                      <input 
                        type="text" 
                        value={newArsip.statusInaktifKet || ""} 
                        onChange={e => setNewArsip({...newArsip, statusInaktifKet: e.target.value})} 
                        placeholder="Contoh: Inaktif s/d 2033"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-xs font-semibold" 
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1 uppercase tracking-wider">Nasib Akhir</label>
                      <input 
                        type="text" 
                        value={newArsip.nasibAkhir || ""} 
                        onChange={e => setNewArsip({...newArsip, nasibAkhir: e.target.value})} 
                        placeholder="Contoh: Musnah, Permanen"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-xs font-semibold" 
                      />
                    </div>
                  </div>

                  {/* Multi External Link Section */}
                  <div className="pt-2">
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">Tautan Eksternal <span className="text-slate-400 font-normal">(Bisa banyak link)</span></label>
                      <button 
                        type="button"
                        onClick={() => {
                          setNewArsip(prev => ({
                            ...prev,
                            externalLinks: [...(prev.externalLinks || []), { nama: "", url: "" }]
                          }));
                        }}
                        className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" /> Tambah Tautan
                      </button>
                    </div>

                    <div className="space-y-2.5 max-h-44 overflow-y-auto pr-1">
                      {(newArsip.externalLinks || []).map((lnk, idx) => (
                        <div key={idx} className="flex gap-2 items-start bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                          <div className="flex-1 space-y-1.5">
                            <input 
                              type="text"
                              value={lnk.nama}
                              onChange={e => {
                                const arr = [...(newArsip.externalLinks || [])];
                                arr[idx].nama = e.target.value;
                                setNewArsip(prev => ({ ...prev, externalLinks: arr }));
                              }}
                              placeholder="Nama Tautan (Contoh: Drive Dokumen)"
                              className="w-full px-3 py-1 text-xs bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-semibold"
                            />
                            <input 
                              type="url"
                              value={lnk.url}
                              onChange={e => {
                                const arr = [...(newArsip.externalLinks || [])];
                                arr[idx].url = e.target.value;
                                setNewArsip(prev => ({ ...prev, externalLinks: arr }));
                              }}
                              placeholder="https://..."
                              className="w-full px-3 py-1 text-xs bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-semibold"
                            />
                          </div>
                          <button 
                            type="button"
                            onClick={() => {
                              setNewArsip(prev => ({
                                ...prev,
                                externalLinks: (prev.externalLinks || []).filter((_, i) => i !== idx)
                              }));
                            }}
                            className="text-slate-400 hover:text-rose-600 p-1"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                      {(newArsip.externalLinks || []).length === 0 && (
                        <p className="text-[11px] text-slate-400 italic text-center py-2 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">Belum ada tautan eksternal dilampirkan.</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
              <button 
                onClick={() => {
                  setShowFormModal(false);
                  setNewArsip({
                    tanggalDibuat: new Date().toISOString().split('T')[0],
                    kategoriIds: [],
                    retensiAktifTahun: undefined,
                    retensiInaktifTahun: undefined,
                    keteranganAkhir: "",
                    statusAktifKet: "",
                    statusInaktifKet: "",
                    nasibAkhir: "",
                    subbagian: "",
                    files: [],
                    externalLinks: []
                  });
                }}
                className="px-5 py-2.5 rounded-xl font-semibold text-slate-600 hover:bg-slate-200 transition-colors text-sm"
              >
                Batal
              </button>
              <button 
                onClick={handleSaveArsip}
                className="px-6 py-2.5 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-700 flex items-center gap-2 shadow-md shadow-emerald-900/20 transition-all text-sm"
              >
                Simpan Data Arsip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Form Modal (Link Tab) */}
      {showLinkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="font-display font-bold text-lg text-slate-800">
                {newLink.id ? "Edit Rujukan Link" : "Tambah Rujukan Link Baru"}
              </h3>
              <button onClick={() => {
                  setShowLinkModal(false);
                  setNewLink({ tanggalDibuat: new Date().toISOString().split('T')[0], links: [] });
                }} 
                className="p-2 hover:bg-slate-200 rounded-full text-slate-500 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">Judul Link <span className="text-rose-500">*</span></label>
                <input type="text" 
                  value={newLink.judul || ""} onChange={e => setNewLink({...newLink, judul: e.target.value})} 
                  placeholder="Misal: Drive Dokumen Perencanaan 2026"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm font-semibold" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">Keterangan</label>
                <textarea 
                  value={newLink.keterangan || ""} onChange={e => setNewLink({...newLink, keterangan: e.target.value})} 
                  placeholder="Penjelasan singkat mengenai rujukan link..."
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm font-semibold"
                  rows={2}
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">Daftar Tautan <span className="text-rose-500">*</span></label>
                  <button onClick={() => setNewLink({...newLink, links: [...(newLink.links || []), { nama: "", url: "" }]})} className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1">
                    <Plus className="w-3 h-3" /> Tambah Baris
                  </button>
                </div>
                
                <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
                  {(newLink.links || []).map((lnk, idx) => (
                    <div key={idx} className="flex gap-2 items-start relative bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                      <div className="flex-1 space-y-2">
                        <input type="text"
                          value={lnk.nama}
                          onChange={e => {
                            const arr = [...(newLink.links || [])];
                            arr[idx].nama = e.target.value;
                            setNewLink({...newLink, links: arr});
                          }}
                          placeholder="Nama Label Link"
                          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-semibold"
                        />
                        <input type="url"
                          value={lnk.url}
                          onChange={e => {
                            const arr = [...(newLink.links || [])];
                            arr[idx].url = e.target.value;
                            setNewLink({...newLink, links: arr});
                          }}
                          placeholder="https://..."
                          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-semibold"
                        />
                      </div>
                      <button 
                        onClick={() => {
                          const arr = [...(newLink.links || [])];
                          arr.splice(idx, 1);
                          setNewLink({...newLink, links: arr});
                        }}
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {(newLink.links || []).length === 0 && (
                    <div className="text-center p-4 border border-dashed border-slate-300 rounded-xl text-xs text-slate-500 italic">
                      Belum ada link dimasukkan.
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
              <button 
                onClick={() => {
                  setShowLinkModal(false);
                  setNewLink({ tanggalDibuat: new Date().toISOString().split('T')[0], links: [] });
                }}
                className="px-5 py-2.5 rounded-xl font-semibold text-slate-600 hover:bg-slate-200 transition-colors text-sm"
              >
                Batal
              </button>
              <button 
                onClick={handleSaveLink}
                className="px-6 py-2.5 rounded-xl font-semibold text-white bg-blue-600 hover:bg-blue-700 flex items-center gap-2 shadow-md shadow-blue-900/20 transition-all text-sm"
              >
                Simpan Link
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Category Management Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="font-display font-bold text-lg text-slate-800">Klasifikasi Arsip</h3>
              <button onClick={() => setShowCategoryModal(false)} className="p-2 hover:bg-slate-200 rounded-full text-slate-500 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6">
              <div className="flex gap-2 mb-6">
                <input 
                  type="text" 
                  value={newKategoriName}
                  onChange={e => setNewKategoriName(e.target.value)}
                  placeholder="Nama Klasifikasi Baru..."
                  className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none font-semibold text-sm"
                  onKeyDown={e => e.key === 'Enter' && handleSaveKategori()}
                />
                <button 
                  onClick={handleSaveKategori}
                  className="px-4 py-2.5 bg-slate-900 text-white rounded-xl font-semibold hover:bg-slate-800 transition-colors shadow-sm text-sm"
                >
                  Tambah
                </button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {kategoris.length === 0 ? (
                  <p className="text-center text-sm text-slate-400 py-4 italic">Belum ada klasifikasi tersimpan.</p>
                ) : (
                  kategoris.map(k => (
                    <div key={k.id} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-100 rounded-xl group hover:border-slate-200 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="p-1.5 bg-white rounded-md shadow-sm border border-slate-100">
                          <Tag className="w-4 h-4 text-emerald-600" />
                        </div>
                        <span className="font-semibold text-slate-700 text-xs">{k.nama}</span>
                      </div>
                      <button 
                        onClick={() => handleDeleteKategori(k.id)}
                        className="text-slate-400 hover:text-rose-500 p-1.5 rounded-lg hover:bg-rose-50 transition-colors opacity-100 md:opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 p-6 space-y-5 text-center animate-scale-in">
            <div className="mx-auto w-14 h-14 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center">
              <AlertTriangle className="w-8 h-8" />
            </div>
            
            <div className="space-y-2">
              <h3 className="font-display font-bold text-lg text-slate-900">
                Konfirmasi Hapus {deleteConfirm.type === "arsip" ? "Arsip" : deleteConfirm.type === "link" ? "Link" : "Klasifikasi"}
              </h3>
              <p className="text-slate-500 text-sm leading-relaxed">
                Apakah Anda yakin ingin menghapus <span className="font-bold text-slate-800">"{deleteConfirm.title}"</span> secara permanen? Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 px-4 py-2.5 rounded-xl font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-all text-xs"
              >
                Batal
              </button>
              <button
                onClick={confirmDelete}
                className="flex-1 px-4 py-2.5 rounded-xl font-semibold text-white bg-rose-600 hover:bg-rose-700 transition-all text-xs shadow-sm shadow-rose-900/10"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
