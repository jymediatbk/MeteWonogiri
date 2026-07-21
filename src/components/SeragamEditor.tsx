import React from 'react';
import { JadwalSeragamRules } from '../types';
import { Trash2 } from 'lucide-react';

interface SeragamEditorProps {
  value: JadwalSeragamRules;
  onChange: (newVal: JadwalSeragamRules) => void;
  isGlobal?: boolean;
  readonly?: boolean;
}

export default function SeragamEditor({ value, onChange, isGlobal = true, readonly = false }: SeragamEditorProps) {
  const updateRule = (updater: (prev: JadwalSeragamRules) => JadwalSeragamRules) => {
    if (readonly) return;
    onChange(updater(value));
  };

  return (
    <div className={`bg-slate-50 border border-slate-200 rounded-xl p-4 ${readonly ? "opacity-80" : ""}`}>
      <div className="flex flex-col md:flex-row justify-between items-start mb-4 gap-4">
        <div>
          <span className="text-sm font-bold text-slate-800 block">
            {isGlobal ? "Pengaturan Seragam (Default)" : "Aturan Seragam Jadwal Ini"}
          </span>
          <span className="text-xs text-slate-500 max-w-lg block mt-1">
            {isGlobal ? 
              "Aturan default akan otomatis berlaku untuk semua jadwal yang tidak memiliki aturan seragam khusus." 
              : "Menimpa pengaturan seragam default. Hanya berlaku untuk jadwal tugas ini saja."}
          </span>
        </div>
        
        {!isGlobal && !readonly && (
          <div className="flex bg-slate-200 p-1 rounded-lg">
            <button 
              onClick={() => updateRule(p => ({ ...p, mode: "default" }))}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors ${value.mode === "default" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
            >
              Gunakan Default
            </button>
            <button 
              onClick={() => updateRule(p => ({ ...p, mode: "tunggal" }))}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors ${value.mode === "tunggal" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
            >
              Seragam Tunggal
            </button>
            <button 
              onClick={() => updateRule(p => ({ ...p, mode: "kustom" }))}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors ${value.mode === "kustom" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
            >
              Aturan Kustom
            </button>
          </div>
        )}
      </div>

      {!isGlobal && value.mode === "tunggal" && (
        <div className="mt-4">
           <label className="text-xs font-bold text-slate-700 mb-1.5 block">Seragam yang Digunakan</label>
           <input 
             type="text" 
             placeholder="Cth: Pegawai masuk pakai Korpri"
             value={value.seragamTunggal || ""}
             disabled={readonly}
             onChange={(e) => updateRule(p => ({ ...p, seragamTunggal: e.target.value }))}
             className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
           />
        </div>
      )}

      {(isGlobal || value.mode === "kustom") && (
        <div className="space-y-4 mt-6 border-t border-slate-200 pt-4">
          
          {/* Aturan Harian */}
          <div>
            <p className="text-xs font-bold text-slate-700 mb-2 uppercase tracking-wider">Aturan Harian</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"].map(hari => (
                <div key={hari} className="flex flex-col">
                  <span className="text-[10px] text-slate-500 pl-1 mb-1 font-bold">{hari}</span>
                  <input 
                    type="text"
                    value={value.daily?.[hari as keyof typeof value.daily] || ""}
                    disabled={readonly}
                    onChange={(e) => updateRule(p => ({ ...p, daily: { ...p.daily, [hari]: e.target.value } as any }))}
                    className="bg-white border text-xs border-slate-300 rounded-lg px-2.5 py-1.5 focus:border-emerald-500 outline-none disabled:bg-slate-50 disabled:text-slate-500"
                    placeholder="Cth: PDH"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Aturan Spesifik Hari & Minggu */}
          <div className="border-t border-slate-200 pt-4 mt-4">
            <div className="flex justify-between items-start mb-2">
              <div>
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Aturan Berdasarkan Minggu</p>
                <p className="text-[10px] text-slate-500 leading-tight mt-1 max-w-sm">Cth: Hari Selasa minggu ke-1 berbeda dengan Selasa minggu ke-2 (Ini menimpa aturan harian).</p>
              </div>
              {!readonly && (
                <button 
                  onClick={() => {
                    updateRule(p => {
                      const wd = { ...(p.weeklyDays || {}) };
                      let newHari = "Selasa";
                      let newMinggu = "1";
                      while(wd[`${newHari}_${newMinggu}`] !== undefined && parseInt(newMinggu) <= 5) {
                        newMinggu = (parseInt(newMinggu) + 1).toString();
                      }
                      wd[`${newHari}_${newMinggu}`] = "Korpri";
                      return { ...p, weeklyDays: wd };
                    });
                  }}
                  className="text-xs text-emerald-600 font-bold hover:underline whitespace-nowrap bg-emerald-50 px-3 py-1.5 rounded-lg"
                >
                  + Tambah Aturan
                </button>
              )}
            </div>
            <div className="flex flex-col gap-2 mt-3">
              {Object.entries(value.weeklyDays || {}).length === 0 && (
                <p className="text-[10px] text-slate-400 italic">Belum ada aturan khusus mingguan</p>
              )}
              {Object.entries(value.weeklyDays || {}).map(([key, val], idx) => {
                const [hari = "Selasa", minggu = "1"] = key.split("_");
                return (
                <div key={idx} className="flex gap-2 items-center">
                  <select 
                    value={hari}
                    onChange={(e) => updateRule(p => {
                      const wd = { ...p.weeklyDays };
                      delete wd[key];
                      wd[`${e.target.value}_${minggu}`] = val;
                      return { ...p, weeklyDays: wd };
                    })}
                    className="w-24 bg-white border text-xs border-slate-300 rounded-lg px-2 py-2 focus:border-emerald-500 outline-none"
                  >
                    <option value="Senin">Senin</option>
                    <option value="Selasa">Selasa</option>
                    <option value="Rabu">Rabu</option>
                    <option value="Kamis">Kamis</option>
                    <option value="Jumat">Jumat</option>
                    <option value="Sabtu">Sabtu</option>
                    <option value="Minggu">Minggu</option>
                  </select>
                  <select
                    value={minggu}
                    onChange={(e) => updateRule(p => {
                      const wd = { ...p.weeklyDays };
                      delete wd[key];
                      wd[`${hari}_${e.target.value}`] = val;
                      return { ...p, weeklyDays: wd };
                    })}
                    className="w-24 bg-white border text-xs border-slate-300 rounded-lg px-2 py-2 focus:border-emerald-500 outline-none"
                  >
                    <option value="1">Minggu 1</option>
                    <option value="2">Minggu 2</option>
                    <option value="3">Minggu 3</option>
                    <option value="4">Minggu 4</option>
                    <option value="5">Minggu 5</option>
                  </select>
                  <input 
                    type="text"
                    placeholder="Seragam (Cth: Batik)"
                    value={val}
                    disabled={readonly}
                    onChange={(e) => updateRule(p => ({
                      ...p,
                      weeklyDays: { ...p.weeklyDays, [key]: e.target.value }
                    }))}
                    className="flex-1 bg-white border text-xs border-slate-300 rounded-lg px-3 py-2 focus:border-emerald-500 outline-none min-w-0 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                  {!readonly && (
                    <button 
                      onClick={() => updateRule(p => {
                        const wd = { ...p.weeklyDays };
                        delete wd[key];
                        return { ...p, weeklyDays: wd };
                      })}
                      className="text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 p-2 rounded-lg shrink-0 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )})}
            </div>
          </div>

          {/* Aturan Tanggal Khusus */}
          <div className="border-t border-slate-200 pt-4 mt-4">
            <div className="flex justify-between items-center mb-2">
              <div>
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Pengecualian Tanggal</p>
                <p className="text-[10px] text-slate-500 mt-1">Dipotong ke tanggal. Menimpa aturan hari & minggu.</p>
              </div>
              {!readonly && (
                <button 
                  onClick={() => updateRule(p => {
                    const newKey = Object.keys(p.specialDates || {}).length ? (Math.max(...Object.keys(p.specialDates || {}).filter(k => k).map(k => parseInt(k) || 0)) + 1).toString() : "17";
                    return { ...p, specialDates: { ...(p.specialDates || {}), [newKey]: "KORPRI" } };
                  })}
                  className="text-xs text-emerald-600 font-bold hover:underline whitespace-nowrap bg-emerald-50 px-3 py-1.5 rounded-lg"
                >
                  + Tambah Tanggal
                </button>
              )}
            </div>
            
            <div className="flex flex-col gap-2 mt-3">
              {Object.entries(value.specialDates || {}).length === 0 && (
                <p className="text-[10px] text-slate-400 italic">Belum ada pengecualian tanggal</p>
              )}
              {Object.entries(value.specialDates || {}).map(([tgl, val], idx) => (
                <div key={idx} className="flex gap-2 items-center">
                  <div className="flex items-center gap-2 bg-white border border-slate-300 rounded-lg overflow-hidden focus-within:border-emerald-500">
                    <span className="text-xs font-bold text-slate-500 pl-3">Tgl</span>
                    <input 
                      type="number"
                      min="1" max="31"
                      placeholder="17"
                      value={tgl}
                      onChange={(e) => updateRule(p => {
                        const sd = { ...p.specialDates };
                        const newVal = sd[tgl];
                        delete sd[tgl];
                        sd[e.target.value] = newVal;
                        return { ...p, specialDates: sd };
                      })}
                      className="w-12 bg-transparent text-xs py-2 px-1 outline-none text-center font-bold text-slate-800"
                    />
                  </div>
                  <input 
                    type="text"
                    placeholder="Seragam (Cth: KORPRI)"
                    value={val}
                    disabled={readonly}
                    onChange={(e) => updateRule(p => ({
                      ...p,
                      specialDates: { ...p.specialDates, [tgl]: e.target.value }
                    }))}
                    className="flex-1 bg-white border text-xs border-slate-300 rounded-lg px-3 py-2 focus:border-emerald-500 outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  />
                  {!readonly && (
                    <button 
                      onClick={() => updateRule(p => {
                        const sd = { ...p.specialDates };
                        delete sd[tgl];
                        return { ...p, specialDates: sd };
                      })}
                      className="text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 p-2 rounded-lg shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
