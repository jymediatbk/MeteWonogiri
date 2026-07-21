import React, { useState, useEffect, useRef } from "react";
import { motion } from "motion/react";
import { AlertTriangle, Clock, RefreshCw, LogOut } from "lucide-react";

interface MaintenancePageProps {
  endTime: string;
  startTime?: string;
  type?: "indefinite" | "duration" | "calendar" | string;
  onLogout: () => void;
  onBypass?: () => void;
}

export default function MaintenancePage({ endTime, startTime, type = "indefinite", onLogout, onBypass }: MaintenancePageProps) {
  const [timeLeft, setTimeLeft] = useState("");
  const [elapsedDistance, setElapsedDistance] = useState(0);
  const [clickCount, setClickCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const lastCheckRef = useRef(0);

  const formatDateTime = (dateStr: string) => {
    if (!dateStr || dateStr === "indefinite") return "";
    
    let d = new Date(dateStr);
    
    // If invalid, fallback
    if (isNaN(d.getTime())) {
      const cleanFormat = dateStr.replace('T', ' ').trim();
      d = new Date(`${cleanFormat} GMT+0700`);
    }
    
    if (isNaN(d.getTime())) return dateStr; // raw fallback

    const day = d.getDate().toString().padStart(2, '0');
    const monthItems = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const month = monthItems[d.getMonth()];
    const year = d.getFullYear();
    
    const hh = d.getHours().toString().padStart(2, '0');
    const mm = d.getMinutes().toString().padStart(2, '0');
    
    return `${day}, ${month}, ${year} - ${hh}:${mm} WIB`;
  };

  const handleAlertClick = () => {
    if (onBypass) {
      setClickCount((prev) => {
        const next = prev + 1;
        if (next >= 4) {
          onBypass();
          return 0;
        }
        return next;
      });
      setTimeout(() => setClickCount(0), 3000);
    }
  };

  const checkMaintenanceStatus = async () => {
    try {
      setIsSyncing(true);
      const res = await fetch("/api/db/load?collection=superadmin");
      if (res.ok) {
        const result = await res.json();
        const mode = result.data?.maintenanceMode;
        if (!mode || !mode.enabled) {
          try {
            localStorage.setItem("mete_wonogiri_superadmin", JSON.stringify(result.data));
          } catch (storageErr) {
            console.warn("Failed to update superadmin cache", storageErr);
          }
          window.location.reload();
          return;
        }
      }
    } catch (err) {
      console.warn("Failed to check maintenance status", err);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    // Sync every 120 seconds
    const interval = setInterval(() => {
      checkMaintenanceStatus();
    }, 120000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const updateTimer = () => {
      if (isSyncing) return;
      const now = new Date().getTime();
      
      // If indefinite, calculate elapsed time since started
      if (type === "indefinite" || !endTime || endTime === "indefinite") {
        let start = startTime ? new Date(startTime).getTime() : NaN;
        if (isNaN(start)) {
          let cachedStart = localStorage.getItem("maintenance_start_time");
          if (!cachedStart) {
            cachedStart = now.toString();
            try {
              localStorage.setItem("maintenance_start_time", cachedStart);
            } catch (e) {
              console.warn("Failed to set maintenance_start_time in localStorage", e);
            }
          }
          start = parseInt(cachedStart, 10);
        }
        
        const elapsed = now - start;
        const hours = Math.floor(elapsed / (1000 * 60 * 60));
        const minutes = Math.floor((elapsed % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((elapsed % (1000 * 60)) / 1000);
        
        const hh = hours.toString().padStart(2, '0');
        const mm = minutes.toString().padStart(2, '0');
        const ss = seconds.toString().padStart(2, '0');
        
        setTimeLeft(`Aktif: ${hh}:${mm}:${ss}`);
        return;
      }

      // Treat input as WIB (GMT+7) if timezone is missing
      const parseWIB = (timeStr: string) => {
          if (!timeStr || typeof timeStr !== 'string') return NaN;
          if (timeStr.includes('Z') || timeStr.includes('+') || timeStr.includes('GMT')) {
              const d = new Date(timeStr);
              return isNaN(d.getTime()) ? NaN : d.getTime();
          }
          const cleanFormat = timeStr.replace('T', ' ').trim();
          let d = new Date(`${cleanFormat} GMT+0700`);
          if (isNaN(d.getTime())) {
              d = new Date(timeStr); // fallback if still invalid
          }
          return isNaN(d.getTime()) ? NaN : d.getTime();
      };
      
      const end = parseWIB(endTime);
      if (isNaN(end)) {
        setTimeLeft("--:--:--");
        setElapsedDistance(0);
        return;
      }

      const distance = end - now;
      setElapsedDistance(distance);
      
      if (distance <= 0) {
        setTimeLeft("Memeriksa status sistem...");
        // Auto-check every 5 seconds to prevent rapid loop if server hasn't updated yet
        if (!isSyncing && (now - lastCheckRef.current > 5000)) {
            lastCheckRef.current = now;
            checkMaintenanceStatus();
        }
        return;
      }

      const days = Math.floor(distance / (1000 * 60 * 60 * 24));
      const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);

      const daysStr = days > 0 ? `${days}d ` : '';
      const hh = hours.toString().padStart(2, '0');
      const mm = minutes.toString().padStart(2, '0');
      const ss = seconds.toString().padStart(2, '0');

      setTimeLeft(`${daysStr}${hh}:${mm}:${ss}`);
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [endTime, startTime, type, isSyncing]);

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-4 text-center font-sans select-none">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 shadow-2xl relative overflow-hidden"
      >
        {/* Decorative ambient background light */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Yellow Warning alert icon with click counter to trigger bypass */}
        <div className="flex justify-center mb-6 relative z-10">
          <button 
            type="button"
            onClick={handleAlertClick} 
            className="bg-amber-500/10 hover:bg-amber-500/20 active:scale-95 transition-all p-4 rounded-full border border-amber-500/20"
            title="Sistem dalam Pemeliharaan"
          >
            <AlertTriangle className="w-12 h-12 text-amber-500 animate-pulse" />
          </button>
        </div>

        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-3 text-slate-100">
          Pemeliharaan Sistem
        </h1>
        <p className="text-sm text-slate-400 mb-6 leading-relaxed">
          Portal Daily Output Log KPU Wonogiri sedang dalam proses pemeliharaan berkala untuk mengoptimalkan database dan pembaruan fitur keamanan.
        </p>

        {/* Timer Box Container */}
        <div className="bg-slate-950 rounded-2xl p-5 border border-slate-800/80 mb-6 relative overflow-hidden flex flex-col items-center">
          <div className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-1.5 flex items-center justify-center gap-1">
             {isSyncing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Clock className="w-3.5 h-3.5" />}
            {type === "indefinite" ? "Pemeliharaan Tanpa Batas Waktu" : "Estimasi Hitung Mundur Selesai"}
          </div>
          
          <div className={`text-3xl font-extrabold font-mono text-white tracking-wider my-1 ${isSyncing ? 'animate-pulse' : ''} ${timeLeft === "Memeriksa status sistem..." ? 'text-[16px] text-amber-400' : ''}`}>
            {timeLeft}
          </div>

          {type === "indefinite" && startTime && (
            <div className="text-[11px] text-slate-400 mt-2 border-t border-slate-800/60 pt-2 font-medium">
              Diaktifkan sejak: <span className="text-amber-400 font-semibold">{formatDateTime(startTime)}</span>
            </div>
          )}

          {Math.abs(elapsedDistance) > 0 && type !== "indefinite" && (
            <div className={`text-[10px] text-slate-300 mt-1 ${timeLeft === "Memeriksa status sistem..." ? "hidden" : ""}`}>
              (Hitung {elapsedDistance > 0 ? "mundur" : "maju"}: {Math.floor(Math.abs(elapsedDistance) / (1000 * 60))} menit {Math.floor((Math.abs(elapsedDistance) % (1000 * 60)) / 1000)} detik)
            </div>
          )}

          {type !== "indefinite" && endTime && (
            <div className="text-[11px] text-slate-400 mt-2 border-t border-slate-800/60 pt-2 font-medium w-full text-center">
              Selesai pada: <span className="text-indigo-400 font-semibold truncate block max-w-[280px] mx-auto" title={formatDateTime(endTime)}>{formatDateTime(endTime)}</span>
            </div>
          )}
        </div>

        {/* Informative notice */}
        <p className="text-xs text-slate-500 mb-6 bg-slate-950/40 py-2.5 px-4 rounded-xl border border-slate-800/30">
          Seluruh sesi pengguna telah dialihkan dengan aman. Akses akan dibuka secara otomatis saat pemeliharaan selesai dilakukan.
        </p>

        {/* Game and actions division */}
        <div className="border-t border-slate-800/80 pt-6 space-y-5">
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-2.5">
              Sambil Menunggu, Mainkan Game Klik Kotak
            </span>
            <div className="flex justify-center">
              <SimpleGame />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-3">
            <button
              type="button"
              onClick={() => {
                  checkMaintenanceStatus();
              }}
              disabled={isSyncing}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white font-semibold rounded-xl text-xs transition duration-250 active:scale-95 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
              <span>{isSyncing ? "Menyinkronkan..." : "Cek Status"}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-rose-950/50 hover:bg-rose-900 border border-rose-900/40 text-rose-200 font-semibold rounded-xl text-xs transition duration-250 active:scale-95 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log Out</span>
            </button>
          </div>
        </div>

        {clickCount > 0 && (
          <div className="absolute bottom-2 left-0 right-0 text-[9px] text-slate-600">
            Klik {4 - clickCount}x lagi untuk melompati mode pemeliharaan
          </div>
        )}
      </motion.div>
    </div>
  );
}

function SimpleGame() {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [score, setScore] = useState(0);

  const handleMove = () => {
    setPosition({
      x: Math.random() * 120 - 60,
      y: Math.random() * 120 - 60
    });
    setScore(score + 1);
  };

  return (
    <div 
      onClick={handleMove}
      className="relative w-full max-w-[240px] h-32 bg-slate-950/80 rounded-2xl flex items-center justify-center cursor-pointer overflow-hidden border border-slate-800/50"
    >
      <span className="text-[10px] text-slate-400 absolute top-2 select-none font-medium">
        Klik kotak indigo untuk skor (Skor: <span className="text-amber-400 font-bold">{score}</span>)
      </span>
      <motion.div
        animate={{ x: position.x, y: position.y }}
        transition={{ type: "spring", stiffness: 350, damping: 22 }}
        className="w-10 h-10 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-600/30 flex items-center justify-center border border-indigo-400/20"
      />
    </div>
  );
}
