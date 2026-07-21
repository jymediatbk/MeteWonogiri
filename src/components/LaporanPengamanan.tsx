import React, { useState, useEffect } from "react";
import { ExpandableText } from "./ExpandableText";
import AttachedDocuments from "./AttachedDocuments";
import { UserProfile, LaporanHarian, JagatSaksanaShift } from "../types";
import {
  loadReports,
  loadUsers,
  loadJagatSaksanaShifts,
} from "../utils/storage";
import { ShieldCheck, Calendar, Clock, CheckCircle } from "lucide-react";

interface LaporanPengamananProps {
  currentUser: UserProfile;
}

export default function LaporanPengamanan({
  currentUser,
}: LaporanPengamananProps) {
  const [reports, setReports] = useState<LaporanHarian[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [shifts, setShifts] = useState<JagatSaksanaShift[]>([]);

  const [activeTab, setActiveTab] = useState<"laporan" | "rekap_presensi">("laporan");
  const [filterDate, setFilterDate] = useState<string>(new Date().toISOString().split("T")[0]);

  useEffect(() => {
    setReports(
      loadReports().filter((r) => r.authorRole === "Jagat saksana"),
    );
    setUsers(loadUsers().filter((u) => u.jabatan === "Jagat saksana"));
    setShifts(loadJagatSaksanaShifts());
  }, []);

  const sortedReports = [...reports]
    .filter((r) => r.tanggal.startsWith(filterDate))
    .sort((a, b) => {
    return new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime();
  });

  const getRekapPresensi = () => {
    // Generate simulated presence data for jagat saksana based on shifts
    // Or just group shifts to show presensi.
    const rekap = users.map((u) => {
      const userShifts = shifts.filter((s) => s.userId === u.id);
      return { user: u, shifts: userShifts };
    });
    return rekap;
  };

  const rekapData = getRekapPresensi();

  return (
    <div className="space-y-6 w-full animate-in fade-in duration-300">
      <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
        <ShieldCheck className="w-6 h-6 text-indigo-600" />
        <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
          Laporan & Presensi Jagat Saksana
        </h2>
      </div>

      <div className="flex gap-2 border-b border-slate-200 mb-6">
        <button
          onClick={() => setActiveTab("laporan")}
          className={`px-4 py-2 text-sm font-bold border-b-2 transition-colors ${activeTab === "laporan" ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-500 hover:text-slate-800"}`}
        >
          Laporan Pengamanan
        </button>
        <button
          onClick={() => setActiveTab("rekap_presensi")}
          className={`px-4 py-2 text-sm font-bold border-b-2 transition-colors ${activeTab === "rekap_presensi" ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-500 hover:text-slate-800"}`}
        >
          Rekap Kehadiran (Serah Terima)
        </button>
      </div>
      {activeTab === "laporan" && (
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-slate-800">Daftar Laporan</h3>
          <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-medium" />
        </div>
      )}

      {activeTab === "laporan" && (
        <div className="space-y-4">
          {sortedReports.length === 0 ? (
            <div className="text-center py-12 bg-slate-50 rounded-2xl border border-slate-100">
              <ShieldCheck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500 font-bold">
                Belum ada Laporan Pengamanan.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sortedReports.map((report) => (
                <div
                  key={report.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="flex justify-between items-start mb-3 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 font-bold">
                          {report.authorName.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <h4 className="font-extrabold text-slate-900 text-sm">
                            {report.authorName}
                          </h4>
                          <p className="text-xs text-slate-500">
                            {new Date(report.tanggal).toLocaleString("id-ID")}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className="text-[10px] font-bold px-2 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg">
                          {report.jenisLaporan || "Laporan Pengamanan"}
                        </span>
                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md border ${
                          report.status === "Disetujui" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                          report.status === "Direvisi" ? "bg-rose-50 text-rose-700 border-rose-200" :
                          "bg-slate-100 text-slate-600 border-slate-200"
                        }`}>
                          {report.status || "Pending"}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 mb-4">
                      <h3 className="font-bold text-slate-800 text-sm leading-snug">
                        {report.judul}
                      </h3>
                      <ExpandableText text={report.uraian} externalLinks={report.externalLinks} />
                      <AttachedDocuments reportId={report.id} />
                      {report.output && report.output !== "-" && (
                        <div className="bg-slate-50 border border-slate-100 p-2 rounded-lg text-[10px] text-slate-600 font-sans mt-2">
                          <span className="font-extrabold text-slate-800">Output:</span> {report.output}
                        </div>
                      )}
                    </div>

                    {report.catatanPenahbisan && (
                      <div className="mt-3 bg-emerald-50 text-emerald-800 p-2.5 rounded-xl text-[10px] font-bold border border-emerald-100">
                        {report.catatanPenahbisan}
                      </div>
                    )}
                  </div>

                  {report.fotoData && (
                    <div className="mt-4 pt-4 border-t border-slate-100">
                      <p className="text-[10px] font-bold text-slate-400 mb-2 uppercase tracking-wider">
                        Dokumentasi
                      </p>
                      <img
                        src={report.fotoData}
                        alt="Dokumentasi"
                        className="w-full h-32 object-cover rounded-xl"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "rekap_presensi" && (
        <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 border-r border-slate-100">
                    Nama Petugas
                  </th>
                  <th className="px-4 py-3 border-r border-slate-100">
                    Total Shift Aktif
                  </th>
                  <th className="px-4 py-3">Histori Shift (Terbaru)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rekapData.map((data) => (
                  <tr key={data.user.id} className="hover:bg-slate-50/50">
                    <td className="px-4 py-4 font-semibold text-slate-800 border-r border-slate-100">
                      <div className="flex items-center gap-3">
                        <img
                          src={
                            data.user.fotoProfile ||
                            `https://ui-avatars.com/api/?name=${data.user.namaLengkap}`
                          }
                          className="w-8 h-8 rounded-lg object-cover"
                          alt=""
                        />
                        {data.user.namaLengkap}
                      </div>
                    </td>
                    <td className="px-4 py-4 border-r border-slate-100 font-bold">
                      {data.shifts.filter((s) => s.status === "selesai").length}{" "}
                      Selesai,{" "}
                      {data.shifts.filter((s) => s.status === "aktif").length}{" "}
                      Aktif
                    </td>
                    <td className="px-4 py-4 space-y-1">
                      {data.shifts
                        .sort(
                          (a, b) =>
                            new Date(b.startTime).getTime() -
                            new Date(a.startTime).getTime(),
                        )
                        .slice(0, 3)
                        .map((shift) => (
                          <div key={shift.id} className="text-xs">
                            <span
                              className={`inline-block w-2 h-2 rounded-full mr-2 ${shift.status === "aktif" ? "bg-emerald-500" : "bg-slate-400"}`}
                            />
                            {new Date(shift.startTime).toLocaleString("id-ID")}{" "}
                            ({shift.shiftType} Jam)
                          </div>
                        ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
