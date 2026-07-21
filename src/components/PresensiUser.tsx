import React from "react";
import { UserProfile, PresensiRecord } from "../types";
import { Clock, Calendar, ShieldCheck, Info, Star, ChevronLeft, ChevronRight, Table, ArrowLeft, MapPin } from "lucide-react";
import LiveKehadiran from "./LiveKehadiran";

function getWibHourMinute(isoString?: string): { hour: number; minute: number } | null {
  if (!isoString) return null;
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return null;
    const formatter = new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Jakarta"
    });
    const formatted = formatter.format(d);
    const [h, m] = formatted.split(":");
    return { hour: parseInt(h, 10), minute: parseInt(m, 10) };
  } catch (e) {
    return null;
  }
}

interface PresensiUserProps {
  currentUser: UserProfile;
  presensiRecords: PresensiRecord[];
  users?: UserProfile[];
  getWibDateStr?: () => string;
  onRequestPresensi?: (type: "Datang" | "Pulang") => void;
}

export default function PresensiUser({ currentUser, presensiRecords, users, getWibDateStr, onRequestPresensi }: PresensiUserProps) {
  const [viewMode, setViewMode] = React.useState<"histori" | "rekap">("histori");

  const [currentMonth, setCurrentMonth] = React.useState(() => {
    const today = getWibDateStr ? getWibDateStr() : "";
    if (today) {
      return parseInt(today.split("-")[1], 10) - 1; // 0-indexed month
    }
    return new Date().getMonth();
  });

  const [currentYear, setCurrentYear] = React.useState(() => {
    const today = getWibDateStr ? getWibDateStr() : "";
    if (today) {
      return parseInt(today.split("-")[0], 10);
    }
    return new Date().getFullYear();
  });

  const MONTHS_ID = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  const handlePrevMonth = () => {
    setCurrentMonth((prev) => {
      if (prev === 0) {
        setCurrentYear((y) => y - 1);
        return 11;
      }
      return prev - 1;
    });
  };

  const handleNextMonth = () => {
    setCurrentMonth((prev) => {
      if (prev === 11) {
        setCurrentYear((y) => y + 1);
        return 0;
      }
      return prev + 1;
    });
  };

  const myRecords = presensiRecords
    .filter(r => r.userId === currentUser.id && !r._deleted)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const formatTime = (isoVal?: string) => {
    if (!isoVal) return "-";
    try {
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

  const todayStr = getWibDateStr ? getWibDateStr() : new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const todayRecord = presensiRecords.find(r => r.userId === currentUser.id && r.date === todayStr && !r._deleted);

  const getIndonesianDayName = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("id-ID", { weekday: "long" });
    } catch (e) {
      return "";
    }
  };

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const daysList = Array.from({ length: daysInMonth }, (_, i) => {
    const dayNum = i + 1;
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
    return { dayNum, dateStr };
  });

  return (
    <div className="space-y-6">
      {viewMode === "histori" ? (
        <>
          {users && getWibDateStr && (
            <div className="mb-8 space-y-4">
              {currentUser.jabatan === "Kepala Subbagian" && currentUser.divisi === "Hukum dan SDM" ? (
                <>
                  <LiveKehadiran 
                    users={users} 
                    presensiRecords={presensiRecords} 
                    getWibDateStr={getWibDateStr} 
                    type="Pegawai"
                  />
                  <LiveKehadiran 
                    users={users} 
                    presensiRecords={presensiRecords} 
                    getWibDateStr={getWibDateStr} 
                    type="Pegawai Pendukung"
                  />
                </>
              ) : (
                <LiveKehadiran 
                  users={users} 
                  presensiRecords={presensiRecords} 
                  getWibDateStr={getWibDateStr} 
                  type={currentUser.jabatan === "Pegawai Pendukung" ? "Pegawai Pendukung" : "Pegawai"}
                />
              )}
            </div>
          )}

          {(currentUser.jabatan === "Sekretaris" || currentUser.jabatan === "Kepala Subbagian") && (
            <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl flex items-start gap-3 text-xs font-semibold">
              <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-amber-950 text-sm mb-1">Informasi Kebijakan Presensi</p>
                <p className="font-sans leading-relaxed">
                  Sebagai <strong>{currentUser.jabatan}</strong>, Anda tidak diwajibkan untuk mengisi presensi Datang dan Pulang harian. Sesi aplikasi Anda tetap aktif sepenuhnya tanpa batasan presensi harian. Namun, Anda tetap dapat melakukan presensi secara mandiri di bawah ini jika diperlukan.
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
               <h2 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                 <ShieldCheck className="w-5 h-5 text-emerald-600" />
                 {currentUser.jabatan === "Pegawai Pendukung" ? "Histori presensi" : "Riwayat Kehadiran (Presensi)"}
               </h2>
               <p className="text-xs text-slate-500 font-medium mt-1">Data rekam jejak presensi Anda tersimpan dengan aman.</p>
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              <button
                onClick={() => setViewMode("rekap")}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
              >
                <Table className="w-4 h-4" /> Rekap Presensi
              </button>

              {onRequestPresensi && (
                <div className="flex gap-2">
                   {(!getWibDateStr || !presensiRecords.some(r => r.userId === currentUser.id && r.date === getWibDateStr() && r.checkInTime && !r._deleted)) && (
                      <button onClick={() => onRequestPresensi("Datang")} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2 rounded-xl">Isi Presensi Datang</button>
                   )}
                   {(() => {
                      const wibTime = new Date(new Date().getTime() + (new Date().getTimezoneOffset() * 60000) + (3600000 * 7));
                      const day = wibTime.getDay();
                      const hours = wibTime.getHours();
                      const minutes = wibTime.getMinutes();
                      const timeValue = hours * 100 + minutes;
                      
                      let isPulangAllowed = false;
                      if (day === 5) { // Friday
                        isPulangAllowed = timeValue >= 1630 && timeValue <= 2000;
                      } else if (day !== 0) { // Monday-Thursday, Saturday
                        isPulangAllowed = timeValue >= 1600 && timeValue <= 2000;
                      }

                      const todayStrVal = getWibDateStr ? getWibDateStr() : "";
                      const todayRec = presensiRecords.find(r => r.userId === currentUser.id && r.date === todayStrVal && !r._deleted);
                      const hasCheckedIn = !!todayRec?.checkInTime;
                      const hasCheckedOut = !!todayRec?.checkOutTime;

                      if (hasCheckedIn && !hasCheckedOut && isPulangAllowed) {
                        return <button onClick={() => onRequestPresensi("Pulang")} className="bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs px-4 py-2 rounded-xl">Isi Presensi Pulang</button>;
                      }
                      return null;
                   })()}
                </div>
              )}
            </div>
          </div>

          {/* SECTION: REKAM JEJAK HARI INI */}
          <div className="bg-slate-50 border border-slate-200/60 rounded-3xl p-6 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/80 pb-4 mb-5">
              <div className="flex items-center gap-3">
                <div className="bg-emerald-50 text-emerald-600 p-2.5 rounded-2xl border border-emerald-100">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm font-sans uppercase tracking-wider">
                    Rekam Jejak Hari Ini
                  </h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    {getWibDateStr && new Date(getWibDateStr() + "T12:00:00").toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold font-sans border ${
                  todayRecord?.checkInTime && todayRecord?.checkOutTime
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : todayRecord?.checkInTime
                    ? "bg-amber-50 text-amber-700 border-amber-200 animate-pulse"
                    : "bg-rose-50 text-rose-700 border-rose-200"
                }`}>
                  <span className={`w-2 h-2 rounded-full ${
                    todayRecord?.checkInTime && todayRecord?.checkOutTime
                      ? "bg-emerald-500"
                      : todayRecord?.checkInTime
                      ? "bg-amber-500"
                      : "bg-rose-500"
                  }`} />
                  {todayRecord?.checkInTime && todayRecord?.checkOutTime
                    ? "Hadir Lengkap"
                    : todayRecord?.checkInTime
                    ? "Sudah Datang (Belum Pulang)"
                    : "Belum Presensi"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Absen Datang Card */}
              <div className={`p-5 rounded-2xl border transition-all ${
                todayRecord?.checkInTime 
                  ? "bg-white border-emerald-100 shadow-xs text-slate-800" 
                  : "bg-slate-100/50 border-slate-200/60 text-slate-400"
              }`}>
                <div className="flex justify-between items-start mb-3">
                  <span className="text-[10px] font-extrabold font-sans uppercase tracking-wider text-slate-400">Absen Datang (Check-In)</span>
                  {todayRecord?.checkInTime ? (
                    <span className="bg-emerald-50 text-emerald-600 px-2.5 py-1 rounded-lg text-[10px] font-bold border border-emerald-100">SUDAH</span>
                  ) : (
                    <span className="bg-slate-200 text-slate-500 px-2.5 py-1 rounded-lg text-[10px] font-bold">BELUM</span>
                  )}
                </div>
                {todayRecord?.checkInTime ? (
                  <div className="space-y-3">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-slate-800 tracking-tight font-sans">
                        {formatTime(todayRecord.checkInTime).replace(" WIB", "")}
                      </span>
                      <span className="text-xs text-slate-400 font-semibold font-mono">WIB</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 pt-2.5 border-t border-slate-100 font-sans">
                      <div>
                        <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">Metode</p>
                        <p className="text-slate-700 font-extrabold mt-0.5">
                          {todayRecord.checkInMethod === "face_recognition" ? "Face Recognition" : "Selfie Camera"}
                        </p>
                      </div>
                      {todayRecord.checkInLocation && (
                        <div>
                          <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider flex items-center gap-0.5">
                            <MapPin className="w-3 h-3 text-orange-500" /> Lokasi
                          </p>
                          <p className="text-slate-700 font-extrabold mt-0.5 truncate" title={`${todayRecord.checkInLocation.lat.toFixed(5)}, ${todayRecord.checkInLocation.lng.toFixed(5)}`}>
                            {todayRecord.checkInLocation.lat.toFixed(4)}, {todayRecord.checkInLocation.lng.toFixed(4)}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 font-medium py-4">
                    Anda belum melakukan presensi datang untuk hari ini. Silakan klik tombol "Isi Presensi Datang" jika Anda wajib hadir.
                  </p>
                )}
              </div>

              {/* Absen Pulang Card */}
              <div className={`p-5 rounded-2xl border transition-all ${
                todayRecord?.checkOutTime 
                  ? "bg-white border-orange-100 shadow-xs text-slate-800" 
                  : "bg-slate-100/50 border-slate-200/60 text-slate-400"
              }`}>
                <div className="flex justify-between items-start mb-3">
                  <span className="text-[10px] font-extrabold font-sans uppercase tracking-wider text-slate-400">Absen Pulang (Check-Out)</span>
                  {todayRecord?.checkOutTime ? (
                    <span className="bg-orange-50 text-orange-600 px-2.5 py-1 rounded-lg text-[10px] font-bold border border-orange-100">SUDAH</span>
                  ) : (
                    <span className="bg-slate-200 text-slate-500 px-2.5 py-1 rounded-lg text-[10px] font-bold">BELUM</span>
                  )}
                </div>
                {todayRecord?.checkOutTime ? (
                  <div className="space-y-3">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-slate-800 tracking-tight font-sans">
                        {formatTime(todayRecord.checkOutTime).replace(" WIB", "")}
                      </span>
                      <span className="text-xs text-slate-400 font-semibold font-mono">WIB</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 pt-2.5 border-t border-slate-100 font-sans">
                      <div>
                        <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">Metode</p>
                        <p className="text-slate-700 font-extrabold mt-0.5">
                          {todayRecord.checkOutMethod === "face_recognition" ? "Face Recognition" : todayRecord.checkOutMethod === "system" ? "Sistem Otomatis" : "Selfie Camera"}
                        </p>
                      </div>
                      {todayRecord.checkOutLocation && (
                        <div>
                          <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider flex items-center gap-0.5">
                            <MapPin className="w-3 h-3 text-orange-500" /> Lokasi
                          </p>
                          <p className="text-slate-700 font-extrabold mt-0.5 truncate" title={`${todayRecord.checkOutLocation.lat.toFixed(5)}, ${todayRecord.checkOutLocation.lng.toFixed(5)}`}>
                            {todayRecord.checkOutLocation.lat.toFixed(4)}, {todayRecord.checkOutLocation.lng.toFixed(4)}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 font-medium py-4">
                    {todayRecord?.checkInTime 
                      ? "Absen datang terekam. Silakan lakukan absen pulang saat jam kepulangan kantor aktif." 
                      : "Presensi datang diperlukan terlebih dahulu sebelum Anda dapat melakukan presensi pulang."}
                  </p>
                )}
              </div>
            </div>
          </div>

        </>
      ) : (
        /* REKAP PRESENSI TABLE VIEW */
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setViewMode("histori")}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Kembali ke Riwayat
            </button>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5 mb-6">
              <div>
                <h3 className="text-xl font-black text-slate-800 tracking-tight">
                  Rekap Presensi ({currentUser.namaLengkap})
                </h3>
                <p className="text-sm font-bold text-emerald-600 uppercase tracking-widest mt-1">
                  ({MONTHS_ID[currentMonth]}) ({currentYear})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrevMonth}
                  className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-colors border border-slate-200/40"
                >
                  <ChevronLeft className="w-4 h-4" /> Bulan Sebelumnya
                </button>
                <button
                  onClick={handleNextMonth}
                  className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-colors border border-slate-200/40"
                >
                  Bulan Selanjutnya <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[750px] border-collapse text-xs font-sans">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left">
                    <th className="py-3 px-4 font-extrabold text-slate-500 uppercase tracking-wider">Hari &amp; Tanggal</th>
                    <th className="py-3 px-4 font-extrabold text-slate-500 uppercase tracking-wider">Jam Datang</th>
                    <th className="py-3 px-4 font-extrabold text-slate-500 uppercase tracking-wider">Metode Datang</th>
                    <th className="py-3 px-4 font-extrabold text-slate-500 uppercase tracking-wider">Jam Pulang</th>
                    <th className="py-3 px-4 font-extrabold text-slate-500 uppercase tracking-wider">Metode Pulang</th>
                    <th className="py-3 px-4 font-extrabold text-slate-500 uppercase tracking-wider text-center">Status / Kinerja</th>
                  </tr>
                </thead>
                <tbody>
                  {daysList.map(({ dayNum, dateStr }) => {
                    const dayOfWeek = new Date(dateStr).getDay();
                    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
                    const rec = presensiRecords.find(r => r.userId === currentUser.id && r.date === dateStr && !r._deleted);
                    const dayName = getIndonesianDayName(dateStr);
                    const isFuture = new Date(dateStr) > new Date(todayStr);

                    // Star calculation for Pegawai Pendukung
                    let totalEarned = 0;
                    let datangStar = false;
                    let pulangStar = false;
                    let lengkapStar = false;

                    if (rec) {
                      if (rec.checkInTime) {
                        const inTime = getWibHourMinute(rec.checkInTime);
                        if (inTime && (inTime.hour < 8 || (inTime.hour === 8 && inTime.minute === 0))) {
                          datangStar = true;
                          totalEarned += 1;
                        }
                      }
                      if (rec.checkOutTime) {
                        const outTime = getWibHourMinute(rec.checkOutTime);
                        if (outTime) {
                          const dayVal = new Date(rec.date + "T12:00:00+07:00").getDay();
                          const isFriday = dayVal === 5;
                          const isMondayToThursday = dayVal >= 1 && dayVal <= 4;
                          const outVal = outTime.hour * 100 + outTime.minute;
                          if (isFriday) {
                            if (outVal > 1631) {
                              pulangStar = true;
                              totalEarned += 1;
                            }
                          } else if (isMondayToThursday) {
                            if (outVal > 1601) {
                              pulangStar = true;
                              totalEarned += 1;
                            }
                          }
                        }
                      }
                      if (rec.checkInTime && rec.checkOutTime) {
                        lengkapStar = true;
                        totalEarned += 1;
                      }
                    }

                    return (
                      <tr
                        key={dateStr}
                        className={`border-b border-slate-100 hover:bg-slate-50/80 transition-colors ${
                          isWeekend ? "bg-slate-50/45 text-slate-400" : ""
                        } ${dateStr === todayStr ? "bg-amber-50/25 border-l-4 border-l-amber-500" : ""}`}
                      >
                        <td className="py-3 px-4 font-semibold text-slate-700">
                          <div className="flex flex-col">
                            <span>{dayName}, {dayNum} {MONTHS_ID[currentMonth]} {currentYear}</span>
                            {dateStr === todayStr && (
                              <span className="text-[9px] text-amber-600 font-extrabold uppercase tracking-wide">Hari Ini</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-600">
                          {rec?.checkInTime ? formatTime(rec.checkInTime) : "-"}
                        </td>
                        <td className="py-3 px-4 font-sans text-slate-500 font-medium">
                          {rec?.checkInTime 
                            ? (rec.checkInMethod === "face_recognition" ? "Face Recognition" : "Selfie") 
                            : "-"}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-600">
                          {rec?.checkOutTime ? formatTime(rec.checkOutTime) : "-"}
                        </td>
                        <td className="py-3 px-4 font-sans text-slate-500 font-medium">
                          {rec?.checkOutTime 
                            ? (rec.checkOutMethod === "face_recognition" 
                                ? "Face Recognition" 
                                : rec.checkOutMethod === "system" 
                                ? "Sistem (Otomatis)" 
                                : "Selfie") 
                            : "-"}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {isWeekend ? (
                            <span className="inline-flex items-center px-2 py-0.5 bg-slate-100 text-slate-500 rounded-lg text-[10px] font-bold uppercase tracking-wider border border-slate-200/50">
                              Akhir Pekan
                            </span>
                          ) : isFuture ? (
                            <span className="text-slate-350 italic font-medium">-</span>
                          ) : rec ? (
                            <div className="flex flex-col items-center justify-center gap-1">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${
                                rec.checkInTime && rec.checkOutTime
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                                  : "bg-amber-50 text-amber-700 border-amber-100"
                              }`}>
                                {rec.checkInTime && rec.checkOutTime ? "Hadir Lengkap" : "Belum Pulang"}
                              </span>
                              {currentUser.jabatan === "Pegawai Pendukung" && (
                                <span className="text-amber-500 font-black text-xs leading-none">
                                  {"★".repeat(totalEarned)}{"☆".repeat(3 - totalEarned)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 bg-rose-50 text-rose-600 rounded-lg text-[10px] font-bold uppercase tracking-wider border border-rose-100">
                              Belum Presensi
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

