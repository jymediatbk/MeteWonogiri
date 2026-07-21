import React, { useState, useEffect, useRef } from "react";
import { UserProfile, FaceBaseData, FacePoseReference } from "../types";
import { loadModels, getFaceDescriptor } from "../utils/faceApi";
import { 
  ScanFace, CheckCircle, AlertCircle, RefreshCw, X, Camera, 
  Upload, Trash2, ArrowLeft, Image as ImageIcon, Sparkles, HelpCircle 
} from "lucide-react";
import { uploadFileToCloud } from "../utils/storageClient";
import { saveUsers } from "../utils/storage";

interface FaceBaseModalProps {
  currentUser: UserProfile;
  users: UserProfile[];
  setUsers: (users: UserProfile[]) => void;
  setCurrentUser: (user: UserProfile) => void;
  onClose: () => void;
}

export default function FaceBaseModal({ 
  currentUser, 
  users, 
  setUsers, 
  setCurrentUser, 
  onClose 
}: FaceBaseModalProps) {
  // Local state representing the working copy of faceBase
  const [faceBase, setFaceBase] = useState<FaceBaseData>(() => {
    return currentUser.faceBase || {
      mainFront: undefined,
      mainRight: undefined,
      mainLeft: undefined,
      additionals: [],
    };
  });

  const [activeCameraSlot, setActiveCameraSlot] = useState<string | null>(null); // 'front' | 'right' | 'left' | 'add0' | 'add1' | ...
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [isProcessing, setIsProcessing] = useState<string | null>(null); // slot being processed
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [modelsReady, setModelsReady] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Initialize face-api models
  useEffect(() => {
    const initModels = async () => {
      try {
        await loadModels();
        setModelsReady(true);
      } catch (err: any) {
        console.error("Gagal memuat model face-api", err);
        setErrorMsg("Sistem deteksi wajah gagal diinisialisasi. Pastikan koneksi internet stabil.");
      }
    };
    initModels();
    return () => {
      stopCamera();
    };
  }, []);

  // Sync video source with cameraStream
  useEffect(() => {
    if (videoRef.current && cameraStream) {
      videoRef.current.srcObject = cameraStream;
      videoRef.current.play().catch(e => {
        if (e.name !== "AbortError") console.error("Video play failed:", e);
      });
    }
  }, [cameraStream, activeCameraSlot]);

  const startCamera = async (slot: string) => {
    setErrorMsg("");
    setInfoMsg("");
    try {
      if (streamRef.current) {
        stopCamera();
      }
      const ms = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1920, max: 3840 },
          height: { ideal: 1080, max: 2160 },
          advanced: [{ focusMode: "continuous" } as any]
        },
        audio: false,
      });
      streamRef.current = ms;
      setCameraStream(ms);
      setActiveCameraSlot(slot);
    } catch (err: any) {
      console.error("Camera access error:", err);
      setErrorMsg(`Kamera gagal diakses: ${err.message || "Harap izinkan akses kamera."}`);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setCameraStream(null);
    setActiveCameraSlot(null);
  };

  // Helper to process an HTMLImageElement and get descriptor & save to faceBase slot
  const processImageElement = async (imgEl: HTMLImageElement, slotKey: string, fileOrBlob: Blob, previewUrl: string) => {
    setIsProcessing(slotKey);
    setErrorMsg("");
    setInfoMsg("Menganalisa wajah...");

    try {
      let descriptorArray: number[] | undefined = undefined;
      if (modelsReady) {
        const desc = await getFaceDescriptor(imgEl);
        if (desc) {
          descriptorArray = Array.from(desc);
          setInfoMsg("✓ Wajah berhasil dianalisa dan direkam!");
        } else {
          setErrorMsg("⚠️ Wajah tidak terdeteksi pada gambar. Pastikan foto tegak, jelas, dan pencahayaan cukup.");
        }
      }

      // Upload file to cloud
      let finalUrl = previewUrl;
      try {
        const cloudRes = await uploadFileToCloud(`FaceBase_${currentUser.id}_${slotKey}_${Date.now()}.jpeg`, fileOrBlob);
        finalUrl = cloudRes.directUrl || cloudRes.webViewLink || previewUrl;
      } catch (uploadErr) {
        console.error("Upload cloud error, fallback to preview:", uploadErr);
      }

      const reference: FacePoseReference = {
        url: finalUrl,
        descriptor: descriptorArray,
      };

      updateFaceBaseSlot(slotKey, reference);
    } catch (err: any) {
      console.error("Error processing image element:", err);
      setErrorMsg("Gagal memproses gambar.");
    } finally {
      setIsProcessing(null);
    }
  };

  const updateFaceBaseSlot = async (slotKey: string, reference: FacePoseReference | null) => {
    setFaceBase(prev => {
      const copy = { ...prev };
      if (slotKey === "front") {
        copy.mainFront = reference || undefined;
      } else if (slotKey === "right") {
        copy.mainRight = reference || undefined;
      } else if (slotKey === "left") {
        copy.mainLeft = reference || undefined;
      } else if (slotKey.startsWith("add")) {
        const idx = parseInt(slotKey.replace("add", ""), 10);
        let adds = [...(prev.additionals || [])];
        if (reference === null) {
          adds.splice(idx, 1);
        } else {
          adds[idx] = reference;
        }
        copy.additionals = adds;
      }
      return copy;
    });

    // Compute copy immediately for saving to avoid state delay
    const copy = { ...faceBase };
    if (slotKey === "front") {
      copy.mainFront = reference || undefined;
    } else if (slotKey === "right") {
      copy.mainRight = reference || undefined;
    } else if (slotKey === "left") {
      copy.mainLeft = reference || undefined;
    } else if (slotKey.startsWith("add")) {
      const idx = parseInt(slotKey.replace("add", ""), 10);
      let adds = [...(faceBase.additionals || [])];
      if (reference === null) {
        adds.splice(idx, 1);
      } else {
        adds[idx] = reference;
      }
      copy.additionals = adds;
    }

    const updatedUser: UserProfile = {
      ...currentUser,
      faceBase: copy,
    };
    
    const updatedUsers = users.map(u => u.id === currentUser.id ? updatedUser : u);
    setUsers(updatedUsers);
    setCurrentUser(updatedUser);

    try {
      await saveUsers(updatedUsers);
      setInfoMsg(reference ? "Foto berhasil diunggah dan disimpan otomatis!" : "Foto berhasil dihapus!");
      setErrorMsg("");
    } catch (err: any) {
      console.error("Gagal menyimpan otomatis:", err);
      setErrorMsg("Perubahan foto berhasil diunggah tapi gagal disimpan otomatis ke database cloud.");
    }
  };

  // Handle local file upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, slotKey: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Read to image element to run face detector
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const img = new Image();
      img.onload = () => {
        processImageElement(img, slotKey, file, dataUrl);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  // Take live photo with camera
  const handleCaptureCamera = async () => {
    if (!videoRef.current || !activeCameraSlot) return;

    const videoWidth = videoRef.current.videoWidth || 1920;
    const videoHeight = videoRef.current.videoHeight || 1080;

    const canvas = document.createElement("canvas");
    canvas.width = videoWidth;
    canvas.height = videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(videoRef.current, 0, 0, videoWidth, videoHeight);
    
    const dataUrl = canvas.toDataURL("image/jpeg", 0.98);
    stopCamera();

    const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, "image/jpeg", 0.98));
    if (!blob) return;

    const img = new Image();
    img.onload = () => {
      processImageElement(img, activeCameraSlot, blob, dataUrl);
    };
    img.src = dataUrl;
  };

  const handleSaveAll = () => {
    const updatedUser: UserProfile = {
      ...currentUser,
      faceBase: faceBase,
    };
    
    // update state in parent
    const updatedUsers = users.map(u => u.id === currentUser.id ? updatedUser : u);
    setUsers(updatedUsers);
    setCurrentUser(updatedUser);

    saveUsers(updatedUsers);

    setInfoMsg("Database Face Recognition Base berhasil disimpan!");
    setTimeout(() => {
      onClose();
    }, 800);
  };

  const deleteSlot = (slotKey: string) => {
    updateFaceBaseSlot(slotKey, null);
  };

  return (
    <div className="fixed inset-0 z-[99999] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300 flex flex-col my-4 max-h-[90vh]">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-100 text-orange-600 rounded-xl">
              <ScanFace className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-sm sm:text-base">
                Face Recognition Base
              </h3>
              <p className="text-[10px] sm:text-xs text-slate-500">
                Database pose wajah untuk verifikasi presensi optimal
              </p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-700">
          
          {/* Info Banner */}
          <div className="bg-orange-50/70 border border-orange-100 p-4 rounded-2xl flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-bold text-orange-800">Sistem Pencocokan Wajah Multi-Referensi</p>
              <p className="text-orange-700/90 leading-relaxed">
                Selain foto profil utama, sistem presensi akan menganalisa pose wajah tambahan di bawah ini untuk mengidentifikasi Anda dengan akurasi yang lebih tinggi meskipun pencahayaan atau sudut kemiringan wajah Anda berbeda.
              </p>
            </div>
          </div>

          {/* Status Message */}
          {errorMsg && (
            <div className="bg-rose-50 border border-rose-100 text-rose-700 p-3.5 rounded-xl text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}
          {infoMsg && (
            <div className="bg-emerald-50 border border-emerald-100 text-emerald-700 p-3.5 rounded-xl text-xs flex items-center gap-2.5 animate-bounce">
              <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* Camera overlay block */}
          {activeCameraSlot && (
            <div className="bg-slate-900 rounded-2xl p-4 flex flex-col items-center gap-3 relative overflow-hidden">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                Ambil Pose: {
                  activeCameraSlot === "front" ? "Wajah Depan" :
                  activeCameraSlot === "right" ? "Samping Kanan" :
                  activeCameraSlot === "left" ? "Samping Kiri" :
                  `Referensi Tambahan ${parseInt(activeCameraSlot.replace("add", ""), 10) + 1}`
                }
              </h4>
              <div className="relative w-full max-w-sm rounded-xl overflow-hidden aspect-[4/3] bg-black">
                <video 
                  ref={videoRef} 
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-full object-cover scale-x-[-1]"
                />
                <div className="absolute inset-0 border-2 border-dashed border-orange-500/50 pointer-events-none rounded-xl m-4"></div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCaptureCamera}
                  className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Camera className="w-4 h-4" /> Ambil Foto
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl transition-all cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </div>
          )}

          {/* Poses Section */}
          <div className="space-y-4">
            <h4 className="font-bold text-xs text-slate-950 uppercase tracking-wider font-mono border-b border-slate-100 pb-2 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-orange-500" />
              1. Poses Referensi Wajah Utama (Wajib / Dianjurkan)
            </h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Front Pose */}
              <PoseSlot 
                label="Wajah Depan (Frontal)"
                slotKey="front"
                reference={faceBase.mainFront}
                isProcessing={isProcessing === "front"}
                onUpload={(e) => handleFileUpload(e, "front")}
                onCamera={() => startCamera("front")}
                onDelete={() => deleteSlot("front")}
              />

              {/* Right Side Pose */}
              <PoseSlot 
                label="Samping Kanan"
                slotKey="right"
                reference={faceBase.mainRight}
                isProcessing={isProcessing === "right"}
                onUpload={(e) => handleFileUpload(e, "right")}
                onCamera={() => startCamera("right")}
                onDelete={() => deleteSlot("right")}
              />

              {/* Left Side Pose */}
              <PoseSlot 
                label="Samping Kiri"
                slotKey="left"
                reference={faceBase.mainLeft}
                isProcessing={isProcessing === "left"}
                onUpload={(e) => handleFileUpload(e, "left")}
                onCamera={() => startCamera("left")}
                onDelete={() => deleteSlot("left")}
              />
            </div>
          </div>

          <div className="space-y-4 pt-4 border-t border-slate-100">
            <h4 className="font-bold text-xs text-slate-950 uppercase tracking-wider font-mono border-b border-slate-100 pb-2 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-orange-500" />
                2. Referensi Wajah Tambahan (Maksimal 4 Foto)
              </span>
              <span className="text-[10px] text-slate-400 capitalize normal-case font-sans">
                {faceBase.additionals?.length || 0}/4 Terisi
              </span>
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((idx) => {
                const reference = faceBase.additionals?.[idx];
                const slotKey = `add${idx}`;
                const isPreviousFilled = idx === 0 || !!faceBase.additionals?.[idx - 1];

                if (!reference && !isPreviousFilled) return null;

                return (
                  <PoseSlot 
                    key={idx}
                    label={`Referensi #${idx + 1}`}
                    slotKey={slotKey}
                    reference={reference}
                    isProcessing={isProcessing === slotKey}
                    onUpload={(e) => handleFileUpload(e, slotKey)}
                    onCamera={() => startCamera(slotKey)}
                    onDelete={() => deleteSlot(slotKey)}
                  />
                );
              })}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <p className="text-[10px] text-slate-500 max-w-sm leading-relaxed">
            ✨ <strong>Sistem Auto-Save Aktif:</strong> Foto Anda langsung tersimpan secara otomatis setelah berhasil diunggah atau dihapus. Anda dapat mengunggah secara berkala satu per satu kapan saja tanpa harus melengkapi semuanya sekaligus.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-all active:scale-95 cursor-pointer shadow-sm"
          >
            <CheckCircle className="w-4 h-4" /> Selesai & Tutup
          </button>
        </div>

      </div>
    </div>
  );
}

// Subcomponent for each pose upload slot
interface PoseSlotProps {
  key?: React.Key;
  label: string;
  slotKey: string;
  reference?: FacePoseReference;
  isProcessing: boolean;
  onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onCamera: () => void;
  onDelete: () => void;
}

function PoseSlot({ 
  label, 
  slotKey, 
  reference, 
  isProcessing, 
  onUpload, 
  onCamera, 
  onDelete 
}: PoseSlotProps) {
  const fileInputId = `file-${slotKey}`;

  return (
    <div className="bg-slate-50 rounded-2xl border border-slate-200/60 p-3 flex flex-col gap-2.5 relative group overflow-hidden">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
          {label}
        </span>
        {reference && reference.descriptor && (
          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[8px] font-extrabold uppercase">
            ✓ Deskriptor
          </span>
        )}
      </div>

      <div className="aspect-[3/4] rounded-xl bg-slate-200/50 border border-slate-200 relative overflow-hidden flex flex-col items-center justify-center">
        {isProcessing ? (
          <div className="flex flex-col items-center justify-center gap-2 p-2 text-center">
            <RefreshCw className="w-5 h-5 text-orange-600 animate-spin" />
            <span className="text-[9px] font-bold text-slate-500">Memproses...</span>
          </div>
        ) : reference ? (
          <>
            <img 
              src={reference.url} 
              alt={label} 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            {/* Hover overlay with action */}
            <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={onDelete}
                className="p-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-md transition-transform active:scale-95 cursor-pointer"
                title="Hapus Foto"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center p-3 text-center gap-1.5 h-full w-full">
            <div className="p-2 bg-slate-300/50 text-slate-500 rounded-full">
              <ImageIcon className="w-4 h-4" />
            </div>
            <span className="text-[9px] text-slate-400">Belum ada foto</span>
          </div>
        )}
      </div>

      {!reference && !isProcessing && (
        <div className="grid grid-cols-2 gap-1.5">
          <label 
            htmlFor={fileInputId}
            className="px-2 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 hover:border-slate-300 text-[9px] font-bold text-slate-700 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-all"
          >
            <Upload className="w-3 h-3" /> Unggah
            <input 
              id={fileInputId}
              type="file" 
              accept="image/*" 
              onChange={onUpload} 
              className="hidden" 
            />
          </label>
          <button
            type="button"
            onClick={onCamera}
            className="px-2 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 hover:border-slate-300 text-[9px] font-bold text-slate-700 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-all"
          >
            <Camera className="w-3 h-3" /> Kamera
          </button>
        </div>
      )}
    </div>
  );
}
