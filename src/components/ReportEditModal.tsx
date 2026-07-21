import React, { useState } from "react";
import ImageViewerModal from "./ImageViewerModal";
import { LaporanHarian } from "../types";
import { loadReports, saveReports, triggerDriveSync } from "../utils/storage";
import { uploadFileToCloud } from "../utils/storageClient";
import { Edit3, Eye, Check, AlertCircle, Save, FileText, Image, CheckSquare, Loader2, Send, Star, Download, CheckCircle } from "lucide-react";

interface ReportEditModalProps {
  isReadonly?: boolean;
  report: LaporanHarian;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ReportEditModal({ report, onClose, onSuccess, isReadonly = false }: ReportEditModalProps) {
  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);
  const [showConfirmSend, setShowConfirmSend] = useState(false);
  const [judul, setJudul] = useState(report.judul);
  const [uraian, setUraian] = useState(report.uraian);
  const [output, setOutput] = useState(report.output);
  const [tanggal, setTanggal] = useState<string>(() => {
    if (report.tanggal) {
      return report.tanggal.split('T')[0];
    }
    return new Date().toISOString().split('T')[0];
  });

  // File states
  const [dokumenName, setDokumenName] = useState(report.dokumenName || "");
  const [dokumenData, setDokumenData] = useState(report.dokumenData || "");
  const [dokumenFileBlob, setDokumenFileBlob] = useState<File | null>(null);
  
  const [fotoName, setFotoName] = useState(report.fotoName || "");
  const [fotoData, setFotoData] = useState(report.fotoData || "");
  const [fotoFileBlob, setFotoFileBlob] = useState<File | null>(null);

  const [noDocNeeded, setNoDocNeeded] = useState(false);

  const [errorText, setErrorText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleDocumentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDokumenName(file.name);
    setDokumenFileBlob(file);
    setDokumenData("selected"); // Marker
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFotoName(file.name);
    setFotoFileBlob(file);
    setFotoData(URL.createObjectURL(file));
  };

  const handleUpdate = async (isSubmitMode: boolean) => {
    setErrorText("");
    setIsSubmitting(true);

    try {
      let finalDokumenData = dokumenFileBlob ? "" : dokumenData;
      let finalFotoData = fotoFileBlob ? "" : fotoData;
      let finalThumbUrl: string | undefined = report.fotoThumbUrl || undefined;

      if (dokumenFileBlob) {
        const res = await uploadFileToCloud(dokumenFileBlob.name, dokumenFileBlob);
        finalDokumenData = res.webViewLink || res.directUrl;
      }

      if (fotoFileBlob) {
        const res = await uploadFileToCloud(fotoFileBlob.name, fotoFileBlob);
        finalFotoData = res.webViewLink || res.directUrl;
        finalThumbUrl = res.thumbUrl;
      }

      // Determine correct status
      let nextStatus: "Draft" | "Pending" | "Disetujui" | "Direvisi" = "Draft";
      if (isSubmitMode) {
        nextStatus = "Pending";
      } else {
        // Keep as draft or revisi
        nextStatus = report.status === "Direvisi" ? "Direvisi" : "Draft";
      }

      const currentReports = loadReports();
      let found = false;
      const updated = currentReports.map((item) => {
        if (item.id === report.id) {
          found = true;
          return {
            ...item,
            judul: judul.trim(),
            uraian: uraian.trim(),
            output: output.trim(),
            tanggal: new Date(tanggal + "T12:00:00").toISOString(),
            dokumenName: dokumenName,
            dokumenData: finalDokumenData,
            fotoName: fotoName,
            fotoData: finalFotoData,
            fotoThumbUrl: finalThumbUrl || null,
            status: nextStatus as any,
            rating: null,
            verifiedBy: null, // Reset verification on edit
            verifiedAt: null,
            updatedAt: new Date().toISOString()
          };
        }
        return item;
      });

      if (!found) {
        updated.push({
            ...report,
            judul: judul.trim(),
            uraian: uraian.trim(),
            output: output.trim(),
            tanggal: new Date(tanggal + "T12:00:00").toISOString(),
            dokumenName: dokumenName,
            dokumenData: finalDokumenData,
            fotoName: fotoName,
            fotoData: finalFotoData,
            fotoThumbUrl: finalThumbUrl || null,
            status: nextStatus as any,
            rating: null,
            verifiedBy: null,
            verifiedAt: null,
            updatedAt: new Date().toISOString()
        });
      }

      await saveReports(updated);
      triggerDriveSync(`Edit_${report.id}_revised.json`, "data_backup", 1850);
      onSuccess();
    } catch (err: any) {
      setErrorText(err.message || "Gagal memperbarui laporan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl w-full max-w-xl shadow-2xl border border-slate-100 overflow-hidden max-h-[90vh] flex flex-col font-sans">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-orange-500 to-orange-600 text-white flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2">
            {isReadonly ? <Eye className="w-5 h-5 text-white" /> : <Edit3 className="w-5 h-5 animate-pulse" />}
            <h3 className="font-bold text-sm uppercase tracking-wide">{isReadonly ? "Detail Laporan Capaian" : "Edit / Revisi Laporan Capaian"}</h3>
          </div>
          <button onClick={onClose} className="text-white hover:text-slate-100 text-2xl font-bold font-sans cursor-pointer focus:outline-none">
            ×
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 no-scrollbar">
          {errorText && (
            <div className="p-3 bg-rose-50 text-rose-800 border border-rose-100 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorText}</span>
            </div>
          )}

          {isReadonly ? (
            <div className="space-y-6">
              <div className="flex justify-between items-start border-b border-slate-100 pb-4">
                <div>
                  <h4 className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mb-1">Nama Pegawai</h4>
                  <p className="text-sm font-bold text-slate-800">{report.authorName}</p>
                </div>
                {report.authorDivisi && (
                  <div className="text-right">
                    <h4 className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mb-1">Divisi</h4>
                    <p className="text-sm font-bold text-slate-800">{report.authorDivisi}</p>
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mb-1">Judul Laporan</h4>
                <p className="text-sm font-bold text-slate-800 leading-snug">{report.judul}</p>
              </div>

              <div>
                <h4 className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mb-1">Uraian / Detail Kegiatan</h4>
                <div className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-100">{report.uraian}</div>
              </div>

              <div>
                <h4 className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mb-1">KPI Output Yang Dicapai</h4>
                <p className="text-sm font-medium text-slate-800">{report.output}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <h4 className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mb-1.5">Data Dukung (Dokumen)</h4>
                  {report.dokumenData ? (
                    <a href={report.dokumenData} target="_blank" rel="noreferrer" className="flex items-center justify-between p-3 border border-slate-200 hover:border-orange-500 hover:bg-orange-50 rounded-xl transition-all cursor-pointer group">
                      <div className="flex items-center gap-3 overflow-hidden">
                        <FileText className="w-5 h-5 text-orange-500 shrink-0" />
                        <span className="text-xs font-bold text-slate-700 truncate group-hover:text-orange-700">{report.dokumenName}</span>
                      </div>
                      <Download className="w-4 h-4 text-slate-400 group-hover:text-orange-600 shrink-0" />
                    </a>
                  ) : (
                    <div className="text-xs text-slate-500 italic p-3 bg-slate-50 rounded-xl border border-dashed border-slate-200">Tidak ada dokumen dilampirkan</div>
                  )}
                </div>
                <div>
                  <h4 className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mb-1.5">Dokumentasi Foto</h4>
                  {report.fotoData ? (
                    <a href={report.fotoData} target="_blank" rel="noreferrer" className="block w-full overflow-hidden rounded-xl border border-slate-200 hover:border-orange-500 transition-all">
                      <img src={report.fotoThumbUrl || report.fotoData} alt="Lampiran" className="w-full h-24 object-cover object-center" />
                    </a>
                  ) : (
                    <div className="text-xs text-slate-500 italic p-3 bg-slate-50 rounded-xl border border-dashed border-slate-200">Tidak ada foto dilampirkan</div>
                  )}
                </div>
              </div>

              {report.rating !== null && report.rating !== undefined && (
                <div className="pt-2 border-t border-slate-100">
                  <h4 className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mb-1.5">Bintang Apresiasi</h4>
                  <div className="flex gap-1 items-center bg-amber-50 inline-flex px-3 py-1.5 rounded-lg border border-amber-100">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={`w-4 h-4 ${i < report.rating! ? "text-amber-500 fill-amber-500" : "text-slate-300 fill-slate-200"}`} />
                    ))}
                    <span className="ml-1.5 text-xs font-bold text-amber-800">{report.rating} / 5</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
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
                    disabled={isReadonly}
                    onClick={() => setTanggal(dateStr)}
                    className={`p-2 rounded-xl border flex flex-col items-center justify-center transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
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
              <label className="block text-xs font-semibold text-slate-700">Judul Laporan</label>
              <span className={`text-[10px] font-bold ${judul.length >= 200 ? 'text-red-500' : 'text-slate-400'}`}>
                {judul.length}/200
              </span>
            </div>
            <input
              disabled={isReadonly}
              type="text"
              maxLength={200}
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-250 outline-none focus:border-orange-500 bg-white"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">Uraian / Detail Kegiatan</label>
              <span className={`text-[10px] font-bold ${uraian.length >= 1000 ? 'text-red-500' : 'text-slate-400'}`}>
                {uraian.length}/1000
              </span>
            </div>
            <textarea
              disabled={isReadonly}
              value={uraian}
              maxLength={1000}
              onChange={(e) => setUraian(e.target.value)}
              rows={4}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-250 outline-none focus:border-orange-500 bg-white leading-relaxed"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">KPI Output Yang Dicapai</label>
              <span className={`text-[10px] font-bold ${output.length >= 100 ? 'text-red-500' : 'text-slate-400'}`}>
                {output.length}/100
              </span>
            </div>
            <input
              disabled={isReadonly}
              type="text"
              maxLength={100}
              value={output}
              onChange={(e) => setOutput(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-250 outline-none focus:border-orange-500 bg-white"
            />
          </div>

          {/* Files inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
             <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">Data Dukung (Dokumen)</label>
                {noDocNeeded ? (
                  <div className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-emerald-300 rounded-2xl bg-emerald-50 text-center h-full">
                    <CheckSquare className="w-6 h-6 text-emerald-400 mb-1.5"/>
                    <span className="text-[10px] font-bold text-emerald-700 max-w-full px-2">Tidak menghasilkan dokumen</span>
                  </div>
                ) : (
                  <label className="cursor-pointer flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-200 hover:border-orange-500 rounded-2xl bg-slate-50/50 hover:bg-white transition-all text-center h-full">
                      <FileText className="w-6 h-6 text-slate-450 mb-1.5"/>
                      <span className="text-[10px] font-bold text-slate-700 truncate max-w-full px-2" title={dokumenName || "Ganti Dokumen"}>
                        {dokumenName || "Ganti Berkas Dokumen"}
                      </span>
                      <span className="text-[8px] text-slate-400 mt-0.5">PDF, Word, Excel, ZIP</span>
                      <input disabled={isReadonly} type="file" className="hidden" onChange={handleDocumentChange} accept=".pdf,.doc,.docx,.xls,.xlsx,.zip" />
                  </label>
                )}
             </div>
             <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">Dokumentasi Foto</label>
                <label className="cursor-pointer flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-200 hover:border-orange-500 rounded-2xl bg-slate-50/50 hover:bg-white transition-all text-center h-full">
                    <Image className="w-6 h-6 text-slate-450 mb-1.5"/>
                    <span className="text-[10px] font-bold text-slate-700 truncate max-w-full px-2" title={fotoName || "Ganti Foto"}>
                      {fotoName || "Ganti Berkas Foto"}
                    </span>
                    <span className="text-[8px] text-slate-400 mt-0.5">PNG, JPG, WEBP</span>
                    <input disabled={isReadonly} type="file" className="hidden" onChange={handlePhotoChange} accept="image/*" />
                </label>
             </div>
          </div>
          
          <div className="pt-2">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input disabled={isReadonly} 
                type="checkbox" 
                checked={noDocNeeded}
                onChange={(e) => {
                  setNoDocNeeded(e.target.checked);
                  if (e.target.checked) {
                    setDokumenName("");
                    setDokumenFileBlob(null);
                    setDokumenData("");
                  }
                }}
                className="w-4 h-4 text-orange-600 rounded border-slate-300 focus:ring-orange-500 cursor-pointer"
              />
              <span className="text-xs font-bold text-slate-700">Pekerjaan Tidak Menghasilkan Berkas/Dokumen.</span>
            </label>
          </div>
          </>
          )}
        </div>

        {/* Action buttons footer */}
        <div className="p-5 bg-slate-50 border-t border-slate-100 flex flex-wrap gap-2.5 justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
          >
            {isReadonly ? "Tutup" : "Batal"}
          </button>
          
          {!isReadonly && (<>
          {/* Simpan Draf */}
          {report.status !== "Draft" && (
            <button
              type="button"
              onClick={() => handleUpdate(false)}
              disabled={isSubmitting}
              className="px-5 py-2 hover:bg-slate-100 disabled:bg-slate-100 disabled:cursor-not-allowed border border-slate-200 text-slate-700 font-extrabold rounded-xl text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{isSubmitting ? "Menyimpan..." : "Simpan Draf"}</span>
            </button>
          )}
          
          {/* Simpan Laporan */}
          <button
            type="button"
            onClick={() => handleUpdate(true)}
            disabled={isSubmitting}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 disabled:cursor-not-allowed text-white font-extrabold rounded-xl text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-md active:scale-95"
          >
            {isSubmitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            <span>{isSubmitting ? "Menyimpan..." : "Simpan Laporan"}</span>
          </button>
          </>)}
        </div>
      
      {selectedImageForModal && (
        <ImageViewerModal
          isOpen={true}
          onClose={() => setSelectedImageForModal(null)}
          imageUrl={selectedImageForModal}
          downloadName="Laporan_Foto.webp"
        />
      )}

</div>
    </div>
  );
}
