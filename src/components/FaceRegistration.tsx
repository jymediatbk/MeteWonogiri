import React, { useState, useEffect, useRef } from "react";
import { UserProfile } from "../types";
import { loadModels, getFaceDescriptor } from "../utils/faceApi";
import { ScanFace, CheckCircle, AlertCircle, RefreshCw, X, Camera } from "lucide-react";
import { saveUsers } from "../utils/storage";
import { uploadFileToCloud } from "../utils/storageClient";

interface FaceRegistrationProps {
  currentUser: UserProfile;
  users: UserProfile[];
  setUsers: (users: UserProfile[]) => void;
  onClose: () => void;
}

export default function FaceRegistration({ currentUser, users, setUsers, onClose }: FaceRegistrationProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<"loading_models" | "ready" | "scanning" | "success" | "error">("loading_models");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
        videoRef.current.play().catch(e => {
          if (e.name !== 'AbortError') console.error("AutoPlay failed:", e);
        });
      }
    }
  }, [stream, status]);

  const startCamera = async () => {
    try {
      const ms = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: "user",
          width: { ideal: 1080, max: 2160 },
          height: { ideal: 1920, max: 3840 },
          advanced: [{ focusMode: "continuous" } as any]
        },
        audio: false 
      });
      streamRef.current = ms;
      setStream(ms);
    } catch (err: any) {
      console.error("Camera access error:", err);
      setStatus("error");
      setErrorMsg(`Gagal mengakses kamera: ${err.message || "Harap izinkan akses kamera di browser Anda."}`);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
        videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        await loadModels();
        setStatus("ready");
        startCamera();
      } catch (e: any) {
        setStatus("error");
        setErrorMsg(e.message || "Gagal memuat sistem deteksi wajah. Cek koneksi Anda.");
      }
    };
    init();

    return () => {
      stopCamera();
    };
  }, []);

  const handleScan = async () => {
    if (!videoRef.current) return;
    setStatus("scanning");
    setErrorMsg("");

    try {
      const descriptor = await getFaceDescriptor(videoRef.current);
      if (!descriptor) {
        setStatus("error");
        setErrorMsg("Wajah tidak terdeteksi atau kurang jelas. Pastikan pencahayaan cukup dan wajah terlihat utuh ke kamera.");
        startCamera();
        return;
      }
      
      // Save data
      const arrayDesc = Array.from(descriptor);
      
      const videoWidth = videoRef.current.videoWidth;
      const videoHeight = videoRef.current.videoHeight;
      let sWidth = videoWidth;
      let sHeight = videoHeight;
      let sx = 0;
      let sy = 0;

      // Crop to 3:4 for face registration
      const targetRatio = 3 / 4;
      const videoRatio = videoWidth / videoHeight;

      if (videoRatio > targetRatio) {
        sWidth = sHeight * targetRatio;
        sx = (videoWidth - sWidth) / 2;
      } else if (videoRatio < targetRatio) {
        sHeight = sWidth / targetRatio;
        sy = (videoHeight - sHeight) / 2;
      }

      const canvas = document.createElement("canvas");
      canvas.width = sWidth;
      canvas.height = sHeight;
      const ctx = canvas.getContext("2d");
      let uploadedFacePhotoUrl = undefined;
      
      if (ctx) {
        ctx.drawImage(videoRef.current, sx, sy, sWidth, sHeight, 0, 0, sWidth, sHeight);
        const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, "image/jpeg", 0.98));
        if (blob) {
            try {
                const res = await uploadFileToCloud(`FaceReg_${currentUser.id}_${Date.now()}.jpeg`, blob);
                uploadedFacePhotoUrl = res.directUrl || res.webViewLink;
            } catch (err) {
                console.error("Gagal mengunggah foto registrasi wajah:", err);
                // Fallback using base64 but warned
                uploadedFacePhotoUrl = canvas.toDataURL("image/jpeg", 0.98);
            }
        }
      }

      const updatedUser = { ...currentUser, faceDescriptor: arrayDesc, facePhoto: uploadedFacePhotoUrl };
      const updatedUsers = users.map(u => u.id === currentUser.id ? updatedUser : u);
      saveUsers(updatedUsers);
      setUsers(updatedUsers);
      
      setStatus("success");
      stopCamera();
    } catch (e) {
      setStatus("error");
      setErrorMsg("Terjadi kesalahan saat memindai wajah.");
      startCamera();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
       <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
         <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
           <h3 className="font-bold text-slate-800 flex items-center gap-2">
             <ScanFace className="w-5 h-5 text-orange-600" />
             Rekam Wajah (Face Data)
           </h3>
           <button onClick={onClose} className="p-2 text-slate-400 hover:text-rose-500 transition-colors">
             <X className="w-5 h-5" />
           </button>
         </div>

         <div className="p-6 text-center bg-slate-50">
            {status === "loading_models" && (
              <div className="py-12 flex flex-col items-center justify-center">
                 <RefreshCw className="w-8 h-8 text-orange-500 animate-spin mb-4" />
                 <p className="text-sm font-bold text-slate-700">Mengunduh Model AI...</p>
                 <p className="text-[10px] text-slate-500 mt-2 max-w-[200px]">Proses ini memerlukan koneksi internet stabil (3-5 MB).</p>
              </div>
            )}

            {(status === "ready" || status === "scanning" || status === "error") && (
              <div className="flex flex-col items-center">
                 <div className="relative w-48 h-48 rounded-full overflow-hidden border-4 border-slate-200 mb-6 bg-slate-900 mx-auto">
                    <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover transform scale-x-[-1]" />
                    {status === "scanning" && (
                       <div className="absolute inset-0 bg-orange-500/20 flex flex-col items-center justify-center">
                          <div className="w-full h-1 bg-orange-500 absolute top-0 animate-[scan_2s_ease-in-out_infinite]" />
                       </div>
                    )}
                 </div>

                 {status === "error" && (
                   <div className="bg-rose-50 text-rose-600 p-3 rounded-xl text-xs flex items-start gap-2 mb-4 text-left border border-rose-100">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      {errorMsg}
                   </div>
                 )}

                 <p className="text-[10px] text-slate-500 font-medium mb-6">Posisikan wajah Anda tepat di tengah lingkaran dengan pencahayaan yang terang.</p>

                 <button 
                   onClick={handleScan}
                   disabled={status === "scanning"}
                   className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white font-bold rounded-2xl flex items-center justify-center gap-2 cursor-pointer transition-all"
                 >
                   {status === "scanning" ? (
                     <><RefreshCw className="w-4 h-4 animate-spin" /> Memindai...</>
                   ) : (
                     <><Camera className="w-4 h-4" /> Rekam Wajah Sekarang</>
                   )}
                 </button>
              </div>
            )}

            {status === "success" && (
               <div className="py-8 flex flex-col items-center justify-center">
                  <div className="w-16 h-16 bg-emerald-100 text-emerald-500 rounded-full flex items-center justify-center mb-4">
                     <CheckCircle className="w-8 h-8" />
                  </div>
                  <h4 className="font-extrabold text-slate-800 text-lg mb-1">Berhasil Direkam!</h4>
                  <p className="text-xs text-slate-500 mb-6">Data Face Recognition Anda telah tersimpan dan siap digunakan untuk Presensi.</p>
                  <button onClick={onClose} className="w-full bg-emerald-600 text-white font-bold py-3 px-4 rounded-xl">
                    Selesai
                  </button>
               </div>
            )}
         </div>
       </div>
    </div>
  );
}
