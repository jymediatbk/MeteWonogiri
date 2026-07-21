import React, { useState, useEffect } from "react";
import { UserProfile, JagatSaksanaShift, LaporanHarian } from "../types";
import {
  loadUsers,
  loadJagatSaksanaShifts,
  saveJagatSaksanaShifts,
  loadReports,
  saveReports,
  safeSetItem,
} from "../utils/storage";
import {
  Clock,
  Shield,
  ArrowRight,
  CheckCircle,
  Camera,
  AlertCircle,
  X,
  CheckSquare,
} from "lucide-react";
import { compressToWebP } from "../utils/storage";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../lib/firebase";

interface JagatSaksanaPanelProps {
  currentUser: UserProfile;
}

export default function JagatSaksanaPanel({
  currentUser,
}: JagatSaksanaPanelProps) {
  const [shifts, setShifts] = useState<JagatSaksanaShift[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<LaporanHarian[]>([]);

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportType, setReportType] = useState<"berkala" | "serah_terima">(
    "berkala",
  );
  const [selectedNextUser, setSelectedNextUser] = useState<string>("");
  const [nextShiftType, setNextShiftType] = useState<12 | 24>(12);
  const [uraian, setUraian] = useState("");
  const [fotoData, setFotoData] = useState<string | null>(null);
  const [noDokumentasi, setNoDokumentasi] = useState(false);

  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    setShifts(loadJagatSaksanaShifts());
    setUsers(loadUsers().filter((u) => u.jabatan === "Jagat saksana"));
    setReports(loadReports());

    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => {
      clearInterval(interval);
      
    };
  }, []);

  const activeShift = shifts.find((s) => s.status === "aktif" && !s._deleted);
  const anyPendingShift = shifts.find((s) => s.status === "menunggu_konfirmasi" && !s._deleted);
  const myPendingShift = shifts.find(
    (s) => s.status === "menunggu_konfirmasi" && s.userId === currentUser.id && !s._deleted,
  );
  const myActiveShift =
    activeShift?.userId === currentUser.id ? activeShift : null;
  const otherActiveUser =
    activeShift && activeShift.userId !== currentUser.id
      ? users.find((u) => u.id === activeShift.userId)
      : null;

  const handleTerimaTugas = () => {
    if (!myPendingShift) return;
    const updated = shifts.map((s) =>
      s.id === myPendingShift.id
        ? {
            ...s,
            status: "aktif" as const,
            startTime: new Date().toISOString(),
          }
        : s,
    );
    setShifts(updated);
    saveJagatSaksanaShifts(updated);

    // Also, mark previous active shifts as selesai if any still stuck
    const finalUpdated = updated.map((s) =>
      s.status === "aktif" && s.id !== myPendingShift.id
        ? {
            ...s,
            status: "selesai" as const,
            endTime: new Date().toISOString(),
          }
        : s,
    );
    setShifts(finalUpdated);
    saveJagatSaksanaShifts(finalUpdated);
  };

  const handleMulaiTugasAwal = (tipe: 12 | 24) => {
    // Only if no active shift at all
    if (activeShift || anyPendingShift) return;
    const newShift: JagatSaksanaShift = {
      id: "js_shift_" + Date.now().toString(),
      userId: currentUser.id,
      startTime: new Date().toISOString(),
      shiftType: tipe,
      status: "aktif",
    };
    const updated = [...shifts, newShift];
    setShifts(updated);
    saveJagatSaksanaShifts(updated);
  };

  const handleFotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressToWebP(file, 800, 800, 0.7);
      setFotoData(compressed);
      setNoDokumentasi(false);
    } catch (error) {
      console.error(error);
      alert("Gagal memproses foto.");
    }
  };

  const submitReport = async () => {
    if (!myActiveShift) return;
    if (!uraian.trim()) {
      alert("Uraian kejadian wajib diisi!");
      return;
    }
    if (!fotoData && !noDokumentasi) {
      alert(
        "Wajib melampirkan dokumentasi atau centang 'Tidak Ada Dokumentasi Kejadian'",
      );
      return;
    }
    if (reportType === "serah_terima" && !selectedNextUser) {
      alert("Pilih petugas pengganti untuk serah terima.");
      return;
    }

    const newReport: LaporanHarian = {
      id: "rep_" + Date.now().toString(),
      userId: currentUser.id,
      authorName: currentUser.namaLengkap,
      authorRole: currentUser.jabatan,
      authorDivisi: currentUser.divisi,
      tanggal: new Date().toISOString().split("T")[0],
      judul:
        reportType === "serah_terima"
          ? "Mutasi & Serah Terima Tugas Jaga"
          : "Mutasi Tugas Jaga (Situasi Berkala)",
      uraian: uraian,
      output: "-",
      dokumenName: null,
      dokumenData: null,
      dokumenSize: null,
      fotoName: fotoData ? "dokumentasi.webp" : null,
      fotoData: fotoData,
      fotoSize: fotoData ? Math.round(fotoData.length * 0.75) : null,
      jenisLaporan: "Laporan Pengamanan",
      catatanPenahbisan:
        reportType === "serah_terima"
          ? `Delegasi kepada: ${users.find((u) => u.id === selectedNextUser)?.namaLengkap || selectedNextUser}`
          : undefined,
      status: "Pending",
      catatanKoreksi: null,
      rating: null,
      verifiedBy: null,
      verifiedAt: null,
    };

    const updatedReports = [...reports, newReport];
    setReports(updatedReports);
    await saveReports(updatedReports);

    let updatedShifts = [...shifts];
    if (reportType === "serah_terima") {
      updatedShifts = updatedShifts.map((s) =>
        s.id === myActiveShift.id
          ? {
              ...s,
              status: "selesai" as const,
              endTime: new Date().toISOString(),
            }
          : s,
      );
      const nextShift: JagatSaksanaShift = {
        id: "js_shift_" + Date.now().toString(),
        userId: selectedNextUser,
        delegatedBy: currentUser.id,
        startTime: new Date().toISOString(),
        shiftType: nextShiftType,
        status: "menunggu_konfirmasi",
      };
      updatedShifts.push(nextShift);
    }
    setShifts(updatedShifts);
    saveJagatSaksanaShifts(updatedShifts);

    setShowReportModal(false);
    setUraian("");
    setFotoData(null);
    setNoDokumentasi(false);
    setSelectedNextUser("");
  };

  const getElapsedHours = (startTime: string) => {
    const diffMs = currentTime.getTime() - new Date(startTime).getTime();
    return diffMs / (1000 * 60 * 60);
  };

  return (
    <div className="space-y-6 w-full px-2 animate-in fade-in duration-300">
      <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
        <Shield className="w-6 h-6 text-indigo-600" />
        <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
          Panel Jagat Saksana
        </h2>
      </div>

      {/* Personel Status Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {users.map((u) => {
          const isActive = shifts.some(
            (s) => s.status === "aktif" && s.userId === u.id && !s._deleted,
          );
          const isPending = shifts.some(
            (s) => s.status === "menunggu_konfirmasi" && s.userId === u.id && !s._deleted,
          );

          let bgColor = "bg-slate-100 border-slate-200 grayscale opacity-70";
          let textColor = "text-slate-600";
          let statusText = "Lepas Tugas";
          let badgeColor = "bg-slate-400";
          let borderColor = "border-slate-300";

          if (isActive) {
            bgColor = "bg-orange-50 border-orange-200 shadow-sm";
            textColor = "text-orange-900";
            statusText = "Aktif Bertugas";
            badgeColor = "bg-orange-500 animate-pulse";
            borderColor = "border-orange-400";
          } else if (isPending) {
            bgColor = "bg-emerald-50 border-emerald-200 shadow-sm";
            textColor = "text-emerald-900";
            statusText = "Menerima Tugas";
            badgeColor = "bg-emerald-500 animate-pulse";
            borderColor = "border-emerald-400";
          }

          return (
            <div
              key={u.id}
              className={`border rounded-2xl p-3 flex flex-col items-center text-center gap-2 transition-all ${bgColor}`}
            >
              <div className="relative">
                <img
                  src={
                    u.fotoProfile ||
                    `https://ui-avatars.com/api/?name=${u.namaLengkap}`
                  }
                  className={`w-14 h-14 rounded-full object-cover border-2 ${borderColor}`}
                  alt={u.namaLengkap}
                />
                <span
                  className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white ${badgeColor}`}
                ></span>
              </div>
              <div>
                <p className={`font-bold text-xs ${textColor} line-clamp-1`}>
                  {u.namaLengkap}
                </p>
                <p
                  className={`text-[9px] font-mono mt-0.5 ${textColor} opacity-80 uppercase tracking-widest`}
                >
                  {statusText}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {!activeShift && !anyPendingShift && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
          <div>
            <h3 className="font-bold text-amber-900">
              Tidak Ada Petugas Aktif
            </h3>
            <p className="text-xs text-amber-700 mt-1">
              Saat ini tidak ada personel Jagat Saksana yang sedang bertugas.
            </p>
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <button
              onClick={() => handleMulaiTugasAwal(12)}
              className="bg-amber-500 hover:bg-amber-600 text-white font-bold py-2 px-4 rounded-xl text-xs transition-colors"
            >
              Mulai Shift 12 Jam
            </button>
            <button
              onClick={() => handleMulaiTugasAwal(24)}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold py-2 px-4 rounded-xl text-xs transition-colors"
            >
              Mulai Shift 24 Jam
            </button>
          </div>
        </div>
      )}

      {anyPendingShift && !myPendingShift && !activeShift && (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center space-y-2">
          <Shield className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="font-bold text-slate-700">
            Menunggu Serah Terima
          </h3>
          <p className="text-xs text-slate-500">
            Menunggu <strong>{users.find((u) => u.id === anyPendingShift.userId)?.namaLengkap || "petugas"}</strong> menerima tugas jaga.
          </p>
        </div>
      )}

      {myPendingShift && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full overflow-hidden shrink-0 border-2 border-emerald-400 bg-emerald-100">
              <img
                src={
                  users.find((u) => u.id === myPendingShift.delegatedBy)
                    ?.fotoProfile ||
                  `https://ui-avatars.com/api/?name=${users.find((u) => u.id === myPendingShift.delegatedBy)?.namaLengkap || "JS"}`
                }
                className="w-full h-full object-cover"
                alt="Pengirim Delegasi"
              />
            </div>
            <div>
              <h3 className="font-bold text-emerald-900">
                Serah Terima Tugas Jaga
              </h3>
              <p className="text-xs text-emerald-800 mt-1 leading-relaxed">
                {myPendingShift.delegatedBy ? (
                  <>
                    <strong>
                      {users.find((u) => u.id === myPendingShift.delegatedBy)
                        ?.namaLengkap || "Petugas Sebelumnya"}
                    </strong>{" "}
                    menyerahkan Tugas jaga selanjutnya kepada anda.
                  </>
                ) : (
                  <>
                    Anda telah ditugaskan untuk melanjutkan penjagaan.
                  </>
                )}
                <br />
                Dengan menekan tombol Aktif jaga Maka jagat saksana menerima tugas jaga dan mengisi Laporan Aktif jaga , maka jagat saksana telah Aktif bertugas.
              </p>
            </div>
          </div>
          <button
            onClick={handleTerimaTugas}
            className="w-full md:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-6 rounded-xl text-sm transition-all shadow-sm shrink-0 flex items-center justify-center gap-2"
          >
            Aktif Jaga
          </button>
        </div>
      )}



      {myActiveShift && (
        <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-xl relative overflow-hidden border border-slate-800">
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <Shield className="w-32 h-32" />
          </div>
          <div className="relative z-10 space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-bold font-mono">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  AKTIF JAGA
                </span>
                <h2 className="text-2xl font-black mt-3">
                  Shift {myActiveShift.shiftType} Jam
                </h2>
                <p className="text-slate-400 text-sm mt-1">
                  Mulai:{" "}
                  {new Date(myActiveShift.startTime).toLocaleString("id-ID")}
                </p>
              </div>
              <div className="text-right">
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">
                  Durasi Aktif
                </p>
                <div className="text-3xl font-mono font-light text-amber-400">
                  {Math.floor(getElapsedHours(myActiveShift.startTime))}h{" "}
                  {Math.floor(
                    (getElapsedHours(myActiveShift.startTime) % 1) * 60,
                  )}
                  m
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-slate-800">
              {myActiveShift.shiftType === 24 &&
                getElapsedHours(myActiveShift.startTime) >= 12 &&
                getElapsedHours(myActiveShift.startTime) < 24 && (
                  <button
                    onClick={() => {
                      setReportType("berkala");
                      setShowReportModal(true);
                    }}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 text-white py-3 px-4 rounded-xl text-sm font-bold transition-colors border border-slate-700"
                  >
                    Laporan Berkala (12 Jam)
                  </button>
                )}

              <button
                onClick={() => {
                  setReportType("serah_terima");
                  setShowReportModal(true);
                }}
                className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white py-3 px-4 rounded-xl text-sm font-bold transition-colors shadow-lg shadow-indigo-900/50 flex justify-center items-center gap-2"
              >
                Serah Terima & Laporan Akhir <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <div>
                <h3 className="font-extrabold text-slate-800">
                  {reportType === "serah_terima"
                    ? "Mutasi & Serah Terima"
                    : "Laporan Mutasi Berkala"}
                </h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  {new Date().toLocaleString("id-ID")}
                </p>
              </div>
              <button
                onClick={() => setShowReportModal(false)}
                className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-slate-700">
                    Uraian Kejadian / Situasi{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <span className={`text-[10px] font-bold ${uraian.length >= 500 ? 'text-red-500' : 'text-slate-400'}`}>
                    {uraian.length}/500
                  </span>
                </div>
                <textarea
                  value={uraian}
                  maxLength={500}
                  onChange={(e) => setUraian(e.target.value)}
                  className="w-full h-32 bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                  placeholder="Ceritakan situasi terkini, kejadian khusus, atau nihil..."
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">
                  Dokumentasi Visual
                </label>
                {!fotoData ? (
                  <div className="space-y-3">
                    <label
                      className={`border-2 border-dashed ${noDokumentasi ? "border-slate-200 bg-slate-50" : "border-indigo-200 hover:bg-indigo-50 hover:border-indigo-300"} rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer transition-colors`}
                    >
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFotoUpload}
                        disabled={noDokumentasi}
                      />
                      <Camera
                        className={`w-8 h-8 mb-2 ${noDokumentasi ? "text-slate-300" : "text-indigo-400"}`}
                      />
                      <span
                        className={`text-sm font-bold ${noDokumentasi ? "text-slate-400" : "text-indigo-600"}`}
                      >
                        Ambil Foto / Unggah
                      </span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg hover:bg-slate-50">
                      <div
                        className={`w-5 h-5 rounded flex items-center justify-center border ${noDokumentasi ? "bg-indigo-600 border-indigo-600" : "bg-white border-slate-300"}`}
                      >
                        {noDokumentasi && (
                          <CheckSquare className="w-4 h-4 text-white" />
                        )}
                      </div>
                      <span className="text-xs font-semibold text-slate-600">
                        Tidak Ada Dokumentasi Kejadian (Nihil)
                      </span>
                      <input
                        type="checkbox"
                        className="hidden"
                        checked={noDokumentasi}
                        onChange={(e) => {
                          setNoDokumentasi(e.target.checked);
                          if (e.target.checked) setFotoData(null);
                        }}
                      />
                    </label>
                  </div>
                ) : (
                  <div className="relative rounded-2xl overflow-hidden group">
                    <img
                      src={fotoData}
                      alt="Dokumentasi"
                      className="w-full h-40 object-cover"
                    />
                    <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => setFotoData(null)}
                        className="bg-rose-500 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-lg"
                      >
                        Hapus Foto
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {reportType === "serah_terima" && (
                <div className="space-y-4 pt-4 border-t border-slate-100">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700">
                      Delegasikan Kepada{" "}
                      <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={selectedNextUser}
                      onChange={(e) => setSelectedNextUser(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    >
                      <option value="">-- Pilih Petugas Pengganti --</option>
                      {users
                        .filter((u) => u.id !== currentUser.id)
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.namaLengkap}
                          </option>
                        ))}
                      <option value={currentUser.id}>
                        Diri Sendiri (Kondisi Darurat - Lanjut Jaga)
                      </option>
                    </select>
                  </div>

                  {selectedNextUser && (
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-700">
                        Durasi Shift Pengganti
                      </label>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setNextShiftType(12)}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-colors ${nextShiftType === 12 ? "bg-indigo-50 text-indigo-700 border-indigo-200" : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"}`}
                        >
                          12 Jam
                        </button>
                        <button
                          onClick={() => setNextShiftType(24)}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-colors ${nextShiftType === 24 ? "bg-indigo-50 text-indigo-700 border-indigo-200" : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"}`}
                        >
                          24 Jam
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-5 border-t border-slate-100 bg-white">
              <button
                onClick={submitReport}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3.5 rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
              >
                <CheckCircle className="w-5 h-5" />
                Kirim Laporan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
