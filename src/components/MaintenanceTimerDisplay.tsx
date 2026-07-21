import React, { useState, useEffect } from "react";

export default function MaintenanceTimerDisplay({ startTime, endTime, type, onSync }: { startTime?: string, endTime?: string, type?: string, onSync?: () => void }) {
  const [timeLeft, setTimeLeft] = useState("");
  const [elapsedDistance, setElapsedDistance] = useState(0);

  useEffect(() => {
    const updateTimer = () => {
      const now = new Date().getTime();
      
      if (type === "indefinite" || !endTime || endTime === "indefinite") {
        let start = startTime ? new Date(startTime).getTime() : NaN;
        if (isNaN(start)) {
          start = now; // For superadmin view if start is missing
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
        return;
      }

      const days = Math.floor(distance / (1000 * 60 * 60 * 24));
      const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);

      const hh = hours.toString().padStart(2, '0');
      const mm = minutes.toString().padStart(2, '0');
      const ss = seconds.toString().padStart(2, '0');

      if (days > 0) {
        setTimeLeft(`${days} H, ${hh}:${mm}:${ss}`);
      } else {
        setTimeLeft(`${hh}:${mm}:${ss}`);
      }
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [endTime, startTime, type]);

  return (
    <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl mt-3 flex flex-col items-center justify-center relative overflow-hidden shadow-sm">
      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center justify-center gap-1">
        Durasi Pemeliharaan
      </div>
      <div className={`text-2xl font-extrabold font-mono text-white tracking-wider my-1 ${timeLeft === "Memeriksa status sistem..." ? 'text-[14px] text-amber-400' : ''}`}>
        {timeLeft}
      </div>
      
      {Math.abs(elapsedDistance) > 0 && type !== "indefinite" && (
        <div className={`text-[10px] text-slate-300 mt-1 ${timeLeft === "Memeriksa status sistem..." ? "hidden" : ""}`}>
          (Hitung {elapsedDistance > 0 ? "mundur" : "maju"}: {Math.floor(Math.abs(elapsedDistance) / (1000 * 60))} menit {Math.floor((Math.abs(elapsedDistance) % (1000 * 60)) / 1000)} detik)
        </div>
      )}
    </div>
  );
}
