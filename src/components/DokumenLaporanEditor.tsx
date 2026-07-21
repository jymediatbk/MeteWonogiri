import React, { useState, useEffect } from "react";
import { collection, addDoc, setDoc, doc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { DokumenLaporan, UserProfile, LaporanHarian } from "../types";
import { ArrowLeft, Save, Download, FileText, FileSpreadsheet, Plus, Trash } from "lucide-react";
import ReactQuill from "react-quill-new";
import "react-quill-new/dist/quill.snow.css";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

interface Props {
  currentUser: UserProfile;
  existingDoc: DokumenLaporan | null;
  initialType?: "docx" | "xlsx";
  reports: LaporanHarian[];
  onBack: () => void;
}

export default function DokumenLaporanEditor({ currentUser, existingDoc, initialType, reports, onBack }: Props) {
  const [title, setTitle] = useState(existingDoc?.title || "Dokumen Baru");
  const [type, setType] = useState<"docx" | "xlsx">(existingDoc?.type || initialType || "docx");
  const [content, setContent] = useState(existingDoc?.content || "");
  const [attachedToReportId, setAttachedToReportId] = useState<string | null>(existingDoc?.attachedToReportId || null);
  const [isSaving, setIsSaving] = useState(false);

  // For Excel
  const [spreadsheetData, setSpreadsheetData] = useState<string[][]>([]);

  useEffect(() => {
    if (type === "xlsx") {
      try {
        if (existingDoc?.content) {
          setSpreadsheetData(JSON.parse(existingDoc.content));
        } else {
          setSpreadsheetData(Array(10).fill(0).map(() => Array(5).fill("")));
        }
      } catch (e) {
        setSpreadsheetData(Array(10).fill(0).map(() => Array(5).fill("")));
      }
    }
  }, [type, existingDoc]);

  const handleCellChange = (rowIndex: number, colIndex: number, value: string) => {
    const newData = [...spreadsheetData];
    newData[rowIndex][colIndex] = value;
    setSpreadsheetData(newData);
  };

  const addRow = () => {
    const colCount = spreadsheetData[0]?.length || 5;
    setSpreadsheetData([...spreadsheetData, Array(colCount).fill("")]);
  };

  const addCol = () => {
    setSpreadsheetData(spreadsheetData.map(row => [...row, ""]));
  };

  const handleSave = async (andDownload: boolean = false) => {
    if (!title.trim()) {
      alert("Judul dokumen tidak boleh kosong.");
      return;
    }
    
    setIsSaving(true);
    try {
      const finalContent = type === "docx" ? content : JSON.stringify(spreadsheetData);
      
      let docId = existingDoc?.id;
      const docData = {
        userId: currentUser.id,
        title,
        content: finalContent,
        type,
        attachedToReportId,
        createdAt: existingDoc ? existingDoc.createdAt : new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        _deleted: false
      };

      if (docId) {
        await setDoc(doc(db, "dokumenLaporan", docId), docData);
      } else {
        const res = await addDoc(collection(db, "dokumenLaporan"), docData);
        docId = res.id;
      }
      
      if (andDownload) {
        handleDownload(finalContent, type);
      } else {
        alert("Dokumen berhasil disimpan!");
      }
      if (!existingDoc && !andDownload) {
        onBack();
      }
    } catch (e) {
      console.error(e);
      alert("Gagal menyimpan dokumen.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownload = async (finalContent: string, docType: "docx" | "xlsx") => {
    try {
      if (docType === "xlsx") {
        const data = JSON.parse(finalContent);
        const ws = XLSX.utils.aoa_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
        const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        saveAs(new Blob([wbout], { type: "application/octet-stream" }), `${title}.xlsx`);
      } else {
        // Create an HTML document that Word can open
        const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>" + title + "</title></head><body>";
        const footer = "</body></html>";
        const html = header + finalContent + footer;
        
        const blob = new Blob([html], { type: 'application/vnd.ms-word' });
        saveAs(blob, `${title}.doc`); // .doc is often better for html payload
      }
    } catch (e) {
      console.error("Download error:", e);
      alert("Gagal mengunduh dokumen.");
    }
  };

  const modules = {
    toolbar: [
      [{ 'header': [1, 2, 3, 4, 5, 6, false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{ 'color': [] }, { 'background': [] }],
      [{ 'align': [] }],
      [{ 'list': 'ordered'}, { 'list': 'bullet' }],
      [{ 'indent': '-1'}, { 'indent': '+1' }],
      ['link', 'image'],
      ['clean']
    ]
  };

  return (
    <div className="w-full px-4 py-8">
      <div className="flex items-center gap-4 mb-8">
        <button
          onClick={onBack}
          className="p-2 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </button>
        <div>
          <h2 className="text-2xl font-bold text-slate-800">{existingDoc ? "Edit Dokumen" : "Buat Dokumen Baru"}</h2>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 bg-slate-50 flex flex-col md:flex-row gap-4 justify-between">
          <div className="flex-1 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Judul Dokumen</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-sm px-4 py-2.5 rounded-xl border border-slate-300 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 bg-white"
                placeholder="Masukkan judul dokumen..."
              />
            </div>
            
            <div className="flex gap-4">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tipe Dokumen</label>
                <div className="flex gap-2">
                  <div className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border font-bold text-xs bg-slate-50 border-slate-200 ${type === "docx" ? "text-blue-700 border-blue-200 bg-blue-50" : "text-emerald-700 border-emerald-200 bg-emerald-50"}`}>
                    {type === "docx" ? (
                      <><FileText className="w-4 h-4" /> Word (.docx)</>
                    ) : (
                      <><FileSpreadsheet className="w-4 h-4" /> Excel (.xlsx)</>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Lampirkan di Laporan</label>
                <select
                  value={attachedToReportId || ""}
                  onChange={(e) => setAttachedToReportId(e.target.value || null)}
                  className="w-full text-sm px-4 py-2.5 rounded-xl border border-slate-300 outline-none focus:border-orange-500 bg-white"
                >
                  <option value="">-- Jangan Lampirkan Dulu --</option>
                  {reports.filter(r => r.status === "Draft" || r.status === "Direvisi").map(r => (
                    <option key={r.id} value={r.id}>{r.judul} ({new Date(r.tanggal).toLocaleDateString('id-ID')})</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 shrink-0 md:w-48">
            <button
              onClick={() => handleSave(false)}
              disabled={isSaving}
              className="w-full bg-slate-800 hover:bg-slate-900 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> Simpan
            </button>
            <button
              onClick={() => handleSave(true)}
              disabled={isSaving}
              className="w-full bg-orange-600 hover:bg-orange-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" /> Simpan & Unduh
            </button>
          </div>
        </div>

        <div className="min-h-[500px] flex flex-col bg-white">
          {type === "docx" ? (
            <div className="h-full flex-1 flex flex-col">
              <ReactQuill 
                theme="snow" 
                value={content} 
                onChange={setContent} 
                modules={modules}
                className="h-full flex-1 min-h-[500px]"
              />
            </div>
          ) : (
            <div className="p-4 overflow-auto flex-1">
              <div className="mb-4 flex gap-2">
                <button onClick={addRow} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" /> Baris
                </button>
                <button onClick={addCol} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" /> Kolom
                </button>
              </div>
              <div className="inline-block border border-slate-300">
                {spreadsheetData.map((row, rIdx) => (
                  <div key={rIdx} className="flex border-b border-slate-200 last:border-b-0">
                    <div className="w-8 shrink-0 bg-slate-100 border-r border-slate-300 flex items-center justify-center text-[10px] text-slate-500 font-bold">
                      {rIdx + 1}
                    </div>
                    {row.map((cell, cIdx) => (
                      <input
                        key={cIdx}
                        type="text"
                        value={cell}
                        onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                        className="w-32 px-2 py-1.5 border-r border-slate-200 last:border-r-0 text-sm outline-none focus:bg-blue-50"
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
