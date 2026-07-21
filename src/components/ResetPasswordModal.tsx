import React, { useState } from "react";
import { KeyRound, Mail, AlertTriangle, CheckCircle, RefreshCcw, Send, User, MessageSquare, Lock } from "lucide-react";



interface ResetPasswordModalProps {
  onClose: () => void;
  initialStep?: "SEARCH" | "ENTER_TOKEN";
  initialToken?: string;
  initialUsername?: string;
}

export default function ResetPasswordModal({ onClose, initialStep = "SEARCH", initialToken = "", initialUsername = "" }: ResetPasswordModalProps) {
  const [step, setStep] = useState<"SEARCH" | "FOUND" | "ENTER_TOKEN" | "SUCCESS">(initialStep);
  
  // Superadmin config for WhatsApp toggle
  const [enableWhatsappReset, setEnableWhatsappReset] = useState(false);

  React.useEffect(() => {
    try {
      const configStr = localStorage.getItem("mete_wonogiri_superadmin"); const config = configStr ? JSON.parse(configStr) : {};
      setEnableWhatsappReset(!!config.enableWhatsappReset);
    } catch (e) {
      console.warn("Could not load superadmin config for reset modal", e);
    }
  }, []);
  
  // Search state
  const [identifier, setIdentifier] = useState("");
  
  // Found Account State
  const [account, setAccount] = useState<{
    username: string;
    namaLengkap?: string;
    fotoProfile?: string;
    hasEmail: boolean;
    emailMasked: string;
    hasPhone: boolean;
    phoneMasked: string;
  } | null>(
    initialUsername ? { username: initialUsername, hasEmail: false, emailMasked: "", hasPhone: false, phoneMasked: "" } : null
  );
  
  // Token state
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState("");
  
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // STEP 1: Search Account
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setMessage({ type: "error", text: "Silakan masukkan username atau email." });
      return;
    }

    setIsSubmitting(true);
    setMessage(null);

    try {
      const response = await fetch("/api/auth/find-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim() })
      });

      if (response.ok) {
        const data = await response.json();
        setAccount(data);
        setStep("FOUND");
      } else {
        const errObj = await response.json();
        setMessage({ type: "error", text: errObj.error || "Akun tidak ditemukan." });
      }
    } catch (error: any) {
      setMessage({ type: "error", text: "Terdapat kendala koneksi dengan server pemulihan." });
    } finally {
      setIsSubmitting(false);
    }
  };

  // STEP 2: Send Token
  const handleSendToken = async (method: "email" | "whatsapp") => {
    setIsSubmitting(true);
    setMessage(null);

    try {
      const response = await fetch("/api/auth/send-reset-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: account?.username, method })
      });

      if (response.ok) {
        setMessage({ type: "success", text: `Token berhasil dikirim via ${method === 'email' ? 'Email' : 'WhatsApp'}. Silakan cek kotak masuk Anda.` });
        setStep("ENTER_TOKEN");
      } else {
        const errObj = await response.json();
        setMessage({ type: "error", text: errObj.error || "Gagal mengirim token." });
      }
    } catch (error: any) {
      setMessage({ type: "error", text: "Gagal mengirim token." });
    } finally {
      setIsSubmitting(false);
    }
  };

  // STEP 3: Consume Token
  const handleConsumeToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim() || !newPassword.trim()) {
      setMessage({ type: "error", text: "Lengkapi token dan sandi baru." });
      return;
    }

    setIsSubmitting(true);
    setMessage(null);

    try {
      const response = await fetch("/api/auth/consume-reset-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: account?.username, token: token.trim(), newPassword })
      });

      if (response.ok) {
        setStep("SUCCESS");
        setMessage(null);
      } else {
        const errObj = await response.json();
        setMessage({ type: "error", text: errObj.error || "Token tidak valid." });
      }
    } catch (error: any) {
      setMessage({ type: "error", text: "Terjadi kesalahan komputasi." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-250">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-in zoom-in-95 duration-150">
        
        <div className="p-6 bg-gradient-to-r from-orange-500 to-orange-600 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/80 hover:text-white hover:scale-110 transition-transform text-2xl font-bold font-sans cursor-pointer bg-transparent border-none"
            aria-label="Close"
          >×</button>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/10 rounded-xl">
              <KeyRound className="w-6 h-6 text-orange-100" />
            </div>
            <div>
              <h3 className="font-bold text-lg leading-tight">Pemulihan Kata Sandi</h3>
              <p className="text-white/80 text-xs mt-0.5 font-sans">
                {step === "SEARCH" && "Pencarian Akun Terdaftar"}
                {step === "FOUND" && "Pilih Metode Pengiriman"}
                {step === "ENTER_TOKEN" && "Validasi Token Akses"}
                {step === "SUCCESS" && "Sandi Berhasil Diubah"}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {message && (
            <div className={`p-4 rounded-xl text-xs flex items-start gap-2.5 ${message.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-100" : "bg-rose-50 text-rose-800 border border-rose-100"}`}>
              {message.type === "success" ? <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" /> : <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />}
              <span className="font-semibold font-sans leading-relaxed text-left">{message.text}</span>
            </div>
          )}

          {step === "SEARCH" && (
            <form onSubmit={handleSearch} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 font-sans">
                  Username atau Email
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    required
                    value={identifier}
                    disabled={isSubmitting}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Contoh: staf_eko atau eko@gmail.com"
                    className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all font-sans text-slate-700"
                  />
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button type="button" onClick={onClose} disabled={isSubmitting} className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-xl text-slate-700 text-xs font-bold transition-colors font-sans cursor-pointer bg-white">Batal</button>
                <button type="submit" disabled={isSubmitting} className="flex-1 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:bg-orange-350 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 font-sans cursor-pointer shadow-sm">
                  {isSubmitting ? <><RefreshCcw className="w-4 h-4 animate-spin" /> Sedang Mencari...</> : "Cari Akun"}
                </button>
              </div>
            </form>
          )}

          {step === "FOUND" && account && (
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                <div className="w-16 h-16 bg-slate-200 rounded-full flex items-center justify-center mx-auto mb-3 overflow-hidden border border-slate-300">
                  {account.fotoProfile ? (
                    <img
                      src={account.fotoProfile}
                      alt={account.namaLengkap}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full bg-orange-100 flex items-center justify-center text-orange-600 font-bold text-xl font-sans">
                      {(account.namaLengkap || account.username).substring(0, 1).toUpperCase()}
                    </div>
                  )}
                </div>
                <h4 className="font-bold text-slate-800 text-sm leading-tight">
                  {account.namaLengkap || account.username}
                </h4>
                {account.namaLengkap && (
                  <p className="text-[11px] text-slate-400 mt-0.5 font-medium">@{account.username}</p>
                )}
                <p className="text-[10px] text-emerald-600 font-semibold mt-1.5 bg-emerald-50 px-2.5 py-0.5 rounded-full inline-block border border-emerald-100">
                  ✓ Akun Terverifikasi
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-slate-700 text-center">Pilih metode pengiriman token reset:</p>
                {enableWhatsappReset && (
                  <button 
                    onClick={() => handleSendToken('whatsapp')} 
                    disabled={isSubmitting || !account.hasPhone} 
                    className={`w-full py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border ${account.hasPhone ? "bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700" : "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"}`}
                  >
                    {isSubmitting ? <><RefreshCcw className="w-4 h-4 animate-spin" /> Memproses...</> : <><MessageSquare className="w-4 h-4" /> Reset via WhatsApp {account.hasPhone ? `(${account.phoneMasked})` : "(Nomor Belum Diatur)"}</>}
                  </button>
                )}
                <button 
                  onClick={() => handleSendToken('email')} 
                  disabled={isSubmitting || !account.hasEmail} 
                  className={`w-full py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border ${account.hasEmail ? "bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-700" : "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"}`}
                >
                  {isSubmitting ? <><RefreshCcw className="w-4 h-4 animate-spin" /> Memproses...</> : <><Mail className="w-4 h-4" /> Reset via Email {account.hasEmail ? `(${account.emailMasked})` : "(Email Belum Diatur)"}</>}
                </button>
                {!account.hasPhone && !account.hasEmail && (
                  <div className="bg-rose-50 text-rose-700 p-3 rounded-xl border border-rose-200 text-[11px] text-center font-medium mt-2">
                    Tidak ada kontak yang tertaut ke akun ini. Hubungi admin.
                  </div>
                )}
              </div>
            </div>
          )}

          {step === "ENTER_TOKEN" && (
            <form onSubmit={handleConsumeToken} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 font-sans">Token Akses / Kode OTP</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <KeyRound className="w-4 h-4" />
                  </span>
                  <input type="text" required value={token} disabled={isSubmitting} onChange={(e) => setToken(e.target.value)} placeholder="Contoh: 123456" className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-500 font-mono text-center tracking-widest text-slate-700" />
                </div>
                <p className="text-[10px] text-slate-400 mt-1 italic">Masa berlaku token: 1 Jam</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 font-sans">Kata Sandi Baru</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input type="password" required value={newPassword} disabled={isSubmitting} onChange={(e) => setNewPassword(e.target.value)} placeholder="Minimal 6 karakter" minLength={6} className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-500 font-sans text-slate-700" />
                </div>
              </div>

              <button type="submit" disabled={isSubmitting} className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 disabled:bg-orange-350 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-sm">
                {isSubmitting ? <><RefreshCcw className="w-4 h-4 animate-spin" /> Memvalidasi...</> : "Simpan Sandi Baru"}
              </button>
            </form>
          )}

          {step === "SUCCESS" && (
            <div className="text-center py-4 space-y-4">
              <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle className="w-8 h-8 text-emerald-600" />
              </div>
              <div>
                <h4 className="font-bold text-slate-800">Sandi Berhasil Diubah</h4>
                <p className="text-xs text-slate-500 mt-1">Anda sekarang dapat masuk menggunakan sandi yang baru.</p>
              </div>
              <button onClick={onClose} className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all mt-4">
                Masuk Sekarang
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

