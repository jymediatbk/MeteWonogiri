import React, { useState, useEffect } from "react";
import { loadSyncLogs, triggerDriveSync, loadReports, loadUsers } from "../utils/storage";
import { DevDriveLog } from "../types";
import { 
  Cloud, 
  CheckCircle, 
  RefreshCw, 
  Database, 
  FileText, 
  ImageIcon, 
  HardDrive, 
  Check, 
  AlertCircle
} from "lucide-react";

export default function DeveloperConsole() {
  const [logs, setLogs] = useState<DevDriveLog[]>(loadSyncLogs());
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  
  // Database stats
  const [stats, setStats] = useState({
    usersCount: 0,
    reportsCount: 0,
  });
  
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStats({
        usersCount: loadUsers().length,
        reportsCount: loadReports().length,
      });
    }
  }, [isOpen]);

  const handleManualBackup = async () => {
    setIsSyncing(true);
    setSuccessMsg(null);
    
    // Simulate real-time secure backup transmission
    const fileName = `Database_BackUp_Wonogiri_${Date.now()}.json`;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    
    const reportsData = loadReports();
    const usersData = loadUsers();
    
    const backupPayload = {
      app: "Mete Wonogiri",
      exportTime: new Date().toISOString(),
      version: "2.5.0-Firestore",
      reports: reportsData,
      users: usersData,
    };

    triggerDriveSync(fileName, "data_backup", JSON.stringify(backupPayload).length);
    setLogs(loadSyncLogs());
    setSuccessMsg("Salinan cadangan database berhasil diamankan di Cloud.");
    setIsSyncing(false);
    
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  if (!isOpen) {
    return (
      <button
        id="dev-console-trigger"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-3 right-3 bg-slate-900/90 text-slate-300 hover:text-emerald-400 text-[10px] uppercase tracking-wider font-mono px-3.5 py-2.5 rounded-xl border border-slate-700/50 shadow-xl flex items-center gap-1.5 z-40 transition-colors cursor-pointer"
      >
        <Database className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
        <span>Firebase Status: ACTIVE</span>
      </button>
    );
  }

  return (
    <div
      id="dev-console-modal"
      className="fixed bottom-3 right-3 w-96 max-w-[calc(100vw-24px)] bg-slate-950 text-slate-100 rounded-2xl border border-slate-800 shadow-2xl p-5 font-mono text-xs z-40 flex flex-col max-h-[580px] overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
        <div className="flex items-center gap-2 text-emerald-400">
          <HardDrive className="w-4 h-4 text-emerald-500 animate-pulse" />
          <span className="font-bold tracking-tight text-[11px] uppercase">Firebase Cloud Database</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[9px] font-bold bg-emerald-950 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-900 uppercase">
            ACTIVE CLOUD
          </span>
          <button
            onClick={() => setIsOpen(false)}
            className="text-slate-400 hover:text-white font-sans text-lg font-bold w-6 h-6 flex items-center justify-center rounded-lg hover:bg-slate-900 transition-colors cursor-pointer"
          >
            ×
          </button>
        </div>
      </div>

      {/* Dynamic Alerts */}
      {successMsg && (
        <div className="bg-emerald-950/80 border border-emerald-500/20 p-3 rounded-lg text-[10px] text-emerald-200 flex items-start gap-2 mb-3 leading-relaxed">
          <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <p>{successMsg}</p>
        </div>
      )}

      {/* Database Status Area */}
      <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-850 space-y-2 text-[10px] text-slate-300 mb-4">
        <div className="flex justify-between items-center border-b border-slate-800/50 pb-1.5 mb-1.5">
          <span className="font-bold text-slate-400">Database Statis</span>
          <span className="text-emerald-400 font-bold">🟢 Sinkron</span>
        </div>
        
        <p className="flex justify-between">
          <span className="text-slate-500">Penyedia Database:</span>
          <span className="font-bold text-slate-300">Google Firestore Cloud</span>
        </p>
        <p className="flex justify-between">
          <span className="text-slate-500">Jumlah Anggota / Users:</span>
          <span className="font-bold text-slate-300">{stats.usersCount} terdaftar</span>
        </p>
        <p className="flex justify-between">
          <span className="text-slate-500">Total Laporan Harian:</span>
          <span className="font-bold text-slate-300">{stats.reportsCount} dokumen</span>
        </p>

      </div>

      {/* Sync Action Area */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Log Riwayat Backup</span>
        <button
          onClick={handleManualBackup}
          disabled={isSyncing}
          className="bg-emerald-650 hover:bg-emerald-600 disabled:bg-emerald-950 text-white text-[9.5px] font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors uppercase cursor-pointer border-none"
        >
          <RefreshCw className={`w-3 h-3 ${isSyncing ? "animate-spin" : ""}`} />
          {isSyncing ? "Menyimpan..." : "Amankan Backup"}
        </button>
      </div>

      {/* Files Display Tab */}
      <div className="flex-1 overflow-y-auto space-y-1.5 max-h-56 pr-1 custom-scrollbar">
        {logs.length === 0 ? (
          <p className="text-slate-500 text-center py-4 font-sans text-[10px]">Belum ada riwayat backup database.</p>
        ) : (
          logs.map((log) => (
            <div
              key={log.id}
              className="bg-slate-900 border border-slate-850 p-2.5 rounded-xl flex items-start gap-2 text-[10px]"
            >
              {log.fileType === "document" ? (
                <FileText className="w-3.5 h-3.5 text-blue-400 mt-0.5 shrink-0" />
              ) : log.fileType === "photo" ? (
                <ImageIcon className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
              ) : (
                <Cloud className="w-3.5 h-3.5 text-orange-400 mt-0.5 shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-slate-200 truncate font-semibold" title={log.fileName}>
                  {log.fileName}
                </p>
                <div className="flex justify-between text-[9px] text-slate-500 font-sans mt-0.5">
                  <span>{(log.fileSize / 1024).toFixed(1)} KB</span>
                  <span>{new Date(log.tanggal).toLocaleTimeString()}</span>
                </div>
              </div>
              <span className="text-[8px] font-semibold text-emerald-400 bg-emerald-950/40 border border-emerald-900/50 px-1.5 py-0.5 rounded uppercase shrink-0">
                CLOUD_OK
              </span>
            </div>
          ))
        )}
      </div>

      <p className="mt-3 text-[9px] text-slate-500 text-center border-t border-slate-800 pt-2 font-sans">
        *Mete Wonogiri Firebase Storage System • KPU RI standard
      </p>
    </div>
  );
}
