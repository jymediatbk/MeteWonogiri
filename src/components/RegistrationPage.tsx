import React, { useState } from "react";
import { UserProfile, Divisi, UserRole } from "../types";
import { loadUsers, saveUsers, getAvatarSvg, compressBase64Image } from "../utils/storage";
import { uploadFileToCloud } from "../utils/storageClient";
import { User, Lock, Mail, ShieldAlert, Image, Upload, Check, RefreshCcw } from "lucide-react";

interface RegistrationPageProps {
  onSuccess: (registeredUsername: string) => void;
  onCancel: () => void;
}

export default function RegistrationPage({ onSuccess, onCancel }: RegistrationPageProps) {
  const [namaLengkap, setNamaLengkap] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [jabatan, setJabatan] = useState<"Sekretaris" | "Kepala Subbagian" | "Staf Pelaksana" | "Jagat saksana" | "Pegawai Pendukung">("Staf Pelaksana");
  const [divisi, setDivisi] = useState<Divisi | "">("");
  
  // Custom Profile Fields
  const [nip, setNip] = useState("");
  const [nomorPhone, setNomorPhone] = useState("");
  const [pangkatGolongan, setPangkatGolongan] = useState("");
  
  // Photo states
  const [fotoBase64, setFotoBase64] = useState<string>("");
  const [fotoName, setFotoName] = useState<string>("");
  const [fotoFileBlob, setFotoFileBlob] = useState<File | null>(null);
  const [errorPhoto, setErrorPhoto] = useState<string>("");
  
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const DIVISIONS: Divisi[] = [
    "Teknis Penyelenggaraan Pemilu, Partisipasi & Hubmas",
    "Perencanaan, Data dan Informasi",
    "Hukum dan SDM",
    "Keuangan, Umum, dan Logistik"
  ];

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setErrorPhoto("");
    if (!file) return;

    // Validate size (max 5MB = 5 * 1024 * 1024 bytes)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setErrorPhoto("Ukuran foto profil melebihi batas maksimal 5MB.");
      setFotoBase64("");
      setFotoName("");
      setFotoFileBlob(null);
      return;
    }

    setFotoFileBlob(file);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setFotoBase64(reader.result);
        setFotoName(file.name);
      }
    };
    reader.onerror = () => {
      setErrorPhoto("Gagal membaca file gambar.");
    };
    reader.readAsDataURL(file);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    // Validate fields
    if (!namaLengkap || !username || !password || !email) {
      setStatusMessage({ type: "error", text: "Mohon lengkapi seluruh kolom formulir." });
      return;
    }

    // Checking if division is required: Jagat saksana and Staf Pelaksana / Kasubag generally require division selection.
    // Pegawai Pendukung automatically defaults to Hukum dan SDM if none is selected
    const determinedDivisi = (jabatan === "Pegawai Pendukung" && !divisi) 
      ? "Hukum dan SDM" 
      : divisi;

    if (!determinedDivisi && (jabatan !== "Pegawai Pendukung" && jabatan !== "Sekretaris")) {
      setStatusMessage({ type: "error", text: "Mohon pilih salah satu divisi penugasan Anda." });
      return;
    }

    setIsSubmitting(true);

    try {
      // Generate avatar or compress uploaded photo
      let finalFoto = "";
      let finalFotoAsli: string | undefined = undefined;
      if (fotoFileBlob && fotoBase64) {
        try {
          const ext = fotoFileBlob.name.split('.').pop() || 'jpg';
          const uploadRes = await uploadFileToCloud(`Profil_Wajah_Reg_${Date.now()}.${ext}`, fotoFileBlob);
          const cloudUrl = uploadRes.directUrl || uploadRes.webViewLink;
          finalFoto = cloudUrl;
          finalFotoAsli = cloudUrl;
        } catch (uploadErr) {
          console.error("[Profile register upload err, falling back to svg]", uploadErr);
          finalFoto = getAvatarSvg(namaLengkap.substring(0, 1), "#f97316");
        }
      } else {
        finalFoto = getAvatarSvg(namaLengkap.substring(0, 1), "#f97316");
      }

      const response = await fetch("/api/auth/register-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          namaLengkap,
          username: username.trim(),
          password,
          email,
          jabatan,
          divisi: determinedDivisi,
          fotoProfile: finalFoto,
          fotoProfileAsli: finalFotoAsli,
          nip: nip.trim() || undefined,
          nomorPhone: nomorPhone.trim() || undefined,
          pangkatGolongan: pangkatGolongan.trim() || undefined,
          status: "pending"
        })
      });

      if (response.ok) {
        setStatusMessage({
          type: "success",
          text: `Registrasi berhasil! Surat konfirmasi pendaftaran telah dikirim ke email Anda ("${email.trim()}"). Silakan cek inbox/spam Anda.`
        });

        setTimeout(() => {
          onSuccess(username.trim());
        }, 1800);
      } else {
        const errObj = await response.json();
        setStatusMessage({
          type: "error",
          text: errObj.error || "Gagal mendaftarkan akun baru."
        });
        setIsSubmitting(false);
      }
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: "Koneksi terganggu saat mencoba menghubungi server."
      });
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden">
      {/* Banner */}
      <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white p-6 relative">
        <div className="flex items-center gap-3">
          <div className="bg-white/10 p-2.5 rounded-xl">
            <ShieldAlert className="w-6 h-6 text-orange-100" />
          </div>
          <div>
            <h2 className="text-xl font-bold font-sans">Formulir Pendaftaran Pegawai</h2>
            <p className="text-xs text-orange-100 font-sans mt-0.5">Mete Wonogiri • KPU Kabupaten Wonogiri</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleRegister} className="p-6 md:p-8 space-y-5">
        {statusMessage && (
          <div
            className={`p-4 rounded-xl text-xs flex items-start gap-2.5 font-medium leading-relaxed font-sans ${
              statusMessage.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-100"
                : "bg-rose-50 text-rose-800 border border-rose-100"
            }`}
          >
            <Check className="w-4 h-4 text-emerald-600 mt-0.5" />
            <span>{statusMessage.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Nama Lengkap */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">Nama Lengkap & Gelar</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <User className="w-4 h-4" />
              </span>
              <input
                type="text"
                required
                value={namaLengkap}
                onChange={(e) => setNamaLengkap(e.target.value)}
                placeholder="misal: Eko Prasetyo, S.Kom."
                className="w-full text-sm pl-10 pr-4 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all font-sans"
              />
            </div>
          </div>

          {/* Email Address */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">Alamat Email KPU/Personal</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Mail className="w-4 h-4" />
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="kpuwng@gmail.com"
                className="w-full text-sm pl-10 pr-4 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all font-sans"
              />
            </div>
          </div>

          {/* Username */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">Nama Pengguna (Username)</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-300">@</span>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ""))}
                placeholder="staf_eko"
                className="w-full text-sm pl-8 pr-4 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all font-sans"
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">Sandi Akun Baru</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Lock className="w-4 h-4" />
              </span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ketik password..."
                className="w-full text-sm pl-10 pr-4 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all font-sans"
              />
            </div>
          </div>
        </div>

        {/* Profile Inputs (NIP, Nomor Phone, Pangkat Golongan) */}
        <div className="border-t border-slate-100 pt-5 space-y-4">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide font-sans">Informasi Tambahan Profil</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1 font-sans">NIP (Nomor Induk Pegawai)</label>
              <input
                type="text"
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                placeholder="1995xxxx xxxxxx"
                className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all font-sans bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5 font-sans">Nomor Phone / Telepon</label>
              <input
                type="tel"
                value={nomorPhone}
                onChange={(e) => setNomorPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all font-sans bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5 font-sans">Pangkat / Golongan</label>
              <input
                type="text"
                value={pangkatGolongan}
                onChange={(e) => setPangkatGolongan(e.target.value)}
                placeholder="Penata / III.c"
                className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all font-sans bg-white"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 border-t border-slate-100 pt-5">
          {/* Jabatan Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">Pilihan Jabatan Kerja</label>
            <select
              value={jabatan}
              onChange={(e) => setJabatan(e.target.value as any)}
              className="w-full text-sm px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all font-sans bg-white"
            >
              <option value="Sekretaris">Sekretaris</option>
              <option value="Kepala Subbagian">Kepala Subbagian</option>
              <option value="Staf Pelaksana">Staf Pelaksana</option>
              <option value="Jagat saksana">Jagat saksana (Keamanan)</option>
              <option value="Pegawai Pendukung">Pegawai Pendukung</option>
            </select>
          </div>

          {/* Divisi Selector */}
          {jabatan !== "Sekretaris" && jabatan !== "Pegawai Pendukung" && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">Divisi Penugasan Kerja</label>
            <select
              value={divisi}
              onChange={(e) => setDivisi(e.target.value as Divisi)}
              className="w-full text-sm px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all font-sans bg-white"
            >
              <option value="">-- Pilih Divisi --</option>
              {DIVISIONS.map((div) => (
                <option key={div} value={div}>
                  {div}
                </option>
              ))}
            </select>
          </div>
          )}

          {/* Locked Divisi Indicator */}
          {jabatan === "Pegawai Pendukung" && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">Divisi Penugasan Kerja</label>
            <div className="w-full text-sm px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 font-sans cursor-not-allowed">
              Hukum dan SDM
            </div>
            <p className="text-[10px] text-orange-600 mt-1">Divisi Pegawai Pendukung terpusat pada Hukum dan SDM.</p>
          </div>
          )}
        </div>

        {/* Upload Profile Picture (Under 5MB limit check) */}
        <div className="border-t border-slate-100 pt-5">
          <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-sans">Unggah Foto Profil (Maks 5MB)</label>
          <div className="flex items-center gap-4">
            <div className="relative group overflow-hidden w-16 h-16 rounded-xl bg-orange-50 outline-2 outline-dashed outline-orange-200 flex items-center justify-center shrink-0">
              {fotoBase64 ? (
                <img src={fotoBase64} alt="Avatar Preview" className="w-full h-full object-cover" />
              ) : (
                <Image className="w-6 h-6 text-orange-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-slate-200 hover:border-orange-500 hover:bg-orange-50 text-slate-700 cursor-pointer rounded-lg text-xs font-semibold transition-all font-sans">
                <Upload className="w-3.5 h-3.5 text-slate-500" />
                <span>Pilih Foto</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
              {fotoName && (
                <p className="text-[10px] text-slate-600 mt-1 truncate" title={fotoName}>
                  Terpilih: {fotoName}
                </p>
              )}
              {errorPhoto ? (
                <p className="text-[10px] text-rose-600 mt-1 font-sans">{errorPhoto}</p>
              ) : (
                <p className="text-[10px] text-slate-400 mt-1 font-sans">Mendukung format JPG, PNG maks 5MB. Avatar acak disiapkan jika kosong.</p>
              )}
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-6">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-sm transition-colors font-sans"
          >
            Kembali ke Login
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2.5 bg-orange-600 hover:bg-orange-700 disabled:bg-orange-300 text-white font-semibold rounded-xl text-sm transition-all flex items-center gap-2 font-sans shadow-md shadow-orange-100"
          >
            {isSubmitting ? (
              <>
                <RefreshCcw className="w-4 h-4 animate-spin" />
                Mendaftarkan...
              </>
            ) : (
              "Selesaikan Registrasi"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
