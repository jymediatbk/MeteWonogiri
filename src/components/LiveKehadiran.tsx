import React, { useState, useEffect } from "react";
import { UserProfile, PresensiRecord } from "../types";
import { Clock, UserCheck, MapPin } from "lucide-react";

interface LiveKehadiranProps {
  users: UserProfile[];
  presensiRecords: PresensiRecord[];
  getWibDateStr: () => string;
  type?: "Pegawai" | "Pegawai Pendukung";
}

export default function LiveKehadiran({
  users,
  presensiRecords,
  getWibDateStr,
  type,
}: LiveKehadiranProps) {
  const [liveUsers, setLiveUsers] = useState<
    { user: UserProfile; record: PresensiRecord }[]
  >([]);

  useEffect(() => {
    const todayStr = getWibDateStr();

    // Check if current time is past 20:00 WIB
    const now = new Date();
    // Convert current time to WIB (UTC+7)
    const wibTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    const hoursWIB = wibTime.getUTCHours();

    // If it's past 20:00 WIB, reset/clear the display (as requested)
    if (hoursWIB >= 20) {
      setLiveUsers([]);
      return;
    }

    // Filter valid records
    const todaysRecords = presensiRecords.filter(
      (r) =>
        r.date === todayStr &&
        !r._deleted &&
        r.checkInTime && // Has clocked in
        !r.checkOutTime, // Has NOT clocked out yet
    );

    // Map to user data and sort by arrival time
    const active = todaysRecords
      .map((record) => {
        const user = users.find((u) => {
          if (u.id !== record.userId) return false;
          if (u.jabatan === "Jagat saksana") return false;
          if (type === "Pegawai Pendukung" && u.jabatan !== "Pegawai Pendukung") return false;
          if (type === "Pegawai" && u.jabatan === "Pegawai Pendukung") return false;
          return true;
        });
        return { user, record };
      })
      .filter((item) => item.user !== undefined) as {
      user: UserProfile;
      record: PresensiRecord;
    }[];

    // Sort by checkInTime ascending (earliest first)
    active.sort((a, b) => {
      const timeA = new Date(a.record.checkInTime!).getTime();
      const timeB = new Date(b.record.checkInTime!).getTime();
      return timeA - timeB;
    });

    setLiveUsers(active);
  }, [users, presensiRecords, getWibDateStr, type]);

  const formatTime = (isoVal?: string) => {
    if (!isoVal) return "-";
    try {
      // Detect legacy records where local WIB time was mistakenly appended with .000Z
      if (false) {
        const match = isoVal.match(/T(\d{2}):(\d{2})/);
        if (match) {
          return `${match[1]}:${match[2]} WIB`;
        }
      }
      return (
        new Date(isoVal).toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Asia/Jakarta",
        }) + " WIB"
      );
    } catch (e) {
      return "-";
    }
  };

  if (liveUsers.length === 0) {
    return (
      <div className="bg-white border border-slate-100 rounded-3xl p-10 text-center shadow-sm">
        <UserCheck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h3 className="text-lg font-bold text-slate-600">
          Belum Ada Pegawai Hadir
        </h3>
        <p className="text-sm text-slate-400 mt-1">
          Daftar pegawai yang sedang aktif akan muncul di sini. Tampilan akan
          reset pada 20:00 WIB.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-3xl p-6 shadow-sm">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            Monitor Kehadiran Live {type === "Pegawai Pendukung" ? "Pegawai Pendukung" : type === "Pegawai" ? "Pegawai" : ""}
          </h3>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Pegawai yang sudah datang dan belum pulang. Reset otomatis pukul
            20:00 WIB.
          </p>
        </div>
        <div className="bg-emerald-100 text-emerald-700 px-3 py-1.5 rounded-xl text-xs font-bold shadow-sm">
          {liveUsers.length} Pegawai Aktif
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {liveUsers.map((item, index) => (
          <div
            key={item.user.id}
            className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-start gap-4 hover:border-emerald-200 hover:shadow-md transition-all"
          >
            <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-100 border-2 border-emerald-100 shrink-0">
              {item.user.fotoProfile ? (
                <img
                  src={item.user.fotoProfile}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-emerald-50 text-emerald-600 font-bold text-lg">
                  {item.user.namaLengkap.charAt(0)}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-bold text-sm text-slate-800 truncate">
                {item.user.namaLengkap}
              </h4>
              <p className="text-[10px] font-medium text-slate-500 truncate mb-2">
                {item.user.jabatan}
              </p>

              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 w-fit px-2 py-1 rounded-lg">
                <Clock className="w-3.5 h-3.5" />
                {formatTime(item.record.checkInTime)}
              </div>
              <p className="text-[9px] text-slate-400 mt-1.5 font-medium flex items-center gap-1">
                Urutan Datang: #{index + 1}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
