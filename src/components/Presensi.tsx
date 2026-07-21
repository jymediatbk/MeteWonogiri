import React, { useState, useRef, useEffect } from "react";
import { UserProfile, PresensiRecord, SuperadminConfig } from "../types";
import { Camera, MapPin, CheckCircle, Navigation, AlertCircle, RefreshCw, ScanFace, Upload } from "lucide-react";
import { savePresensiRecords } from "../utils/storage";
import { loadModels, getFaceDescriptor, compareFaces } from "../utils/faceApi";
import { uploadFileToCloud } from "../utils/storageClient";

interface PresensiProps {
  currentUser: UserProfile;
  presensiType: "Datang" | "Pulang";
  presensiRecords: PresensiRecord[];
  getWibDateStr: () => string;
  onSuccess: () => void;
  onSkip?: () => void; // Optional skip
  method?: "selfie" | "face_recognition";
  presensiConfig?: NonNullable<SuperadminConfig['presensiConfig']>;
  customNotice?: string;
  isMobile?: boolean;
}

const isTimeWithinRange = (timeStr: string, startStr: string, endStr: string) => {
  try {
    const [h, m] = timeStr.split(":").map(Number);
    const [sh, sm] = startStr.split(":").map(Number);
    const [eh, em] = endStr.split(":").map(Number);
    const val = h * 60 + m;
    const sVal = sh * 60 + sm;
    const eVal = eh * 60 + em;
    return val >= sVal && val <= eVal;
  } catch (e) {
    return false;
  }
};

export default function Presensi({
  currentUser,
  presensiType,
  presensiRecords,
  getWibDateStr,
  onSuccess,
  onSkip,
  method = "selfie",
  presensiConfig,
  customNotice,
  isMobile = false
}: PresensiProps) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | Blob | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isVerifyingAi, setIsVerifyingAi] = useState(false);
  const [aiTimestamp, setAiTimestamp] = useState<string | null>(null);
  const [aiWarningMsg, setAiWarningMsg] = useState<string | null>(null);
  const [isOverrideAcknowledged, setIsOverrideAcknowledged] = useState(false);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  
  // Face Recog states
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [faceVerified, setFaceVerified] = useState(false);
  const [isModelsReady, setIsModelsReady] = useState(false);
  const [fallbackToSelfie, setFallbackToSelfie] = useState(false);

  const requestLocation = () => {
    setIsLocating(true);
    setErrorMsg("");
    if ("geolocation" in navigator) {
      const locate = (highAccuracy: boolean) => {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            setLocation({
              lat: position.coords.latitude,
              lng: position.coords.longitude
            });
            setIsLocating(false);
          },
          (error) => {
            if (highAccuracy && (error.code === 2 || error.code === 3)) {
              console.warn("High accuracy geolocation failed. Retrying with low accuracy...", error);
              locate(false);
            } else {
              setIsLocating(false);
              let errStr = "";
              switch(error.code) {
                case 1: errStr = "Izin lokasi ditolak (Harap izinkan di pengaturan browser)."; break;
                case 2: errStr = "Posisi tidak tersedia (Pastikan GPS/Lokasi perangkat aktif)."; break;
                case 3: errStr = "Pencarian lokasi terlalu lama (Timeout)."; break;
                default: errStr = "Terjadi kesalahan yang tidak diketahui."; break;
              }
              setErrorMsg(`Gagal melacak lokasi: ${errStr}`);
            }
          },
          { enableHighAccuracy: highAccuracy, timeout: highAccuracy ? 10000 : 15000, maximumAge: highAccuracy ? 0 : 60000 }
        );
      };
      
      locate(true);
    } else {
      setIsLocating(false);
      setErrorMsg("Perangkat atau browser ini tidak mendukung pelacakan lokasi.");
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

  const startLiveCamera = async (keepErrorMessage = false) => {
    if (!isMobile) return;
    if (streamRef.current) {
      if (method === "face_recognition" && !fallbackToSelfie && !faceVerified) {
        setIsScanning(true);
      }
      return;
    }
    try {
      let videoConstraints: any = { facingMode: "user" };
      let configRes = currentUser.cameraResolutionOverride;
      if (!configRes || configRes === "global") {
        configRes = presensiConfig?.cameraResolution || "sedang";
      }
      
      if (configRes === "rendah") {
        videoConstraints.width = { ideal: 640, max: 1024 };
        videoConstraints.height = { ideal: 480, max: 768 };
      } else if (configRes === "optimal") {
        // Request 4K resolution as ideal to force the browser to select the highest physical resolution of the hardware
        videoConstraints.width = { ideal: 3840, max: 7680 };
        videoConstraints.height = { ideal: 2160, max: 4320 };
      } else {
        // "sedang" or default
        videoConstraints.width = { ideal: 1280, max: 1920 };
        videoConstraints.height = { ideal: 720, max: 1080 };
      }

      // Add continuous autofocus for mobile devices to prevent blurry images
      videoConstraints.advanced = [{ focusMode: "continuous" } as any];

      const ms = await navigator.mediaDevices.getUserMedia({ 
        video: videoConstraints,
        audio: false 
      });
      streamRef.current = ms;
      setStream(ms);
      if (method === "face_recognition" && !fallbackToSelfie && !faceVerified) {
        setIsScanning(true);
      }
      if (!keepErrorMessage) {
        setErrorMsg("");
      }
    } catch (err: any) {
      console.error("Camera access error:", err);
      setErrorMsg(`Gagal mengakses kamera muka: ${err.message || "Harap beri izin di browser."}`);
      setFallbackToSelfie(true);
    }
  };

  // 1. Lokasi & Muat Model AI
  useEffect(() => {
    requestLocation();
    
    if (isMobile && method === "face_recognition" && !fallbackToSelfie && !faceVerified) {
      const hasFaceBase = currentUser.faceBase && (
        currentUser.faceBase.mainFront?.descriptor ||
        currentUser.faceBase.mainRight?.descriptor ||
        currentUser.faceBase.mainLeft?.descriptor ||
        (currentUser.faceBase.additionals && currentUser.faceBase.additionals.some(a => a.descriptor))
      );
      if (!currentUser.faceDescriptor && !hasFaceBase) {
        setErrorMsg("Anda belum mendaftarkan Wajah (Face Data). Silakan hubungi Administrator atau buka profil Anda nanti. Melanjutkan dengan mode Foto Selfie biasa.");
        setFallbackToSelfie(true);
      } else {
        loadModels().then(() => {
          setIsModelsReady(true);
        }).catch(err => {
          console.error("Failed to load models:", err);
          setErrorMsg("Gagal memuat sistem AI. Fallback ke foto selfie.");
          setFallbackToSelfie(true);
        });
      }
    }
  }, [method, currentUser?.id, isMobile]);

  // 2. Kontrol kamera (Mulai kamera jika belum ada foto & stream belum aktif)
  useEffect(() => {
    if (isMobile) {
      if (!photo && !streamRef.current) {
        // Hubungkan kamera jika model AI siap atau jika kita menggunakan selfie biasa
        if (method !== "face_recognition" || fallbackToSelfie || faceVerified || isModelsReady) {
          startLiveCamera();
        }
      }
    }
  }, [photo, method, fallbackToSelfie, faceVerified, isModelsReady, isMobile]);

  // 3. Bersihkan kamera hanya saat component unmount (Mencegah kamera hidup mati)
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  useEffect(() => {
    if (isMobile && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
        videoRef.current.play().catch(e => {
          if (e.name !== 'AbortError') console.error("AutoPlay failed:", e);
        });
      }
    }
  }, [stream, method, fallbackToSelfie, faceVerified, isModelsReady, photo, isMobile]);

  useEffect(() => {
    let scanInterval: any;
    const hasFaceBase = currentUser.faceBase && (
      currentUser.faceBase.mainFront?.descriptor ||
      currentUser.faceBase.mainRight?.descriptor ||
      currentUser.faceBase.mainLeft?.descriptor ||
      (currentUser.faceBase.additionals && currentUser.faceBase.additionals.some(a => a.descriptor))
    );
    const hasFaceData = currentUser.faceDescriptor || hasFaceBase;
    if (isMobile && isScanning && stream && !faceVerified && hasFaceData) {
       scanInterval = setInterval(() => {
          handleCaptureFace();
       }, 1500);
    }
    return () => clearInterval(scanInterval);
  }, [isScanning, stream, faceVerified, currentUser, isMobile]);

  const handleCaptureFace = async () => {
    const hasFaceBase = currentUser.faceBase && (
      currentUser.faceBase.mainFront?.descriptor ||
      currentUser.faceBase.mainRight?.descriptor ||
      currentUser.faceBase.mainLeft?.descriptor ||
      (currentUser.faceBase.additionals && currentUser.faceBase.additionals.some(a => a.descriptor))
    );
    if (!videoRef.current || (!currentUser.faceDescriptor && !hasFaceBase)) return;
    
    try {
      const desc = await getFaceDescriptor(videoRef.current);
      if (!desc) {
         setErrorMsg("Wajah tidak terdeteksi jelas. Coba atur posisi dan cahaya.");
         return;
      }
      
      const allDescriptors: number[][] = [];
      if (currentUser.faceDescriptor) {
        allDescriptors.push(currentUser.faceDescriptor);
      }
      if (currentUser.faceBase) {
        if (currentUser.faceBase.mainFront?.descriptor) allDescriptors.push(currentUser.faceBase.mainFront.descriptor);
        if (currentUser.faceBase.mainRight?.descriptor) allDescriptors.push(currentUser.faceBase.mainRight.descriptor);
        if (currentUser.faceBase.mainLeft?.descriptor) allDescriptors.push(currentUser.faceBase.mainLeft.descriptor);
        if (currentUser.faceBase.additionals) {
          currentUser.faceBase.additionals.forEach(a => {
            if (a.descriptor) allDescriptors.push(a.descriptor);
          });
        }
      }

      let matched = false;
      let minDistance = 999;
      for (const refDesc of allDescriptors) {
        const distance = compareFaces(refDesc, desc);
        if (distance < minDistance) {
          minDistance = distance;
        }
        if (distance < 0.6) {
          matched = true;
          break;
        }
      }
      
      if (matched) {
         setFaceVerified(true);
         setIsScanning(false);
         setErrorMsg("");
      } else {
         setErrorMsg(`Wajah tidak cocok dengan database (jarak terdekat: ${minDistance.toFixed(2)}).`);
      }
    } catch (e) {
      setErrorMsg("Error saat scan wajah.");
    }
  };

  const handleManualCapture = () => {
    if (!videoRef.current) return;
    const videoWidth = videoRef.current.videoWidth;
    const videoHeight = videoRef.current.videoHeight;
    let sWidth = videoWidth;
    let sHeight = videoHeight;
    let sx = 0;
    let sy = 0;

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
    if (ctx) {
      // Draw standard unmirrored but cropped
      ctx.drawImage(videoRef.current, sx, sy, sWidth, sHeight, 0, 0, sWidth, sHeight);
      
      let configRes = currentUser.cameraResolutionOverride;
      if (!configRes || configRes === "global") {
        configRes = presensiConfig?.cameraResolution || "sedang";
      }

      let quality = 0.90; // Default for "sedang"
      if (configRes === "rendah") {
        quality = 0.75;
      } else if (configRes === "optimal") {
        quality = 0.98; // Maximized clarity for "optimal" configuration
      }

      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      setPhoto(dataUrl);
      
      stopCamera();
      setErrorMsg("");
      setAiWarningMsg(null);
      setIsOverrideAcknowledged(false);
      
      // Verifikasi foto hasil tangkapan kamera menggunakan AI untuk mendeteksi wajah dan duplikasi
      verifyPhotoWithAi(dataUrl);

      canvas.toBlob(async blob => {
        if (blob) {
            setIsUploadingPhoto(true);
            try {
                const latStr = location ? `_lat_${location.lat}_lng_${location.lng}` : "";
                const fileName = `Presensi_${presensiType}_${currentUser.id}_${Date.now()}${latStr}.jpeg`;
                const res = await uploadFileToCloud(fileName, blob as File);
                const url = res.directUrl || res.webViewLink;
                if (url) {
                   setPhoto(url);
                }
                setPhotoFile(null); // Clear local file to skip double upload
            } catch (err) {
                console.error("Gagal mengunggah foto manual:", err);
                setErrorMsg("Gagal mengunggah foto ke Cloud.");
            } finally {
                setIsUploadingPhoto(false);
            }
        }
      }, "image/jpeg", quality);
    }
  };

  const handleRetakePhoto = () => {
    setPhoto("");
    setPhotoFile(null);
    setFaceVerified(false);
    setIsScanning(false);
    setAiTimestamp(null);
    setAiWarningMsg(null);
    setIsOverrideAcknowledged(false);
    startLiveCamera();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg("");
    stopCamera();
    
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = ev.target?.result as string;
      setPhoto(base64); // Show local base64 temporarily
      
      // We can run these in parallel
      const aiPromise = verifyPhotoWithAi(base64);
      
      setIsUploadingPhoto(true);
      try {
          const ext = file.name.split('.').pop() || 'jpeg';
          const latStr = location ? `_lat_${location.lat}_lng_${location.lng}` : "";
          const fileName = `Presensi_${presensiType}_${currentUser.id}_${Date.now()}${latStr}.${ext}`;
          const res = await uploadFileToCloud(fileName, file);
          const url = res.directUrl || res.webViewLink;
          if (url) {
             setPhoto(url);
          }
          setPhotoFile(null); // Clear local file to skip double upload
      } catch (err) {
          console.error("Gagal mengunggah file:", err);
          setErrorMsg("Gagal mengunggah foto ke Cloud.");
      } finally {
          setIsUploadingPhoto(false);
      }
      
      await aiPromise; // Wait for AI process
    };
    reader.onerror = () => setErrorMsg("Gagal membaca file foto.");
    reader.readAsDataURL(file);
  };

  const verifyPhotoWithAi = async (base64: string) => {
    setIsVerifyingAi(true);
    setAiTimestamp(null);
    try {
      const res = await fetch("/api/verify-selfie-time", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
           fileData: base64,
           presensiType,
           currentDateStr: getWibDateStr()
        })
      });
      setIsVerifyingAi(false);
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || "Gagal verifikasi foto");
      }
      
      setAiWarningMsg(null);
      setIsOverrideAcknowledged(false);

      // Verifikasi cerdas: Tolak jika tidak ada wajah atau duplikat (untuk Datang & Pulang)
      if (data.hasFace === false) {
        setErrorMsg(`Foto ditolak oleh AI: ${data.reason || "Wajah tidak terdeteksi di dalam foto selfie. Harap gunakan foto selfie asli dengan wajah terlihat jelas."}`);
        setPhoto("");
        setPhotoFile(null);
        setFaceVerified(false);
        setAiTimestamp(null);
        startLiveCamera();
        return;
      }

      if (data.isDuplicate === true) {
        setErrorMsg(`Foto ditolak oleh AI: ${data.reason || "Foto selfie ini sudah pernah digunakan sebelumnya. Silakan gunakan foto yang baru."}`);
        setPhoto("");
        setPhotoFile(null);
        setFaceVerified(false);
        setAiTimestamp(null);
        startLiveCamera();
        return;
      }

      if (!data.isValidTimestamp) {
        if (presensiType === "Pulang") {
          setAiWarningMsg(`Foto diragukan AI: ${data.reason || "Tanggal/waktu tidak valid."}`);
          setAiTimestamp(data.extractedDateTime || "Diterima dengan Peringatan");
        } else {
          setErrorMsg(`Foto ditolak oleh AI: ${data.reason || "Tanggal/waktu tidak valid atau tidak terbaca."}`);
          setPhoto("");
          setPhotoFile(null);
          setFaceVerified(false);
          setAiTimestamp(null);
          startLiveCamera();
        }
      } else {
        // Cek apakah waktu foto yang dideteksi berada di dalam rentang waktu presensi yang ditentukan
        let isWithinConfiguredRange = true;
        let limitReason = "";
        
        if (data.extractedDateTime && presensiConfig) {
          const timePartMatch = data.extractedDateTime.match(/\d{2}:\d{2}/);
          if (timePartMatch) {
            const timePart = timePartMatch[0]; // "HH:mm"
            if (presensiType === "Datang") {
              const start = presensiConfig.checkInStart || "03:00";
              const end = presensiConfig.checkInEnd || "10:00";
              if (!isTimeWithinRange(timePart, start, end)) {
                isWithinConfiguredRange = false;
                limitReason = `Waktu foto (${timePart}) berada di luar rentang waktu Presensi Datang yang ditentukan (${start} s/d ${end}).`;
              }
            } else if (presensiType === "Pulang") {
              const dFormatter = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", weekday: "long" });
              const isFriday = dFormatter.format(new Date()) === "Friday";
              const start = (isFriday && presensiConfig.checkOutStartJumat) ? presensiConfig.checkOutStartJumat : (presensiConfig.checkOutStart || "16:00");
              const end = (isFriday && presensiConfig.checkOutEndJumat) ? presensiConfig.checkOutEndJumat : (presensiConfig.checkOutEnd || "21:00");
              if (!isTimeWithinRange(timePart, start, end)) {
                isWithinConfiguredRange = false;
                limitReason = `Waktu foto (${timePart}) berada di luar rentang waktu Presensi Pulang yang ditentukan (${start} s/d ${end}).`;
              }
            }
          }
        }

        if (!isWithinConfiguredRange) {
          if (presensiType === "Pulang") {
            setAiWarningMsg(`Foto diragukan: ${limitReason}`);
            setAiTimestamp(data.extractedDateTime || "Diterima dengan Peringatan");
          } else {
            setErrorMsg(`Foto ditolak: ${limitReason}`);
            setPhoto("");
            setPhotoFile(null);
            setFaceVerified(false);
            setAiTimestamp(null);
            startLiveCamera();
          }
        } else {
          setAiTimestamp(data.extractedDateTime || "Diverifikasi AI");
        }
      }
    } catch(e: any) {
      setIsVerifyingAi(false);
      setErrorMsg(`Error verifikasi AI: ${e.message}`);
      setPhoto("");
      setPhotoFile(null);
      setFaceVerified(false);
      setAiTimestamp(null);
      startLiveCamera();
    }
  };

  const handleSubmit = async () => {
    if (isVerifyingAi) {
      setErrorMsg("Harap tunggu hingga verifikasi AI selesai.");
      return;
    }
    if (errorMsg) {
      return;
    }
    if (!photo || !location) {
      setErrorMsg("Foto dan akses lokasi wajib dilengkapi!");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");

    let uploadedUrl = photo;
    if (photoFile) {
        try {
            const ext = photoFile instanceof File ? (photoFile.name.split('.').pop() || 'jpeg') : 'jpeg';
            const res = await uploadFileToCloud(`Presensi_${presensiType}_${currentUser.id}_${Date.now()}${location ? `_lat_${location.lat}_lng_${location.lng}` : ""}.${ext}`, photoFile);
            uploadedUrl = res.directUrl || res.webViewLink;
        } catch (err) {
            console.error("Gagal mengunggah foto presensi:", err);
            // Fallback to base64
        }
    }

    const today = getWibDateStr();
    
    // Get secure, untamperable NTP server time, falling back to a standard UTC ISO string
    let isoTime = "";
    try {
      const timeRes = await fetch("/api/current-time");
      if (timeRes.ok) {
        const timeData = await timeRes.json();
        if (timeData && timeData.serverTime) {
          isoTime = timeData.serverTime;
        }
      }
    } catch (err) {
      console.warn("Secure time API fetch failed, falling back to local time:", err);
    }

    if (!isoTime) {
      const now = new Date();
      // Ensure milliseconds are non-zero to never collide with the legacy signature of ".000Z"
      if (now.getUTCMilliseconds() === 0) {
        now.setUTCMilliseconds(1);
      }
      isoTime = now.toISOString();
    }

    const existingIndex = presensiRecords.findIndex(r => r.userId === currentUser.id && r.date === today && !r._deleted);
    const newRecords = [...presensiRecords];
    let isDuplicate = false;

    if (existingIndex >= 0) {
      const currentRec = { ...newRecords[existingIndex] };
      if (presensiType === "Datang") {
        if (!currentRec.checkInTime) {
          currentRec.checkInTime = isoTime;
          currentRec.checkInPhoto = uploadedUrl;
          currentRec.checkInLocation = location;
          currentRec.checkInMethod = faceVerified ? "face_recognition" : "selfie";
        } else {
          isDuplicate = true;
          if (!currentRec.additionalCheckIns) {
            currentRec.additionalCheckIns = [];
          }
          currentRec.additionalCheckIns.push({
            time: isoTime,
            photo: uploadedUrl,
            location: location || undefined,
            method: faceVerified ? "face_recognition" : "selfie"
          });
        }
      } else {
        if (!currentRec.checkOutTime) {
          currentRec.checkOutTime = isoTime;
          currentRec.checkOutPhoto = uploadedUrl;
          currentRec.checkOutLocation = location;
          currentRec.checkOutMethod = faceVerified ? "face_recognition" : "selfie";
        } else {
          isDuplicate = true;
          if (!currentRec.additionalCheckOuts) {
            currentRec.additionalCheckOuts = [];
          }
          currentRec.additionalCheckOuts.push({
            time: isoTime,
            photo: uploadedUrl,
            location: location || undefined,
            method: faceVerified ? "face_recognition" : "selfie"
          });
        }
      }
      newRecords[existingIndex] = currentRec;
    } else {
      const newRec: PresensiRecord = {
        id: `presensi_${currentUser.id}_${today}`,
        userId: currentUser.id,
        date: today,
        status: "Hadir"
      };
      if (presensiType === "Datang") {
        newRec.checkInTime = isoTime;
        newRec.checkInPhoto = uploadedUrl;
        newRec.checkInLocation = location;
        newRec.checkInMethod = faceVerified ? "face_recognition" : "selfie";
      } else {
        newRec.checkOutTime = isoTime;
        newRec.checkOutPhoto = uploadedUrl;
        newRec.checkOutLocation = location;
        newRec.checkOutMethod = faceVerified ? "face_recognition" : "selfie";
      }
      newRecords.push(newRec);
    }

    try {
      await savePresensiRecords(newRecords);
      // Wait a moment then finish
      setTimeout(() => {
        if (isDuplicate) {
          setShowDuplicateModal(true);
        } else {
          onSuccess();
        }
      }, 800);
    } catch (e) {
      setIsSubmitting(false);
      setErrorMsg("Gagal menyimpan presensi. Silakan coba lagi.");
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center min-h-screen bg-slate-950 p-4 relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-orange-600/20 blur-3xl rounded-full z-0"></div>
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-600/20 blur-3xl rounded-full z-0"></div>

      <div className="relative z-10 w-full max-w-sm bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-500 text-center">
        <h2 className="text-xl font-extrabold text-white mb-1">Presensi {presensiType}</h2>
        <p className="text-slate-300 text-xs">{getWibDateStr()}</p>
        
        {customNotice && (
          <div className="mt-4 p-3.5 bg-orange-500/25 border border-orange-500/40 rounded-2xl text-center shadow-lg backdrop-blur-xs">
            <p className="text-xs text-orange-200 font-bold leading-relaxed">
              {customNotice}
            </p>
          </div>
        )}

        <div className="w-full h-px bg-white/20 my-5"></div>

        {errorMsg && (
          <div className="bg-rose-500/20 border border-rose-500/50 p-4 rounded-xl mb-4 flex flex-col gap-3">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <p className="text-xs text-rose-200 text-left leading-relaxed">{errorMsg}</p>
            </div>
            <button
              onClick={() => {
                setErrorMsg("");
                setPhoto("");
                setPhotoFile(null);
                setFaceVerified(false);
                setIsScanning(false);
                setAiTimestamp(null);
                startLiveCamera();
              }}
              className="w-full bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white text-xs font-bold py-2 px-4 rounded-lg shadow-md transition-all duration-200"
            >
              Saya Mengerti & Konfirmasi
            </button>
          </div>
        )}

        <div className="space-y-6">
          {/* PHOTO BOX */}
          {isMobile && method === "face_recognition" && !fallbackToSelfie && !faceVerified ? (
             <div className="relative group">
                <div className="w-full max-w-sm mx-auto aspect-[3/4] rounded-2xl border-2 border-dashed border-emerald-500 overflow-hidden bg-black/40 flex flex-col items-center justify-center relative">
                  {!isModelsReady ? (
                     <div className="flex flex-col items-center p-6">
                       <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin mb-3" />
                       <span className="text-emerald-400 font-bold text-sm">Menyiapkan AI...</span>
                     </div>
                  ) : stream ? (
                    <>
                      <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover transform scale-x-[-1]" />
                      <div className="absolute inset-0 bg-emerald-500/10 flex flex-col items-center justify-center pointer-events-none">
                         <div className="w-48 h-48 border-2 border-emerald-400 rounded-full shadow-[0_0_0_9999px_rgba(0,0,0,0.5)] opacity-80" />
                         {isScanning && <div className="w-full h-1 bg-emerald-400 absolute top-0 animate-[scan_2s_ease-in-out_infinite]" />}
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center p-6 text-center">
                      <ScanFace className="w-12 h-12 text-emerald-500 mb-3" />
                      <span className="text-emerald-400 font-bold text-sm">Face Recognition Aktif</span>
                      <p className="text-emerald-500/80 text-[10px] mt-2 mb-4">Siapkan wajah Anda di depan kamera</p>
                      <button onClick={() => startLiveCamera()} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-lg">Mulai Pemindaian</button>
                    </div>
                  )}
                </div>
                {stream && !isScanning && (
                   <button onClick={handleCaptureFace} className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-6 py-2 rounded-full shadow-lg flex items-center gap-2">
                     <ScanFace className="w-4 h-4" /> Deteksi Wajah
                   </button>
                )}
             </div>
          ) : (
            <div className="relative group space-y-3">
              {faceVerified && method === "face_recognition" && !fallbackToSelfie && (
                <div className="bg-emerald-500/20 border border-emerald-500/30 p-2.5 rounded-2xl flex items-center justify-center gap-2 mb-3">
                  <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-emerald-300 text-[11px] font-semibold font-sans leading-tight">Verifikasi Wajah Berhasil! Silakan ambil foto selfie untuk dokumentasi</span>
                </div>
              )}
              <div 
                onClick={() => !photo && !isVerifyingAi && fileInputRef.current?.click()}
                className={`w-full max-w-sm mx-auto aspect-[3/4] rounded-2xl border-2 border-dashed ${photo ? 'border-orange-500' : 'border-slate-500 hover:border-orange-500'} flex flex-col items-center justify-center overflow-hidden bg-black/40 transition-all relative cursor-pointer`}
              >
                {photo ? (
                  <>
                    <img src={photo} alt="Presensi Selfie" className={`w-full h-full object-cover ${(isVerifyingAi || isUploadingPhoto) ? 'opacity-40 blur-[1px]' : ''}`} />
                    {(isVerifyingAi || isUploadingPhoto) && (
                      <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center p-6 text-center z-10">
                        <RefreshCw className="w-10 h-10 text-orange-500 animate-spin mb-3" />
                        <span className="text-orange-400 font-bold text-sm">
                           Sedang Mengidentifikasi Pegawai...
                        </span>
                        <p className="text-slate-300 text-[11px] mt-2 leading-relaxed">
                           {isUploadingPhoto ? "Menyimpan ke sistem Cloud" : "Mendeteksi kesesuaian wajah dan tanda waktu pada foto"}
                        </p>
                      </div>
                    )}
                    {aiTimestamp && !isVerifyingAi && !isUploadingPhoto && (
                      <div className="absolute top-2 right-2 bg-emerald-500/90 text-white text-[10px] font-bold px-2 py-1 rounded-md backdrop-blur-md">
                        {aiTimestamp}
                      </div>
                    )}
                  </>
                ) : isVerifyingAi ? (
                  <div className="flex flex-col items-center p-6 text-center">
                    <RefreshCw className="w-10 h-10 text-orange-500 animate-spin mb-3" />
                    <span className="text-orange-400 font-bold text-sm">Sedang Mengidentifikasi Pegawai...</span>
                    <p className="text-slate-400 text-[10px] mt-2">Memeriksa catatan tanggal dan waktu</p>
                  </div>
                ) : !isMobile ? (
                  <div className="flex flex-col items-center gap-3 p-6 text-center">
                    <div className="w-16 h-16 rounded-full bg-orange-500/10 border border-orange-500/30 flex items-center justify-center mb-2">
                      <Upload className="w-8 h-8 text-orange-500" />
                    </div>
                    <span className="text-slate-200 font-bold text-sm">Klik untuk Unggah Foto Selfie</span>
                    <p className="text-slate-400 text-[11px] max-w-[200px] leading-relaxed">
                      Format gambar diperbolehkan. Wajib foto selfie wajah terlihat jelas.
                    </p>
                  </div>
                ) : stream ? (
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover transform scale-x-[-1]" />
                ) : (
                  <div className="flex flex-col items-center gap-2 p-6 cursor-pointer" onClick={(e) => { e.stopPropagation(); startLiveCamera(); }}>
                    <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center mb-2">
                      <Camera className="w-8 h-8 text-slate-400" />
                    </div>
                    <span className="text-slate-300 font-bold text-sm">Ketuk untuk Buka Kamera</span>
                    <span className="text-slate-500 text-[10px]">Wajib menggunakan wajah asli</span>
                  </div>
                )}
              </div>
              
              {!isVerifyingAi && (
                <>
                  <input 
                    type="file" 
                    accept="image/*"
                    ref={fileInputRef}
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                  {!photo && !stream && (
                    <button onClick={() => fileInputRef.current?.click()} className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors">
                      <Upload className="w-4 h-4" /> Unggah Foto Selfie
                    </button>
                  )}
                </>
              )}
              
              {photo && !isVerifyingAi ? (
                <div onClick={handleRetakePhoto} className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white rounded-2xl cursor-pointer">
                  <RefreshCw className="w-8 h-8 mb-2" />
                  <span className="text-xs font-bold">Ulangi / Unggah Ulang Foto</span>
                </div>
              ) : stream && !isVerifyingAi && isMobile ? (
                <div className="flex items-center justify-center gap-2 absolute bottom-4 left-0 w-full px-4">
                  <button onClick={handleManualCapture} className="bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs px-6 py-2.5 rounded-full shadow-lg flex items-center gap-2">
                    <Camera className="w-4 h-4" /> Ambil Foto
                  </button>
                  <button onClick={() => { stopCamera(); fileInputRef.current?.click(); }} className="bg-slate-800/90 text-white hover:bg-slate-700 font-bold text-xs px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2 border border-slate-600">
                    <Upload className="w-4 h-4" /> Unggah
                  </button>
                </div>
              ) : null}
            </div>
          )}

          {/* LOCATION STATUS */}
          <div className="bg-slate-900/50 border border-slate-700 p-4 rounded-2xl flex items-start gap-3 text-left">
             <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${location ? 'bg-emerald-500/20 text-emerald-400' : isLocating ? 'bg-amber-500/20 text-amber-400' : 'bg-slate-800 text-slate-500'}`}>
               <MapPin className="w-5 h-5" />
             </div>
             <div>
                <p className="text-sm font-bold text-slate-200">
                  {location ? "Lokasi Ditemukan" : isLocating ? "Melacak Lokasi..." : "Lokasi Tidak Diketahui"}
                </p>
                <p className="text-xs text-slate-400 mt-1 line-clamp-1">
                  {location ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}` : "Harap aktifkan GPS"}
                </p>
                {!location && !isLocating && (
                   <button onClick={requestLocation} className="mt-2 text-[10px] text-orange-400 font-bold uppercase tracking-wider flex items-center gap-1">
                      <Navigation className="w-3 h-3" /> Coba Lagi
                   </button>
                )}
             </div>
          </div>
        </div>

        {aiWarningMsg && (
          <div className="mt-4 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl">
             <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                   <p className="text-sm font-bold text-amber-400">Peringatan AI</p>
                   <p className="text-xs text-amber-200 mt-1">{aiWarningMsg}</p>
                </div>
             </div>
             <label className="flex items-center gap-2 mt-3 cursor-pointer">
                <input 
                  type="checkbox" 
                  className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-orange-500 focus:ring-orange-500 focus:ring-opacity-25"
                  checked={isOverrideAcknowledged}
                  onChange={(e) => setIsOverrideAcknowledged(e.target.checked)}
                />
                <span className="text-xs text-slate-300">Saya telah membaca peringatan di atas dan tetap melanjutkan presensi.</span>
             </label>
          </div>
        )}

        <div className="mt-8 space-y-3">
           <button
             onClick={handleSubmit}
             disabled={isSubmitting || isVerifyingAi || isUploadingPhoto || !photo || !location || !!errorMsg || (!!aiWarningMsg && !isOverrideAcknowledged)}
             className="w-full py-4 bg-orange-600 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold rounded-2xl transition-colors active:scale-95 flex items-center justify-center gap-2"
           >
             {isSubmitting ? (
               <>Menyimpan Data...</>
             ) : (
               <>
                 <CheckCircle className="w-5 h-5" />
                 Presensi Kehadiran ({presensiType})
               </>
             )}
           </button>

           {showDuplicateModal && (
               <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[9999] flex items-center justify-center p-4">
                 <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-center animate-in zoom-in-95 duration-200">
                   <div className="mx-auto w-16 h-16 bg-emerald-500/10 border border-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 mb-4">
                     <CheckCircle className="w-8 h-8" />
                   </div>
                   <h3 className="text-xl font-extrabold text-white mb-2">Status: Berhasil Disimpan!</h3>
                   <p className="text-slate-300 text-sm leading-relaxed mb-6">
                     Keterangan: Catatan kehadiran Anda tetap menggunakan data presensi pertama hari ini.
                   </p>
                   <button
                     onClick={() => {
                       setShowDuplicateModal(false);
                       onSuccess();
                     }}
                     className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold rounded-2xl transition-all shadow-lg cursor-pointer"
                   >
                     Saya Mengerti & Selesai
                   </button>
                 </div>
               </div>
            )}

            {onSkip && (
              <button 
                onClick={onSkip}
                className="w-full py-3 text-slate-400 hover:text-white text-xs font-bold transition-colors"
                disabled={isSubmitting}
              >
                 Langsung Ke Dashboard →
              </button>
           )}
        </div>
      </div>
    </div>
  );
}
