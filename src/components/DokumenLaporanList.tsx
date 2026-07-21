import React, { useState, useEffect } from "react";
import { collection, onSnapshot, updateDoc, doc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { DokumenLaporan, UserProfile, LaporanHarian } from "../types";
import { FileText, FileSpreadsheet, Plus, Paperclip, Trash, Download } from "lucide-react";
import DokumenLaporanEditor from "./DokumenLaporanEditor";
import { saveAs } from "file-saver";
import * as XLSX from "xlsx";

interface Props {
  currentUser: UserProfile;
  reports: LaporanHarian[];
}

export default function DokumenLaporanList({ currentUser, reports }: Props) {
  const [documents, setDocuments] = useState<DokumenLaporan[]>([]);
  const [editingDoc, setEditingDoc] = useState<DokumenLaporan | null>(null);
  const [isCreatingType, setIsCreatingType] = useState<"docx" | "xlsx" | null>(null);
  const [showTypeSelector, setShowTypeSelector] = useState(false);

  const handleDownload = (docItem: DokumenLaporan) => {
    try {
      if (docItem.type === "xlsx") {
        const data = JSON.parse(docItem.content);
        const ws = XLSX.utils.aoa_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
        const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        saveAs(new Blob([wbout], { type: "application/octet-stream" }), `${docItem.title}.xlsx`);
      } else {
        const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>" + docItem.title + "</title></head><body>";
        const footer = "</body></html>";
        const html = header + docItem.content + footer;
        const blob = new Blob([html], { type: 'application/vnd.ms-word' });
        saveAs(blob, `${docItem.title}.doc`);
      }
    } catch (e) {
      console.error(e);
      alert("Gagal mengunduh dokumen.");
    }
  };

  useEffect(() => {
    let isMounted = true;
    fetch("/api/db/load?collection=dokumenLaporan")
      .then(r => r.json())
      .then(data => {
        if (!isMounted) return;
        let result = Array.isArray(data.data) ? data.data : (Array.isArray(data) ? data : []);
        const docs = result
          .filter((d: any) => !d._deleted && d.userId === currentUser.id)
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setDocuments(docs);
      })
      .catch(e => console.error(e));
    return () => { isMounted = false; };
  }, [currentUser.id]);

  if (isCreatingType || editingDoc) {
    return (
      <DokumenLaporanEditor
        currentUser={currentUser}
        existingDoc={editingDoc}
        initialType={isCreatingType || undefined}
        reports={reports}
        onBack={() => {
          setIsCreatingType(null);
          setEditingDoc(null);
        }}
      />
    );
  }

  return (
    <div className="w-full px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Dokumen Laporan</h2>
          <p className="text-sm text-slate-500 mt-1">Kelola dokumen format Word dan Excel Anda</p>
        </div>
        <button
          onClick={() => setShowTypeSelector(true)}
          className="bg-orange-600 hover:bg-orange-700 text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-sm transition-colors flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Buat Dokumen Baru
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {documents.map((docItem) => (
          <div key={docItem.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow group flex flex-col">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className={`p-3 rounded-xl ${docItem.type === "docx" ? "bg-blue-50 text-blue-600" : "bg-emerald-50 text-emerald-600"}`}>
                  {docItem.type === "docx" ? <FileText className="w-6 h-6" /> : <FileSpreadsheet className="w-6 h-6" />}
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-sm line-clamp-1">{docItem.title}</h3>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">{new Date(docItem.createdAt).toLocaleDateString('id-ID')}</p>
                </div>
              </div>
            </div>

            <div className="mt-auto space-y-3">
              {docItem.attachedToReportId ? (
                <div className="text-[11px] font-medium text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-2.5 flex items-center gap-2">
                  <Paperclip className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">Dilampirkan di laporan</span>
                </div>
              ) : (
                <div className="text-[11px] font-medium text-amber-600 bg-amber-50 border border-amber-100 rounded-lg p-2.5 flex items-center gap-2">
                  <span className="truncate">Belum dilampirkan</span>
                </div>
              )}

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => setEditingDoc(docItem)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDownload(docItem)}
                  className="p-2 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors cursor-pointer"
                  title="Unduh"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  onClick={async () => {
                    if (window.confirm("Hapus dokumen ini?")) {
                      await updateDoc(doc(db, "dokumenLaporan", docItem.id), { _deleted: true });
                      setDocuments(prev => prev.filter(d => d.id !== docItem.id));
                    }
                  }}
                  className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                >
                  <Trash className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}

        {documents.length === 0 && (
          <div className="col-span-full py-16 flex flex-col items-center justify-center bg-slate-50 border border-slate-200 border-dashed rounded-3xl text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
              <FileText className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-slate-800 font-bold mb-1">Belum Ada Dokumen</h3>
            <p className="text-sm text-slate-500 max-w-sm">Anda belum membuat dokumen apapun. Klik "Buat Dokumen Baru" untuk memulai.</p>
          </div>
        )}
      </div>

      {showTypeSelector && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6">
              <h3 className="text-lg font-bold text-slate-800 mb-2">Pilih Tipe Dokumen</h3>
              <p className="text-sm text-slate-500 mb-6">Pilih format dokumen yang ingin Anda buat.</p>
              
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => {
                    setIsCreatingType("docx");
                    setShowTypeSelector(false);
                  }}
                  className="flex flex-col items-center p-6 border-2 border-slate-100 hover:border-blue-500 hover:bg-blue-50 rounded-xl transition-all cursor-pointer group"
                >
                  <FileText className="w-10 h-10 text-blue-500 mb-3 group-hover:scale-110 transition-transform" />
                  <span className="font-bold text-slate-700">Word (.docx)</span>
                </button>
                <button
                  onClick={() => {
                    setIsCreatingType("xlsx");
                    setShowTypeSelector(false);
                  }}
                  className="flex flex-col items-center p-6 border-2 border-slate-100 hover:border-emerald-500 hover:bg-emerald-50 rounded-xl transition-all cursor-pointer group"
                >
                  <FileSpreadsheet className="w-10 h-10 text-emerald-500 mb-3 group-hover:scale-110 transition-transform" />
                  <span className="font-bold text-slate-700">Excel (.xlsx)</span>
                </button>
              </div>
            </div>
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                onClick={() => setShowTypeSelector(false)}
                className="px-4 py-2 font-bold text-sm text-slate-600 hover:text-slate-800 transition-colors cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
