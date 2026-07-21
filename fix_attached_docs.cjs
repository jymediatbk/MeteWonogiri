const fs = require('fs');
let content = fs.readFileSync('src/components/AttachedDocuments.tsx', 'utf8');

const replacement = `import React, { useState, useEffect } from "react";
import { DokumenLaporan } from "../types";
import { FileText, FileSpreadsheet } from "lucide-react";
import { saveAs } from "file-saver";
import * as XLSX from "xlsx";

interface Props {
  reportId: string;
}

// Global cache to prevent 1000s of API calls
let globalDokumenCache: DokumenLaporan[] | null = null;
let globalDokumenPromise: Promise<DokumenLaporan[]> | null = null;
let lastFetchTime = 0;

export const fetchAllDokumenLaporan = async (): Promise<DokumenLaporan[]> => {
  const now = Date.now();
  // Cache for 5 seconds to prevent spam
  if (globalDokumenCache && now - lastFetchTime < 5000) {
    return globalDokumenCache;
  }
  if (globalDokumenPromise) return globalDokumenPromise;
  
  globalDokumenPromise = fetch("/api/db/load?collection=dokumenLaporan")
    .then(r => r.json())
    .then(data => {
      let result = Array.isArray(data.data) ? data.data : (Array.isArray(data) ? data : []);
      globalDokumenCache = result.filter((d: any) => !d._deleted);
      lastFetchTime = Date.now();
      globalDokumenPromise = null;
      return globalDokumenCache;
    })
    .catch(e => {
       console.error(e);
       globalDokumenPromise = null;
       return [];
    });
    
  return globalDokumenPromise;
};

export default function AttachedDocuments({ reportId }: Props) {
  const [documents, setDocuments] = useState<DokumenLaporan[]>([]);

  useEffect(() => {
    let isMounted = true;
    fetchAllDokumenLaporan().then(allDocs => {
      if (!isMounted) return;
      setDocuments(allDocs.filter(d => d.attachedToReportId === reportId));
    });
    return () => {
      isMounted = false;
    };
  }, [reportId]);

  const handleDownload = (docItem: DokumenLaporan) => {
    try {
      if (docItem.type === "xlsx") {
        const data = JSON.parse(docItem.content);
        const ws = XLSX.utils.aoa_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
        const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        saveAs(new Blob([wbout], { type: "application/octet-stream" }), \`\${docItem.title}.xlsx\`);
      } else {
        const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>" + docItem.title + "</title></head><body>";
        const footer = "</body></html>";
        const html = header + docItem.content + footer;
        const blob = new Blob([html], { type: 'application/vnd.ms-word' });
        saveAs(blob, \`\${docItem.title}.doc\`);
      }
    } catch (e) {
      console.error(e);
      alert("Gagal mengunduh dokumen.");
    }
  };

  if (documents.length === 0) return null;

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {documents.map(docItem => (
        <button
          key={docItem.id}
          onClick={() => handleDownload(docItem)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg text-xs font-semibold text-slate-700 transition-colors"
          title="Unduh Dokumen"
        >
          {docItem.type === "docx" ? (
            <FileText className="w-3.5 h-3.5 text-blue-600" />
          ) : (
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
          )}
          {docItem.title}
        </button>
      ))}
    </div>
  );
}`;

fs.writeFileSync('src/components/AttachedDocuments.tsx', replacement, 'utf8');
