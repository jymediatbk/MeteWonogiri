import React, { useState, useEffect, useContext } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import DokumenLaporanEditor from "./DokumenLaporanEditor";
import { UserProfile, LaporanHarian, LaporanTipe, DokumenLaporan } from "../types";
import { NotificationContext } from "../App";
import { loadReports, saveReports, triggerDriveSync } from "../utils/storage";
import { uploadFileToCloud } from "../utils/storageClient";
import { 
  FileText, 
  Image, 
  Check, 
  AlertCircle, 
  ArrowLeft, 
  ArrowRight, 
  Sparkles, 
  CheckSquare, 
  Loader2, 
  Send,
  Save,
  CheckCircle2,
  Plus,
  Trash,
  Link
} from "lucide-react";

interface ReportCreatorProps {
  currentUser: UserProfile;
  initialReport?: LaporanHarian;
  onSuccess: (redirectToPending?: boolean) => void;
}

export default function ReportCreator({ currentUser, initialReport, onSuccess }: ReportCreatorProps) {
  const showNotification = useContext(NotificationContext);
  const [step, setStep] = useState(1);
  const [draftId, setDraftId] = useState<string | null>(initialReport?.id || null);
  
  // Stage 1 Fields
  const [tanggal, setTanggal] = useState<string>(() => {
    if (initialReport?.tanggal) {
      return initialReport.tanggal.split('T')[0];
    }
    return new Date().toISOString().split('T')[0];
  });
  const [judul, setJudul] = useState(initialReport?.judul || "");
  const [uraian, setUraian] = useState(initialReport?.uraian || "");
  const [output, setOutput] = useState(initialReport?.output || "");
  const [externalLinks, setExternalLinks] = useState<{ title: string; url: string }[]>(initialReport?.externalLinks || []);
  
  // Jagat Saksana Fields
  const [jenisLaporan, setJenisLaporan] = useState<LaporanTipe>(initialReport?.jenisLaporan || "Laporan Harian");
  const [catatanPenahbisan, setCatatanPenahbisan] = useState(initialReport?.catatanPenahbisan || "");

  // Stage 2 Fields (Document)
  const [dokumenName, setDokumenName] = useState(initialReport?.dokumenName || "");
  const [dokumenData, setDokumenData] = useState(initialReport?.dokumenData || "");
  const [dokumenFileBlob, setDokumenFileBlob] = useState<File | null>(null);
  const [dokumenSize, setDokumenSize] = useState<number | null>(initialReport?.dokumenSize || null);

  // Stage 3 Fields (Photo)
  const [fotoName, setFotoName] = useState(initialReport?.fotoName || "");
  const [fotoData, setFotoData] = useState(initialReport?.fotoData || "");
  const [fotoFileBlob, setFotoFileBlob] = useState<File | null>(null);
  const [fotoSize, setFotoSize] = useState<number | null>(initialReport?.fotoSize || null);

  const [noDocNeeded, setNoDocNeeded] = useState(false);

  // Statuses
  const [errorText, setErrorText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [docProgress, setDocProgress] = useState(0);
  const [photoProgress, setPhotoProgress] = useState(0);

  const [unattachedDocs, setUnattachedDocs] = useState<DokumenLaporan[]>([]);
  const [showDocEditor, setShowDocEditor] = useState(false);
  const [selectedDokumenId, setSelectedDokumenId] = useState<string | null>(null);

  const [showConfirmSend, setShowConfirmSend] = useState(false);
  const [isLoadingOverlay, setIsLoadingOverlay] = useState(false);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);

  const handleResetForm = () => {
    setStep(1);
    setDraftId(null);
    setTanggal(new Date().toISOString().split('T')[0]);
    setJudul("");
    setUraian("");
    setOutput("");
    setExternalLinks([]);
    setJenisLaporan("Laporan Harian");
    setCatatanPenahbisan("");
    setDokumenName("");
    setDokumenData("");
    setDokumenFileBlob(null);
    setDokumenSize(null);
    setFotoName("");
    setFotoData("");
    setFotoFileBlob(null);
    setFotoSize(null);
    setNoDocNeeded(false);
    setErrorText("");
    setIsSubmitting(false);
    setDocProgress(0);
    setPhotoProgress(0);
    setSelectedDokumenId(null);
    setShowConfirmSend(false);
    setIsLoadingOverlay(false);
    setShowSuccessDialog(false);
  };

  useEffect(() => {
    let isMounted = true;
    fetch("/api/db/load?collection=dokumenLaporan")
      .then(r => r.json())
      .then(data => {
        if (!isMounted) return;
        let result = Array.isArray(data.data) ? data.data : (Array.isArray(data) ? data : []);
        const docs = result.filter((d: any) => !d._deleted && !d.attachedToReportId && d.userId === currentUser.id);
        setUnattachedDocs(docs);
      })
      .catch(e => console.error(e));
      
    return () => { isMounted = false; };
  }, [currentUser.id]);

  const isJagatSaksana = currentUser.jabatan === "Jagat saksana";

  const handleDocumentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorText("");
    const file = e.target.files?.[0];
    if (!file) return;

    // Support up to 100MB files dynamically handled by Cloud Storage
    const MAX_DOC_SIZE = 100 * 1024 * 1024;
    if (file.size > MAX_DOC_SIZE) {
      setErrorText("Ukuran berkas dokumen melebihi batas maksimal 100MB.");
      return;
    }

    setDokumenName(file.name);
    setDokumenSize(file.size);
    setDokumenFileBlob(file);
    setDokumenData("selected"); // Temp marker
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorText("");
    const file = e.target.files?.[0];
    if (!file) return;

    const MAX_PHOTO_SIZE = 100 * 1024 * 1024;
    if (file.size > MAX_PHOTO_SIZE) {
      setErrorText("Ukuran berkas foto dokumentasi melebihi batas maksimal 100MB.");
      return;
    }

    setFotoName(file.name);
    setFotoSize(file.size);
    setFotoFileBlob(file);
    // Preview URL
    setFotoData(URL.createObjectURL(file));
  };

  // Internal clean up helper
  const rimbung = (text: string) => {
    return text.replace(/\s+/g, " ");
  };

  const saveAsDraft = async (realDocUrl?: string, realFotoUrl?: string, thumbUrl?: string, nextStatus: "Draft" | "Pending" | "Disetujui" = "Draft") => {
    const currentId = draftId || "draft-" + Math.random().toString(36).substr(2, 9);
    if (!draftId) setDraftId(currentId);

    const draftReport: LaporanHarian = {
      id: currentId,
      userId: currentUser.id,
      authorName: currentUser.namaLengkap,
      authorRole: currentUser.jabatan,
      authorDivisi: currentUser.divisi,
      tanggal: new Date(tanggal + "T12:00:00").toISOString(),
      judul: judul.trim(),
      uraian: rimbung(uraian.trim()),
      output: output.trim(),
      externalLinks: externalLinks.filter(l => l.title.trim() && l.url.trim()),
      dokumenName: dokumenName || null,
      dokumenData: realDocUrl !== undefined ? realDocUrl : (dokumenData === "selected" ? null : dokumenData),
      dokumenSize: dokumenSize,
      fotoName: fotoName || null,
      fotoData: realFotoUrl !== undefined ? realFotoUrl : (fotoData && !fotoData.startsWith("blob:") ? fotoData : null),
      fotoThumbUrl: thumbUrl || null,
      fotoSize: fotoSize,
      status: nextStatus,
      catatanKoreksi: null,
      rating: null,
      verifiedBy: null,
      verifiedAt: null,
      updatedAt: new Date().toISOString()
    };

    if (isJagatSaksana) {
      draftReport.jenisLaporan = jenisLaporan;
      draftReport.catatanPenahbisan = catatanPenahbisan.trim();
      draftReport.authorDivisi = "Keuangan, Umum, dan Logistik";
    }

    // Do not auto approve, respect nextStatus
    draftReport.status = nextStatus;

    const reports = loadReports();
    const existingIndex = reports.findIndex(r => r.id === currentId);
    if (existingIndex >= 0) {
      reports[existingIndex] = draftReport;
    } else {
      reports.unshift(draftReport);
    }
    await saveReports(reports);
    return draftReport;
  };

  // Step 1 -> Step 2
  const handleStep1Next = async () => {
    setErrorText("");
    if (!judul.trim() || !uraian.trim() || !output.trim()) {
      setErrorText("Mohon lengkapi Judul, Uraian, dan Capaian Output Laporan.");
      return;
    }
    if (isJagatSaksana && !catatanPenahbisan.trim()) {
      setErrorText("Mohon isikan Bukti Penyerahan Tugas atau catatan kesiapan jaga Anda.");
      return;
    }

    setIsSubmitting(true);
    try {
      await saveAsDraft();
      showNotification("Draf laporan fase 1 berhasil diperbarui.", "success");
      setStep(2);
    } catch (err: any) {
      setErrorText("Gagal menyimpan draf: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step 2 -> Step 3
  const handleStep2Next = async () => {
    setErrorText("");
    setIsSubmitting(true);
    try {
      let finalDocUrl = dokumenData === "selected" ? null : dokumenData;
      if (dokumenFileBlob) {
        setDocProgress(10);
        const res = await uploadFileToCloud(dokumenFileBlob.name, dokumenFileBlob, (progress) => {
          setDocProgress(Math.round(progress));
        });
        finalDocUrl = res.webViewLink || res.directUrl;
        setDokumenData(finalDocUrl);
      }
      
      await saveAsDraft(finalDocUrl || undefined, undefined, undefined);
      showNotification("Draf dokumen penunjang telah disimpan.", "success");
      setStep(3);
    } catch (err: any) {
      setErrorText("Gagal menyimpan berkas dokumen: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step 3 -> Saves as Draft (Simpan Laporan) OR Sends to Verifikator (Kirim Laporan)
  const handleStep3Finish = async (isSubmitMode: boolean) => {
    setErrorText("");
    setIsSubmitting(true);
    if (isSubmitMode) {
      setIsLoadingOverlay(true);
      setShowConfirmSend(false);
    }
    try {
      let finalFotoUrl = fotoData && !fotoData.startsWith("blob:") ? fotoData : null;
      let finalThumbUrl: string | undefined = undefined;
      
      if (fotoFileBlob) {
        setPhotoProgress(10);
        const res = await uploadFileToCloud(fotoFileBlob.name, fotoFileBlob, (progress) => {
          setPhotoProgress(Math.round(progress));
        });
        finalFotoUrl = res.webViewLink || res.directUrl;
        finalThumbUrl = res.thumbUrl;
        setFotoData(finalFotoUrl);
      }

      const targetStatus = isSubmitMode ? "Pending" : "Draft";
      const savedDraft = await saveAsDraft(undefined, finalFotoUrl || undefined, finalThumbUrl, targetStatus);
      
      if (selectedDokumenId) {
        const { updateDoc, doc } = await import("firebase/firestore");
        await updateDoc(doc(db, "dokumenLaporan", selectedDokumenId), {
          attachedToReportId: savedDraft.id,
          updatedAt: new Date().toISOString()
        });
      }

      // Trigger Drive Backup Sync
      triggerDriveSync(`Backup_Laporan_${currentUser.username}_${Date.now()}.json`, "data_backup", 1800);

      if (isSubmitMode) {
        setIsLoadingOverlay(false);
        setShowSuccessDialog(true);
      } else {
        showNotification("Laporan disimpan sebagai draf di menu 'Laporan Saya' (Dapat diedit).", "success");
        onSuccess();
      }
    } catch (err: any) {
      setErrorText("Gagal menyelesaikan laporan: " + err.message);
      setIsLoadingOverlay(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const prevStep = () => {
    setErrorText("");
    setStep((prev) => prev - 1);
  };

  if (showDocEditor) {
    return (
      <DokumenLaporanEditor
        currentUser={currentUser}
        existingDoc={null}
        reports={[]}
        onBack={() => setShowDocEditor(false)}
      />
    );
  }

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-md p-4 sm:p-6 w-full font-sans transition-all">
      {/* Header Progress Tracker */}
      <div className="mb-8 border-b border-slate-100 pb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-bold text-slate-950 text-xl tracking-tight flex items-center gap-2">
              <Sparkles className="w-5.5 h-5.5 text-orange-500 animate-pulse" />
              {isJagatSaksana ? "Penyusunan Output Jaga & Pengamanan" : "Penyusunan Laporan Capaian Kerja Harian"}
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Arsitektur koordinasi real-time. Laporkan pencapaian kerja atau kendala harian Anda secara berurutan.
            </p>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-full text-[10px] font-mono text-slate-600 self-start">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span>Fase Pembuatan Dokumen Kerja</span>
          </div>
        </div>

        {/* Visual Wizard Progress Steps */}
        <div className="flex items-center justify-between relative w-full pt-4">
          {/* Step 1 */}
          <div className="flex flex-col items-center z-10">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border-2 transition-all duration-300 ${
                step >= 1
                  ? "bg-orange-600 border-orange-600 text-white shadow-lg shadow-orange-100"
                  : "bg-white border-slate-200 text-slate-400"
              }`}
            >
              1
            </div>
            <span className={`text-[10px] font-bold mt-2.5 transition-colors duration-300 ${step >= 1 ? "text-orange-600" : "text-slate-450"}`}>
              Detail Capaian
            </span>
          </div>

          <div className="flex-1 h-0.5 mx-2 bg-slate-100 relative -mt-6">
            <div
              className="absolute left-0 top-0 h-full bg-orange-600 transition-all duration-300"
              style={{ width: step > 1 ? "100%" : "0%" }}
            ></div>
          </div>

          {/* Step 2 */}
          <div className="flex flex-col items-center z-10">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border-2 transition-all duration-300 ${
                step >= 2
                  ? "bg-orange-600 border-orange-600 text-white shadow-lg shadow-orange-100"
                  : "bg-white border-slate-200 text-slate-400"
              }`}
            >
              2
            </div>
            <span className={`text-[10px] font-bold mt-2.5 transition-colors duration-300 ${step >= 2 ? "text-orange-600" : "text-slate-450"}`}>
              Data Dukung
            </span>
          </div>

          <div className="flex-1 h-0.5 mx-2 bg-slate-100 relative -mt-6">
            <div
              className="absolute left-0 top-0 h-full bg-orange-600 transition-all duration-300"
              style={{ width: step > 2 ? "100%" : "0%" }}
            ></div>
          </div>

          {/* Step 3 */}
          <div className="flex flex-col items-center z-10">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border-2 transition-all duration-300 ${
                step >= 3
                  ? "bg-orange-600 border-orange-600 text-white shadow-lg shadow-orange-100"
                  : "bg-white border-slate-200 text-slate-400"
              }`}
            >
              3
            </div>
            <span className={`text-[10px] font-bold mt-2.5 transition-colors duration-300 ${step >= 3 ? "text-orange-600" : "text-slate-450"}`}>
              Dokumentasi Foto
            </span>
          </div>
        </div>
      </div>

      {errorText && (
        <div className="p-4 bg-rose-50 text-rose-800 border border-rose-100 rounded-2xl text-xs flex items-center gap-2.5 mb-6 animate-in fade-in-50">
          <AlertCircle className="w-4.5 h-4.5 text-rose-600 shrink-0" />
          <span>{errorText}</span>
        </div>
      )}

      {/* Wizard Step Body */}
      <div className="bg-slate-50/55 rounded-2xl border border-slate-200/40 p-5 md:p-6 mb-8 min-h-[300px] flex flex-col justify-between">
        {step === 1 && (
          <div className="space-y-5 animate-in fade-in-40 duration-200">
            <div className="flex items-center gap-1.5 border-b border-slate-100 pb-3 mb-2">
              <span className="text-[10px] font-mono font-bold uppercase py-1 px-2.5 bg-orange-100 text-orange-850 rounded-md">Tahap 1</span>
              <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider font-mono">Formulir Log Laporan Kegiatan</h3>
            </div>

            {isJagatSaksana && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b border-dashed border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kategori Bidang Jaga</label>
                  <select
                    value={jenisLaporan}
                    onChange={(e) => setJenisLaporan(e.target.value as LaporanTipe)}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 bg-white font-medium"
                  >
                    <option value="Laporan Harian">Laporan Harian Reguler</option>
                    <option value="Laporan Pengamanan">Laporan Pengamanan Khusus</option>
                    <option value="Laporan Siap Jaga">Laporan Siap Jaga (Masuk Shift)</option>
                    <option value="Laporan Lepas Jaga">Laporan Lepas Jaga (Selesai Shift)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Penilai Otomatis</label>
                  <input
                    type="text"
                    disabled
                    value="Kasubag Keuangan, Umum, dan Logistik"
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-105 text-slate-500 font-bold"
                  />
                </div>
              </div>
            )}

            <div className="space-y-4 pb-24 sm:pb-2">
              {/* Field: Tanggal Kegiatan */}
              <div className="bg-orange-50/50 border border-orange-200/60 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <span className="text-orange-600 text-sm mt-0.5">📅</span>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">Tanggal Kegiatan / Laporan</h4>
                    <p className="text-[10px] text-slate-500 leading-normal mt-0.5">
                      Laporan ini akan secara otomatis terekap dan dikelompokkan ke dalam laporan mingguan, bulanan, serta daftar hasil verifikasi berdasarkan tanggal kegiatan yang Anda tentukan di bawah ini (bukan tanggal kirim atau tanggal verifikasi).
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {Array.from({ length: 7 }, (_, i) => {
                    const d = new Date();
                    d.setDate(d.getDate() - (6 - i));
                    const dateStr = d.toISOString().split("T")[0];
                    const day = d.getDate();
                    const dayName = d.toLocaleDateString("id-ID", { weekday: "short" });
                    const isSelected = tanggal === dateStr;
                    return (
                      <button
                        key={dateStr}
                        type="button"
                        onClick={() => setTanggal(dateStr)}
                        className={`p-2 rounded-xl border flex flex-col items-center justify-center transition-all ${
                          isSelected
                            ? "bg-orange-500 text-white border-orange-500 shadow-md"
                            : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span className="text-[10px] uppercase font-bold opacity-80">{dayName}</span>
                        <span className="text-xl font-black mt-0.5">{day}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="text-xs text-center mt-2 text-slate-500 font-medium bg-slate-50 py-1.5 rounded-lg border border-slate-200">
                  {new Date(tanggal).toLocaleDateString("id-ID", { month: "long", year: "numeric" })}
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Judul Capaian Output Laporan</label>
                  <span className={`text-[10px] font-bold ${judul.length >= 200 ? 'text-red-500' : 'text-slate-400'}`}>
                    {judul.length}/200
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={200}
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  onFocus={(e) => setTimeout(() => e.target.scrollIntoView({ behavior: "smooth", block: "center" }), 300)}
                  placeholder={isJagatSaksana ? "misal: Pengamanan Gudang Logistik Surat Suara Wonogiri" : "misal: Penyandingan Data Hasil Rekapitulasi RKB"}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-250 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 bg-white"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Uraian / Kronologi Serta Detail Kegiatan</label>
                  <span className={`text-[10px] font-bold ${uraian.length >= 1000 ? 'text-red-500' : 'text-slate-400'}`}>
                    {uraian.length}/1000
                  </span>
                </div>
                <textarea
                  value={uraian}
                  maxLength={1000}
                  onChange={(e) => {
                    setUraian(e.target.value);
                    e.target.style.height = 'auto';
                    e.target.style.height = (e.target.scrollHeight) + 'px';
                  }}
                  onFocus={(e) => setTimeout(() => e.target.scrollIntoView({ behavior: "smooth", block: "center" }), 300)}
                  rows={4}
                  placeholder="Deskripsikan proses kerja, kendala yang dihadapi, interaksi koordinasi dinas, serta hasil akhir secara jelas..."
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-250 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 bg-white leading-relaxed resize-none overflow-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Lampirkan Link External (Opsional)</label>
                <div className="space-y-2">
                  {externalLinks.map((link, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={link.title}
                        onChange={(e) => {
                          const newLinks = [...externalLinks];
                          newLinks[index].title = e.target.value;
                          setExternalLinks(newLinks);
                        }}
                        placeholder="Judul Link"
                        className="w-1/3 text-xs px-3 py-2 rounded-lg border border-slate-250 outline-none focus:border-orange-500 bg-white"
                      />
                      <input
                        type="url"
                        value={link.url}
                        onChange={(e) => {
                          const newLinks = [...externalLinks];
                          newLinks[index].url = e.target.value;
                          setExternalLinks(newLinks);
                        }}
                        placeholder="https://..."
                        className="flex-1 text-xs px-3 py-2 rounded-lg border border-slate-250 outline-none focus:border-orange-500 bg-white font-mono"
                      />
                      <button
                        onClick={() => setExternalLinks(externalLinks.filter((_, i) => i !== index))}
                        className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Hapus Link"
                      >
                        <Trash className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => setExternalLinks([...externalLinks, { title: "", url: "" }])}
                    className="flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 transition-colors bg-orange-50 hover:bg-orange-100 px-3 py-2 rounded-lg"
                  >
                    <Plus className="w-4 h-4" /> Tambah Link
                  </button>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">KPI Output Yang Dicapai (Log Kerja)</label>
                  <span className={`text-[10px] font-bold ${output.length >= 100 ? 'text-red-500' : 'text-slate-400'}`}>
                    {output.length}/100
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={100}
                  value={output}
                  onChange={(e) => setOutput(e.target.value)}
                  onFocus={(e) => setTimeout(() => e.target.scrollIntoView({ behavior: "smooth", block: "center" }), 300)}
                  placeholder="misal: 1 Dokumen rekapitulasi terekam / 100% Kondisi Sarana Aman Terkendali"
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-250 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 bg-white"
                />
              </div>

              {isJagatSaksana && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Catatan Khusus Pengamanan & Serah Terima</label>
                  <textarea
                    value={catatanPenahbisan}
                    onChange={(e) => setCatatanPenahbisan(e.target.value)}
                    onFocus={(e) => setTimeout(() => e.target.scrollIntoView({ behavior: "smooth", block: "center" }), 300)}
                    rows={2}
                    placeholder="Tuliskan catatan serah terima kunci gerbang, kelengkapan inventaris taktis pengamanan, serta total shift personil..."
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-250 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 bg-white leading-normal"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5 animate-in fade-in-40 duration-200">
            <div className="flex items-center gap-1.5 border-b border-slate-100 pb-3 mb-2">
              <span className="text-[10px] font-mono font-bold uppercase py-1 px-2.5 bg-orange-100 text-orange-850 rounded-md">Tahap 2</span>
              <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider font-mono">Unggah Berkas / Dokumen Pendukung</h3>
            </div>

            <div className="p-3 bg-emerald-50 border border-emerald-150 rounded-2xl flex items-center gap-2.5 text-[10px] text-emerald-800 font-semibold">
              <Check className="w-4.5 h-4.5 text-emerald-650 shrink-0" />
              <span>Sistem Penyimpanan Terpadu Aktif. File asli akan disimpan aman di pusat cloud storage.</span>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Lampirkan dokumen bukti penunjang (PDF, Word, Excel, ZIP) laporan capaian output untuk keperluan rekapitulasi komisioner.
            </p>

            {noDocNeeded ? (
              <div className="border-2 border-dashed border-emerald-350/80 rounded-2xl p-8 flex flex-col items-center justify-center bg-emerald-50/50 transition-all">
                <CheckSquare className="w-12 h-12 text-emerald-400 mb-3" />
                <p className="text-xs font-bold text-emerald-700">Dikonfirmasi tidak memerlukan berkas lampiran.</p>
              </div>
            ) : (
              <div className="border-2 border-dashed border-slate-350/80 hover:border-orange-500/70 rounded-2xl p-6 flex flex-col items-center justify-center bg-white transition-all">
                <FileText className="w-10 h-10 text-orange-400 mb-3" />
                
                <div className="flex flex-wrap justify-center gap-2 mb-3">
                  <label className="cursor-pointer px-4 py-2 bg-orange-50 hover:bg-orange-100 text-orange-750 text-xs font-bold rounded-xl transition-all border border-orange-200 shadow-xs">
                    Pilih Berkas Dokumen
                    <input type="file" onChange={handleDocumentChange} className="hidden" />
                  </label>
                  <button onClick={() => setShowDocEditor(true)} className="px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold rounded-xl transition-all border border-blue-200 shadow-xs flex items-center gap-1 cursor-pointer">
                    <Plus className="w-3.5 h-3.5" /> Buat Dokumen Baru
                  </button>
                </div>

                {unattachedDocs.length > 0 && (
                  <div className="w-full mt-2 pt-4 border-t border-slate-100">
                    <p className="text-[10px] font-bold text-slate-500 mb-2 text-center uppercase">Pilih dari Dokumen Anda:</p>
                    <div className="flex flex-wrap justify-center gap-2 max-h-[120px] overflow-y-auto custom-scrollbar">
                      {unattachedDocs.map(d => (
                        <button
                          key={d.id}
                          onClick={() => {
                            setDokumenName(d.title + (d.type === "docx" ? ".docx" : ".xlsx"));
                            setDokumenData(d.content);
                            setDokumenSize(1024); // mock size
                            setSelectedDokumenId(d.id);
                          }}
                          className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-medium text-left truncate max-w-[200px]"
                        >
                          📄 {d.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                
                <p className="text-[10px] text-slate-400 mt-3 text-center">Semua Format File Didukung, Maksimal File 100MB</p>

                {dokumenName && (
                  <div className="mt-5 bg-emerald-50/50 border border-emerald-150 px-4 py-3 rounded-2xl flex items-center gap-3 animate-in zoom-in-95">
                    <CheckSquare className="w-5 h-5 text-emerald-650 shrink-0" />
                    <div className="text-left font-sans">
                      <p className="text-xs font-extrabold text-slate-800 truncate max-w-xs md:max-w-md">{dokumenName}</p>
                      <p className="text-[10px] text-emerald-600 font-bold font-mono mt-0.5">
                        {dokumenSize ? `${(dokumenSize / (1024 * 1024)).toFixed(2)} MB` : ""} • Berkas Siap Diunggah
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            <label className="flex items-center gap-2.5 mt-4 cursor-pointer select-none">
              <input 
                type="checkbox" 
                checked={noDocNeeded}
                onChange={(e) => {
                  setNoDocNeeded(e.target.checked);
                  if (e.target.checked) {
                    setDokumenName("");
                    setDokumenSize(null);
                    setDokumenFileBlob(null);
                    setDokumenData("");
                  }
                }}
                className="w-4.5 h-4.5 text-orange-600 rounded border-slate-300 focus:ring-orange-500 cursor-pointer"
              />
              <span className="text-xs font-bold text-slate-700">Pekerjaan Tidak Menghasilkan Berkas/Dokumen.</span>
            </label>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5 animate-in fade-in-40 duration-200">
            <div className="flex items-center gap-1.5 border-b border-slate-100 pb-3 mb-2">
              <span className="text-[10px] font-mono font-bold uppercase py-1 px-2.5 bg-orange-100 text-orange-850 rounded-md">Tahap 3</span>
              <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider font-mono">Unggah Dokumentasi Foto Kegiatan</h3>
            </div>

            <div className="p-3 bg-emerald-50 border border-emerald-150 rounded-2xl flex items-center gap-2.5 text-[10px] text-emerald-800 font-semibold">
              <Check className="w-4.5 h-4.5 text-emerald-650 shrink-0" />
              <span>Sistem Galeri Humas Otomatis Aktif. Foto uncompressed akan didokumentasikan di database sekretariat.</span>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Unggah foto orisinal aktivitas kerja harian sebagai bukti verifikasi yang melandasi perolehan rating atau persetujuan pimpinan.
            </p>

            <div className="border-2 border-dashed border-slate-350/80 hover:border-orange-500/70 rounded-2xl p-8 flex flex-col items-center justify-center bg-white transition-all">
              <Image className="w-12 h-12 text-orange-400 mb-3" />
              <label className="cursor-pointer px-4.5 py-2 bg-orange-50 hover:bg-orange-100 text-orange-750 text-xs font-bold rounded-xl transition-all border border-orange-200 shadow-xs">
                Pilih Berkas Foto
                <input
                  type="file"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
              <p className="text-[10px] text-slate-400 mt-2.5">Semua Format File Didukung, Maksimal File 100MB</p>

              {fotoName && (
                <div className="mt-5 space-y-3 flex flex-col items-center animate-in zoom-in-95">
                  <div className="bg-emerald-50/50 border border-emerald-150 px-4 py-2.5 rounded-xl flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="text-xs font-bold text-slate-800">
                      {fotoName} {fotoSize ? `(${(fotoSize / (1024 * 1024)).toFixed(2)} MB)` : ""}
                    </span>
                  </div>
                  {fotoData && (
                    <div className="w-56 h-36 flex flex-col items-center justify-center bg-slate-50 rounded-2xl border border-slate-200 shadow-md overflow-hidden">
                      {fotoName && (fotoName.toLowerCase().endsWith('.png') || fotoName.toLowerCase().endsWith('.jpg') || fotoName.toLowerCase().endsWith('.jpeg') || fotoName.toLowerCase().endsWith('.webp') || fotoName.toLowerCase().endsWith('.gif')) ? (
                         <img
                           src={fotoData}
                           alt="Preview Dokumentasi"
                           className="w-full h-full object-cover"
                         />
                      ) : (
                         <div className="flex flex-col items-center">
                           <FileText className="w-10 h-10 text-orange-400 mb-2" />
                           <span className="text-[10px] text-slate-500">Pratinjau File</span>
                         </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Action Navigation Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-150">
        <div>
          {step > 1 && (
            <button
              onClick={prevStep}
              disabled={isSubmitting}
              className="px-5 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <ArrowLeft className="w-4 h-4" /> Kembali
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 justify-end">
          {step === 1 && (
            <button
              onClick={handleStep1Next}
              disabled={isSubmitting}
              className="px-6 py-3 bg-orange-600 hover:bg-orange-700 disabled:bg-slate-300 text-white font-extrabold rounded-xl text-xs transition-colors flex items-center gap-1.5 shadow-md shadow-orange-100 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyimpan draf...</span>
                </>
              ) : (
                <>
                  Lanjutkan & Simpan <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          )}

          {step === 2 && (
            <button
              onClick={handleStep2Next}
              disabled={isSubmitting}
              className="px-6 py-3 bg-orange-600 hover:bg-orange-700 disabled:bg-slate-300 text-white font-extrabold rounded-xl text-xs transition-all flex items-center gap-1.5 shadow-md shadow-orange-100 cursor-pointer"
            >
              {isSubmitting ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengunggah Dokumen ({docProgress}%) ...</span>
                </div>
              ) : (
                <>
                  Lanjutkan & Simpan <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          )}

          {step === 3 && (
            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              {/* Simpan Laporan (Saves whole data as Draft) */}
              <button
                onClick={() => handleStep3Finish(false)}
                disabled={isSubmitting}
                className="px-5 py-3 border-2 border-slate-200 hover:bg-slate-50 disabled:bg-slate-100 text-slate-700 font-extrabold rounded-xl text-xs transition-all flex items-center gap-2 cursor-pointer shadow-xs disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 text-slate-500" />
                )}
                <span>{isSubmitting ? "Menyimpan..." : "Simpan Laporan (Draf)"}</span>
              </button>

              {/* Kirim Laporan (Submits to Verifikator) */}
              <button
                onClick={() => setShowConfirmSend(true)}
                disabled={isSubmitting}
                className="px-6 py-3 bg-orange-600 hover:bg-orange-700 disabled:bg-slate-300 disabled:text-slate-500 text-white font-extrabold rounded-xl text-xs transition-all flex items-center gap-2 shadow-md shadow-orange-100 cursor-pointer disabled:cursor-not-allowed disabled:shadow-none active:scale-95 duration-200"
              >
                {isSubmitting ? (
                  <div className="flex items-center gap-1.5">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{fotoFileBlob ? `Mengunggah Foto (${photoProgress}%) ...` : "Memproses Laporan..."}</span>
                  </div>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>
                      {currentUser.jabatan === "Kepala Subbagian" 
                        ? "Kirim ke Sekretaris" 
                        : "Kirim Laporan"}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 1. Confirmation Modal */}
      {showConfirmSend && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[24px] w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200 text-center p-6 md:p-8">
            <div className="w-16 h-16 bg-orange-50 text-orange-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <Send className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2 font-display">
              Kirim Laporan Sekarang?
            </h3>
            <p className="text-sm text-slate-600 mb-8 font-sans leading-relaxed">
              Apakah Anda sudah memeriksa kembali laporan ini? Pastikan seluruh data capaian, dokumentasi, dan berkas pendukung sudah benar. Setelah dikirim, laporan akan masuk ke daftar verifikasi.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmSend(false)}
                className="flex-1 px-6 py-3.5 text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleStep3Finish(true)}
                className="flex-1 px-6 py-3.5 text-sm font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-xl transition-all shadow-lg shadow-orange-600/20 cursor-pointer active:scale-95 duration-150"
              >
                Ya, Kirim
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Loading Overlay */}
      {isLoadingOverlay && (
        <div className="fixed inset-0 z-[1000] bg-slate-900/70 backdrop-blur-md flex flex-col items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full flex flex-col items-center shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="relative flex items-center justify-center">
              <div className="w-20 h-20 border-4 border-orange-100 border-t-orange-600 rounded-full animate-spin" />
              <Loader2 className="w-8 h-8 text-orange-600 absolute animate-pulse animate-spin duration-1000" />
            </div>
            <h3 className="text-lg font-bold text-slate-950 mt-6 font-display text-center">
              Mengirim Laporan Anda
            </h3>
            <p className="text-sm text-slate-500 mt-2 text-center leading-relaxed font-sans">
              {fotoFileBlob 
                ? `Sedang mengunggah foto dokumentasi (${photoProgress}%)...` 
                : dokumenFileBlob 
                ? "Sedang mengunggah dokumen..." 
                : "Sedang menyimpan laporan..."}
            </p>
            <p className="text-xs text-slate-400 mt-4 italic text-center leading-relaxed">
              Mohon tidak menutup halaman ini selama proses penyimpanan berlangsung.
            </p>
          </div>
        </div>
      )}

      {/* 3. Success Dialog */}
      {showSuccessDialog && (
        <div className="fixed inset-0 z-[1100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[24px] w-full max-w-md overflow-hidden shadow-2xl border border-emerald-50 animate-in fade-in zoom-in-95 duration-200 text-center p-8">
            <div className="w-20 h-20 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h3 className="text-2xl font-bold text-slate-900 mb-3 font-display">
              Pengiriman Laporan Berhasil!
            </h3>
            <p className="text-sm text-slate-600 mb-8 font-sans leading-relaxed">
              Laporan Anda berhasil disimpan dan kini berada di daftar antrean <strong>Menunggu Verifikasi</strong>.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleResetForm}
                className="flex-1 px-5 py-3.5 text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition-all cursor-pointer"
              >
                Buat Laporan Baru
              </button>
              <button
                type="button"
                onClick={() => onSuccess(true)}
                className="flex-1 px-5 py-3.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-all shadow-lg shadow-emerald-600/20 cursor-pointer active:scale-95 duration-150"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
