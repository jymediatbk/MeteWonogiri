import React, { useState } from "react";
import { UserProfile } from "../types";
import { loadUsers, saveUsers, saveSuperadminConfig } from "../utils/storage";
import { ShieldAlert, KeyRound, CheckCircle, RefreshCcw, Save } from "lucide-react";

interface CompulsoryPasswordChangeProps {
  isSuperadmin: boolean;
  currentUser: UserProfile | null;
  onSuccess: () => void;
}

export default function CompulsoryPasswordChange({
  isSuperadmin,
  currentUser,
  onSuccess,
}: CompulsoryPasswordChangeProps) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!newPassword.trim()) {
      setErrorMsg("Kata sandi baru tidak boleh kosong.");
      return;
    }

    if (newPassword.length < 5) {
      setErrorMsg("Kata sandi baru minimal harus terdiri dari 5 karakter demi keamanan.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    // Check if new password is equal to old temporary password template
    if (newPassword.startsWith("KPU-TEMP-") || newPassword.startsWith("KPU-USER-")) {
      setErrorMsg("Silakan gunakan kata sandi kustom Anda sendiri, jangan gunakan format sandi sementara.");
      return;
    }

    setIsSubmitting(true);

    try {
      const token = localStorage.getItem("mete_wonogiri_session_token");
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...(token ? { "Authorization": `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ newPassword })
      });

      if (res.ok) {
        setSuccessMsg("Kata sandi baru berhasil disimpan! Memasuki ruang koordinasi siber...");
        
        // Remove locally stored force change flag
        if (currentUser) {
          try {
            localStorage.setItem(`user_needs_change_password_${currentUser.id}`, "false");
          } catch (e) {
            console.warn("Failed to set change password flag in localStorage", e);
          }
        }

        setTimeout(() => {
          onSuccess();
        }, 1500);
      } else {
        const errObj = await res.json();
        setErrorMsg(errObj.error || "Gagal mengubah kata sandi.");
      }
    } catch (err) {
      setErrorMsg("Koneksi gagal menghubungi server keamanan sandi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/95 backdrop-blur-md flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-200 overflow-hidden transform transition-all animate-in fade-in duration-300">
        
        {/* Banner header alerts */}
        <div className="p-6 bg-amber-500 text-slate-905 flex items-center gap-3 border-b border-amber-600/20">
          <div className="p-2.5 bg-white/20 rounded-xl">
            <ShieldAlert className="w-6 h-6 text-slate-900 animate-bounce" />
          </div>
          <div>
            <span className="bg-amber-700/20 text-slate-950 font-bold text-[8.5px] tracking-wider uppercase px-2 py-0.5 rounded-full block w-max mb-1">
              PROSEDUR KEAMANAN KPU
            </span>
            <h3 className="font-extrabold text-slate-900 text-base leading-tight">Wajib Ubah Kata Sandi</h3>
            <p className="text-slate-800 text-[10.5px] mt-0.5 leading-tight font-medium font-sans">
              Anda masuk dengan kata sandi pemulihan sementara. Silakan buat sandi pribadi baru Anda.
            </p>
          </div>
        </div>

        {/* Form area containers */}
        <div className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-100 text-red-800 text-xs rounded-xl font-medium leading-relaxed font-sans flex gap-2">
              <span className="text-red-500">⚠</span>
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs rounded-xl font-bold leading-relaxed font-sans flex gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 font-sans">
                Kata Sandi Baru yang Aman
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <KeyRound className="w-4 h-4" />
                </span>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Ketik kata sandi baru pribadi Anda..."
                  className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 transition-all font-sans text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 font-sans">
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <KeyRound className="w-4 h-4" />
                </span>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi mengetik kata sandi baru..."
                  className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100 transition-all font-sans text-slate-800"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-slate-900/10 cursor-pointer text-center"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCcw className="w-4 h-4 animate-spin" />
                    Menyimpan Kata Sandi Baru...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Perbarui Kata Sandi & Selesai</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
