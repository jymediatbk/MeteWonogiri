import { motion } from "motion/react";
import ImageViewerModal from "./components/ImageViewerModal";
import { ExpandableText } from "./components/ExpandableText";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { collection, onSnapshot, query, orderBy, setDoc, doc, deleteDoc, updateDoc, getDocs } from "firebase/firestore";
import { db } from "./lib/firebase";
import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  UserProfile,
  LaporanHarian,
  DokumenKepegawaian,
  ChatMessage,
  GalleryPhoto,
  ArsipData,
  KategoriArsip,
  PhotoAlbum,
  SuperadminConfig,
  MaintenanceSchedule,
  RecycleBinItem,
} from "./types";
import {
  loadUsers,
  saveUsers,
  loadReports,
  saveReports,
  loadCustomLogo,
  saveCustomLogo,
  loadLogoSchedule,
  saveLogoSchedule,
  loadCustomLogoGallery,
  saveCustomLogoGallery,
  getAvatarSvg,
  getProfileUrl,
  resolveProfileImage,
  triggerDriveSync,
  loadKepegawaianDocs,
  saveKepegawaianDocs,
  loadChatMessages,
  saveChatMessages,
  loadDeletedChatMessages,
  saveDeletedChatMessages,
  fetchAllFromApi,
  fetchNonCoreCollections,
  fetchFromFirestore,
  base64ToBlob,
  compressBase64Image,
  loadSuperadminConfig,
  saveSuperadminConfig,
  deleteFromFirestore,
  loadGalleryPhotos,
  loadArsip,
  loadKategoriArsip,
  loadPhotoAlbums,
  loadPresensiRecords,
  loadHistoryKompetensi,
  loadJadwalAssignments,
  loadTugasKhususLaporan,
  appendToRecycleBin,
  safeSetItem,
  handleFirestoreError,
  OperationType,
} from "./utils/storage";


const safeGetItem = (storage, key) => {
  try { return storage.getItem(key); } catch (e) { return null; }
};
const safeSetItemDirect = (storage, key, val) => {
  try { storage.setItem(key, val); } catch (e) {}
};
const safeRemoveItem = (storage, key) => {
  try { storage.removeItem(key); } catch (e) {}
};
const safeStorageSetItem = (key: string, value: string) => {
  try {
    safeSetItemDirect(window.localStorage, key, value);
  } catch (e) {
    try {
      safeSetItem(key, value);
    } catch (inner) {
      console.error(`[Storage] Both localStorage and safeSetItem failed for "${key}":`, inner);
    }
  }
};
import { uploadFileToCloud, deleteFileFromCloud } from "./utils/storageClient";
import {
  parseHashOAuthToken,
  getDriveAccessToken,
  getOrFetchDriveAccessToken,
  establishSyncFolder,
  uploadFileToDrive,
  uploadFileToDriveSubfolder,
  getGoogleDrivePreviewUrl,
} from "./utils/googleDrive";
import {
  generateTOTP,
  verifyTOTP,
  generateRandomBase32Secret,
} from "./utils/totp";

// Sub-components
import ResetPasswordModal from "./components/ResetPasswordModal";
import CompulsoryPasswordChange from "./components/CompulsoryPasswordChange";
import RegistrationPage from "./components/RegistrationPage";
import SuperadminDashboard from "./components/SuperadminDashboard";
import ReportCreator from "./components/ReportCreator";
import DokumenLaporanList from "./components/DokumenLaporanList";
import AttachedDocuments from "./components/AttachedDocuments";
import ReportCreatorKasubbag from "./components/ReportCreatorKasubbag";
import DashboardDivisi from "./components/DashboardDivisi";
import ReportManagementSection from "./components/ReportManagementSection";
import RekapLaporanMingguanBulanan from "./components/RekapLaporanMingguanBulanan";
import ReportEditModal from "./components/ReportEditModal";
import MaintenancePage from "./components/MaintenancePage";
import PhotoGallery from "./components/PhotoGallery";
import JadwalTugas from "./components/JadwalTugas";
import ArsipManager from "./components/ArsipManager";
import MobileLauncher from "./components/MobileLauncher";
const Presensi = React.lazy(() => import("./components/Presensi"));
const RekapPresensi = React.lazy(() => import("./components/RekapPresensi"));
import PresensiUser from "./components/PresensiUser";
import TugasKhususUser from "./components/TugasKhususUser";
import RekapHasilVerifikasi from "./components/RekapHasilVerifikasi";
import HistoryKompetensi from "./components/HistoryKompetensi";
import VerifikasiTugasKhusus from "./components/VerifikasiTugasKhusus";
const FaceRegistration = React.lazy(() => import("./components/FaceRegistration"));
const FaceBaseModal = React.lazy(() => import("./components/FaceBaseModal"));
import JagatSaksanaPanel from "./components/JagatSaksanaPanel";
import LaporanPengamanan from "./components/LaporanPengamanan";
import BerandaPegawai from "./components/BerandaPegawai";
import IntegratedInfographics from "./components/IntegratedInfographics";
import DashboardAnalitik from "./components/DashboardAnalitik";
import DashboardVerifier from "./components/DashboardVerifier";
import VerifikasiDivisi from "./components/VerifikasiDivisi";
import PeringkatKinerjaPegawai from "./components/PeringkatKinerjaPegawai";

const useIsMobile = () => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 1024);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);
  return isMobile;
};

// Icons
import {
  Download,
  FileText,
  FileSpreadsheet,
  User,
  Shield,
  Briefcase,
  CheckCircle,
  HelpCircle,
  ChevronRight,
  LogOut,
  Sliders,
  Calendar,
  Lock,
  Mail,
  Camera,
  FolderOpen,
  Image as ImageIcon,
  Check,
  Star,
  Settings,
  AlertTriangle,
  AlertCircle,
  Send,
  Plus,
  Eye,
  EyeOff,
  RefreshCw,
  Users,
  MessageSquare,
  Search,
  Phone,
  Video,
  MoreVertical,
  CheckCheck,
  Paperclip,
  Smile,
  Loader2,
  Edit2,
  ArrowLeft,
  Menu,
  X,
  Edit3,
  Trash2,
  Database,
  ExternalLink,
  BookOpen,
  ShieldCheck,
  ScanFace,
  Sparkles,
  Award,
  CalendarDays,
  History,
  XCircle,
  Clock,
  Crown,
  ChevronDown,
} from "lucide-react";

// Notifications Context
export const NotificationContext = React.createContext<
  (message: string, type?: "success" | "error") => void
>(() => {});

const activateFullscreenAndWakeLock = async () => {
  // 1. Fullscreen request
  try {
    if (!document.fullscreenElement) {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if ((document.documentElement as any).webkitRequestFullscreen) {
        await (document.documentElement as any).webkitRequestFullscreen();
      } else if ((document.documentElement as any).msRequestFullscreen) {
        await (document.documentElement as any).msRequestFullscreen();
      }
    }
  } catch (err: any) {
    console.warn("Fullscreen request ignored or blocked (expected in iframes/preview):", err?.message || err);
  }

  // 2. Wake Lock request
  try {
    if ("wakeLock" in navigator) {
      await navigator.wakeLock.request("screen");
      console.log("Wake Lock is active!");
    }
  } catch (err: any) {
    const isPolicyError = err?.message?.includes("permissions policy") || err?.name === "NotAllowedError" || err?.message?.includes("disallowed");
    if (isPolicyError) {
      console.warn("Screen Wake Lock blocked by browser/iframe permission policy (normal in dev preview).");
    } else {
      console.error("WakeLock failed:", err?.message || err);
    }
  }
};

const getDailyUniformAndQuote = () => {
  const d = new Date();
  const day = d.getDay();
  let uniform = "";
  let quote = "";

  const savedRem = localStorage.getItem("mete_wonogiri_jadwal_reminder");
  let rulesToUse: any = null;
  if (savedRem) {
    try {
      const parsed = JSON.parse(savedRem);
      if (parsed.seragamRules) {
        rulesToUse = parsed.seragamRules;
      } else if (parsed.seragam) {
        uniform = parsed.seragam; // Fallback lama
      }
    } catch(e) {}
  }

  if (rulesToUse) {
    const mode = rulesToUse.mode || "kustom";
    if (mode === "tunggal") {
      uniform = rulesToUse.seragamTunggal || "";
    } else {
      const tanggalStr = d.getDate().toString();
      if (rulesToUse.specialDates && rulesToUse.specialDates[tanggalStr]) {
        uniform = rulesToUse.specialDates[tanggalStr];
      } else {
        const hariId = d.toLocaleDateString("id-ID", { weekday: "long" }).toLowerCase();
        const mapHari: Record<string, string> = {
          senin: "Senin", selasa: "Selasa", rabu: "Rabu", kamis: "Kamis", jumat: "Jumat", sabtu: "Sabtu", minggu: "Minggu"
        };
        const key = mapHari[hariId] || "";
        const weekOfMonth = Math.ceil(d.getDate() / 7).toString();
        
        if (key && rulesToUse.weeklyDays) {
          const wdKey = `${key}_${weekOfMonth}`;
          if (rulesToUse.weeklyDays[wdKey]) {
            uniform = rulesToUse.weeklyDays[wdKey];
          }
        }
        
        if (!uniform && key && rulesToUse.daily && rulesToUse.daily[key]) {
          uniform = rulesToUse.daily[key];
        }
      }
    }
  }

  if (!uniform) {
    switch (day) {
      case 1: uniform = "PDH Kheki"; break;
      case 2: uniform = "PDH Kheki"; break;
      case 3: uniform = "Kemeja Putih & Celana/Rok Hitam"; break;
      case 4: uniform = "Batik"; break;
      case 5: uniform = "Pakaian Olahraga / Tenun / Khas Daerah"; break;
      case 6: uniform = "Bebas Rapi"; break;
      case 0: uniform = "Bebas Rapi"; break;
    }
  }

  const quotes = [
    "Jadikan hari ini sebagai langkah awal menuju kesuksesan yang lebih besar.",
    "Dedikasi dan kerja kerasmu hari ini akan membentuk masa depanmu esok hari.",
    "Setiap tantangan adalah peluang untuk tumbuh dan menjadi lebih baik.",
    "Bekerjalah dengan sepenuh hati, karena hasil tidak akan pernah mengkhianati usaha.",
    "Jadilah inspirasi bagi orang-orang di sekitarmu dengan semangat positifmu.",
    "Kebahagiaan dalam bekerja datang dari kebanggaan atas apa yang telah dicapai.",
    "Fokuslah pada solusi, bukan masalah, dan kamu akan menemukan jalan keluar.",
    "Berikan yang terbaik hari ini, karena hari esok belum tentu menjanjikan kesempatan yang sama.",
    "Kerja sama tim adalah kunci untuk mencapai tujuan yang luar biasa.",
    "Jangan pernah berhenti belajar dan berkembang, karena dunia terus berubah.",
    "Syukuri setiap pencapaian kecil, karena ia adalah bagian dari kesuksesan besar.",
    "Jaga kesehatan dan keseimbangan, karena pikiran yang tenang menghasilkan karya terbaik.",
    "Jadilah pribadi yang integritas dan dapat dipercaya dalam setiap tindakan.",
    "Keberhasilan dimulai dari niat yang kuat dan tindakan yang nyata.",
    "Tinggalkan jejak kebaikan di manapun kamu berada, termasuk di tempat kerja.",
    "Semangat pantang menyerah adalah modal utama untuk meraih impian.",
    "Jadilah pemimpin bagi dirimu sendiri sebelum memimpin orang lain.",
    "Kreativitas dan inovasi adalah kunci untuk menghadapi persaingan di masa depan.",
    "Berbanggalah dengan profesimu dan jadikan itu sebagai motivasi untuk terus berkarya.",
    "Jangan takut mengambil risiko, karena di baliknya seringkali terdapat peluang emas.",
    "Hargai setiap perbedaan, karena ia dapat memperkaya perspektif dan solusi.",
    "Jadilah pendengar yang baik dan komunikator yang efektif.",
    "Berikan apresiasi kepada rekan kerja atas dedikasi dan kontribusi mereka.",
    "Jadilah pribadi yang fleksibel dan mudah beradaptasi dengan perubahan.",
    "Setiap pengalaman adalah pelajaran berharga yang akan membentuk karaktermu.",
    "Berpikir positif dan optimis akan membuka jalan menuju kesuksesan.",
    "Jangan biarkan kegagalan menghentikan langkahmu, jadikan ia sebagai batu loncatan.",
    "Berikan dampak positif bagi lingkungan sekitarmu melalui tindakan-tindakan kecil.",
    "Jadilah agen perubahan yang membawa kemajuan dan inovasi.",
    "Kesuksesan sejati adalah ketika kamu dapat bermanfaat bagi orang lain.",
    "Bersyukurlah atas setiap kesempatan yang diberikan kepadamu hari ini."
  ];

  quote = quotes[d.getDate() - 1] || quotes[0];

  return { uniform, quote };
};

export default function App() {
  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [isRestoringSession, setIsRestoringSession] = useState(false);
  const isMobile = useIsMobile();

  // Authentication states
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isSuperadmin, setIsSuperadmin] = useState(false);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [usernameInput, setUsernameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [showPasswordLogin, setShowPasswordLogin] = useState(false);
  const [authError, setAuthError] = useState("");

  const [showingResetModal, setShowingResetModal] = useState(false);
  const [showingRegistration, setShowingRegistration] = useState(false);
  const [forcePasswordChangeNeeded, setForcePasswordChangeNeeded] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(() => {
    return safeGetItem(window.localStorage, "firestore_quota_exceeded") === "true";
  });

  // URL Parameter driven state
  const [initialResetToken, setInitialResetToken] = useState("");
  const [initialResetUsername, setInitialResetUsername] = useState("");

  useEffect(() => {
    // Check for Deep Link parameters to reset password
    const searchParams = new URLSearchParams(window.location.search);
    const urlResetToken = searchParams.get("resetToken");
    const urlUsername = searchParams.get("username");

    if (urlResetToken && urlUsername) {
      setInitialResetToken(urlResetToken);
      setInitialResetUsername(urlUsername);
      setShowingResetModal(true);
      // Clean up the URL so it doesn't persist inappropriately if they refresh
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const [maintenanceMode, setMaintenanceMode] = useState(() => {
    try {
      const config = loadSuperadminConfig();
      return config.maintenanceMode || { enabled: false, endTime: "" };
    } catch {
      return { enabled: false, endTime: "" };
    }
  });

  const getActiveMaintenanceConfig = () => {
    if (!maintenanceMode) return null;

    const parseTime = (timeStr: string) => {
      let time = NaN;
      if (timeStr.includes("Z") || timeStr.includes("+") || timeStr.includes("GMT")) {
        time = new Date(timeStr).getTime();
      } else {
        const cleanFormat = timeStr.replace("T", " ").trim();
        let d = new Date(`${cleanFormat} GMT+0700`);
        if (isNaN(d.getTime())) {
          d = new Date(timeStr);
        }
        time = d.getTime();
      }
      return time;
    };

    const now = Date.now();
    const currentObj = new Date(now);

    // Check schedules
    if (maintenanceMode.schedules && maintenanceMode.schedules.length > 0) {
      for (const schedule of maintenanceMode.schedules) {
        if (!schedule.enabled) continue;

        if (schedule.type === "one-time") {
          const start = schedule.startTime ? parseTime(schedule.startTime) : NaN;
          const end = schedule.endTime ? parseTime(schedule.endTime) : NaN;

          if (!isNaN(start) && !isNaN(end)) {
            if (now >= start && now <= end) {
              return {
                 active: true,
                 endTime: schedule.endTime,
                 startTime: schedule.startTime,
                 type: "calendar",
              };
            }
          }
        } else if (schedule.type === "recurring") {
          if (schedule.daysOfWeek && schedule.daysOfWeek.includes(currentObj.getDay())) {
             const currentTimeStr = `${currentObj.getHours().toString().padStart(2, '0')}:${currentObj.getMinutes().toString().padStart(2, '0')}`;
             if (schedule.recurringStartTime && schedule.recurringEndTime) {
                if (currentTimeStr >= schedule.recurringStartTime && currentTimeStr <= schedule.recurringEndTime) {
                  // Reconstruct an ISO date for today at recurringEndTime
                  const endDate = new Date(currentObj);
                  const [endH, endM] = schedule.recurringEndTime.split(":");
                  endDate.setHours(parseInt(endH), parseInt(endM), 0, 0);

                  const startDate = new Date(currentObj);
                  const [startH, startM] = schedule.recurringStartTime.split(":");
                  startDate.setHours(parseInt(startH), parseInt(startM), 0, 0);

                  return {
                     active: true,
                     endTime: endDate.toISOString(),
                     startTime: startDate.toISOString(),
                     type: "calendar",
                  };
                }
             }
          }
        }
      }
    }

    if (!maintenanceMode.enabled) return null;

    let end = NaN;

    if (maintenanceMode.startTime) {
       const start = parseTime(maintenanceMode.startTime);
       if (!isNaN(start) && now < start) {
         return null; // Not yet started
       }
    }

    if (
      maintenanceMode.type === "indefinite" ||
      !maintenanceMode.endTime ||
      maintenanceMode.endTime === "indefinite"
    ) {
      return { active: true, ...maintenanceMode };
    }

    // Parse endTime
    end = parseTime(maintenanceMode.endTime);

    if (isNaN(end)) return { active: true, ...maintenanceMode };
    if (now < end) {
       return { active: true, ...maintenanceMode };
    }

    return null;
  };

  const activeMaintenanceConfig = getActiveMaintenanceConfig();

  const isMaintenanceCurrentlyActive = (): boolean => {
    return activeMaintenanceConfig !== null;
  };

  const isUserAllowedDuringMaintenance = (user: UserProfile | null, isSa: boolean): boolean => {
    if (isSa) return true;
    if (!user) return false;
    
    // Check if Operator/Admin
    const isOperatorOrAdmin = user.jabatan === "Operator" || 
                              (user.jabatan as any) === "Operator Siber" || 
                              (user.jabatan as any) === "Admin";
    if (isOperatorOrAdmin) return true;
    
    // Check if whitelisted (allowedUsers is array of usernames or IDs)
    const allowedUsers = maintenanceMode?.allowedUsers || [];
    const isWhitelisted = allowedUsers.includes(user.username) || allowedUsers.includes(user.id);
    if (isWhitelisted) return true;
    
    return false;
  };

  // Add auto-close / auto-start maintenance check
  const [wasInMaintenance, setWasInMaintenance] = useState(false);

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (maintenanceMode && maintenanceMode.enabled) {
      interval = setInterval(() => {
        // Trigger a re-render so isMaintenanceCurrentlyActive is re-evaluated
        setMaintenanceMode(prev => ({ ...prev }));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [maintenanceMode]);

  const [maintenanceBypass, setMaintenanceBypass] = useState(() => {
    return safeGetItem(window.localStorage, "mete_wonogiri_maintenance_bypass") === "true";
  });

  useEffect(() => {
    const active = isMaintenanceCurrentlyActive();
    const isAllowed = isUserAllowedDuringMaintenance(currentUser, isSuperadmin);
    if (active && currentUser && !isAllowed && !maintenanceBypass) {
      setWasInMaintenance(true);
    } else if (!active && wasInMaintenance) {
      setWasInMaintenance(false);
      handleLogout();
    }
  }, [maintenanceMode, currentUser, isSuperadmin, maintenanceBypass, wasInMaintenance]);
  const [contactVisibility, setContactVisibility] = useState({
    mainRoles: { roles: [] as string[], users: [] as string[] },
    supportRoles: { roles: [] as string[], users: [] as string[] },
  });
  const [chatPollingInterval, setChatPollingInterval] = useState<number>(30000); // 30 seconds default
  const [globalNotification, setGlobalNotification] = useState<{
    enabled: boolean;
    message: string;
    type: "info" | "warning" | "success" | "orange";
  } | null>(null);
  const [autoLogoutMinutes, setAutoLogoutMinutes] = useState<number>(0);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(null);
  const [isPowerSavingMode, setIsPowerSavingMode] = useState<boolean>(false);

  const [enableWhatsappReset, setEnableWhatsappReset] =
    useState<boolean>(false);
  const [operatorFeatures, setOperatorFeatures] = useState<{
    whatsapp?: boolean;
    security_gcs?: boolean;
    maintenance?: boolean;
    registry?: boolean;
    chats?: boolean;
    userdata?: boolean;
  }>(() => {
    try {
      const config = loadSuperadminConfig();
      return (
        config.operatorFeatures || {
          whatsapp: false,
          security_gcs: false,
          maintenance: false,
          registry: false,
          chats: false,
          userdata: false,
        }
      );
    } catch {
      return {};
    }
  });



  const updatePresensiConfig = (config: NonNullable<SuperadminConfig["presensiConfig"]>) => {
    setPresensiConfig(config);
    const curr = loadSuperadminConfig() || {};
    saveSuperadminConfig({
      ...curr,
      presensiConfig: config,
    } as SuperadminConfig);
    showNotification(
      "Konfigurasi Presensi berhasil diperbarui.",
      "success",
    );
  };

  const updateOperatorFeatures = async (features: typeof operatorFeatures) => {
    try {
      const currentConfig = loadSuperadminConfig();
      const newConfig = {
        ...currentConfig,
        operatorFeatures: features,
      };
      await saveSuperadminConfig(newConfig);
      setOperatorFeatures(features);
    } catch (e) {
      console.error("Failed to save operator features", e);
      alert("Gagal menyimpan konfigurasi fitur operator");
    }
  };

  const updateAutoLogoutMinutes = async (minutes: number) => {
    try {
      const currentConfig = loadSuperadminConfig();
      const newConfig = {
        ...currentConfig,
        autoLogoutMinutes: minutes,
      };
      await saveSuperadminConfig(newConfig);
      setAutoLogoutMinutes(minutes);
    } catch (e) {
      console.error("Failed to save auto logout config", e);
      alert("Gagal menyimpan konfigurasi auto logout");
    }
  };

  const updateEnableWhatsappReset = async (enabled: boolean) => {
    try {
      const currentConfig = loadSuperadminConfig();
      const newConfig = {
        ...currentConfig,
        enableWhatsappReset: enabled,
      };
      await saveSuperadminConfig(newConfig);
      setEnableWhatsappReset(enabled);
    } catch (e) {
      console.error("Failed to save whatsapp reset config", e);
      alert("Gagal menyimpan konfigurasi whatsapp reset");
    }
  };

  const [isQuotaExceeded, setIsQuotaExceeded] = useState(false);
  const [isMainMenuCollapsed, setIsMainMenuCollapsed] = useState(true);
  
  const sidebarTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Clear any existing timeouts when the menu state changes manually
  useEffect(() => {
    if (isMainMenuCollapsed) {
      if (sidebarTimeoutRef.current) {
        clearTimeout(sidebarTimeoutRef.current);
        sidebarTimeoutRef.current = null;
      }
    }
  }, [isMainMenuCollapsed]);

  const handleSidebarMouseEnter = () => {
    if (sidebarTimeoutRef.current) {
      clearTimeout(sidebarTimeoutRef.current);
      sidebarTimeoutRef.current = null;
    }
  };

  const handleSidebarMouseLeave = () => {
    if (sidebarTimeoutRef.current) {
      clearTimeout(sidebarTimeoutRef.current);
    }
    sidebarTimeoutRef.current = setTimeout(() => {
      setIsMainMenuCollapsed(true);
    }, 2000);
  };

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showFaceRegistration, setShowFaceRegistration] = useState(false);
  const [showFaceBaseModal, setShowFaceBaseModal] = useState(false);

  // Status Sync State
  const [syncState, setSyncState] = useState<{
    status: "synced" | "syncing" | "error";
    activeCount: number;
    activeDocs: string[];
    error: string | null;
    lastSyncedAt: Date | null;
  }>({
    status: "synced",
    activeCount: 0,
    activeDocs: [],
    error: null,
    lastSyncedAt: new Date(),
  });

  const [presensiRecords, setPresensiRecords] = useState<
    import("./types").PresensiRecord[]
  >([]);
  const [presensiConfig, setPresensiConfig] = useState<
    NonNullable<SuperadminConfig["presensiConfig"]>
  >({
    checkInStart: "03:00",
    checkInEnd: "10:00",
    checkOutStart: "16:00",
    checkOutEnd: "21:00",
    method: "selfie",
    faceMatchThreshold: 0.45,
    maxDistanceMeters: 50,
    disabledDaysOfWeek: [0, 6], // default Sabtu, Minggu libur
    disabledDates: [],
  });

  useEffect(() => {
    const checkPowerSavingMode = () => {
      // Only apply to Pegawai, Pegawai Pendukung, and Staf Pelaksana
      const isBlockedRole = currentUser && (
        currentUser.jabatan === "Staf Pelaksana" ||
        currentUser.jabatan === "Pegawai Pendukung" ||
        currentUser.jabatan === "Pegawai"
      );
      
      if (!isBlockedRole || isSuperadmin) {
        setIsPowerSavingMode(false);
        return;
      }
      
      const dFormatter = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", weekday: "long" });
      const isFriday = dFormatter.format(new Date()) === "Friday";
      const coEnd = (isFriday && presensiConfig.checkOutEndJumat) ? presensiConfig.checkOutEndJumat : (presensiConfig.checkOutEnd || "21:00");
      const ciStart = presensiConfig.checkInStart || "03:00";
      
      const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Jakarta",
        hour: "numeric",
        minute: "numeric",
        hour12: false,
      });
      const parts = formatter.formatToParts(new Date());
      let hour = Number(parts.find(p => p.type === "hour")?.value || 0);
      if (hour === 24) hour = 0;
      const minute = Number(parts.find(p => p.type === "minute")?.value || 0);
      const currentMins = hour * 60 + minute;
      
      const [h1, m1] = ciStart.split(":").map(Number);
      const checkInStartMins = h1 * 60 + m1;
      
      const [h2, m2] = coEnd.split(":").map(Number);
      const checkOutEndMins = h2 * 60 + m2;
      
      let isPowerSaving = false;
      if (checkOutEndMins > checkInStartMins) {
        isPowerSaving = currentMins > checkOutEndMins || currentMins < checkInStartMins;
      } else {
        isPowerSaving = currentMins > checkOutEndMins && currentMins < checkInStartMins;
      }

      setIsPowerSavingMode(isPowerSaving);
    };
    
    checkPowerSavingMode();
    const interval = setInterval(checkPowerSavingMode, 60000);
    return () => clearInterval(interval);
  }, [currentUser, isSuperadmin, presensiConfig]);

  const getWibDateStr = () => {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return formatter.format(new Date());
  };

  const isPresensiDisabledToday = (): boolean => {
    if (!presensiConfig) return false;
    
    // Check specific disabled dates (YYYY-MM-DD)
    const todayStr = getWibDateStr(); // "YYYY-MM-DD"
    if (presensiConfig.disabledDates && presensiConfig.disabledDates.includes(todayStr)) {
      return true;
    }

    // Check disabled days of week
    const locStr = new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" });
    const wibDate = new Date(locStr);
    const dayOfWeek = wibDate.getDay(); // 0 = Sunday, 1 = Monday, etc.
    if (presensiConfig.disabledDaysOfWeek && presensiConfig.disabledDaysOfWeek.includes(dayOfWeek)) {
      return true;
    }

    return false;
  };

  const isPresensiTimeActive = (startStr?: string, endStr?: string) => {
    if (!startStr || !endStr) return false;
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Jakarta",
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date());
    const hour = Number(parts.find(p => p.type === "hour")?.value || 0);
    const minute = Number(parts.find(p => p.type === "minute")?.value || 0);

    const currentMins = hour * 60 + minute;
    const [h1, m1] = startStr.split(":").map(Number);
    const startMins = h1 * 60 + m1;
    const [h2, m2] = endStr.split(":").map(Number);
    const endMins = h2 * 60 + m2;

    return currentMins >= startMins && currentMins <= endMins;
  };

  const [showPresensiLanding, setShowPresensiLanding] = useState(false);
  const [isManualPresensi, setIsManualPresensi] = useState(false);
  const [presensiTypeActive, setPresensiTypeActive] = useState<
    "Datang" | "Pulang" | null
  >(null);
  const [userOptedPresensiPulang, setUserOptedPresensiPulang] = useState(false);

  // Check presensi on load or when user changes
  useEffect(() => {
    if (!currentUser || isSuperadmin) {
      setShowPresensiLanding(false);
      return;
    }

    if (isPresensiDisabledToday() && !isManualPresensi) {
      setShowPresensiLanding(false);
      return;
    }

    const today = getWibDateStr();
    const hasCheckIn = presensiRecords.some(
      (r) => r.userId === currentUser.id && r.date === today && r.checkInTime && !r._deleted
    );
    const hasCheckOut = presensiRecords.some(
      (r) => r.userId === currentUser.id && r.date === today && r.checkOutTime && !r._deleted
    );

    const isBlockedRole =
      currentUser.jabatan === "Staf Pelaksana" ||
      currentUser.jabatan === "Pegawai Pendukung" ||
      currentUser.jabatan === "Pegawai";

    let requiredType: "Datang" | "Pulang" | null = null;

    if (isBlockedRole) {
      // For Staf Pelaksana & Pegawai Pendukung: must do check-in today!
      if (!hasCheckIn) {
        requiredType = "Datang";
      } else {
        // Check if checkout is active and not completed
        const dFormatter = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", weekday: "long" });
        const isFriday = dFormatter.format(new Date()) === "Friday";
        const coStart = (isFriday && presensiConfig.checkOutStartJumat) ? presensiConfig.checkOutStartJumat : (presensiConfig.checkOutStart || "16:00");
        const coEnd = (isFriday && presensiConfig.checkOutEndJumat) ? presensiConfig.checkOutEndJumat : (presensiConfig.checkOutEnd || "21:00");

        const isPulangTime = isPresensiTimeActive(coStart, coEnd);
        if (isPulangTime && !hasCheckOut) {
          requiredType = "Pulang";
        }
      }
    }

    if (requiredType) {
      const sessionKey = `mete_skipped_presensi_${currentUser.id}_${today}_${requiredType}`;
      const isSkipped = safeGetItem(window.sessionStorage, sessionKey);

      // If it's a blocked role Datang, they CANNOT skip
      const canSkip = !(isBlockedRole && requiredType === "Datang");

      if (!isSkipped || !canSkip) {
        setPresensiTypeActive(requiredType);
        setShowPresensiLanding(true);
        return;
      }
    }

    // If we get here, no presensi is required or it has been completed/skipped, so we close the modal
    if (!isManualPresensi) {
      setShowPresensiLanding(false);
    }
  }, [currentUser, isMobile, presensiRecords, presensiConfig, isManualPresensi]);

  useEffect(() => {
    const handleSyncStatus = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { status, activeCount, activeDocs, error } =
        customEvent.detail || {};
      setSyncState((prev) => ({
        status: status || "synced",
        activeCount: activeCount !== undefined ? activeCount : prev.activeCount,
        activeDocs: activeDocs !== undefined ? activeDocs : prev.activeDocs,
        error: error || null,
        lastSyncedAt: status === "synced" ? new Date() : prev.lastSyncedAt,
      }));
    };

    window.addEventListener("wonogiri_sync_status", handleSyncStatus);
    return () => {
      window.removeEventListener("wonogiri_sync_status", handleSyncStatus);
    };
  }, []);

  useEffect(() => {
    const config = loadSuperadminConfig();
    if (config.contactVisibility) {
      setContactVisibility(config.contactVisibility);
    }
    if (config.chatPollingInterval) {
      setChatPollingInterval(config.chatPollingInterval);
    }
    if (config.globalNotification) {
      setGlobalNotification(config.globalNotification);
    }
    if (config.autoLogoutMinutes !== undefined) {
      setAutoLogoutMinutes(config.autoLogoutMinutes);
    }
    if (config.operatorFeatures) {
      setOperatorFeatures(config.operatorFeatures);
    }
    if (config.presensiConfig) {
      setPresensiConfig(config.presensiConfig);
    }
    if (config.enableWhatsappReset !== undefined) {
      setEnableWhatsappReset(config.enableWhatsappReset);
    }
  }, []);

  const updateGlobalNotification = async (
    enabled: boolean,
    message: string,
    type: "info" | "warning" | "success" | "orange",
  ) => {
    try {
      const currentConfig = loadSuperadminConfig();
      const newConfig = {
        ...currentConfig,
        globalNotification: { enabled, message, type },
      };
      await saveSuperadminConfig(newConfig);
      setGlobalNotification({ enabled, message, type });
    } catch (e) {
      console.error("Failed to save global notification config", e);
      alert("Gagal menyimpan konfigurasi notifikasi global");
    }
  };

  const updateChatPollingInterval = async (interval: number) => {
    try {
      const currentConfig = loadSuperadminConfig();
      const newConfig = {
        ...currentConfig,
        chatPollingInterval: interval,
      };
      await saveSuperadminConfig(newConfig);
      setChatPollingInterval(interval);
    } catch (e) {
      console.error("Failed to save chat polling interval config", e);
      alert("Gagal menyimpan konfigurasi interval polling chat");
    }
  };

  const updateMaintenanceMode = async (
    enabled: boolean,
    endTime: string,
    type?: "indefinite" | "duration" | "calendar",
    startTime?: string,
    durationHours?: number,
    durationMinutes?: number,
    schedules?: MaintenanceSchedule[],
    allowedUsers?: string[]
  ) => {
    try {
      const currentConfig = loadSuperadminConfig();
      const newConfig = {
        ...currentConfig,
        maintenanceMode: {
          enabled,
          endTime,
          type: type || "indefinite",
          startTime: startTime || "",
          durationHours: durationHours || 0,
          durationMinutes: durationMinutes || 0,
          schedules: schedules !== undefined ? schedules : (currentConfig.maintenanceMode?.schedules || []),
          allowedUsers: allowedUsers !== undefined ? allowedUsers : (currentConfig.maintenanceMode?.allowedUsers || []),
        },
      };
      await saveSuperadminConfig(newConfig);
      setMaintenanceMode(newConfig.maintenanceMode);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "Sesi berakhir. Silakan login kembali."
      ) {
        setCurrentUser(null);
        setIsSuperadmin(false);
        showNotification(
          "Sesi Anda telah berakhir. Silakan login kembali.",
          "error",
        );
      } else {
        showNotification("Terjadi kesalahan saat menyimpan data.", "error");
      }
    }
  };

  const updateContactVisibility = async (
    categoryOrConfig:
      | "mainRoles"
      | "supportRoles"
      | {
          mainRoles: { roles: string[]; users: string[] };
          supportRoles: { roles: string[]; users: string[] };
        },
    roles?: string[],
    userIds?: string[],
  ) => {
    try {
      const currentConfig = loadSuperadminConfig();
      let newConfig;
      if (typeof categoryOrConfig === "string") {
        newConfig = {
          ...currentConfig,
          contactVisibility: {
            ...currentConfig.contactVisibility,
            [categoryOrConfig]: { roles: roles || [], users: userIds || [] },
          },
        };
      } else {
        newConfig = {
          ...currentConfig,
          contactVisibility: categoryOrConfig,
        };
      }
      await saveSuperadminConfig(newConfig);
      setContactVisibility(newConfig.contactVisibility);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "Sesi berakhir. Silakan login kembali."
      ) {
        setCurrentUser(null);
        setIsSuperadmin(false);
        showNotification(
          "Sesi Anda telah berakhir. Silakan login kembali.",
          "error",
        );
      } else {
        showNotification("Terjadi kesalahan saat menyimpan data.", "error");
      }
      throw error;
    }
  };

  useEffect(() => {
    try {
      safeRemoveItem(window.localStorage, "firestore_quota_exceeded");
    } catch (e) {}
  }, []);

  // App core states
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<LaporanHarian[]>([]);
  const [jagatSaksanaShifts, setJagatSaksanaShifts] = useState<any[]>([]);

  

  const [customLogoHtml, setCustomLogoHtml] = useState(() => {
    try {
      return loadCustomLogo() || "";
    } catch (e) {
      return "";
    }
  });

  const evaluateActiveLogo = React.useCallback(() => {
    try {
      const scheduleConfig = loadLogoSchedule();
      if (scheduleConfig?.enabled) {
        const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        const dateWib = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
        const currentDayStr = days[dateWib.getDay()];
        
        const scheduledLogoId = scheduleConfig.schedule?.[currentDayStr];
        if (scheduledLogoId) {
          const gallery = loadCustomLogoGallery();
          const targetLogo = gallery.find((g: any) => g.id === scheduledLogoId);
          if (targetLogo) {
            setCustomLogoHtml(targetLogo.html);
            return;
          }
        }
      }
      setCustomLogoHtml(loadCustomLogo() || "");
    } catch (e) {
      console.warn("Error evaluating logo schedule", e);
    }
  }, []);

  useEffect(() => {
    evaluateActiveLogo();
    window.addEventListener("logoUpdate", evaluateActiveLogo);
    const interval = setInterval(evaluateActiveLogo, 60000); // Check every minute
    return () => {
      clearInterval(interval);
      window.removeEventListener("logoUpdate", evaluateActiveLogo);
    };
  }, [evaluateActiveLogo]);

  // Navigation tab states
  const [activeTab, setActiveTab] = useState(() => {
    return safeGetItem(window.localStorage, "mete_wonogiri_active_tab") || "dashboard";
  });

  useEffect(() => {
    if (activeTab) {
      safeStorageSetItem("mete_wonogiri_active_tab", activeTab);
    }
  }, [activeTab]);

  const [leaderboardHeight, setLeaderboardHeight] = useState<number | null>(null);
  const leaderboardObserverRef = useRef<ResizeObserver | null>(null);

  const leaderboardRefCallback = React.useCallback((node: HTMLDivElement | null) => {
    if (leaderboardObserverRef.current) {
      leaderboardObserverRef.current.disconnect();
      leaderboardObserverRef.current = null;
    }
    if (node) {
      const observer = new ResizeObserver((entries) => {
        for (let entry of entries) {
          setLeaderboardHeight(entry.contentRect.height);
        }
      });
      observer.observe(node);
      leaderboardObserverRef.current = observer;
    }
  }, []);

  const [dashboardLeaderboardHeight, setDashboardLeaderboardHeight] = useState<number | null>(null);
  const dashboardObserverRef = useRef<ResizeObserver | null>(null);

  const dashboardLeaderboardRefCallback = React.useCallback((node: HTMLDivElement | null) => {
    if (dashboardObserverRef.current) {
      dashboardObserverRef.current.disconnect();
      dashboardObserverRef.current = null;
    }
    if (node) {
      const observer = new ResizeObserver((entries) => {
        for (let entry of entries) {
          setDashboardLeaderboardHeight(entry.contentRect.height);
        }
      });
      observer.observe(node);
      dashboardObserverRef.current = observer;
    }
  }, []);
  const [compInitialTab, setCompInitialTab] = useState<"pribadi" | "leaderboard">("pribadi");
  const [selectedPegawaiId, setSelectedPegawaiId] = useState<string | null>(null);
  const [selectedDivisiForDashboard, setSelectedDivisiForDashboard] = useState<string>("");
  const [activeLiveFeedTab, setActiveLiveFeedTab] = useState("laporan");
  
  // Dashboard Filtering states
  const [laporanFeedMonth, setLaporanFeedMonth] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 7);
  });
  const [laporanFeedPage, setLaporanFeedPage] = useState(1);
  const [laporanFeedLimit, setLaporanFeedLimit] = useState(10);
  const [kinerjaMonth, setKinerjaMonth] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 7);
  });

  const [superDashboardView, setSuperDashboardView] = useState<
    "regular" | "pendukung"
  >("regular");

  // Profile Form States
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileDivisi, setProfileDivisi] = useState("");
  const [profileImage, setProfileImage] = useState("");
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const [profileNip, setProfileNip] = useState("");
  const [profileNomorPhone, setProfileNomorPhone] = useState("");
  const [profilePangkatGolongan, setProfilePangkatGolongan] = useState("");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword1, setNewPassword1] = useState("");
  const [newPassword2, setNewPassword2] = useState("");
  const [profileMsg, setProfileMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // TOTP-based Authenticator States
  const [pendingOtpUser, setPendingOtpUser] = useState<UserProfile | null>(
    null,
  );
  const [otpCodeInput, setOtpCodeInput] = useState("");
  const [qrcodeSecret, setQrcodeSecret] = useState("");
  const [totpVerificationInput, setTotpVerificationInput] = useState("");
  const [totpSetupError, setTotpSetupError] = useState("");
  const [totpSetupSuccess, setTotpSetupSuccess] = useState("");
  const [showingDeactivateConfirm, setShowingDeactivateConfirm] =
    useState(false);

  // Verification Form states inside Kepala Subbagian / Sekretaris review flows
  const [reviewRatings, setReviewRatings] = useState<Record<string, number>>({});
  const [reviewNotesMap, setReviewNotesMap] = useState<Record<string, string>>({});
  const [reviewLoading, setReviewLoading] = useState<Record<string, boolean>>({});

  // Bulk Verification states
  const [showBulkVerify, setShowBulkVerify] = useState(false);
  const [bulkVerifyDate, setBulkVerifyDate] = useState("");
  const [showDatePickerFor, setShowDatePickerFor] = useState<"pns" | "pendukung" | null>(null);
  const [bulkVerifyProgress, setBulkVerifyProgress] = useState<{
    isOpen: boolean;
    reports: LaporanHarian[];
    currentIndex: number;
    completed: boolean;
  }>({
    isOpen: false,
    reports: [],
    currentIndex: 0,
    completed: false,
  });

  const [bulkVerifyRating, setBulkVerifyRating] = useState(5);
  const [bulkVerifyNotes, setBulkVerifyNotes] = useState("Laporan telah diverifikasi dan disetujui.");
  const [isBulkSubmitting, setIsBulkSubmitting] = useState(false);
  const [activeVerificationTab, setActiveVerificationTab] = useState<"Antrian" | "Hasil">(() => {
    return (safeGetItem(window.localStorage, "mete_wonogiri_active_verification_tab") as "Antrian" | "Hasil") || "Antrian";
  });

  useEffect(() => {
    if (activeVerificationTab) {
      safeStorageSetItem("mete_wonogiri_active_verification_tab", activeVerificationTab);
    }
  }, [activeVerificationTab]);

  // Global Confirm Dialog State
  const [appConfirmDialog, setAppConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    variant?: "success" | "info" | "danger" | string;
    confirmText?: string;
    cancelText?: string;
    onConfirm: () => void;
  }>({ isOpen: false, title: "", message: "", onConfirm: () => {} });

  // Floating Popup Chat States
  const [isChatPopupOpen, setIsChatPopupOpen] = useState(false);
  const [lastUnreadCount, setLastUnreadCount] = useState(0);
  const isChatInitialLoadRef = useRef(true);

  // Reset chat initial load state when user logs in/out
  useEffect(() => {
    isChatInitialLoadRef.current = true;
    setLastUnreadCount(0);
  }, [currentUser]);

  const [popupActiveRecipientId, setPopupActiveRecipientId] =
    useState<string>("group");
  const [newPopupChatMessage, setNewPopupChatMessage] = useState("");
  const [popupChatSearchQuery, setPopupChatSearchQuery] = useState("");
  const [popupShowChatWindow, setPopupShowChatWindow] = useState(false);

  // Editorial modal for edits/revisions of current user's reports
  const [editingReport, setEditingReport] = useState<LaporanHarian | null>(
    null,
  );

  // Tab category state inside Laporan Saya
  const [activeReportSubTab, setActiveReportSubTab] = useState<
    "Draft" | "Pending" | "Direvisi" | "Disetujui" | "Arsip Laporan"
  >("Draft");
  
  useEffect(() => {
    if (!currentUser) return;
    
    // When the user views 'Laporan Saya' page, check if we need to clear notifications for the active sub tab.
    if (activeTab === "reports_list") {
      let changed = false;
      const updatedReports = reports.map((r) => {
        if (r.userId === currentUser.id && r.isReadByUser !== true) {
          if (
            (activeReportSubTab === "Direvisi" && r.status === "Direvisi") ||
            ((activeReportSubTab === "Disetujui" || activeReportSubTab === "Arsip Laporan") && r.status === "Disetujui")
          ) {
            changed = true;
            return { ...r, isReadByUser: true };
          }
        }
        return r;
      });
      
      if (changed) {
        setReports(updatedReports);
        saveReports(updatedReports);
      }
    }
  }, [activeReportSubTab, activeTab, currentUser, reports]);

  const [rekapFilterMode, setRekapFilterMode] = useState<"day" | "week" | "month" | "all">("month");
  const [rekapFilterDate, setRekapFilterDate] = useState<string>(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  });

  const handleDownloadRekapXlsx = (userReports: LaporanHarian[]) => {
    const filtered = userReports.filter((r) => {
      if (r.status !== "Disetujui") return false;
      if (rekapFilterMode === "all") return true;

      const rDate = new Date(r.tanggal);
      const fDate = new Date(rekapFilterDate);

      if (rekapFilterMode === "day") {
        return (
          rDate.getFullYear() === fDate.getFullYear() &&
          rDate.getMonth() === fDate.getMonth() &&
          rDate.getDate() === fDate.getDate()
        );
      }
      if (rekapFilterMode === "month") {
        return (
          rDate.getFullYear() === fDate.getFullYear() &&
          rDate.getMonth() === fDate.getMonth()
        );
      }
      if (rekapFilterMode === "week") {
        const diffTime = rDate.getTime() - fDate.getTime();
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        return diffDays >= 0 && diffDays < 7;
      }
      return true;
    }).sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime());

    if (filtered.length === 0) {
      alert("Tidak ada data laporan disetujui untuk diekspor pada periode ini.");
      return;
    }

    const headers = [
      "No",
      "Tanggal",
      "Nama Pegawai",
      "Judul Laporan",
      "Uraian Laporan",
      "Lampiran Dokumen",
      "Lampiran Foto"
    ];

    const rows = filtered.map((rep, idx) => {
      const cleanUraian = rep.uraian ? rep.uraian.replace(/<[^>]*>/g, '') : "";
      return [
        idx + 1,
        new Date(rep.tanggal).toLocaleDateString("id-ID"),
        rep.authorName || currentUser?.namaLengkap || "",
        rep.judul || "",
        cleanUraian,
        rep.dokumenData ? "Ada Berkas" : "Tidak Ada",
        rep.fotoData ? "Ada Foto" : "Tidak Ada"
      ];
    });

    const wsData = [headers, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    ws["!cols"] = [
      { wch: 6 },   // No
      { wch: 12 },  // Tanggal
      { wch: 25 },  // Nama Pegawai
      { wch: 35 },  // Judul Laporan
      { wch: 60 },  // Uraian Laporan
      { wch: 18 },  // Lampiran Dokumen
      { wch: 18 }   // Lampiran Foto
    ];

    const wb = XLSX.utils.book_new();
    const titlePeriod = rekapFilterMode === "day" 
      ? `Harian_${rekapFilterDate.substring(0, 10)}`
      : rekapFilterMode === "week"
      ? `Mingguan_${rekapFilterDate.substring(0, 10)}`
      : rekapFilterMode === "month"
      ? `Bulanan_${rekapFilterDate.substring(0, 7)}`
      : "Keseluruhan";

    XLSX.utils.book_append_sheet(wb, ws, "Rekap Laporan");
    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    
    saveAs(
      new Blob([wbout], { type: "application/octet-stream" }),
      `Rekap_Laporan_Disetujui_${currentUser?.namaLengkap.replace(/\s+/g, "_")}_${titlePeriod}.xlsx`
    );
  };

  // Latest photo gallery and archive state for dashboard feed
  const [latestPhotos, setLatestPhotos] = useState<GalleryPhoto[]>(() => {
    try {
      const stored = loadGalleryPhotos();
      return Array.isArray(stored) ? stored : [];
    } catch (e) {
      return [];
    }
  });

  const [latestArsips, setLatestArsips] = useState<ArsipData[]>(() => {
    try {
      const stored = loadArsip();
      return Array.isArray(stored) ? stored : [];
    } catch (e) {
      return [];
    }
  });

  const [latestKategoriArsips, setLatestKategoriArsips] = useState<
    KategoriArsip[]
  >(() => {
    try {
      const stored = loadKategoriArsip();
      return Array.isArray(stored) ? stored : [];
    } catch (e) {
      return [];
    }
  });

  const [latestPhotoAlbums, setLatestPhotoAlbums] = useState<PhotoAlbum[]>(
    () => {
      try {
        const stored = loadPhotoAlbums();
        return Array.isArray(stored) ? stored : [];
      } catch (e) {
        return [];
      }
    },
  );

  // Dynamic Live Feed Tab Navigation states
  const [activeLiveTab, setActiveLiveTab] = useState<string>("laporan");

  const [customLiveFeedCategories, setCustomLiveFeedCategories] = useState<
    { id: string; name: string; description: string }[]
  >(() => {
    try {
      const saved = safeGetItem(window.localStorage, "custom_live_feed_categories");
      return saved
        ? JSON.parse(saved)
        : [
            {
              id: "pengumuman",
              name: "Pengumuman",
              description: "Pengumuman resmi dari Superadmin",
            },
          ];
    } catch {
      return [
        {
          id: "pengumuman",
          name: "Pengumuman",
          description: "Pengumuman resmi dari Superadmin",
        },
      ];
    }
  });

  const [customLiveFeedItems, setCustomLiveFeedItems] = useState<
    {
      id: string;
      categoryId: string;
      title: string;
      uraian: string;
      tanggal: string;
      author: string;
      tag: string;
    }[]
  >(() => {
    try {
      const saved = safeGetItem(window.localStorage, "custom_live_feed_items");
      return saved
        ? JSON.parse(saved)
        : [
            {
              id: "seed-1",
              categoryId: "pengumuman",
              title: "Sinergitas Pengawasan Pilkada Damai",
              uraian:
                "Superadmin meresmikan saluran siaga pengawasan pemilu siber guna mengantisipasi gangguan berita palsu di wilayah Kabupaten Wonogiri.",
              tanggal: "2026-06-16T12:00:00.000Z",
              author: "Superadmin",
              tag: "Pilkada 2026",
            },
          ];
    } catch {
      return [];
    }
  });

  // Modal dialog toggles for creating feeds
  const [isAddingFeedCategory, setIsAddingFeedCategory] =
    useState<boolean>(false);
  const [isAddingFeedItem, setIsAddingFeedItem] = useState<boolean>(false);

  // Form states for creating feeds
  const [newFeedCategoryName, setNewFeedCategoryName] = useState<string>("");
  const [newFeedCategoryDesc, setNewFeedCategoryDesc] = useState<string>("");

  const [newFeedItemTitle, setNewFeedItemTitle] = useState<string>("");
  const [newFeedItemDesc, setNewFeedItemDesc] = useState<string>("");
  const [newFeedItemAuthor, setNewFeedItemAuthor] =
    useState<string>("Superadmin");
  const [newFeedItemTag, setNewFeedItemTag] = useState<string>("Umum");
  const [newFeedItemCategorySelect, setNewFeedItemCategorySelect] =
    useState<string>("");

  // Handlers for managing categories and items
  const handleAddLiveFeedCategory = (name: string, description: string) => {
    if (!name.trim()) return;
    const newId = `cat-${Date.now()}`;
    const updated = [
      ...customLiveFeedCategories,
      { id: newId, name, description },
    ];
    setCustomLiveFeedCategories(updated);
    safeStorageSetItem(
      "custom_live_feed_categories",
      JSON.stringify(updated),
    );
    showNotification(
      `Kategori Live Feed "${name}" berhasil ditambahkan!`,
      "success",
    );
    setActiveLiveTab(newId);
    setNewFeedCategoryName("");
    setNewFeedCategoryDesc("");
    setIsAddingFeedCategory(false);
  };

  const handleDeleteLiveFeedCategory = (id: string) => {
    const categoryName = customLiveFeedCategories.find(
      (c) => c.id === id,
    )?.name;
    const updatedCat = customLiveFeedCategories.filter((c) => c.id !== id);
    const updatedItems = customLiveFeedItems.filter((i) => i.categoryId !== id);
    setCustomLiveFeedCategories(updatedCat);
    setCustomLiveFeedItems(updatedItems);
    safeStorageSetItem(
      "custom_live_feed_categories",
      JSON.stringify(updatedCat),
    );
    safeStorageSetItem(
      "custom_live_feed_items",
      JSON.stringify(updatedItems),
    );
    showNotification(
      `Kategori "${categoryName}" dan laporannya telah dihapus.`,
      "success",
    );
    setActiveLiveTab("laporan");
  };

  const handleAddLiveFeedItem = (
    categoryId: string,
    title: string,
    uraian: string,
    author: string,
    tag: string,
  ) => {
    if (!title.trim() || !uraian.trim()) return;
    const newItem = {
      id: `item-${Date.now()}`,
      categoryId,
      title,
      uraian,
      tanggal: new Date().toISOString(),
      author: author || "Superadmin",
      tag: tag || "Umum",
    };
    const updated = [newItem, ...customLiveFeedItems];
    setCustomLiveFeedItems(updated);
    safeStorageSetItem("custom_live_feed_items", JSON.stringify(updated));
    showNotification("Informasi berhasil ditayangkan di Live Feed!", "success");
    setNewFeedItemTitle("");
    setNewFeedItemDesc("");
    setNewFeedItemAuthor("Superadmin");
    setNewFeedItemTag("Umum");
    setIsAddingFeedItem(false);
  };

  const handleDeleteLiveFeedItem = (id: string) => {
    const updated = customLiveFeedItems.filter((i) => i.id !== id);
    setCustomLiveFeedItems(updated);
    safeStorageSetItem("custom_live_feed_items", JSON.stringify(updated));
    showNotification(
      "Item berhasil dicabut dari penayangan Live Feed.",
      "success",
    );
  };

  useEffect(() => {
    Promise.all([fetchAllFromApi(), fetchNonCoreCollections()]).then(() =>
      syncDataFromStorage(),
    );
  }, []);

  // Kepegawaian (Personnel Documents) States
  const [kepegawaianDocs, setKepegawaianDocs] = useState<DokumenKepegawaian[]>([]);
  const [newDocName, setNewDocName] = useState("");
  const [newDocType, setNewDocType] = useState("Tanpa Tipe");
  const [newDocFile, setNewDocFile] = useState<string>("");
  const [newDocFileBlob, setNewDocFileBlob] = useState<File | null>(null);
  const [newDocFileName, setNewDocFileName] = useState("");
  const [newDocError, setNewDocError] = useState("");
  const [isUploadingKepegawaian, setIsUploadingKepegawaian] = useState(false);
  const [kepegawaianUploadProgress, setKepegawaianUploadProgress] = useState(0);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editingDocName, setEditingDocName] = useState("");
  const [editingDocType, setEditingDocType] = useState("");

  // Live Chat States
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    try {
      const stored = loadChatMessages();
      return Array.isArray(stored) ? stored : [];
    } catch (e) {
      return [];
    }
  });

  // Notification Tracking Refs
  const knownMessageIds = useRef<Set<string>>(new Set());
  const knownReportIds = useRef<Set<string>>(new Set());
  const isInitialLoad = useRef(true);

  // Request Notification Permissions on mount
  useEffect(() => {
    try {
      if (typeof window !== "undefined" && "Notification" in window) {
        if (
          Notification.permission === "default" &&
          typeof Notification.requestPermission === "function"
        ) {
          Notification.requestPermission().catch(() => {});
        }
      }
    } catch (err) {
      console.warn("Failed to check or request notification permission:", err);
    }
  }, []);

  // System push notifications tracking
  // Real-time Firestore Listeners for Core Collections
  useEffect(() => {
    // Only subscribe when there is a session/user or admin active
    if (!currentUser && !isSuperadmin) return;

    console.log("Setting up real-time listeners for core collections...");

    const unsubscribeReports = onSnapshot(collection(db, "reports"), (snapshot) => {
      const reportsList: LaporanHarian[] = [];
      snapshot.forEach((docRef) => {
        const data = docRef.data();
        if (!data._deleted) reportsList.push(data as LaporanHarian);
      });

      // Avoid overwriting newer local state (e.g., reports submitted with status 'Pending')
      // with stale Firestore states while background Firestore sync on the server catches up.
      let finalReportsList = [...reportsList];
      try {
        const localCachedStr = localStorage.getItem("mete_wonogiri_reports");
        if (localCachedStr) {
          const localCached: LaporanHarian[] = JSON.parse(localCachedStr);
          localCached.forEach((localRep) => {
            if (!localRep || !localRep.id) return;
            const matchingLiveIndex = finalReportsList.findIndex(r => r.id === localRep.id);
            if (matchingLiveIndex >= 0) {
              const liveRep = finalReportsList[matchingLiveIndex];
              // Merge if local is Pending and live is still Draft, or local is newer based on updatedAt
              const localTime = new Date(localRep.updatedAt || 0).getTime();
              const liveTime = new Date(liveRep.updatedAt || 0).getTime();
              
              if ((localRep.status === "Pending" && liveRep.status === "Draft") || localTime > liveTime) {
                finalReportsList[matchingLiveIndex] = {
                  ...liveRep,
                  ...localRep,
                  status: localRep.status,
                  updatedAt: localRep.updatedAt || liveRep.updatedAt
                };
              }
            } else {
              // If the report exists locally (e.g., brand new draft or pending) but not yet in firestore, preserve it
              finalReportsList.push(localRep);
            }
          });
        }
      } catch (err) {
        console.warn("Error merging local reports with snapshot:", err);
      }

      setReports(finalReportsList);
      try {
        localStorage.setItem("mete_wonogiri_reports", JSON.stringify(finalReportsList));
      } catch (e) {
        console.warn("Failed to write live reports to local cache, attempting to cache recent subset:", e);
        try {
          // If the storage quota is exceeded, cache only the most recent 100 reports
          // so that initial load/offline loading remains snappy without hitting limits
          const sorted = [...finalReportsList].sort((a: any, b: any) => {
            const timeA = a.timestamp || a.createdAt || 0;
            const timeB = b.timestamp || b.createdAt || 0;
            return timeB > timeA ? 1 : -1;
          });
          const subset = sorted.slice(0, 100);
          localStorage.setItem("mete_wonogiri_reports", JSON.stringify(subset));
        } catch (subErr) {
          console.warn("Failed to write live reports subset to local cache:", subErr);
        }
      }
    }, (error) => {
      console.error("Firestore onSnapshot error for reports:", error);
    });

    const unsubscribeUsers = onSnapshot(collection(db, "users"), (snapshot) => {
      const usersList: UserProfile[] = [];
      snapshot.forEach((docRef) => {
        const data = docRef.data();
        if (!data._deleted) usersList.push(data as UserProfile);
      });
      setUsers(usersList);
      try {
        localStorage.setItem("mete_wonogiri_users", JSON.stringify(usersList));
      } catch (e) {
        console.warn("Failed to write live users to local cache:", e);
      }
    }, (error) => {
      console.error("Firestore onSnapshot error for users:", error);
    });

    const unsubscribePresensi = onSnapshot(collection(db, "presensi_records"), (snapshot) => {
      const presensiList: any[] = [];
      snapshot.forEach((docRef) => {
        const data = docRef.data();
        if (!data._deleted) presensiList.push(data);
      });
      setPresensiRecords(presensiList);
      try {
        localStorage.setItem("mete_wonogiri_presensi_records", JSON.stringify(presensiList));
      } catch (e) {
        console.warn("Failed to write live presensi to local cache:", e);
      }
    }, (error) => {
      console.error("Firestore onSnapshot error for presensi_records:", error);
    });

    const unsubscribeShifts = onSnapshot(collection(db, "jagat_saksana_shifts"), (snapshot) => {
      const shiftsList: any[] = [];
      snapshot.forEach((docRef) => {
        const data = docRef.data();
        if (!data._deleted) shiftsList.push(data);
      });
      setJagatSaksanaShifts(shiftsList);
      try {
        localStorage.setItem("mete_wonogiri_jagat_saksana_shifts", JSON.stringify(shiftsList));
      } catch (e) {
        console.warn("Failed to write live shifts to local cache:", e);
      }
    }, (error) => {
      console.error("Firestore onSnapshot error for shifts:", error);
    });

    const unsubscribeKepegawaian = onSnapshot(collection(db, "kepegawaian"), (snapshot) => {
      const docsList: DokumenKepegawaian[] = [];
      snapshot.forEach((docRef) => {
        const data = docRef.data();
        if (!data._deleted) docsList.push(data as DokumenKepegawaian);
      });
      setKepegawaianDocs(docsList);
      try {
        localStorage.setItem("mete_wonogiri_kepegawaian", JSON.stringify(docsList));
      } catch (e) {
        console.warn("Failed to write live kepegawaian to local cache:", e);
      }
    }, (error) => {
      console.error("Firestore onSnapshot error for kepegawaian:", error);
    });

    return () => {
      console.log("Unsubscribing from core collections real-time listeners...");
      unsubscribeReports();
      unsubscribeUsers();
      unsubscribePresensi();
      unsubscribeShifts();
      unsubscribeKepegawaian();
    };
  }, [currentUser?.id, isSuperadmin]);

  // Keep currentUser in sync with real-time users array
  useEffect(() => {
    if (currentUser) {
      const updated = users.find(u => u.id === currentUser.id);
      if (updated && JSON.stringify(updated) !== JSON.stringify(currentUser)) {
        setCurrentUser(updated);
      }
    }
  }, [users]);
  useEffect(() => {
    if (!currentUser && !isSuperadmin) return;

    if (isInitialLoad.current) {
      knownReportIds.current = new Set(
        reports.map((r) => r.id + "_" + r.status),
      );
      isInitialLoad.current = false;
      return;
    }

    const newOrUpdatedReports = reports.filter(
      (r) => !knownReportIds.current.has(r.id + "_" + r.status),
    );

    let hasNotification = false;

    if (newOrUpdatedReports.length > 0) {
      newOrUpdatedReports.forEach((r) =>
        knownReportIds.current.add(r.id + "_" + r.status),
      );
      if (currentUser) {
        const relevantReports = newOrUpdatedReports.filter(
          (r) =>
            r.userId === currentUser.id &&
            (r.status === "Disetujui" || r.status === "Direvisi"),
        );
        if (relevantReports.length > 0) {
          try {
            if (
              "Notification" in window &&
              Notification.permission === "granted"
            ) {
              new Notification("Status Laporan Anda", {
                body: `Laporan "${relevantReports[0].judul}" ${relevantReports[0].status === "Disetujui" ? "telah Disetujui" : "butuh Direvisi"}.`,
              });
              hasNotification = true;
            }
          } catch (err) {
            console.warn("Failed to trigger report notification:", err);
          }
        }

        const newIncomingReports = newOrUpdatedReports.filter(
          (r) => r.status === "Pending" && r.userId !== currentUser.id,
        );
        if (newIncomingReports.length > 0) {
          const isPim =
            currentUser.jabatan === "Kepala Subbagian" ||
            currentUser.jabatan === "Sekretaris" ||
            (currentUser.jabatan as any) === "Ketua" ||
            (currentUser.jabatan as any) === "Anggota" ||
            currentUser.jabatan === "Operator";
          if (isPim) {
            try {
              if (
                "Notification" in window &&
                Notification.permission === "granted"
              ) {
                new Notification("Laporan Baru Masuk", {
                  body: `Laporan baru dari ${newIncomingReports[0].authorName} perlu diverifikasi.`,
                });
                hasNotification = true;
              }
            } catch (err) {
              console.warn(
                "Failed to trigger pending report notification:",
                err,
              );
            }
          }
        }
      }
    }

    if (
      hasNotification &&
      typeof navigator !== "undefined" &&
      typeof navigator.vibrate === "function"
    ) {
      try {
        navigator.vibrate([200, 100, 200]);
      } catch (err) {
        console.warn("Device vibration failed or blocked:", err);
      }
    }
  }, [reports, currentUser, isSuperadmin]);

  const [deletedChatMessages, setDeletedChatMessages] = useState<ChatMessage[]>(
    () => {
      try {
        const stored = loadDeletedChatMessages();
        return Array.isArray(stored) ? stored : [];
      } catch (e) {
        return [];
      }
    },
  );
  const [selectedAttachment, setSelectedAttachment] = useState<{
    name: string;
    type: "photo" | "video" | "file";
    data?: string;
    url?: string;
    size: number;
  } | null>(null);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragOverChat, setIsDragOverChat] = useState(false);
  const [isSidebarVisible, setIsSidebarVisible] = useState(true);
  const [isChatFullscreen, setIsChatFullscreen] = useState(false);
  const [superadminSelectedUserA, setSuperadminSelectedUserA] =
    useState<string>("user-sekretaris");
  const [superadminSelectedUserB, setSuperadminSelectedUserB] =
    useState<string>("group");
  const [newChatMessage, setNewChatMessage] = useState("");
  const [activeChatRecipientId, setActiveChatRecipientId] =
    useState<string>("");
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const popupMessagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastActiveTabRef = useRef<string>("");

  // Auto-scroll to bottom on room, tab, or message update
  useEffect(() => {
    if (activeTab === "live_chat" && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "auto" });
      const timer = setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [activeTab, activeChatRecipientId, chatMessages]);

  // Auto-scroll popup chat to bottom
  useEffect(() => {
    if (isChatPopupOpen && popupMessagesEndRef.current) {
      popupMessagesEndRef.current.scrollIntoView({ behavior: "auto" });
      const timer = setTimeout(() => {
        popupMessagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [isChatPopupOpen, popupActiveRecipientId, chatMessages]);

  // Keep track of the last active tab without auto-selecting chat room
  useEffect(() => {
    lastActiveTabRef.current = activeTab;
  }, [activeTab]);

  const [mobileShowChatWindow, setMobileShowChatWindow] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState("");

  // Global App Notification State
  const [appNotification, setAppNotification] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);
  const showNotification = (
    message: string,
    type: "success" | "error" = "success",
  ) => {
    setAppNotification({ message, type });
    setTimeout(() => setAppNotification(null), 3500);
  };

  // Chat Unread Count
  const unreadMessagesCount = 0;

  // Initialize data on mount
  useEffect(() => {
    // Parse Google Drive OAuth token if redirecting from authentication
    parseHashOAuthToken();

    // Auto-update / Cache Buster: Clear stale localStorage data if app version has been updated
    const CURRENT_APP_VERSION = "0.9.1";
    const storedAppVersion = safeGetItem(window.localStorage, "mete_wonogiri_app_version");
    if (storedAppVersion !== CURRENT_APP_VERSION) {
      const collectionsToClear = [
        "users", "reports", "gallery", "logs", "kepegawaian", "chats", "chats_deleted",
        "photo_albums", "gallery_photos", "arsip", "kategori_arsip", "arsip_links",
        "jadwal_documents", "jadwal_assignments", "surat_tugas_documents",
        "tugas_khusus_laporan", "jagat_saksana_shifts"
      ];
      collectionsToClear.forEach(coll => safeRemoveItem(window.localStorage, "mete_wonogiri_" + coll));
      safeStorageSetItem("mete_wonogiri_app_version", CURRENT_APP_VERSION);
      console.log(`[Cache Buster] App upgraded from version ${storedAppVersion || "0.0"} to ${CURRENT_APP_VERSION}. Stale caches cleared.`);
    }

    const init = async () => {
      try {
        // Pre-fetch the shared Google Drive token to load the application-level GDrive writes silently
        getOrFetchDriveAccessToken().catch(() => {});
        await Promise.all([fetchAllFromApi(), fetchNonCoreCollections()]);

      const loadedUsers = loadUsers();
      setUsers(loadedUsers);
      if (loadedUsers.length > 0) {
        setSuperadminSelectedUserA(loadedUsers[0].id);
      } else {
        setSuperadminSelectedUserA("");
      }

      setReports(loadReports());
      setKepegawaianDocs(loadKepegawaianDocs());
      setChatMessages(loadChatMessages());

      const activeDeletedChats = loadDeletedChatMessages();
      const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
      const nowMs = Date.now();
      const cleanDeletedChats = activeDeletedChats.filter((msg: any) => {
        const delAtMs = msg._deletedAt
          ? new Date(msg._deletedAt).getTime()
          : new Date(msg.tanggal).getTime();
        return nowMs - delAtMs <= SEVEN_DAYS_MS;
      });
      if (cleanDeletedChats.length !== activeDeletedChats.length) {
        saveDeletedChatMessages(cleanDeletedChats);
      }
      setDeletedChatMessages(cleanDeletedChats);

      setCustomLogoHtml(loadCustomLogo());
      setLatestPhotos(loadGalleryPhotos());
      setLatestArsips(loadArsip());
      setLatestKategoriArsips(loadKategoriArsip());

      // Verify session with server-side auth/me
      const token = safeGetItem(window.localStorage, "mete_wonogiri_session_token");
      if (token) {
        try {
          let res: Response | null = null;
          let retries = 5;
          let delay = 1500;

          while (retries > 0) {
            try {
              res = await fetch("/api/auth/me", {
                headers: { Authorization: `Bearer ${token}` },
              });
              break;
            } catch (fetchErr) {
              retries--;
              if (retries === 0) {
                throw fetchErr;
              }
              console.warn(
                `[Auth Verify Retry] Failed to fetch auth status. Retrying in ${delay}ms... (${retries} attempts left)`,
              );
              await new Promise((resolve) => setTimeout(resolve, delay));
            }
          }

          if (res && res.ok) {
            const authCheck = await res.json();
            if (authCheck.loggedIn) {
              if (authCheck.isSuperadmin) {
                setIsSuperadmin(true);
                setCurrentUser(null);
                setForcePasswordChangeNeeded(
                  authCheck.forcePasswordChangeNeeded,
                );
              } else if (authCheck.user) {
                const found = authCheck.user;
                setCurrentUser(found);
                setIsSuperadmin(false);
                setForcePasswordChangeNeeded(
                  authCheck.forcePasswordChangeNeeded,
                );
                // Seed profile fields
                setProfileName(found.namaLengkap);
                setProfileEmail(found.email);
                setProfileDivisi(found.divisi || "");
                setProfileImage(getProfileUrl(found));
                setProfileNip(found.nip || "");
                setProfileNomorPhone(found.nomorPhone || "");
                setProfilePangkatGolongan(found.pangkatGolongan || "");
              }
            } else {
              // Not logged in according to backend
              // BUT because this app uses client-generated offline tokens, 
              // we must fallback to checking localStorage before wiping the session!
              throw new Error("Backend does not recognize session, fallback to local offline check");
            }
          } else {
            throw new Error("Backend error, fallback to local offline check");
          }
        } catch (err) {
          // Normal offline or client-generated token flow. Do not pollute console with errors.
          // Fallback to local storage checks when disconnected/offline or using client tokens
          const saSession = safeGetItem(window.localStorage, "sa_logged_in");
          if (saSession === "true") {
            setIsSuperadmin(true);
          } else {
            const savedUserId = safeGetItem(window.localStorage, "current_user_id");
            if (savedUserId) {
              const found = loadedUsers.find((u) => u.id === savedUserId);
              if (found) {
                setCurrentUser(found);
                setIsSuperadmin(false);
                setProfileName(found.namaLengkap);
                setProfileEmail(found.email);
                setProfileDivisi(found.divisi || "");
                setProfileImage(getProfileUrl(found));
                setProfileNip(found.nip || "");
                setProfileNomorPhone(found.nomorPhone || "");
                setProfilePangkatGolongan(found.pangkatGolongan || "");
              }
            }
          }
        }
      } else {
        // No token, ensure logged out completely
        setIsSuperadmin(false);
        setCurrentUser(null);
        setForcePasswordChangeNeeded(false);
        safeRemoveItem(window.localStorage, "sa_logged_in");
        safeRemoveItem(window.localStorage, "current_user_id");
      }
      } finally {
        try {
          const hasToken = !!safeGetItem(window.localStorage, "mete_wonogiri_session_token");
          if (hasToken) {
            await Promise.all([
              fetchAllFromApi().catch(() => {}),
              fetchNonCoreCollections().catch(() => {})
            ]);
            syncDataFromStorage();
          }
        } catch (syncErr) {
          console.warn("Initial sync error in auth init:", syncErr);
        } finally {
          setIsAuthChecking(false);
        }
      }
    };
    init();

    // Removed Firestore subscription - application now uses polling-based API sync

    // Automated chat history and messages data purge
    const purgeAllChatDataAndHistory = async () => {
      try {
        localStorage.removeItem("mete_wonogiri_chats");
        localStorage.removeItem("mete_wonogiri_chats_deleted");
      } catch (e) {
        console.warn("Local storage clear failed", e);
      }

      // Reset server side chats database caches
      try {
        await Promise.all([
          fetch("/api/db/save?collection=chats", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data: [] })
          }),
          fetch("/api/db/save?collection=chats_deleted", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data: [] })
          })
        ]);
      } catch (err) {
        console.warn("Failed to purge server chat caches", err);
      }

      // Delete from Firestore messages collection
      try {
        const querySnapshot = await getDocs(collection(db, "messages"));
        const deletePromises: Promise<any>[] = [];
        querySnapshot.forEach((docRef) => {
          deletePromises.push(deleteDoc(doc(db, "messages", docRef.id)));
        });
        await Promise.all(deletePromises);
        console.log("Firestore 'messages' collection successfully purged.");
      } catch (err) {
        console.warn("Failed to purge Firestore 'messages' collection", err);
      }
    };
    purgeAllChatDataAndHistory();

    const handleQuotaExceededEvent = () => {
      setQuotaExceeded(true);
    };
    window.addEventListener(
      "firestore-quota-exceeded",
      handleQuotaExceededEvent,
    );

    return () => {
      window.removeEventListener(
        "firestore-quota-exceeded",
        handleQuotaExceededEvent,
      );
    };
  }, []);

  // Sync data on load/auth change, and poll periodically to keep verification status, chat messages, etc., up to date.
  useEffect(() => {
    if (!currentUser && !isSuperadmin) return;

    let timeoutId: any;
    let isMounted = true;

    const fetchSync = async () => {
      try {
        await Promise.all([fetchAllFromApi(true), fetchNonCoreCollections()]);
        if (isMounted) {
          syncDataFromStorage();
        }
      } catch (err) {
        console.warn("Sync failed", err);
      } finally {
        if (isMounted) {
          // Poll again after chatPollingInterval (default 30 seconds)
          timeoutId = setTimeout(fetchSync, chatPollingInterval || 30000);
        }
      }
    };

    // Initial trigger after 3 seconds
    timeoutId = setTimeout(fetchSync, 3000);

    return () => {
      isMounted = false;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [currentUser, isSuperadmin, chatPollingInterval]);

  // Effect to handle compulsory password changes
  useEffect(() => {
    if (isSuperadmin) {
      const saConfig = loadSuperadminConfig();
      setForcePasswordChangeNeeded(saConfig.needsChangePassword);
    } else if (currentUser) {
      const uNeedsChange =
        safeGetItem(window.localStorage, `user_needs_change_password_${currentUser.id}`) ===
        "true";
      setForcePasswordChangeNeeded(uNeedsChange);
    } else {
      setForcePasswordChangeNeeded(false);
    }
  }, [currentUser, isSuperadmin]);

  // Sync state helpers
  const handleToggleBahanLaporan = async (rep: any) => {
    // Artificial delay to show saving animation
    await new Promise(resolve => setTimeout(resolve, 800));
    
    const allReports = loadReports();
    const index = allReports.findIndex((r) => r.id === rep.id);
    if (index >= 0) {
      const nextState = !rep.digunakanSebagaiBahanLaporan;
      allReports[index].digunakanSebagaiBahanLaporan = nextState;
      await saveReports(allReports);
      syncDataFromStorage();
      
      const msg = nextState 
        ? "Laporan berhasil dipilih sebagai bahan laporan." 
        : "Laporan dibatalkan dari bahan laporan.";
      
      showNotification(msg, "success");
    }
  };

  const syncDataFromStorage = () => {
    // Chat messages are now handled reactively in real-time via the Firestore onSnapshot listener on the "messages" collection.
    // This prevents periodic polling overwrites and triggers real-time read units efficiently.

    // Evaluate custom logo scheduling if active
    try {
      const schedConfig = loadLogoSchedule();
      if (schedConfig && schedConfig.enabled && schedConfig.schedule) {
        const formatter = new Intl.DateTimeFormat("en-US", {
          timeZone: "Asia/Jakarta",
          weekday: "long"
        });
        const todayDay = formatter.format(new Date());
        const logoId = schedConfig.schedule[todayDay];
        if (logoId) {
          const gallery = loadCustomLogoGallery();
          const foundLogo = gallery.find((item: any) => item.id === logoId);
          if (foundLogo && foundLogo.html) {
            const currentLogo = loadCustomLogo() || "";
            if (currentLogo !== foundLogo.html) {
              saveCustomLogo(foundLogo.html);
            }
          }
        } else {
          const currentLogo = loadCustomLogo() || "";
          if (currentLogo !== "") {
            saveCustomLogo("");
          }
        }
      }
    } catch (schedErr) {
      console.warn("Failed to update logo based on schedule:", schedErr);
    }

    const freshLogo = loadCustomLogo();
    setCustomLogoHtml((prev) => {
      if (prev !== freshLogo) {
        return freshLogo;
      }
      return prev;
    });

    const freshPhotos = loadGalleryPhotos();
    setLatestPhotos((prev) => {
      if (JSON.stringify(prev) !== JSON.stringify(freshPhotos)) {
        return freshPhotos;
      }
      return prev;
    });

    const freshArsips = loadArsip();
    setLatestArsips((prev) => {
      if (JSON.stringify(prev) !== JSON.stringify(freshArsips)) {
        return freshArsips;
      }
      return prev;
    });

    const freshKategoris = loadKategoriArsip();
    setLatestKategoriArsips((prev) => {
      if (JSON.stringify(prev) !== JSON.stringify(freshKategoris)) {
        return freshKategoris;
      }
      return prev;
    });

    const freshAlbums = loadPhotoAlbums();
    setLatestPhotoAlbums((prev) => {
      if (JSON.stringify(prev) !== JSON.stringify(freshAlbums)) {
        return freshAlbums;
      }
      return prev;
    });

    // Sinkronisasi realtime maintenance status bagi user online
    try {
      const saConfig = loadSuperadminConfig();
      if (saConfig) {
        if (saConfig.maintenanceMode !== undefined) {
          setMaintenanceMode((prev) => {
            if (
              JSON.stringify(prev) !== JSON.stringify(saConfig.maintenanceMode)
            ) {
              return saConfig.maintenanceMode;
            }
            return prev;
          });
        }
        if (saConfig.globalNotification !== undefined) {
          setGlobalNotification((prev) => {
            if (
              JSON.stringify(prev) !==
              JSON.stringify(saConfig.globalNotification)
            ) {
              return saConfig.globalNotification;
            }
            return prev;
          });
        }
        if (saConfig.presensiConfig !== undefined) {
          setPresensiConfig((prev) => {
            if (
              JSON.stringify(prev) !== JSON.stringify(saConfig.presensiConfig)
            ) {
              return saConfig.presensiConfig!;
            }
            return prev;
          });
        }
      }
    } catch (e) {
      // ignore
    }

    const freshPresensi = loadPresensiRecords();
    setPresensiRecords((prev) => {
      if (JSON.stringify(prev) !== JSON.stringify(freshPresensi)) {
        return freshPresensi;
      }
      return prev;
    });
  };

  // Fullscreen trigger for mobile browsers to prevent accidental swipe gestures logging out
  const requestFullscreenMobile = () => {
    try {
      const userAgent =
        navigator.userAgent || navigator.vendor || (window as any).opera;
      const isAndroid = /android/i.test(userAgent);
      const isIOS =
        /iPad|iPhone|iPod/.test(userAgent) && !(window as any).MSStream;
      const isChrome = /CriOS|Chrome/.test(userAgent);

      if ((isAndroid || isIOS) && isChrome) {
        const elem = document.documentElement;
        if (elem.requestFullscreen) {
          elem.requestFullscreen().catch(() => {});
        } else if ((elem as any).webkitRequestFullscreen) {
          (elem as any).webkitRequestFullscreen();
        } else if ((elem as any).msRequestFullscreen) {
          (elem as any).msRequestFullscreen();
        }
      }
    } catch (err) {}
  };

  // Browser-based TOTP helpers
  const base32ToByteArray = (str: string): Uint8Array => {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let bits = '';
    const cleanStr = str.replace(/=+$/, '').toUpperCase();
    for (let i = 0; i < cleanStr.length; i++) {
      const val = alphabet.indexOf(cleanStr[i]);
      if (val === -1) throw new Error('Invalid base32 character: ' + cleanStr[i]);
      bits += val.toString(2).padStart(5, '0');
    }
    const bytes = new Uint8Array(Math.floor(bits.length / 8));
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(bits.substring(i * 8, i * 8 + 8), 2);
    }
    return bytes;
  };

  const generateTOTPClient = async (secretBase32: string, offsetStep = 0): Promise<string> => {
    const keyBytes = base32ToByteArray(secretBase32);
    const epoch = Math.floor(Date.now() / 1000);
    const time = Math.floor(epoch / 30) + offsetStep;

    const timeBytes = new Uint8Array(8);
    for (let i = 7; i >= 0; i--) {
      timeBytes[i] = (time >> ((7 - i) * 8)) & 0xff;
    }

    const key = await window.crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "HMAC", hash: { name: "SHA-1" } },
      false,
      ["sign"]
    );

    const signature = await window.crypto.subtle.sign("HMAC", key, timeBytes);
    const hmacResult = new Uint8Array(signature);

    const offset = hmacResult[hmacResult.length - 1] & 0xf;
    const binary =
      ((hmacResult[offset] & 0x7f) << 24) |
      ((hmacResult[offset + 1] & 0xff) << 16) |
      ((hmacResult[offset + 2] & 0xff) << 8) |
      (hmacResult[offset + 3] & 0xff);

    let otp = (binary % 1000000).toString();
    while (otp.length < 6) {
      otp = '0' + otp;
    }
    return otp;
  };

  const verifyTOTPClient = async (secretBase32: string, code: string): Promise<boolean> => {
    const cleanCode = code.trim().replace(/\s/g, '');
    if (!/^\d{6}$/.test(cleanCode)) return false;

    for (let step = -4; step <= 4; step++) {
      try {
        const generated = await generateTOTPClient(secretBase32, step);
        if (cleanCode === generated) {
          return true;
        }
      } catch (e) {}
    }
    return false;
  };

  // Verify login TOTP Code via browser cryptography (100% Serverless)
  const handleVerifyLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    requestFullscreenMobile();
    setAuthError("");
    if (!pendingOtpUser) return;

    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: pendingOtpUser.id, otpCode: otpCodeInput })
      });
      if (res.ok) {
        const data = await res.json();
        safeStorageSetItem("mete_wonogiri_session_token", data.token);
        safeStorageSetItem("sa_logged_in", "false");
        safeStorageSetItem("current_user_id", data.user?.id || pendingOtpUser.id);
        safeStorageSetItem(
          `user_needs_change_password_${data.user?.id || pendingOtpUser.id}`,
          data.user?.needsPasswordChange ? "true" : "false",
        );
        setForcePasswordChangeNeeded(data.user?.needsPasswordChange || false);

        setCurrentUser(data.user || pendingOtpUser);
        setIsSuperadmin(false);

        setProfileName(data.user?.namaLengkap || pendingOtpUser.namaLengkap);
        setProfileEmail(data.user?.email || pendingOtpUser.email);
        setProfileDivisi(data.user?.divisi || pendingOtpUser.divisi || "");
        setProfileImage(getProfileUrl(data.user || pendingOtpUser));
        setProfileNip(data.user?.nip || pendingOtpUser.nip || "");
        setProfileNomorPhone(data.user?.nomorPhone || pendingOtpUser.nomorPhone || "");
        setProfilePangkatGolongan(data.user?.pangkatGolongan || pendingOtpUser.pangkatGolongan || "");

        setPendingOtpUser(null);
        setOtpCodeInput("");
        setUsernameInput("");
        setPasswordInput("");
        setAuthError("");
        setActiveTab("dashboard");

        await Promise.all([
          fetchAllFromApi().catch((e) =>
            console.warn("Polling failed (maybe maintenance)", e),
          ),
          fetchNonCoreCollections(),
        ]);
        syncDataFromStorage();
      } else {
        const errObj = await res.json();
        setAuthError(errObj.error || "Kode aplikasi Authenticator (TOTP) salah atau kedaluwarsa.");
      }
    } catch (err) {
      console.warn("Server unreachable, trying client-side TOTP validation as fallback.");
      try {
        let liveUsers: any[] = [];
        const raw = safeGetItem(window.localStorage, "mete_wonogiri_users");
        if (raw) liveUsers = JSON.parse(raw);

        const found = liveUsers.find((u: any) => u && u.id === pendingOtpUser.id);
        if (!found || !found.totpSecret) {
          setAuthError("Gagal memverifikasi OTP via server.");
          return;
        }

        const isValid = await verifyTOTPClient(found.totpSecret, otpCodeInput);
        if (isValid) {
          const token = "user_client_" + Math.random().toString(36).substring(2);
          safeStorageSetItem("mete_wonogiri_session_token", token);
          safeStorageSetItem("sa_logged_in", "false");
          safeStorageSetItem("current_user_id", found.id);
          safeStorageSetItem(
            `user_needs_change_password_${found.id}`,
            found.needsPasswordChange ? "true" : "false",
          );
          setForcePasswordChangeNeeded(found.needsPasswordChange || false);

          setCurrentUser(found);
          setIsSuperadmin(false);

          setProfileName(found.namaLengkap);
          setProfileEmail(found.email);
          setProfileDivisi(found.divisi || "");
          setProfileImage(getProfileUrl(found));
          setProfileNip(found.nip || "");
          setProfileNomorPhone(found.nomorPhone || "");
          setProfilePangkatGolongan(found.pangkatGolongan || "");

          setPendingOtpUser(null);
          setOtpCodeInput("");
          setUsernameInput("");
          setPasswordInput("");
          setAuthError("");
          setActiveTab("dashboard");

          await Promise.all([
            fetchAllFromApi().catch((e) =>
              console.warn("Polling failed (maybe maintenance)", e),
            ),
            fetchNonCoreCollections(),
          ]);
          syncDataFromStorage();
        } else {
          setAuthError("Kode aplikasi Authenticator (TOTP) salah atau kedaluwarsa. Silakan periksa kembali aplikasi Anda.");
        }
      } catch (fallbackErr) {
        setAuthError("Gagal memverifikasi OTP.");
      }
    }
  };

  // Auth processing via API
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    requestFullscreenMobile();
    setAuthError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: usernameInput.trim(), password: passwordInput.trim() })
      });
      if (res.ok) {
        const data = await res.json();
        
        if (data.totpRequired) {
           setPendingOtpUser(data.user || { id: data.userId });
           setOtpCodeInput("");
           setAuthError("");
           return;
        }

        safeStorageSetItem("mete_wonogiri_session_token", data.token);
        if (data.isSuperadmin) {
          safeStorageSetItem("sa_logged_in", "true");
          setIsSuperadmin(true);
          setForcePasswordChangeNeeded(data.needsChangePassword || false);
        } else {
          safeStorageSetItem("sa_logged_in", "false");
          safeStorageSetItem("current_user_id", data.user.id);
          safeStorageSetItem(`user_needs_change_password_${data.user.id}`, data.user.needsPasswordChange ? "true" : "false");
          setForcePasswordChangeNeeded(data.user.needsPasswordChange || false);
          setCurrentUser(data.user);
          setIsSuperadmin(false);
          setProfileName(data.user.namaLengkap);
          setProfileEmail(data.user.email);
          setProfileDivisi(data.user.divisi || "");
          setProfileImage(getProfileUrl(data.user));
          setProfileNip(data.user.nip || "");
          setProfileNomorPhone(data.user.nomorPhone || "");
          setProfilePangkatGolongan(data.user.pangkatGolongan || "");
        }
        setUsernameInput("");
        setPasswordInput("");
        setAuthError("");
        await Promise.all([
          fetchAllFromApi().catch((e) => console.warn("Polling failed", e)),
          fetchNonCoreCollections(),
        ]);
        syncDataFromStorage();
        setActiveTab("dashboard");
      } else {
        const errObj = await res.json();
        setAuthError(errObj.error || "Gagal masuk. Periksa kembali kredensial Anda.");
      }
    } catch (err) {
      console.warn("Server unreachable, falling back to local storage cache.");
      try {
        const normalizedUser = usernameInput.trim().toLowerCase();
        let liveUsers = [];
        const raw = safeGetItem(window.localStorage, "mete_wonogiri_users");
        if (raw) liveUsers = JSON.parse(raw);
        
        const found = liveUsers.find(
          (u) => u && u._deleted !== true && (u.username.toLowerCase() === normalizedUser || u.email.toLowerCase() === normalizedUser) && u.passwordHash === passwordInput
        );

        if (found) {
          if (found.totpEnabled && found.totpSecret) {
            setPendingOtpUser(found);
            setOtpCodeInput("");
            setAuthError("");
            return;
          }

          const token = "offline_user_" + Math.random().toString(36).substring(2);
          safeStorageSetItem("mete_wonogiri_session_token", token);
          safeStorageSetItem("sa_logged_in", "false");
          safeStorageSetItem("current_user_id", found.id);
          setCurrentUser(found);
          setIsSuperadmin(false);
          setProfileName(found.namaLengkap);
          setProfileEmail(found.email);
          setProfileDivisi(found.divisi || "");
          setProfileImage(getProfileUrl(found));
          setUsernameInput("");
          setPasswordInput("");
          setAuthError("");
          setActiveTab("dashboard");
          syncDataFromStorage();
        } else {
          setAuthError("Gagal terhubung ke server dan kredensial offline tidak ditemukan.");
        }
      } catch (e) {
        setAuthError("Gagal terhubung ke server untuk masuk.");
      }
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setIsSuperadmin(false);
    safeRemoveItem(window.localStorage, "sa_logged_in");
    safeRemoveItem(window.localStorage, "current_user_id");
    safeRemoveItem(window.localStorage, "mete_wonogiri_session_token");
    safeRemoveItem(window.localStorage, "user_logged_in");
    safeRemoveItem(window.localStorage, "user");
    safeRemoveItem(window.localStorage, "mete_wonogiri_maintenance_bypass");
    safeRemoveItem(window.localStorage, "mete_wonogiri_last_activity");
    
    // Clear data collections to avoid seeing old data before sync completes
    const collectionsToClear = [
      "users", "reports", "gallery", "logs", "kepegawaian", "chats", "chats_deleted",
      "photo_albums", "gallery_photos", "arsip", "kategori_arsip", "arsip_links",
      "jadwal_documents", "jadwal_assignments", "surat_tugas_documents",
      "tugas_khusus_laporan", "jagat_saksana_shifts"
    ];
    collectionsToClear.forEach(coll => safeRemoveItem(window.localStorage, "mete_wonogiri_" + coll));
    
    setActiveTab("dashboard");
    window.location.reload();
  };

  // Activity Tracker for Auto Logout
  useEffect(() => {
    const isNormalUser =
      currentUser !== null &&
      !isSuperadmin &&
      currentUser.jabatan !== "Operator";
    if (!isNormalUser || autoLogoutMinutes <= 0) return;

    // Check if the session has already expired from inactivity (e.g., closed tab/PC put to sleep overnight)
    const lastActivityStr = safeGetItem(window.localStorage, "mete_wonogiri_last_activity");
    const now = Date.now();
    if (lastActivityStr) {
      const lastActivity = parseInt(lastActivityStr, 10);
      if (!isNaN(lastActivity)) {
        const elapsedMs = now - lastActivity;
        const maxAllowedMs = autoLogoutMinutes * 60 * 1000;
        if (elapsedMs >= maxAllowedMs) {
          setSessionExpiredMessage(`Sesi Anda telah berakhir karena tidak ada aktivitas (Maksimal ${autoLogoutMinutes} menit). Silakan masuk kembali.`);
          return;
        }
      }
    }

    // Initialize/update last activity on mount
    safeStorageSetItem("mete_wonogiri_last_activity", Date.now().toString());

    let timeoutId: NodeJS.Timeout;

    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(
        () => {
          setSessionExpiredMessage(`Sesi Anda telah berakhir karena tidak ada aktivitas (Maksimal ${autoLogoutMinutes} menit). Silakan masuk kembali.`);
        },
        autoLogoutMinutes * 60 * 1000,
      );
    };

    const handleActivity = () => {
      safeStorageSetItem("mete_wonogiri_last_activity", Date.now().toString());
      resetTimer();
    };

    // Attach listeners
    window.addEventListener("mousemove", handleActivity);
    window.addEventListener("keydown", handleActivity);
    window.addEventListener("click", handleActivity);
    window.addEventListener("scroll", handleActivity);

    // Initial set of timeout
    resetTimer();

    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener("mousemove", handleActivity);
      window.removeEventListener("keydown", handleActivity);
      window.removeEventListener("click", handleActivity);
      window.removeEventListener("scroll", handleActivity);
    };
  }, [currentUser, isSuperadmin, autoLogoutMinutes]);

  // Profile modifications
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setProfileMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (max 5MB = 5 * 1024 * 1024 bytes)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setProfileMsg({
        type: "error",
        text: "Ukuran foto profil baru melebihi batas maksimal 5MB.",
      });
      return;
    }

    setProfileImageFile(file);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setProfileImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);

    if (!currentUser) return;
    if (!profileName.trim() || !profileEmail.trim()) {
      setProfileMsg({
        type: "error",
        text: "Mohon isikan nama lengkap dan alamat e-mail aktif.",
      });
      return;
    }

    try {
      let finalProfileImage = profileImage;
      let finalProfileImageAsli = currentUser?.fotoProfileAsli;
      if (profileImageFile) {
        try {
          setProfileMsg({
            type: "success",
            text: "Menyimpan foto profil ke Cloud Storage...",
          });
          const ext = profileImageFile.name.split('.').pop() || 'jpg';
          const uploadRes = await uploadFileToCloud(
            `Profil_Wajah_${currentUser?.id || 'User'}_${Date.now()}.${ext}`,
            profileImageFile,
          );
          const cloudUrl = uploadRes.directUrl || uploadRes.webViewLink;
          finalProfileImage = cloudUrl;
          finalProfileImageAsli = cloudUrl;
        } catch (uploadErr: any) {
          console.error(
            "Profile picture upload failed, falling back to previous image",
            uploadErr,
          );
          setProfileMsg({
            type: "error",
            text: "Gagal menyimpan foto profil ke Cloud Storage. Menggunakan berkas sebelumnya.",
          });
        }
      }

      const token = safeGetItem(window.localStorage, "mete_wonogiri_session_token");
      const res = await fetch("/api/auth/update-profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          namaLengkap: profileName.trim(),
          email: profileEmail.trim(),
          divisi: profileDivisi || null,
          fotoProfile: finalProfileImage,
          fotoProfileAsli: finalProfileImageAsli,
          nip: profileNip.trim() || undefined,
          nomorPhone: profileNomorPhone.trim() || undefined,
          pangkatGolongan: profilePangkatGolongan.trim() || undefined,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);

        // Sync log to GDrive list
        triggerDriveSync(
          `Profile_Update_${currentUser.username}.jpg`,
          "profile_image",
          120000,
        );

        setProfileMsg({
          type: "success",
          text: "Data profil KPU Anda berhasil diperbarui di sistem.",
        });

        await Promise.all([fetchAllFromApi(), fetchNonCoreCollections()]);
        syncDataFromStorage();
      } else {
        const errObj = await res.json();
        setProfileMsg({
          type: "error",
          text: errObj.error || "Gagal memperbarui profil.",
        });
      }
    } catch (err) {
      setProfileMsg({ type: "error", text: "Gagal menghubungkan ke server." });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);

    if (!currentUser) return;

    if (!newPassword1) {
      setProfileMsg({
        type: "error",
        text: "Sandi baru tidak diperkenankan kosong.",
      });
      return;
    }

    if (newPassword1 !== newPassword2) {
      setProfileMsg({
        type: "error",
        text: "Sandi konfirmasi baru tidak cocok.",
      });
      return;
    }

    try {
      const token = safeGetItem(window.localStorage, "mete_wonogiri_session_token");
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ oldPassword, newPassword: newPassword1 }),
      });

      if (res.ok) {
        setOldPassword("");
        setNewPassword1("");
        setNewPassword2("");
        setProfileMsg({
          type: "success",
          text: "Kata sandi KPU Anda berhasil diperbarui.",
        });

        await Promise.all([fetchAllFromApi(), fetchNonCoreCollections()]);
        syncDataFromStorage();
      } else {
        const errObj = await res.json();
        setProfileMsg({
          type: "error",
          text: errObj.error || "Gagal memperbarui sandi.",
        });
      }
    } catch (err) {
      setProfileMsg({ type: "error", text: "Gagal menghubungkan ke server." });
    }
  };

  // Setup/Activate and Deactivate TOTP Authenticator helpers
  const handleInitializeTotpSetup = () => {
    const sec = generateRandomBase32Secret();
    setQrcodeSecret(sec);
    setTotpVerificationInput("");
    setTotpSetupError("");
    setTotpSetupSuccess("");
  };

  const handleVerifyAndActivateTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpSetupError("");
    setTotpSetupSuccess("");
    if (!currentUser) return;

    try {
      const token = safeGetItem(window.localStorage, "mete_wonogiri_session_token");
      const res = await fetch("/api/auth/toggle-totp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          enabled: true,
          secret: qrcodeSecret,
          verificationCode: totpVerificationInput,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);

        setQrcodeSecret("");
        setTotpVerificationInput("");
        setTotpSetupSuccess(
          "Aplikasi Authenticator (TOTP) berhasil diaktifkan! Akun Anda kini sepenuhnya terlindungi.",
        );
        setProfileMsg({
          type: "success",
          text: "Keamanan Authenticator (TOTP) berhasil diaktifkan pada akun Anda.",
        });

        await Promise.all([fetchAllFromApi(), fetchNonCoreCollections()]);
        syncDataFromStorage();
      } else {
        const errObj = await res.json();
        setTotpSetupError(
          errObj.error || "Kode Verifikasi salah atau sudah kedaluwarsa.",
        );
      }
    } catch (err) {
      setTotpSetupError(
        "Gagal menghubungkan dengan server verifikasi keamanan.",
      );
    }
  };

  const handleDeactivateTotp = async () => {
    if (!currentUser) return;

    try {
      const token = safeGetItem(window.localStorage, "mete_wonogiri_session_token");
      const res = await fetch("/api/auth/toggle-totp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ enabled: false }),
      });

      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);

        setQrcodeSecret("");
        setTotpVerificationInput("");
        setTotpSetupSuccess("");
        setProfileMsg({
          type: "success",
          text: "Keamanan Authenticator (TOTP) dinonaktifkan.",
        });

        await Promise.all([fetchAllFromApi(), fetchNonCoreCollections()]);
        syncDataFromStorage();
      } else {
        const errObj = await res.json();
        setProfileMsg({
          type: "error",
          text: errObj.error || "Gagal menonaktifkan Authenticator.",
        });
      }
    } catch (err) {
      setProfileMsg({ type: "error", text: "Koneksi terganggu." });
    }
  };

  // Review & checklist approvals by Kasubag / Sekretaris
  const handleApproveReport = (report: LaporanHarian) => {
    setReviewRatings((prev) => ({ ...prev, [report.id]: 5 }));
    setReviewNotesMap((prev) => ({ ...prev, [report.id]: "" }));
  };

  const submitReview = async (
    e: React.FormEvent,
    report: LaporanHarian,
    action: "Disetujui" | "Direvisi" = "Disetujui"
  ) => {
    e.preventDefault();
    if (!currentUser && !isSuperadmin) return;

    const rating = reviewRatings[report.id];
    const notes = reviewNotesMap[report.id] || "";

    if (action === "Disetujui" && !rating) {
      showNotification("Silakan berikan rating kinerja terlebih dahulu.", "error");
      return;
    }

    if (action === "Direvisi" && !notes.trim()) {
      showNotification("Catatan revisi wajib diisi untuk mengembalikan laporan.", "error");
      return;
    }

    // Set loading state for this report
    setReviewLoading((prev) => ({ ...prev, [report.id]: true }));

    // Simulate network latency / saving state (1.2 seconds)
    await new Promise((resolve) => setTimeout(resolve, 1200));

    try {
      const currentReports = reports;
      let found = false;

      const updated = currentReports.map((r) => {
        if (r.id === report.id) {
          found = true;
          return {
            ...r,
            status: action,
            rating: action === "Direvisi" ? null : rating,
            catatanKoreksi:
              notes.trim() ||
              (action === "Direvisi"
                ? "Perlu direvisi."
                : "Laporan diterima dan dichecklist pimpinan."),
            verifiedBy: isSuperadmin
              ? "Admin_Korektor"
              : currentUser?.username || "Pimpinan",
            verifiedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            isReadByUser: false,
          };
        }
        return r;
      });

      if (!found) {
        updated.push({
            ...report,
            status: action,
            rating: action === "Direvisi" ? null : rating,
            catatanKoreksi:
              notes.trim() ||
              (action === "Direvisi"
                ? "Perlu direvisi."
                : "Laporan diterima dan dichecklist pimpinan."),
            verifiedBy: isSuperadmin
              ? "Admin_Korektor"
              : currentUser?.username || "Pimpinan",
            verifiedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            isReadByUser: false,
        });
      }

      await saveReports(updated);
      setReports(updated);

      // Sync to drive
      triggerDriveSync(
        `Verified_Summary_Wonogiri_${Date.now()}.json`,
        "data_backup",
        1200,
      );

      showNotification(
        action === "Direvisi"
          ? "Laporan dikembalikan untuk direvisi."
          : "Laporan berhasil diverifikasi.",
        "success"
      );
      syncDataFromStorage();
    } catch (err) {
      showNotification("Terjadi kesalahan saat memverifikasi laporan.", "error");
    } finally {
      setReviewLoading((prev) => ({ ...prev, [report.id]: false }));
    }
  };

    const submitBulkReview = async (e: React.FormEvent, reportsToReview: LaporanHarian[]) => {
    e.preventDefault();
    if (!currentUser && !isSuperadmin) return;
    
    if (!bulkVerifyDate) {
      showNotification("Silakan pilih tanggal untuk verifikasi serentak.", "error");
      return;
    }
    
    const targetReports = reportsToReview.filter(r => r.tanggal === bulkVerifyDate);
    if (targetReports.length === 0) {
      showNotification(`Tidak ada laporan yang menunggu verifikasi pada tanggal ${bulkVerifyDate}.`, "error");
      return;
    }

    if (!bulkVerifyRating) {
      showNotification("Silakan berikan rating kinerja.", "error");
      return;
    }

    setBulkVerifyProgress({
      isOpen: true,
      reports: targetReports,
      currentIndex: 0,
      completed: false,
    });
    
    setIsBulkSubmitting(true);
    
    // Simulate animation
    for (let i = 0; i < targetReports.length; i++) {
      setBulkVerifyProgress(prev => ({ ...prev, currentIndex: i }));
      await new Promise((resolve) => setTimeout(resolve, 800 + Math.random() * 400));
    }
    
    setBulkVerifyProgress(prev => ({ ...prev, completed: true }));
    await new Promise((resolve) => setTimeout(resolve, 600));

    try {
      const currentReports = reports;
      
      const updated = currentReports.map((r) => {
        const isTarget = targetReports.some(tr => tr.id === r.id);
        if (isTarget) {
          return {
            ...r,
            status: "Disetujui" as any,
            rating: bulkVerifyRating,
            catatanKoreksi: bulkVerifyNotes.trim() || "Laporan diterima dan dichecklist pimpinan.",
            verifiedBy: isSuperadmin ? "Admin_Korektor" : currentUser?.username || "Pimpinan",
            verifiedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            isReadByUser: false,
          };
        }
        return r;
      });

      await saveReports(updated);
      setReports(updated);

      triggerDriveSync(
        `Verified_Bulk_Summary_Wonogiri_${Date.now()}.json`,
        "data_backup",
        1200,
      );

      showNotification(`Berhasil memverifikasi ${targetReports.length} laporan secara serentak.`, "success");
      setShowBulkVerify(false);
      setBulkVerifyProgress(prev => ({ ...prev, isOpen: false }));
      syncDataFromStorage();
    } catch (err) {
      showNotification("Terjadi kesalahan saat memproses laporan", "error");
      setBulkVerifyProgress(prev => ({ ...prev, isOpen: false }));
    } finally {
      setIsBulkSubmitting(false);
    }
  };


  const handleDeleteReport = (id: string) => {
    setAppConfirmDialog({
      isOpen: true,
      title: "Hapus Laporan",
      message: "Apakah Anda yakin ingin menghapus laporan ini?",
      onConfirm: async () => {
        const isExempt =
          isSuperadmin ||
          currentUser?.jabatan === "Operator" ||
          (currentUser?.jabatan as any) === "Operator Siber";
        const currentReports = reports;
        const reportToDelete = currentReports.find((r) => r.id === id);

        if (!isExempt && reportToDelete) {
          const nowStr = new Date().toISOString();
          const binItem: RecycleBinItem = {
            id: "bin_report_" + Date.now() + "_" + id,
            originalId: reportToDelete.id,
            type: "report",
            itemTitle: reportToDelete.judul || "Laporan Tanpa Judul",
            itemData: reportToDelete,
            ownerId: currentUser?.id || "",
            ownerName:
              currentUser?.namaLengkap || currentUser?.username || "Unknown",
            deletedAt: nowStr,
          };
          await appendToRecycleBin([binItem]);
        }

        const updated = currentReports.map(r => r.id === id ? { ...r, _deleted: true, updatedAt: new Date().toISOString() } : r);

        await saveReports(updated);
        setReports(updated);
        deleteFromFirestore("reports", id).catch((err) => {
          console.warn(`Failed to delete report ${id} from Firestore:`, err);
        });
        setAppConfirmDialog((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  // Kepegawaian (Personnel Documents) Handlers
  const handleDocFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewDocError("");
    const file = e.target.files?.[0];
    if (!file) return;

    // Support up to 100MB uploading for Google Cloud Storage
    if (file.size > 100 * 1024 * 1024) {
      setNewDocError(
        "Ukuran dokumen kepegawaian maksimal adalah 100MB di Cloud Storage.",
      );
      return;
    }

    setNewDocFileName(file.name);
    setNewDocFileBlob(file);
    // Lightweight mock string to pass validation checks without loading massive base64 in state
    setNewDocFile("selected");
  };

  const handleDownloadMyReportsCSV = () => {
    if (!currentUser) return;
    const myReports = reports
      .filter((r: any) => !r._deleted)
      .filter((r) => r.userId === currentUser.id);
    if (myReports.length === 0) {
      alert("Anda belum memiliki laporan untuk diunduh.");
      return;
    }

    const headers = [
      "ID Laporan",
      "Tanggal",
      "Nama Pegawai",
      "Jabatan",
      "Divisi",
      "Judul",
      "Uraian",
      "Output Target",
      "Status",
      "Rating Kinerja",
      "Catatan Koreksi",
      "Diverifikasi Oleh",
    ];
    const csvRows = [headers.join(",")];

    myReports.forEach((rep) => {
      const row = [
        `"${rep.id}"`,
        `"${new Date(rep.tanggal).toLocaleDateString()}"`,
        `"${rep.authorName.replace(/"/g, '""')}"`,
        `"${rep.authorRole}"`,
        `"${rep.authorDivisi || "Pimpinan/Sekretariat"}"`,
        `"${rep.judul.replace(/"/g, '""')}"`,
        `"${rep.uraian.replace(/[\r\n]+/g, " ").replace(/"/g, '""')}"`,
        `"${rep.output.replace(/"/g, '""')}"`,
        `"${rep.status}"`,
        `"${rep.rating || "Belum di-rating"}"`,
        `"${(rep.catatanKoreksi || "Tidak ada").replace(/"/g, '""')}"`,
        `"${rep.verifiedBy || "Belum diverifikasi"}"`,
      ];
      csvRows.push(row.join(","));
    });

    const csvContent = "\uFEFF" + csvRows.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `Rekap_Laporan_Saya_KPU_Wonogiri_${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadSingleReport = (rep: LaporanHarian) => {
    const divider =
      "==========================================================================";
    const reportText = `
${divider}
   KOMISI PEMILIHAN UMUM KABUPATEN WONOGIRI
   LAPORAN CAPAIAN OUTPUT HARIAN (OFFICIAL)
${divider}

[A] DETAIL INFORMASI PEGAWAI:
--------------------------------------------------------------------------
ID Pegawai     : \`${rep.userId}\`
Nama Pegawai   : ${rep.authorName}
Jabatan        : ${rep.authorRole}
Divisi/Struktur: ${rep.authorDivisi || "Komisioner/Sekretariat"}
Tanggal Lapor  : ${new Date(rep.tanggal).toLocaleDateString("id-ID", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}

[B] CAPAIAN KINERJA HARIAN:
--------------------------------------------------------------------------
Judul Laporan  : ${rep.judul}
Uraian Kegiatan: ${rep.uraian}
Capaian Output : ${rep.output}
${rep.jenisLaporan ? `Bidang Jaga    : ${rep.jenisLaporan}\n` : ""}${rep.catatanPenahbisan ? `Catatan Jaga   : ${rep.catatanPenahbisan}\n` : ""}
[C] STATUS VERIFIKASI & RATING:
--------------------------------------------------------------------------
Status Dokumen : ${rep.status === "Disetujui" ? "DISETUJUI / KINERJA FINAL (Selesai)" : "Draf / Menunggu Verifikasi"}
Bintang Rating : ${rep.rating ? "★".repeat(rep.rating) + " (" + rep.rating + "/5)" : "Belum dinilai / Otomatis"}
Catatan Koreksi: ${rep.catatanKoreksi || "Laporan diterima dan dichecklist pimpinan."}
Diverifikasi   : ${rep.verifiedBy || "Sistem Autorekap / Komisioner"}
Waktu Verif    : ${rep.verifiedAt ? new Date(rep.verifiedAt).toLocaleString("id-ID") : "-"}

[D] TAMPILAN BERKAS PENUNJANG:
--------------------------------------------------------------------------
Berkas Dokumen : ${rep.dokumenName || "Tidak dilampirkan"}
Berkas Foto    : ${rep.fotoName || "Tidak dilampirkan"}
Link Drive Doc : ${rep.dokumenData || "-"}
Link Drive Foto: ${rep.fotoData || "-"}

${divider}
Dicetak Secara Mandiri Melalui Sistem Portal KPU Wonogiri pada ${new Date().toLocaleString("id-ID")}
${divider}
`;

    const blob = new Blob([reportText.trim()], {
      type: "text/plain;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const downloadLink = document.createElement("a");
    downloadLink.setAttribute("href", url);
    downloadLink.setAttribute(
      "download",
      `Laporan_Capaian_KPU_${rep.id}_${rep.authorName.replace(/\s+/g, "_")}.txt`,
    );
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  const handleDownloadIncomingReportsCSV = () => {
    if (incomingReportsToReview.length === 0) {
      alert("Tidak ada laporan divisi untuk diunduh.");
      return;
    }

    const headers = [
      "ID Laporan",
      "Tanggal",
      "Nama Pegawai",
      "Jabatan",
      "Divisi",
      "Judul",
      "Uraian",
      "Output Target",
      "Status",
      "Rating Kinerja",
    ];
    const csvRows = [headers.join(",")];

    incomingReportsToReview.forEach((rep) => {
      const row = [
        `"${rep.id}"`,
        `"${new Date(rep.tanggal).toLocaleDateString()}"`,
        `"${rep.authorName.replace(/"/g, '""')}"`,
        `"${rep.authorRole}"`,
        `"${rep.authorDivisi || "Pimpinan/Sekretariat"}"`,
        `"${rep.judul.replace(/"/g, '""')}"`,
        `"${rep.uraian.replace(/[\r\n]+/g, " ").replace(/"/g, '""')}"`,
        `"${rep.output.replace(/"/g, '""')}"`,
        `"${rep.status}"`,
        `"${rep.rating || "Belum di-rating"}"`,
      ];
      csvRows.push(row.join(","));
    });

    const csvContent = "\uFEFF" + csvRows.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `Rekap_Evaluasi_Laporan_KPU_Wonogiri_${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleStartEditDoc = (doc: DokumenKepegawaian) => {
    setEditingDocId(doc.id);
    setEditingDocName(doc.namaDokumen);
    setEditingDocType(doc.tipeDokumen || "Tanpa Tipe");
  };

  const handleSaveEditDoc = async () => {
    if (!editingDocName.trim()) {
      alert("Nama dokumen tidak boleh kosong.");
      return;
    }
    const current = loadKepegawaianDocs();
    const updated = current.map((d) => {
      if (d.id === editingDocId) {
        return {
          ...d,
          namaDokumen: editingDocName.trim(),
          tipeDokumen: editingDocType,
        };
      }
      return d;
    });
    await saveKepegawaianDocs(updated);
    setKepegawaianDocs(updated);
    setEditingDocId(null);
    showNotification("Dokumen kepegawaian berhasil diperbarui!", "success");
  };

  const handleUploadKepegawaianDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewDocError("");

    if (!newDocFile) {
      setNewDocError("Mohon pilih file berkas dokumen terlebih dahulu.");
      return;
    }

    setIsUploadingKepegawaian(true);
    setKepegawaianUploadProgress(10);

    let finalFileData = "";
    if (newDocFileBlob) {
      let gDriveUploadSuccess = false;
      try {
        const token = await getOrFetchDriveAccessToken();
        if (token) {
          const res = await uploadFileToDriveSubfolder(
            token,
            newDocFileBlob.name,
            newDocFileBlob,
            "Arsip_Kepegawaian",
            (progress) => {
              setKepegawaianUploadProgress(Math.round(progress));
            },
          );
          finalFileData = res.webViewLink; // Viewable link
          gDriveUploadSuccess = true;
        }
      } catch (gDriveErr) {
        console.warn(
          "GDrive kepegawaian upload failed or skipped, transferring to Firebase Storage/Local Fallback:",
          gDriveErr,
        );
      }

      if (!gDriveUploadSuccess) {
        try {
          const res = await uploadFileToCloud(
            newDocFileBlob.name,
            newDocFileBlob,
            (progress) => {
              setKepegawaianUploadProgress(Math.round(progress));
            },
          );
          finalFileData = res.webViewLink || res.directUrl;
        } catch (error: any) {
          console.error("All upload mechanisms failed:", error);
          setNewDocError(
            `Gagal mengunggah dokumen ke penyimpanan cloud: ${error.message || error}`,
          );
          setIsUploadingKepegawaian(false);
          return;
        }
      }
    }

    // Fallback: Jika keterangan file dikosongi, maka keterangan file akan mengikuti nama dokumen yang diunggah (tanpa ekstensi jika memungkinkan)
    let finalDocName = newDocName.trim();
    if (!finalDocName) {
      if (newDocFileBlob) {
        const nameOnly = newDocFileBlob.name.replace(/\.[^/.]+$/, "");
        finalDocName = nameOnly || newDocFileBlob.name;
      } else if (newDocFileName) {
        const nameOnly = newDocFileName.replace(/\.[^/.]+$/, "");
        finalDocName = nameOnly || newDocFileName;
      } else {
        finalDocName = "Dokumen Kepegawaian Tanpa Nama";
      }
    }

    const newDoc: DokumenKepegawaian = {
      id: "doc-" + Math.random().toString(36).substr(2, 9),
      userId: currentUser?.id || "anonymous",
      namaDokumen: finalDocName,
      tipeDokumen: newDocType,
      tanggalUnggah: new Date().toISOString(),
      fileSize: newDocFileBlob ? newDocFileBlob.size : 250000,
      fileName: newDocFileName || "dokumen_kepegawaian.pdf",
      fileData: finalFileData,
    };

    const currentDocs = loadKepegawaianDocs();
    const updated = [newDoc, ...currentDocs];
    saveKepegawaianDocs(updated);
    setKepegawaianDocs(updated);

    // Sync to Google Drive simulation log
    triggerDriveSync(newDoc.fileName, "document", newDoc.fileSize);

    // Clear Form
    setNewDocName("");
    setNewDocFile("");
    setNewDocFileBlob(null);
    setNewDocFileName("");
    setNewDocError("");
    setIsUploadingKepegawaian(false);
    setKepegawaianUploadProgress(0);

    // Show success notification to ensure document is fully uploaded and confirmed
    showNotification(
      "Dokumen kepegawaian berhasil diunggah ke arsip cloud!",
      "success",
    );
  };

  const handleDeleteKepegawaianDoc = (id: string) => {
    setAppConfirmDialog({
      isOpen: true,
      title: "Hapus Dokumen Arsip",
      message:
        "Apakah Anda yakin ingin menghapus berkas dokumen kepegawaian ini secara permanen dari arsip cloud?",
      onConfirm: async () => {
        const isExempt =
          isSuperadmin ||
          currentUser?.jabatan === "Operator" ||
          (currentUser?.jabatan as any) === "Operator Siber";
        const current = loadKepegawaianDocs();
        const docToDelete = current.find((d) => d.id === id);

        if (!isExempt && docToDelete) {
          const nowStr = new Date().toISOString();
          const binItem: RecycleBinItem = {
            id: "bin_kepegawaian_" + Date.now() + "_" + id,
            originalId: docToDelete.id,
            type: "kepegawaian_doc",
            itemTitle: docToDelete.namaDokumen || "Dokumen Kepegawaian",
            itemData: docToDelete,
            ownerId: currentUser?.id || "",
            ownerName:
              currentUser?.namaLengkap || currentUser?.username || "Unknown",
            deletedAt: nowStr,
          };
          await appendToRecycleBin([binItem]);
        }

        const updated = current.filter((d) => d.id !== id);
        saveKepegawaianDocs(updated);
        setKepegawaianDocs(updated);
        deleteFromFirestore("kepegawaian", id).catch((err) => {
          console.warn(`Failed to delete document ${id} from Firestore:`, err);
        });
        setAppConfirmDialog((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  // Live Chat Handlers
  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChatMessage.trim() && !selectedAttachment) return;

    const senderName = isSuperadmin
      ? "Administrator KPU"
      : currentUser?.namaLengkap || "Pegawai KPU";
    const senderRole = isSuperadmin
      ? "Administrator"
      : currentUser?.jabatan || "Staf";
    const senderAvatar = isSuperadmin
      ? getAvatarSvg("S", "#0f172a")
      : resolveProfileImage(
          currentUser?.fotoProfile || currentUser?.fotoProfileAsli,
          senderName,
        );

    const isPendukung = currentUser?.jabatan === "Pegawai Pendukung";
    const isGroupChat =
      activeChatRecipientId === "group" || !activeChatRecipientId;

    const newMsg: ChatMessage = {
      id: "msg-" + Math.random().toString(36).substr(2, 9),
      userId: isSuperadmin ? "superadmin" : currentUser?.id || "unknown",
      recipientId: activeChatRecipientId,
      userName: senderName,
      userRole: senderRole,
      userAvatar: senderAvatar,
      message: newChatMessage.trim(),
      tanggal: new Date().toISOString(),
      status: "sending",
      ...(selectedAttachment ? { fileAttachment: selectedAttachment } : {}),
      ...(isPendukung && isGroupChat
        ? { isForPegawaiPendukungOnly: true }
        : {}),
    };

    const chats = loadChatMessages();
    const updated = [...chats, newMsg];

    // Optimistic UI Update
    setChatMessages(updated);
    setNewChatMessage("");
    setSelectedAttachment(null);

    try {
      // Async stream to BigQuery if it's a text message (no attachment)
      if (!selectedAttachment && newMsg.message) {
        fetch("/api/chat/stream-bq", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messageObj: newMsg }),
        }).catch((err) => console.error("BigQuery stream failed:", err));
      }

      // Write directly to Firestore "messages" collection
      const msgData = {
        ...newMsg,
        status: "delivered" as const,
        createdAt: new Date().toISOString(),
      };
      await setDoc(doc(db, "messages", newMsg.id), msgData);

      const deliveredChats = updated.map((m) =>
        m.id === newMsg.id ? { ...m, status: "delivered" as const, createdAt: msgData.createdAt } : m,
      );
      await saveChatMessages(deliveredChats);
    } catch (error) {
      console.error("Failed to send chat message to Firestore:", error);
      alert(
        "Gagal mengirim pesan (mungkin file terlalu besar atau kendala jaringan). Silakan coba lagi.",
      );
      // Update status to failed
      const failedChats = updated.map((m) =>
        m.id === newMsg.id ? { ...m, status: "failed" as const } : m,
      );
      saveChatMessages(failedChats);
      setChatMessages(failedChats);
    }
  };

  const handleDeleteChatMessage = (id: string) => {
    const chats = loadChatMessages();
    const deletedMsg = chats.find((m) => m.id === id);
    if (deletedMsg) {
      const deletedChats = loadDeletedChatMessages();
      const newDeletedMsg = {
        ...deletedMsg,
        _deletedAt: new Date().toISOString(),
      };
      const newDeleted = [...deletedChats, newDeletedMsg];
      saveDeletedChatMessages(newDeleted);
      setDeletedChatMessages(newDeleted);
    }

    // Set deleted flag in Firestore "messages" collection
    setDoc(doc(db, "messages", id), { _deleted: true }, { merge: true })
      .catch((err) => console.error("Failed to delete message in Firestore:", err));

    const updated = chats.map((m) => {
      if (m.id === id) {
        return { ...m, _deleted: true };
      }
      return m;
    });
    saveChatMessages(updated);
    // Only set non-deleted messages to state for immediate UI feedback
    setChatMessages(updated.filter((m) => !m._deleted));
  };

  const handleAttachmentSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    let fType: "photo" | "video" | "file" = "file";
    if (file.type.startsWith("image/")) {
      fType = "photo";
    } else if (file.type.startsWith("video/")) {
      fType = "video";
    }

    const maxLimit = 100 * 1024 * 1024; // 100MB limit as requested

    if (file.size > maxLimit) {
      alert(`Batas maksimal ukuran file adalah 100MB.`);
      e.target.value = "";
      return;
    }

    setIsUploadingAttachment(true);
    setUploadProgress(10);
    try {
      let attachmentUrl = "";
      let gDriveUploadSuccess = false;

      try {
        const token = await getOrFetchDriveAccessToken();
        if (token) {
          const res = await uploadFileToDriveSubfolder(
            token,
            file.name,
            file,
            "Lampiran_Chat",
            (progress) => {
              setUploadProgress(Math.round(progress));
            },
          );
          attachmentUrl = res.webViewLink; // Viewable and downloadable Google Drive URL
          gDriveUploadSuccess = true;
        }
      } catch (gDriveErr) {
        console.warn(
          "GDrive chat attachment upload failed or skipped, transferring to Firebase Storage/Local Fallback:",
          gDriveErr,
        );
      }

      if (!gDriveUploadSuccess) {
        const res = await uploadFileToCloud(file.name, file, (progress) => {
          setUploadProgress(Math.round(progress));
        });
        attachmentUrl = res.webViewLink || res.directUrl;
      }

      setSelectedAttachment({
        name: file.name,
        type: fType,
        url: attachmentUrl,
        size: file.size,
      });
    } catch (error: any) {
      console.error("All upload mechanisms failed for attachment:", error);
      alert(
        `Gagal mengunggah berkas ke penyimpanan cloud: ${error.message || error}`,
      );
    } finally {
      setIsUploadingAttachment(false);
      setUploadProgress(0);
    }
    e.target.value = "";
  };

  const handleSendPopupChatMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newPopupChatMessage.trim()) return;

    const senderName = isSuperadmin
      ? "Administrator KPU"
      : currentUser?.namaLengkap || "Pegawai KPU";
    const senderRole = isSuperadmin
      ? "Administrator"
      : currentUser?.jabatan || "Staf";
    const senderAvatar = isSuperadmin
      ? getAvatarSvg("S", "#0f172a")
      : resolveProfileImage(
          currentUser?.fotoProfile || currentUser?.fotoProfileAsli,
          senderName,
        );

    const isPendukung = currentUser?.jabatan === "Pegawai Pendukung";
    const isGroupChat =
      popupActiveRecipientId === "group" || !popupActiveRecipientId;

    const newMsg: ChatMessage = {
      id: "msg-" + Math.random().toString(36).substr(2, 9),
      userId: isSuperadmin ? "superadmin" : currentUser?.id || "unknown",
      recipientId: popupActiveRecipientId,
      userName: senderName,
      userRole: senderRole,
      userAvatar: senderAvatar,
      message: newPopupChatMessage.trim(),
      tanggal: new Date().toISOString(),
      status: "sending",
      ...(isPendukung && isGroupChat
        ? { isForPegawaiPendukungOnly: true }
        : {}),
    };

    const chats = loadChatMessages();
    const updated = [...chats, newMsg];

    // Optimistic UI Update
    setChatMessages(updated);
    setNewPopupChatMessage("");

    try {
      // Async stream to BigQuery (popup chat is always text)
      if (newMsg.message) {
        fetch("/api/chat/stream-bq", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messageObj: newMsg }),
        }).catch((err) => console.error("BigQuery stream failed:", err));
      }

      // Write directly to Firestore "messages" collection
      const msgData = {
        ...newMsg,
        status: "delivered" as const,
        createdAt: new Date().toISOString(),
      };
      await setDoc(doc(db, "messages", newMsg.id), msgData);

      const deliveredChats = updated.map((m) =>
        m.id === newMsg.id ? { ...m, status: "delivered" as const, createdAt: msgData.createdAt } : m,
      );
      await saveChatMessages(deliveredChats);
    } catch (error) {
      console.error("Failed to send popup chat message to Firestore:", error);
      alert("Gagal mengirim pesan (mungkin kendala jaringan). Silakan coba lagi.");
      const failedChats = updated.map((m) =>
        m.id === newMsg.id ? { ...m, status: "failed" as const } : m,
      );
      saveChatMessages(failedChats);
      setChatMessages(failedChats);
    }
  };

  const handleClearAllChatMessages = () => {
    const threadName =
      activeChatRecipientId === "group"
        ? "Grup Koordinasi Utama"
        : "percakapan pribadi ini";
    setAppConfirmDialog({
      isOpen: true,
      title: "Bersihkan Riwayat Obrolan",
      message: `Apakah Anda yakin ingin menghapus seluruh riwayat pesan di ${threadName}?`,
      confirmText: "Ya, Hapus Semua",
      onConfirm: () => {
        const chats = loadChatMessages();
        let updated: ChatMessage[] = [];
        let toBeDeleted: ChatMessage[] = [];

        if (activeChatRecipientId === "group") {
          updated = chats.map((m) => {
            if (!m.recipientId || m.recipientId === "group") {
              return { ...m, _deleted: true };
            }
            return m;
          });
          toBeDeleted = chats.filter(
            (m) => !m.recipientId || m.recipientId === "group",
          );
        } else {
          const myId = isSuperadmin
            ? "superadmin"
            : currentUser?.id || "unknown";
          updated = chats.map((m) => {
            const isBetween =
              (m.userId === myId && m.recipientId === activeChatRecipientId) ||
              (m.userId === activeChatRecipientId && m.recipientId === myId);
            if (isBetween) {
              return { ...m, _deleted: true };
            }
            return m;
          });
          toBeDeleted = chats.filter((m) => {
            const isBetween =
              (m.userId === myId && m.recipientId === activeChatRecipientId) ||
              (m.userId === activeChatRecipientId && m.recipientId === myId);
            return isBetween;
          });
        }
        if (toBeDeleted.length > 0) {
          const deletedChats = loadDeletedChatMessages();
          const nowStr = new Date().toISOString();
          const toBeDeletedWithDate = toBeDeleted.map((msg) => ({
            ...msg,
            _deletedAt: nowStr,
          }));
          saveDeletedChatMessages([...deletedChats, ...toBeDeletedWithDate]);
        }
        saveChatMessages(updated);
        setChatMessages(updated.filter((m) => !m._deleted));
        setAppConfirmDialog((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const DIVISIONS = [
    "Teknis Penyelenggaraan Pemilu, Partisipasi & Hubmas",
    "Perencanaan, Data dan Informasi",
    "Hukum dan SDM",
    "Keuangan, Umum, dan Logistik",
  ];

  // Compiled employee star rankings for gamified achievements!
  const activeUsers = users.filter((u: any) => !u._deleted);

  const getWibHourMinute = (isoString?: string): { hour: number; minute: number } | null => {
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
  };

  const userStarStats = (() => {
    let isPendukung =
      currentUser?.jabatan === "Pegawai Pendukung" ||
      (currentUser?.jabatan === "Operator" &&
        currentUser?.operatorScope === "Pegawai Pendukung");
    if (isSuperadmin) {
      isPendukung = superDashboardView === "pendukung";
    }
    return activeUsers
      .filter((u) => {
        if (
          u.jabatan === "Operator" ||
          u.username === "Superadmin" ||
          u.jabatan === "Sekretaris" ||
          u.jabatan === "Kepala Subbagian"
        )
          return false;
        if (isPendukung) {
          return u.jabatan === "Pegawai Pendukung";
        } else {
          return u.jabatan !== "Pegawai Pendukung";
        }
      })
      .map((u) => {
        const userReports = reports
          .filter((r: any) => !r._deleted)
          .filter((r) => r.userId === u.id)
          .filter((r) => kinerjaMonth === "all" || r.tanggal.startsWith(kinerjaMonth));
        const approvedWithRating = userReports.filter(
          (r) => r.status === "Disetujui" && r.rating,
        );
        const reportStars = approvedWithRating.reduce(
          (sum, r) => sum + (r.rating || 0),
          0,
        );
        const reportCount = userReports.length;
        const approvedCount = approvedWithRating.length;
        const avgRating =
          approvedCount > 0 ? (reportStars / approvedCount).toFixed(1) : "0.0";

        let presensiStars = 0;
        if (u.jabatan === "Pegawai Pendukung") {
          const userPresRecords = presensiRecords.filter(
            (pr) => pr.userId === u.id && !pr._deleted
          );
          userPresRecords.forEach((rec) => {
            if (rec.checkInTime) {
              const inTime = getWibHourMinute(rec.checkInTime);
              if (inTime && (inTime.hour < 8 || (inTime.hour === 8 && inTime.minute === 0))) {
                presensiStars += 1;
              }
            }
            if (rec.checkOutTime) {
              const outTime = getWibHourMinute(rec.checkOutTime);
              if (outTime) {
                const day = new Date(rec.date + "T12:00:00+07:00").getDay();
                const isFriday = day === 5;
                const isMondayToThursday = day >= 1 && day <= 4;
                const outVal = outTime.hour * 100 + outTime.minute;
                if (isFriday) {
                  if (outVal > 1631) {
                    presensiStars += 1;
                  }
                } else if (isMondayToThursday) {
                  if (outVal > 1601) {
                    presensiStars += 1;
                  }
                }
              }
            }
            if (rec.checkInTime && rec.checkOutTime) {
              presensiStars += 1;
            }
          });
        }

        const totalStars = reportStars + presensiStars;

        return {
          ...u,
          reportStars,
          presensiStars,
          totalStars,
          approvedCount,
          avgRating,
          reportCount,
        };
      })
      .sort((a, b) => b.totalStars - a.totalStars);
  })();

  const pegawaiPendukungStarStats = (() => {
    return activeUsers
      .filter((u) => u.jabatan === "Pegawai Pendukung")
      .map((u) => {
        const userReports = reports
          .filter((r: any) => !r._deleted)
          .filter((r) => r.userId === u.id);
        const approvedWithRating = userReports.filter(
          (r) => r.status === "Disetujui" && r.rating,
        );
        const reportStars = approvedWithRating.reduce(
          (sum, r) => sum + (r.rating || 0),
          0,
        );
        const reportCount = userReports.length;
        const approvedCount = approvedWithRating.length;
        const avgRating =
          approvedCount > 0 ? (reportStars / approvedCount).toFixed(1) : "0.0";

        let presensiStars = 0;
        const userPresRecords = presensiRecords.filter(
          (pr) => pr.userId === u.id && !pr._deleted
        );
        userPresRecords.forEach((rec) => {
          if (rec.checkInTime) {
            const inTime = getWibHourMinute(rec.checkInTime);
            if (inTime && (inTime.hour < 8 || (inTime.hour === 8 && inTime.minute === 0))) {
              presensiStars += 1;
            }
          }
          if (rec.checkOutTime) {
            const outTime = getWibHourMinute(rec.checkOutTime);
            if (outTime) {
              const day = new Date(rec.date + "T12:00:00+07:00").getDay();
              const isFriday = day === 5;
              const isMondayToThursday = day >= 1 && day <= 4;
              const outVal = outTime.hour * 100 + outTime.minute;
              if (isFriday) {
                if (outVal > 1631) {
                  presensiStars += 1;
                }
              } else if (isMondayToThursday) {
                if (outVal > 1601) {
                  presensiStars += 1;
                }
              }
            }
          }
          if (rec.checkInTime && rec.checkOutTime) {
            presensiStars += 1;
          }
        });

        const totalStars = reportStars + presensiStars;

        return {
          ...u,
          reportStars,
          presensiStars,
          totalStars,
          approvedCount,
          avgRating,
          reportCount,
        };
      })
      .sort((a, b) => b.totalStars - a.totalStars);
  })();

  // Filters and dashboards data metrics
  const activeUserReports = reports
    .filter((r: any) => !r._deleted)
    .filter((r) => r.userId === (currentUser?.id || ""));
    
  const unreadUserReportsCount = activeUserReports.filter(
    (r) => (r.status === "Disetujui" || r.status === "Direvisi") && r.isReadByUser !== true
  ).length;
  const pendingReportsCount = reports
    .filter(
      (r: any) =>
        !r._deleted && activeUsers.some((u: any) => u.id === r.userId),
    )
    .filter((r) => r.status === "Pending").length;
  const approvedReportsUser = activeUserReports.filter(
    (r) => r.status === "Disetujui",
  );
  const averageUserRating =
    approvedReportsUser.length > 0
      ? (
          approvedReportsUser.reduce((acc, r) => acc + (r.rating || 0), 0) /
          approvedReportsUser.length
        ).toFixed(1)
      : "0.0";

  // Dashboard view toggle state
  const isDashboardViewPendukung = isSuperadmin
    ? superDashboardView === "pendukung"
    : currentUser?.jabatan === "Pegawai Pendukung" ||
      (currentUser?.jabatan === "Operator" &&
        currentUser?.operatorScope === "Pegawai Pendukung");

  const isForCurrentDashboardView = (
    targetRole?: "pegawai" | "pendukung",
    authorId?: string,
  ) => {
    if (targetRole) {
      return isDashboardViewPendukung
        ? targetRole === "pendukung"
        : targetRole === "pegawai";
    }
    const authorUser = activeUsers.find((u: any) => u.id === authorId);
    const isAuthorPendukung = authorUser?.jabatan === "Pegawai Pendukung";
    return isDashboardViewPendukung ? isAuthorPendukung : !isAuthorPendukung;
  };

  // Dashboard reports filtered to isolate Pegawai Pendukung
  const dashboardReports = (() => {
    return reports
      .filter(
        (r: any) =>
          !r._deleted &&
          activeUsers.some((u: any) => u.id === r.userId) &&
          (r.status !== "Draft" || r.userId === currentUser?.id),
      )
      .filter((r) => {
        const authorUser = activeUsers.find((u: any) => u.id === r.userId);

        if (!authorUser) return false;

        const isAuthorPendukung =
          authorUser.jabatan === "Pegawai Pendukung" ||
          r.authorRole === "Pegawai Pendukung";
        if (isDashboardViewPendukung) {
          return isAuthorPendukung;
        } else {
          return !isAuthorPendukung;
        }
      })
      .sort((a, b) => {
        const timeA = a.verifiedAt ? new Date(a.verifiedAt).getTime() : new Date(a.tanggal).getTime();
        const timeB = b.verifiedAt ? new Date(b.verifiedAt).getTime() : new Date(b.tanggal).getTime();
        return timeB - timeA;
      });
  })();

  const incomingReportsToReview = reports
    .filter(
      (r: any) =>
        !r._deleted && activeUsers.some((u: any) => u.id === r.userId),
    )
    .filter((r) => {
      if (!currentUser) return false;
      if (r.status !== "Pending" || r.userId === currentUser.id) return false;

      if (currentUser.jabatan === "Kepala Subbagian") {
        if (
          r.authorRole === "Staf Pelaksana" &&
          r.authorDivisi === currentUser.divisi
        )
          return true;
        if (
          r.authorRole === "Jagat saksana" &&
          currentUser.divisi === "Keuangan, Umum, dan Logistik"
        )
          return true;
      }

      if (currentUser.jabatan === "Sekretaris") {
        // Sekretaris mencakup seluruh divisi: can review Kasubbag, and anyone else if needed.
        return true;
      }

      return false;
    });

  const verifiedReportsByCurrentUser = reports
    .filter(
      (r: any) =>
        !r._deleted && activeUsers.some((u: any) => u.id === r.userId),
    )
    .filter((r) => {
      if (!currentUser) return false;
      if (r.status !== "Disetujui" || r.userId === currentUser.id) return false;
      if (r.verifiedBy !== currentUser.username) return false;

      if (currentUser.jabatan === "Kepala Subbagian") {
        if (currentUser.divisi === "Hukum dan SDM" && r.authorRole === "Pegawai Pendukung") {
          return false;
        }
        return true;
      }
      return false;
    });

  const verifiedPendukungReportsByCurrentUser = reports
    .filter(
      (r: any) =>
        !r._deleted && activeUsers.some((u: any) => u.id === r.userId),
    )
    .filter((r) => {
      if (!currentUser) return false;
      if (r.status !== "Disetujui" || r.userId === currentUser.id) return false;
      if (r.verifiedBy !== currentUser.username) return false;

      if (currentUser.jabatan === "Kepala Subbagian" && currentUser.divisi === "Hukum dan SDM" && r.authorRole === "Pegawai Pendukung") {
        return true;
      }
      return false;
    });

  const verifiedPendukungReports = useMemo(() => {
    return reports
      .filter((r) => r.authorRole === "Pegawai Pendukung" && r.status === "Disetujui" && r.rating && !r._deleted)
      .sort((a, b) => new Date(b.verifiedAt || b.tanggal).getTime() - new Date(a.verifiedAt || a.tanggal).getTime());
  }, [reports]);

  const finalizedRecapReportIds = useMemo(() => {
    const ids = new Set<string>();
    reports.forEach((rec: any) => {
      if (
        rec.isRekap &&
        (rec.status === "Pending" || rec.status === "Disetujui") &&
        !rec._deleted &&
        rec.rekapData
      ) {
        rec.rekapData.forEach((row: any) => {
          if (row.originalReportId) {
            ids.add(row.originalReportId);
          }
        });
      }
    });
    return ids;
  }, [reports]);

  const incomingPendukungReportsToReview = reports
    .filter(
      (r: any) =>
        !r._deleted && activeUsers.some((u: any) => u.id === r.userId),
    )
    .filter((r) => {
      if (!currentUser) return false;
      if (r.status !== "Pending" || r.userId === currentUser.id) return false;
      if (
        currentUser.jabatan === "Kepala Subbagian" &&
        currentUser.divisi === "Hukum dan SDM"
      ) {
        return r.authorRole === "Pegawai Pendukung";
      }
      return false;
    });

  // Effect to auto-open popup on new unread message
  useEffect(() => {
    if (!currentUser || isSuperadmin) return;

    const myId = currentUser.id;
    const isApplicableUser =
      currentUser.jabatan !== "Operator" &&
      (currentUser.jabatan as any) !== "Operator Siber" &&
      (currentUser.jabatan as any) !== "Admin";

    if (
      isApplicableUser &&
      activeTab !== "live_chat" &&
      !isChatFullscreen &&
      !isMobile
    ) {
      const currentUnreadCount = chatMessages.filter((msg: any) => {
        if (msg._deleted) return false;
        if (msg.userId === myId) return false;

        const isGroup = msg.recipientId === "group" || !msg.recipientId;
        const isDirect = msg.recipientId === myId;
        if (!isGroup && !isDirect) return false;

        if (isGroup) {
          if (currentUser.jabatan === "Pegawai Pendukung") {
            if (!msg.isForPegawaiPendukungOnly) return false;
          } else {
            if (msg.isForPegawaiPendukungOnly) return false;
          }
        }

        return !msg.readBy?.includes(myId);
      }).length;

      if (currentUnreadCount > lastUnreadCount) {
        if (!isChatInitialLoadRef.current) {
          // setIsChatPopupOpen(true); // Popup disabled
        }
      }
      isChatInitialLoadRef.current = false;
      setLastUnreadCount(currentUnreadCount);
    }
  }, [
    chatMessages,
    currentUser,
    isSuperadmin,
    activeTab,
    isChatFullscreen,
    lastUnreadCount,
    isMobile,
  ]);

  const todayDateStr = getWibDateStr();
  const isBlockedRoleAndNoCheckIn = currentUser &&
    !isPresensiDisabledToday() &&
    (currentUser.jabatan === "Staf Pelaksana" || currentUser.jabatan === "Pegawai Pendukung" || currentUser.jabatan === "Pegawai") &&
    !isSuperadmin &&
    !presensiRecords.some(r => r.userId === currentUser.id && r.date === todayDateStr && r.checkInTime && !r._deleted);

  const isBlockedRoleAndCheckedOut = currentUser &&
    !isSuperadmin &&
    (currentUser.jabatan === "Staf Pelaksana" || currentUser.jabatan === "Pegawai Pendukung" || currentUser.jabatan === "Pegawai") &&
    presensiRecords.some(r => r.userId === currentUser.id && r.date === todayDateStr && r.checkOutTime && !r._deleted);


  const renderShowPresensi = showPresensiLanding;
  const renderPresensiType = isBlockedRoleAndNoCheckIn && showPresensiLanding ? "Datang" : presensiTypeActive;

  return (
    <NotificationContext.Provider value={showNotification}>
      {isPowerSavingMode && currentUser && !isSuperadmin ? (
        <div className="fixed inset-0 z-[999999] bg-slate-900/90 backdrop-blur-xl flex flex-col justify-center items-center font-sans p-4">
          <div className="bg-slate-800 rounded-3xl shadow-2xl p-8 max-w-md w-full text-center border border-slate-700 animate-in fade-in zoom-in duration-300">
            <div className="w-20 h-20 bg-indigo-500/20 text-indigo-400 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner ring-1 ring-indigo-500/50">
              <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
            </div>
            <h3 className="text-2xl font-bold text-white mb-3 tracking-tight">Mode Hemat Daya</h3>
            <p className="text-sm text-slate-300 mb-8 leading-relaxed">
              Aplikasi sedang dalam mode hemat daya. Akses akan dibuka kembali pada waktu presensi datang (<span className="font-bold text-indigo-400">{presensiConfig?.checkInStart || "03:00"} WIB</span>).
            </p>
            <button
              onClick={() => {
                handleLogout();
              }}
              className="w-full bg-slate-900 hover:bg-slate-950 text-white font-bold py-3.5 px-6 rounded-xl text-sm transition-all shadow-md hover:shadow-lg hover:-translate-y-0.5 border border-slate-700 cursor-pointer"
            >
              Kembali ke Login
            </button>
          </div>
        </div>
      ) : null}

      {sessionExpiredMessage ? (
        <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-md flex flex-col justify-center items-center font-sans p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[24px] shadow-2xl p-8 max-w-sm w-full text-center border border-slate-100 animate-in fade-in zoom-in-95 duration-300">
            <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2 font-display">Sesi Berakhir</h3>
            <p className="text-xs text-slate-500 mb-8 leading-relaxed font-sans">
              Sesi Anda telah berakhir karena tidak ada aktivitas. Klik tombol di bawah untuk masuk kembali secara otomatis ke beranda aplikasi tanpa perlu mengisi kata sandi lagi.
            </p>
            <button
              onClick={() => {
                setIsRestoringSession(true);
                setTimeout(() => {
                  setIsRestoringSession(false);
                  setSessionExpiredMessage(null);
                  safeStorageSetItem("mete_wonogiri_last_activity", Date.now().toString());
                  setActiveTab("dashboard");
                  showNotification("Sesi Anda berhasil dipulihkan secara otomatis!", "success");
                }, 1200);
              }}
              disabled={isRestoringSession}
              className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-extrabold py-3.5 px-6 rounded-xl text-xs transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/10 active:scale-95 duration-150 cursor-pointer"
            >
              {isRestoringSession ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>MENGHUBUNGKAN KEMBALI...</span>
                </>
              ) : (
                "LOGIN KEMBALI OTOMATIS"
              )}
            </button>
          </div>
        </div>
      ) : null}

      {isAuthChecking ? (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center font-sans">
          <div className="flex flex-col items-center space-y-4">
            <div className="relative flex items-center justify-center animate-pulse">
              <div className="w-16 h-16 border-4 border-orange-500/20 border-t-orange-500 rounded-full animate-spin"></div>
              <div className="absolute w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm">
                <span className="text-[10px] font-bold text-orange-500 font-mono">KPU</span>
              </div>
            </div>
            <div className="text-center">
              <h3 className="text-sm font-bold text-slate-800">Memuat Sesi...</h3>
              <p className="text-[10px] text-slate-400 font-mono mt-1 uppercase tracking-wider">Menghubungkan ke Server Aman</p>
            </div>
          </div>
        </div>
      ) : isMaintenanceCurrentlyActive() &&
      (currentUser || isSuperadmin) &&
      !isUserAllowedDuringMaintenance(currentUser, isSuperadmin) &&
      !maintenanceBypass ? (
        <MaintenancePage
          endTime={activeMaintenanceConfig?.endTime || maintenanceMode.endTime}
          startTime={activeMaintenanceConfig?.startTime || maintenanceMode.startTime}
          type={activeMaintenanceConfig?.type || maintenanceMode.type}
          onLogout={handleLogout}
          onBypass={() => {
            safeStorageSetItem("mete_wonogiri_maintenance_bypass", "true");
            setMaintenanceBypass(true);
            showNotification(
              "Akses dilewati sementara. Silakan login sebagai administrator.",
              "success",
            );
          }}
        />
      ) : (
        <div
          id="mete-application-root"
          className={`${(currentUser || isSuperadmin) ? "h-screen overflow-hidden" : "min-h-screen pb-12"} bg-slate-50 flex flex-col font-sans select-none`}
        >
          {globalNotification?.enabled && (currentUser || isSuperadmin) && (
            <div
              className={`w-full z-[8888] p-3 text-center flex items-center justify-center gap-2 border-b shadow-sm ${
                globalNotification.type === "info"
                  ? "bg-blue-600 text-white border-blue-700"
                  : globalNotification.type === "warning"
                    ? "bg-amber-500 text-amber-950 border-amber-600"
                    : globalNotification.type === "orange"
                      ? "bg-orange-600 text-white border-orange-700"
                      : "bg-emerald-600 text-white border-emerald-700"
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="text-xs sm:text-sm font-bold tracking-wide">
                {globalNotification.message}
              </span>
            </div>
          )}
          {appNotification && (
            <div className="fixed top-4 right-4 z-[9999] bg-white p-4 rounded-xl shadow-2xl flex items-center gap-3 animate-in fade-in zoom-in duration-300 border border-slate-100">
              <div
                className={`p-2 rounded-full ${appNotification.type === "success" ? "bg-emerald-100" : "bg-rose-100"}`}
              >
                <CheckCircle
                  className={`w-4 h-4 ${appNotification.type === "success" ? "text-emerald-700" : "text-rose-700"}`}
                />
              </div>
              <p className="font-bold text-slate-800 font-sans text-xs">
                {appNotification.message}
              </p>
            </div>
          )}
          {/* 1. NOT LOGGED IN PAGES */}
          {!currentUser && !isSuperadmin ? (
            <div className="flex-1 flex flex-col justify-center items-center px-4 py-16">
              {showingRegistration ? (
                /* REGISTRATION PAGE VIEW */
                <RegistrationPage
                  onSuccess={(user) => {
                    setShowingRegistration(false);
                    setUsernameInput(user);
                  }}
                  onCancel={() => setShowingRegistration(false)}
                />
              ) : (
                /* LOGIN VIEW */
                <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-slate-100 p-6 md:p-8 space-y-5 animate-in fade-in-50 zoom-in-95 duration-200">
                  {/* Logo */}
                  <div className="flex flex-col items-center text-center">
                    <motion.div
                      animate={{ scale: [1, 1.05, 1], rotate: [0, 2, -2, 0] }}
                      transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                      className="w-24 h-24 mx-auto flex items-center justify-center cursor-pointer transition-all duration-300 drop-shadow-sm [&>img]:w-full [&>img]:h-full [&>img]:object-contain"
                      dangerouslySetInnerHTML={{
                        __html: (customLogoHtml ? customLogoHtml.replace(/style="[^"]*"/, 'style="width: 100%; height: 100%; object-fit: contain;"') : null) || `<svg class="w-16 h-16 text-orange-500" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="50" cy="50" r="46" stroke="currentColor" stroke-width="3" stroke-dasharray="4 2" class="text-orange-500/80" />
  <circle cx="50" cy="50" r="40" stroke="currentColor" stroke-width="1.5" class="text-orange-600/60" />
  <path d="M50 18 L76 34 L76 66 L50 82 L24 66 L24 34 Z" fill="url(#grad)" stroke="currentColor" stroke-width="2.5" class="text-orange-600" />
  <path d="M50 25 L68 38 L68 62 L50 75 L32 62 L32 38 Z" fill="currentColor" class="text-orange-500/10" stroke="currentColor" stroke-width="1" />
  <circle cx="50" cy="50" r="10" fill="currentColor" class="text-orange-500" />
  <path d="M44 50 L48 54 L56 46" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
  <defs>
    <linearGradient id="grad" x1="50" y1="18" x2="50" y2="82" gradientUnits="userSpaceOnUse">
      <stop stop-color="#ea580c" />
      <stop offset="1" stop-color="#f97316" />
    </linearGradient>
  </defs>
</svg>`,
                      }}
                    />
                    <h1 className="font-display font-extrabold text-2xl text-slate-900 mt-3.5 tracking-tight leading-none">
                      Mete Wonogiri
                    </h1>
                    <p className="text-[10px] text-slate-500 font-mono mt-1 tracking-wider uppercase font-semibold">
                      Komisi Pemilihan Umum Kabupaten Wonogiri
                    </p>
                    <div className="w-20 h-1 bg-orange-500 rounded-full mt-3"></div>
                  </div>

                  {isMaintenanceCurrentlyActive() && (
                    <div className="bg-amber-500/10 border border-amber-500/20 text-amber-900 p-3.5 rounded-xl text-center space-y-1 animate-pulse">
                      <p className="text-[10px] font-bold font-mono tracking-wider uppercase text-amber-700 flex items-center justify-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping"></span>
                        Pemeliharaan Sistem Aktif
                      </p>
                      <p className="text-[10px] font-medium leading-relaxed text-amber-800">
                        Akses umum dialihkan sementara. Hanya pengelola sistem
                        dan operator yang diizinkan masuk.
                      </p>
                    </div>
                  )}

                  <p className="text-xs text-slate-600 text-center font-sans">
                    Aplikasi perekaman laporan harian capaian hasil kerja
                    (Daily Output Log) Pegawai KPU Wonogiri 2026.
                  </p>

                  {authError && (
                    <div className="p-3 bg-orange-50 text-orange-950 border border-orange-200/50 rounded-xl text-xs flex items-start gap-2 font-sans">
                      <AlertTriangle className="w-4 h-4 text-orange-600 mt-0.5 shrink-0" />
                      <span className="leading-normal font-medium">
                        {authError}
                      </span>
                    </div>
                  )}

                  {pendingOtpUser ? (
                    /* TOTP VERIFICATION INTERFACE */
                    <form
                      onSubmit={handleVerifyLoginOtp}
                      className="space-y-4 animate-in fade-in-50 duration-200"
                    >
                      <div className="bg-orange-50/50 border border-orange-100 rounded-xl p-3.5 text-center space-y-1.5">
                        <span className="text-[24px]">🛡️</span>
                        <h3 className="font-bold text-slate-800 text-xs font-sans">
                          Aplikasi Authenticator (TOTP) Aktif
                        </h3>
                        <p className="text-[10px] text-slate-500 leading-normal font-sans">
                          Akun{" "}
                          <strong className="text-slate-800 font-sans">
                            @{pendingOtpUser.username}
                          </strong>{" "}
                          mewajibkan kode verifikasi 6 digit yang tertera di
                          aplikasi penjamin keamanan Anda (seperti
                          Google/Microsoft Authenticator).
                        </p>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 text-center font-mono">
                          Kode Verifikasi 6 Digit
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={6}
                          required
                          autoFocus
                          value={otpCodeInput}
                          onChange={(e) =>
                            setOtpCodeInput(e.target.value.replace(/\D/g, ""))
                          }
                          placeholder="000000"
                          className="w-full text-center text-xl font-bold font-mono tracking-[0.5em] pl-[0.5em] py-2 px-3 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all bg-slate-50"
                        />
                      </div>

                      <div className="space-y-2 pt-1 font-sans">
                        <button
                          type="submit"
                          className="w-full py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-1 shadow-md shadow-orange-100 cursor-pointer"
                        >
                          Verifikasi &amp; Masuk →
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingOtpUser(null);
                            setOtpCodeInput("");
                            setAuthError("");
                          }}
                          className="w-full py-2 bg-slate-105 hover:bg-slate-200/80 text-slate-700 font-bold border border-slate-200 rounded-xl text-[11px] transition-colors flex items-center justify-center cursor-pointer"
                        >
                          Batal (Menggunakan Akun Lain)
                        </button>
                      </div>
                    </form>
                  ) : (
                    /* NORMAL LOGIN FORM */
                    <>
                      <form onSubmit={handleLogin} className="space-y-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                            Username atau Email Pegawai
                          </label>
                          <div className="relative">
                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                              <User className="w-4 h-4" />
                            </span>
                            <input
                              type="text"
                              required
                              value={usernameInput}
                              onChange={(e) => setUsernameInput(e.target.value)}
                              placeholder="Contoh: staf_eko atau eko@gmail.com"
                              className="w-full text-xs pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all bg-white"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                            Kata Sandi (Password)
                          </label>
                          <div className="relative">
                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                              <Lock className="w-4 h-4" />
                            </span>
                            <input
                              type={showPasswordLogin ? "text" : "password"}
                              required
                              value={passwordInput}
                              onChange={(e) => setPasswordInput(e.target.value)}
                              placeholder="Masukkan sandi..."
                              className="w-full text-xs pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all bg-white"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPasswordLogin(!showPasswordLogin)}
                              className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 transition-colors"
                            >
                              {showPasswordLogin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        <button
                          type="submit"
                          className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-1 shadow-md shadow-orange-100 font-sans cursor-pointer hover:shadow-lg hover:shadow-orange-200"
                        >
                          <Briefcase className="w-4 h-4" />
                          Masuk Ke Aplikasi
                        </button>
                      </form>

                      <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-xs">
                        <button
                          onClick={() => setShowingRegistration(true)}
                          className="text-orange-600 hover:text-orange-700 font-semibold transition-colors font-sans hover:underline cursor-pointer"
                        >
                          Registrasi Pegawai
                        </button>
                        <div className="h-4 w-px bg-slate-200"></div>
                        <button
                          onClick={() => setShowingResetModal(true)}
                          className="text-slate-500 hover:text-slate-800 font-semibold transition-colors font-sans hover:underline cursor-pointer"
                        >
                          Lupa Sandi?
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Copyright marker (2026 as mandated) */}
              <p className="text-[10px] text-slate-400 font-mono mt-8 text-center leading-relaxed">
                © 2026 • Komisi Pemilihan Umum Kabupaten Wonogiri
                <br />
                Mete Wonogiri • Capaian Hasil Kerja Harian Pegawai
              </p>
            </div>
          ) : isBlockedRoleAndCheckedOut && currentUser ? (
            <div className="flex-1 flex flex-col justify-center items-center px-4 py-16 bg-slate-50 min-h-screen">
               <div className="max-w-md w-full bg-white rounded-2xl p-8 text-center shadow-xl border border-slate-200">
                  <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-6">
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mb-3">Akses Selesai</h3>
                  <p className="text-sm text-slate-600 mb-8 leading-relaxed">
                    Anda sudah melakukan presensi pulang hari ini. Akses ke dalam aplikasi dibatasi untuk menghemat biaya komputasi dan layanan. Silakan kembali besok.
                  </p>
                  <button onClick={handleLogout} className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-6 rounded-xl text-sm transition-colors shadow-sm">
                    Keluar Sesi
                  </button>
               </div>
            </div>
          ) : renderShowPresensi && renderPresensiType && currentUser ? (
            <div
              id="mete-application-root"
              className="flex-1 flex flex-col h-screen overflow-hidden bg-slate-950"
            >
              {renderPresensiType === "Pulang" && !userOptedPresensiPulang ? (
                <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-8 animate-in fade-in-50 duration-500 max-w-md mx-auto w-full">
                  <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 w-full shadow-2xl flex flex-col items-center text-center relative overflow-hidden">
                    <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-orange-500 to-rose-500"></div>
                    <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mb-6 shadow-inner">
                      <span className="text-2xl">👋</span>
                    </div>
                    <h2 className="text-xl font-bold text-white mb-2">Waktu Pulang Tiba</h2>
                    <p className="text-slate-400 text-sm mb-6 leading-relaxed">
                      Silakan pilih untuk melakukan presensi pulang atau lanjut ke dashboard.
                    </p>
                    <div className="w-full space-y-3">
                      <button
                        onClick={() => setUserOptedPresensiPulang(true)}
                        className="w-full bg-orange-600 hover:bg-orange-500 active:bg-orange-700 text-white font-bold py-3.5 rounded-xl transition-colors shadow-lg shadow-orange-900/20"
                      >
                        Lakukan Presensi Pulang
                      </button>
                      <button
                        onClick={() => {
                          safeSetItemDirect(window.sessionStorage, 
                            `mete_skipped_presensi_${currentUser.id}_${getWibDateStr()}_${renderPresensiType}`, "1",
                          );
                          setIsManualPresensi(false);
                          setUserOptedPresensiPulang(false);
                          setShowPresensiLanding(false);
                        }}
                        className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-3.5 rounded-xl transition-colors border border-slate-700"
                      >
                        Ke Dashboard
                      </button>
                      <p className="text-[10px] text-amber-500 font-medium mt-4">
                        Anda Hanya Memiliki 4 Jam sesi aktif diluar jam kerja.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <React.Suspense fallback={<div className="p-8 text-center text-slate-500 bg-white rounded-2xl shadow-sm">Memuat halaman presensi...</div>}>
                  <Presensi
                    currentUser={currentUser}
                    presensiType={renderPresensiType}
                    presensiRecords={presensiRecords}
                    getWibDateStr={getWibDateStr}
                    method={presensiConfig?.method || "selfie"}
                    presensiConfig={presensiConfig}
                    isMobile={isMobile}
                    customNotice={isBlockedRoleAndNoCheckIn ? "Lakukan Presensi untuk Mengaktifkan Sesi Aktif Pengguna !" : undefined}
                    onSuccess={() => {
                      setIsManualPresensi(false);
                      setUserOptedPresensiPulang(false);
                      setShowPresensiLanding(false);
                      syncDataFromStorage();
                    }}
                    onSkip={isBlockedRoleAndNoCheckIn ? undefined : () => {
                      safeSetItemDirect(window.sessionStorage, 
                        `mete_skipped_presensi_${currentUser.id}_${getWibDateStr()}_${renderPresensiType}`, "1",
                      );
                      setIsManualPresensi(false);
                      setUserOptedPresensiPulang(false);
                      setShowPresensiLanding(false);
                    }}
                  />
                </React.Suspense>
              )}
            </div>
          ) : currentUser?.status === "pending" ? (
            <div className="flex-1 flex flex-col justify-center items-center px-4 py-16 bg-slate-50">
               <div className="max-w-md w-full bg-white rounded-2xl p-8 text-center shadow-xl border border-slate-200">
                  <div className="w-16 h-16 bg-amber-100 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-4">
                     <Clock className="w-8 h-8" />
                  </div>
                  <h2 className="text-2xl font-black text-slate-800 mb-2 font-mono">Menunggu Verifikasi</h2>
                  <p className="text-sm text-slate-600 mb-8 font-sans leading-relaxed">Pendaftaran Anda berhasil. Akun Anda sedang dalam proses verifikasi oleh tim Admin/Operator. Silakan cek kembali secara berkala.</p>
                  <button onClick={handleLogout} className="px-6 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition-all w-full flex items-center justify-center gap-2">
                     Keluar
                  </button>
               </div>
            </div>
          ) : currentUser?._deleted ? (
            <div className="flex-1 flex flex-col justify-center items-center px-4 py-16 bg-slate-50">
               <div className="max-w-md w-full bg-white rounded-2xl p-8 text-center shadow-xl border border-rose-100">
                  <div className="w-16 h-16 bg-rose-100 text-rose-500 rounded-full flex items-center justify-center mx-auto mb-4">
                     <AlertTriangle className="w-8 h-8" />
                  </div>
                  <h2 className="text-2xl font-black text-rose-600 mb-2 font-mono">Akses Ditolak</h2>
                  <p className="text-sm text-slate-600 mb-8 font-sans leading-relaxed">Akun tidak lagi tersedia, Hubungi Operator jika ini adalah kesalahan.</p>
                  <button onClick={handleLogout} className="px-6 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-xl font-bold transition-all w-full flex items-center justify-center gap-2">
                     Keluar
                  </button>
               </div>
            </div>
          ) : (
            /* 2. LOGGED IN MAIN APPLICATION SKELETON */
            <div
              id="mete-application-root"
              className="flex-1 flex flex-col h-screen overflow-hidden bg-slate-50"
            >
              {/* TOP PRIMARY NAVIGATION BANNER */}

              <header className="bg-white border-b border-slate-200 h-16 flex-shrink-0 flex items-center justify-between px-4 sm:px-6 md:px-8 z-30 sticky top-0 shadow-xs">
                <div className="flex items-center gap-3">
                  {(currentUser || isSuperadmin) && (
                    <button
                      onClick={() => {
                        if (window.innerWidth < 1024) {
                          // use lg: (1024px) for mobile-drawer breakpoint
                          setIsMobileMenuOpen(!isMobileMenuOpen);
                        } else {
                          setIsMainMenuCollapsed(!isMainMenuCollapsed);
                        }
                      }}
                      onMouseEnter={handleSidebarMouseEnter}
                      onMouseLeave={handleSidebarMouseLeave}
                      className="hidden lg:flex p-1.5 md:p-2 rounded-lg hover:bg-slate-100 text-slate-650 active:scale-95 transition-all cursor-pointer items-center justify-center shrink-0 border border-slate-200 bg-slate-50 shadow-xs mr-1 hover:scale-105"
                      title={
                        isMainMenuCollapsed
                          ? "Tampilkan Menu Utama"
                          : "Sembunyikan Menu Utama"
                      }
                    >
                      <Menu className="w-4 h-4 text-slate-600" />
                    </button>
                  )}
                  <div
                    onClick={() => {
                      if (currentUser || isSuperadmin) {
                        setActiveTab("dashboard");
                      }
                    }}
                    title={currentUser || isSuperadmin ? "Tampilkan Dashboard" : undefined}
                    className={`w-10 h-10 bg-white shadow-sm border border-slate-100 rounded-lg flex items-center justify-center text-orange-500 shrink-0 overflow-hidden [&>img]:w-full [&>img]:h-full [&>img]:object-contain ${
                      (currentUser || isSuperadmin)
                        ? "cursor-pointer hover:scale-105 active:scale-95 transition-transform duration-150"
                        : ""
                    }`}
                    dangerouslySetInnerHTML={{
                      __html:
                        (customLogoHtml ? customLogoHtml.replace(/style="[^"]*"/, 'style="width: 100%; height: 100%; object-fit: contain;"') : null) ||
                        `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><circle cx="12" cy="12" r="3"/></svg>`,
                    }}
                  />
                  <div>
                    <h1 className="text-xl font-bold tracking-tight text-slate-900 leading-none">
                      Mete Wonogiri
                    </h1>
                    <p className="text-[10px] uppercase tracking-widest text-orange-600 font-semibold mt-0.5">
                      KPU Kabupaten Wonogiri • 2026
                    </p>
                  </div>
                </div>

                {/* Employee Active Banner Profile / Reset controller */}
                <div className="flex items-center gap-4 md:gap-6 animate-in fade-in-50 duration-200">
                  {/* Sync Status Badge */}
                  <div
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold shadow-xs select-none border transition-all duration-300 cursor-pointer ${
                      syncState.status === "syncing"
                        ? "bg-amber-50 text-amber-700 border-amber-200 animate-pulse"
                        : syncState.status === "error"
                          ? "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
                          : "bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-100"
                    }`}
                    title={
                      syncState.status === "syncing"
                        ? `Sedang menyinkronkan data: ${syncState.activeDocs.join(", ")} ke server...`
                        : syncState.status === "error"
                          ? `Gagal sinkron. Detail: ${syncState.error}`
                          : `Data telah tersimpan aman di cloud. Terakhir disinkronkan: ${syncState.lastSyncedAt?.toLocaleTimeString("id-ID") || "Mete Wonogiri"}`
                    }
                    onClick={() => {
                      if (syncState.status === "error" || syncState.error) {
                        showNotification(
                          `Kesalahan Sinkronisasi: ${syncState.error || "Koneksi terganggu"}`,
                          "error",
                        );
                      } else {
                        showNotification(
                          `Aman: Semua data tersinkronisasi ke server. Terakhir: ${syncState.lastSyncedAt?.toLocaleTimeString("id-ID")}`,
                          "success",
                        );
                      }
                    }}
                  >
                    {syncState.status === "syncing" ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600 shrink-0" />
                        <span className="hidden md:inline">
                          Menyinkronkan...
                        </span>
                        <span className="md:hidden">Sync...</span>
                      </>
                    ) : syncState.status === "error" ? (
                      <>
                        <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                        <span className="hidden md:inline">Gagal Sinkron</span>
                        <span className="md:hidden">Gagal</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="hidden text-emerald-700 md:inline">
                          Tersinkronisasi
                        </span>
                        <span className="md:hidden">Sinkron</span>
                      </>
                    )}
                  </div>

                  <div className="text-right hidden sm:block">
                    <p className="text-sm font-bold text-slate-900">
                      {isSuperadmin
                        ? "Administrator Utama KPU"
                        : currentUser?.namaLengkap}
                    </p>
                    <p className="text-xs text-slate-500 font-medium italic mt-0.5">
                      {isSuperadmin
                        ? "Divisi: Pengendali Sistem"
                        : `${currentUser?.jabatan} • ${currentUser?.divisi || "Pimpinan"}`}
                    </p>
                  </div>

                  <div 
                    className={`w-10 h-10 rounded-full bg-slate-200 border-2 border-orange-500 overflow-hidden ring-4 ring-orange-100 shrink-0 ${
                      (!isSuperadmin && currentUser && currentUser.jabatan !== "Sekretaris" && currentUser.jabatan !== "Kepala Subbagian") 
                        ? "cursor-pointer hover:scale-105 hover:ring-orange-200 transition-all shadow-sm" 
                        : ""
                    }`}
                    onClick={() => {
                      if (!isSuperadmin && currentUser && currentUser.jabatan !== "Sekretaris" && currentUser.jabatan !== "Kepala Subbagian") {
                        setSelectedPegawaiId(currentUser.id);
                        setActiveTab("beranda_pegawai");
                      }
                    }}
                    title={(!isSuperadmin && currentUser && currentUser.jabatan !== "Sekretaris" && currentUser.jabatan !== "Kepala Subbagian") ? "Lihat Beranda Pegawai" : ""}
                  >
                    <img
                      src={
                        isSuperadmin
                          ? getAvatarSvg("S", "#0f172a")
                          : resolveProfileImage(
                              currentUser?.fotoProfile ||
                                currentUser?.fotoProfileAsli,
                              currentUser?.namaLengkap,
                            )
                      }
                      alt="Employee Avatar"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </header>

              {isQuotaExceeded && (
                <div className="bg-amber-500 border-b border-amber-600 text-slate-950 px-6 py-2.5 text-xs font-bold font-sans flex items-center justify-between shadow-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-950 animate-pulse" />
                    <span>
                      <strong>Mode Sinkronisasi Lokal Aktif:</strong> Kuota baca
                      harian Firebase Cloud (Free Tier) telah terlampaui.
                      Mengaktifkan penyimpanan lokal terenkripsi (Local Caching)
                      — Semua fungsionalitas, status, and rekap pelaporan harian
                      tetap berjalan normal!
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      try {
                        safeRemoveItem(window.localStorage, "firestore_quota_exceeded");
                        setIsQuotaExceeded(false);
                      } catch (e) {}
                    }}
                    className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-amber-50 rounded text-[9px] font-black uppercase transition-all shrink-0 ml-3 cursor-pointer"
                  >
                    Sembunyikan
                  </button>
                </div>
              )}

              <div className="flex flex-1 overflow-hidden">
                {/* Sidebar Navigation - DESKTOP ONLY */}
                <aside 
                  className={`hidden lg:flex flex-col flex-shrink-0 bg-slate-900 text-slate-300 border-r border-slate-800 transition-all duration-300 ease-in-out ${
                    isMainMenuCollapsed ? "w-0 opacity-0 overflow-hidden border-none" : "w-64 opacity-100"
                  }`}
                  onMouseEnter={handleSidebarMouseEnter}
                  onMouseLeave={handleSidebarMouseLeave}
                >
                  <div className="w-64 flex-1 flex flex-col h-full">
                    <nav className="flex-1 flex flex-col p-0">
                      <div className="flex-1 p-4 space-y-1 overflow-y-auto no-scrollbar">
                        <div className="px-4 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                          Main Menu
                        </div>

                        <button
                          onClick={() => {
                            setActiveTab("dashboard");
                            syncDataFromStorage();
                          }}
                          className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                            activeTab === "dashboard"
                              ? "bg-orange-600 text-white font-bold"
                              : "hover:bg-slate-800 text-slate-300"
                          }`}
                        >
                          <Sliders className="w-4 h-4 shrink-0 text-orange-400" />
                          Dashboard
                        </button>

                        {/*
                        {!isSuperadmin &&
                          currentUser?.divisi &&
                          currentUser?.jabatan !== "Operator" &&
                          currentUser?.jabatan !== "Pegawai Pendukung" && (
                            <button
                              onClick={() => {
                                setActiveTab("dashboard_divisi");
                                syncDataFromStorage();
                              }}
                              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                activeTab === "dashboard_divisi"
                                  ? "bg-orange-600 text-white font-bold"
                                  : "hover:bg-slate-800 text-slate-300"
                              }`}
                            >
                              <Briefcase className="w-4 h-4 shrink-0 text-orange-400" />
                              Dashboard Divisi
                            </button>
                          )}
*/}

                        {!isSuperadmin &&
                          currentUser?.jabatan !== "Operator" && (
                            <>
                              <button
                                onClick={() => {
                                  setActiveTab("reports_list");
                                  syncDataFromStorage();
                                }}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                  activeTab === "reports_list"
                                    ? "bg-orange-600 text-white font-bold"
                                    : "hover:bg-slate-800 text-slate-300"
                                }`}
                              >
                                <FileText className="w-4 h-4 shrink-0 text-orange-400" />
                                <div className="flex flex-1 items-center justify-between">
                                  <span>Laporan Saya</span>
                                  {unreadUserReportsCount > 0 && (
                                    <span className="bg-red-500 text-white font-mono text-[9px] px-1.5 py-0.5 rounded-full font-bold">
                                      {unreadUserReportsCount}
                                    </span>
                                  )}
                                </div>
                              </button>

                              <button
                                onClick={() => {
                                  setActiveTab("dokumen_hub");
                                  syncDataFromStorage();
                                }}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                  activeTab === "dokumen_hub" || activeTab === "dokumen_laporan" || activeTab === "kepegawaian" || activeTab === "manajemen_arsip"
                                    ? "bg-orange-600 text-white font-bold"
                                    : "hover:bg-slate-800 text-slate-300"
                                }`}
                              >
                                <FolderOpen className="w-4 h-4 shrink-0 text-orange-400" />
                                Dokumen
                              </button>

                              <button
                                onClick={() => {
                                  setActiveTab("presensi_user");
                                  syncDataFromStorage();
                                }}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                  activeTab === "presensi_user"
                                    ? "bg-orange-600 text-white font-bold"
                                    : "hover:bg-slate-800 text-slate-300"
                                }`}
                              >
                                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />
                                Presensi Kehadiran
                              </button>

                              {currentUser?.jabatan === "Jagat saksana" && (
                                <button
                                  onClick={() => {
                                    setActiveTab("jagat_saksana_panel");
                                    syncDataFromStorage();
                                  }}
                                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                    activeTab === "jagat_saksana_panel"
                                      ? "bg-orange-600 text-white font-bold"
                                      : "hover:bg-slate-800 text-slate-300"
                                  }`}
                                >
                                  <ShieldCheck className="w-4 h-4 shrink-0 text-amber-500" />
                                  Panel Penjagaan
                                </button>
                              )}

                              {/*
                              <button
                                onClick={() => {
                                  setActiveTab("tugas_khusus_user");
                                  syncDataFromStorage();
                                }}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                  activeTab === "tugas_khusus_user"
                                    ? "bg-orange-600 text-white font-bold"
                                    : "hover:bg-slate-800 text-slate-300"
                                }`}
                              >
                                <Briefcase className="w-4 h-4 shrink-0 text-amber-500" />
                                Tugas Khusus Saya
                              </button>
                              
                              <button
                                onClick={() => {
                                  setActiveTab("history_kompetensi");
                                  syncDataFromStorage();
                                }}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                  activeTab === "history_kompetensi"
                                    ? "bg-orange-600 text-white font-bold"
                                    : "hover:bg-slate-800 text-slate-300"
                                }`}
                              >
                                <Award className="w-4 h-4 shrink-0 text-orange-400" />
                                Histori Kompetensi
                              </button>
*/}

                              {currentUser?.jabatan === "Kepala Subbagian" && (
                                <>
                                  <button
                                    onClick={() => {
                                      setActiveTab("tugas_staf_saya");
                                      syncDataFromStorage();
                                    }}
                                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                      activeTab === "tugas_staf_saya"
                                        ? "bg-orange-600 text-white font-bold"
                                        : "hover:bg-slate-800 text-slate-300"
                                    }`}
                                  >
                                    <Users className="w-4 h-4 shrink-0 text-orange-400" />
                                    Tugas Staf Saya
                                  </button>

                                  <button
                                    onClick={() => {
                                      setActiveTab("peringkat_kinerja_pegawai");
                                      syncDataFromStorage();
                                    }}
                                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                      activeTab === "peringkat_kinerja_pegawai"
                                        ? "bg-orange-600 text-white font-bold"
                                        : "hover:bg-slate-800 text-slate-300"
                                    }`}
                                  >
                                    <Award className="w-4 h-4 shrink-0 text-orange-400" />
                                    Peringkat Kinerja Pegawai
                                  </button>
                                </>
                              )}
                            </>
                          )}

                        {/* Verification Section for Kasubbag and Sekretaris */}
                        {!isSuperadmin &&
                          (currentUser?.jabatan === "Kepala Subbagian" ||
                            currentUser?.jabatan === "Sekretaris") && (
                            <>
                              <div className="pt-4 px-4 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                                Verifikasi
                              </div>
                              {currentUser?.jabatan === "Kepala Subbagian" && (
                                <button
                                  onClick={() => {
                                    setActiveTab("review_reports");
                                    syncDataFromStorage();
                                  }}
                                  className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                    activeTab === "review_reports"
                                      ? "bg-orange-600 text-white font-bold"
                                      : "hover:bg-slate-800 text-slate-300"
                                  }`}
                                >
                                  <div className="flex items-center gap-3">
                                    <CheckCircle className="w-4 h-4 shrink-0 text-orange-400" />
                                    <span>Verifikasi Laporan</span>
                                  </div>
                                  {incomingReportsToReview.length > 0 && (
                                    <span className="bg-rose-500 text-white font-mono text-[9px] px-1.5 py-0.5 rounded-full font-bold shrink-0">
                                      {incomingReportsToReview.length}
                                    </span>
                                  )}
                                </button>
                              )}

                              {currentUser?.jabatan === "Sekretaris" && (
                                <button
                                  onClick={() => {
                                    setActiveTab("verifikasi_divisi");
                                    syncDataFromStorage();
                                  }}
                                  className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                    activeTab === "verifikasi_divisi"
                                      ? "bg-orange-600 text-white font-bold"
                                      : "hover:bg-slate-800 text-slate-300"
                                  }`}
                                >
                                  <div className="flex items-center gap-3">
                                    <CheckCircle className="w-4 h-4 shrink-0 text-orange-400" />
                                    <span>Verifikasi Divisi</span>
                                  </div>
                                </button>
                              )}


                              <button
                                onClick={() => {
                                  setActiveTab("rekap_mingguan_bulanan");
                                  syncDataFromStorage();
                                }}
                                className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                  activeTab === "rekap_mingguan_bulanan"
                                    ? "bg-orange-600 text-white font-bold"
                                    : "hover:bg-slate-800 text-slate-300"
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <CalendarDays className="w-4 h-4 shrink-0 text-orange-400" />
                                  <span>Rekap Mingguan & Bulanan</span>
                                </div>
                              </button>

                              {(currentUser?.jabatan === "Sekretaris" ||
                                (currentUser?.jabatan === "Kepala Subbagian" &&
                                  currentUser?.divisi ===
                                    "Keuangan, Umum, dan Logistik")) && (
                                <button
                                  onClick={() => {
                                    setActiveTab("laporan_pengamanan");
                                    syncDataFromStorage();
                                  }}
                                  className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                    activeTab === "laporan_pengamanan"
                                      ? "bg-orange-600 text-white font-bold"
                                      : "hover:bg-slate-800 text-slate-300"
                                  }`}
                                >
                                  <div className="flex items-center gap-3">
                                    <ShieldCheck className="w-4 h-4 shrink-0 text-amber-500" />
                                    <span>Laporan Pengamanan</span>
                                  </div>
                                </button>
                              )}

                              {currentUser?.jabatan === "Kepala Subbagian" &&
                                currentUser?.divisi === "Hukum dan SDM" && (
                                  <button
                                    onClick={() => {
                                      setActiveTab(
                                        "verifikasi_tenaga_pendukung",
                                      );
                                      syncDataFromStorage();
                                    }}
                                    className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                      activeTab ===
                                      "verifikasi_tenaga_pendukung"
                                        ? "bg-orange-600 text-white font-bold"
                                        : "hover:bg-slate-800 text-slate-300"
                                    }`}
                                  >
                                    <div className="flex items-center gap-3">
                                      <CheckCircle className="w-4 h-4 shrink-0 text-orange-400" />
                                      <span>Verifikasi Pendukung</span>
                                    </div>
                                    {incomingPendukungReportsToReview.length >
                                      0 && (
                                      <span className="bg-rose-500 text-white font-mono text-[9px] px-1.5 py-0.5 rounded-full font-bold shrink-0">
                                        {
                                          incomingPendukungReportsToReview.length
                                        }
                                      </span>
                                    )}
                                  </button>
                                )}
                            </>
                          )}

                        <div className="pt-4 px-4 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                          Media & Akun
                        </div>

                        {!isSuperadmin && (
                          <>
                            <button
                              onClick={() => {
                                setActiveTab("profile");
                                setProfileMsg(null);
                              }}
                              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                activeTab === "profile"
                                  ? "bg-orange-600 text-white font-bold"
                                  : "hover:bg-slate-800 text-slate-300"
                              }`}
                            >
                              <User className="w-4 h-4 shrink-0 text-orange-400" />
                              Profil Saya
                            </button>

                            {/*
                            <button
                              onClick={() => {
                                setActiveTab("galeri_foto");
                                syncDataFromStorage();
                              }}
                              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                                activeTab === "galeri_foto"
                                  ? "bg-orange-600 text-white font-bold"
                                  : "hover:bg-slate-800 text-slate-300"
                              }`}
                            >
                              <ImageIcon className="w-4 h-4 shrink-0 text-emerald-400" />
                              Galeri Foto
                            </button>
*/}
                          </>
                        )}

                        {/* Secret Superadmin / Operator user management console Tab */}
                        {(isSuperadmin ||
                          currentUser?.jabatan === "Operator" || (currentUser?.jabatan as any) === "Admin") && (
                          <>
                            <button
                              onClick={() => {
                                setActiveTab("jadwal_tugas");
                                syncDataFromStorage();
                              }}
                              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold transition-colors text-left cursor-pointer text-indigo-400 hover:text-indigo-300 ${
                                activeTab === "jadwal_tugas"
                                  ? "bg-indigo-950 border border-indigo-500/20 text-indigo-200"
                                  : "hover:bg-slate-800"
                              }`}
                            >
                              <Calendar className="w-4 h-4 shrink-0 text-indigo-400" />
                              Jadwal Tugas Khusus
                            </button>
                            <button
                              onClick={() => {
                                setActiveTab("rekap_presensi");
                                syncDataFromStorage();
                              }}
                              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold transition-colors text-left cursor-pointer text-emerald-400 hover:text-emerald-300 ${
                                activeTab === "rekap_presensi"
                                  ? "bg-emerald-950 border border-emerald-500/20 text-emerald-200"
                                  : "hover:bg-slate-800"
                              }`}
                            >
                              <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />
                              Rekap Presensi
                            </button>
                            <button
                              onClick={() => {
                                setActiveTab("superadmin");
                                syncDataFromStorage();
                              }}
                              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold transition-colors text-left cursor-pointer text-red-400 hover:text-red-300 ${
                                activeTab === "superadmin"
                                  ? "bg-red-950 border border-red-500/20 text-red-200"
                                  : "hover:bg-slate-800 text-slate-300"
                              }`}
                            >
                              <Shield className="w-4 h-4 shrink-0 text-red-400" />
                              {currentUser?.jabatan === "Operator"
                                ? "Manajemen User & Sandi"
                                : "Kontrol Sistem"}
                            </button>
                          </>
                        )}

                        <div className="pt-4 px-2">
                          <button
                            onClick={handleLogout}
                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-800 rounded-lg text-xs text-red-400 font-bold hover:text-red-300 transition-colors text-left cursor-pointer"
                          >
                            <LogOut className="w-4 h-4 shrink-0 text-red-400" />
                            Keluar Akun
                          </button>
                        </div>
                      </div>
                    </nav>

                    <div className="p-4 bg-slate-950 border-t border-slate-800/80 shrink-0">
                      <div className="bg-black border border-slate-800 p-2.5 rounded-lg text-center flex items-center justify-center gap-1.5 shadow-md">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-slate-300">
                          JyMedia Tama TBK
                        </span>
                      </div>
                    </div>
                  </div>
                </aside>

                {/* Content Display Panel (Scrolls viewport) */}
                <div className="flex-1 flex flex-col min-w-0 overflow-y-auto no-scrollbar relative lg:pb-0 pb-[64px]">
                  {/* MOBILE BOTTOM NAVIGATION BAR - HIDDEN ON DESKTOP */}
                  <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 px-1 py-1 flex justify-around items-center text-[10px] pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_15px_-3px_rgba(0,0,0,0.05)]">
                    <button
                      onClick={() => {
                        setActiveTab("dashboard");
                        syncDataFromStorage();
                        activateFullscreenAndWakeLock();
                      }}
                      className={`flex flex-col items-center justify-center w-full py-2 transition-colors ${activeTab === "dashboard" ? "text-orange-600" : "text-slate-500 hover:text-slate-900"}`}
                    >
                      <Sliders className="w-5 h-5 mb-0.5" />
                      <span className="font-semibold">Beranda</span>
                    </button>

                    {!isSuperadmin && currentUser?.jabatan !== "Operator" && (
                      <>
                        <button
                          onClick={() => {
                            setActiveTab("presensi_user");
                            syncDataFromStorage();
                          }}
                          className={`flex flex-col items-center justify-center w-full py-2 transition-colors ${activeTab === "presensi_user" ? "text-emerald-600" : "text-slate-500 hover:text-slate-900"}`}
                        >
                          <ShieldCheck className="w-5 h-5 mb-0.5" />
                          <span className="font-semibold">Absen</span>
                        </button>
                        <button
                          onClick={() => {
                            setActiveTab("reports_list");
                            syncDataFromStorage();
                          }}
                          className={`flex flex-col items-center justify-center w-full py-2 relative transition-colors ${activeTab === "reports_list" ? "text-orange-600" : "text-slate-500 hover:text-slate-900"}`}
                        >
                          <FileText className="w-5 h-5 mb-0.5" />
                          <span className="font-semibold text-center leading-none">
                            Laporan
                          </span>
                          {unreadUserReportsCount > 0 && (
                            <span className="absolute top-1.5 right-2 sm:right-5 md:right-8 bg-red-500 text-white text-[8px] font-black w-3.5 h-3.5 flex items-center justify-center rounded-full">
                              {unreadUserReportsCount}
                            </span>
                          )}
                        </button>
                        <button
                          onClick={() => {
                            setActiveTab("tugas_khusus_user");
                            syncDataFromStorage();
                          }}
                          className={`flex flex-col items-center justify-center w-full py-2 relative transition-colors ${activeTab === "tugas_khusus_user" ? "text-amber-500" : "text-slate-500 hover:text-slate-900"}`}
                        >
                          <Briefcase className="w-5 h-5 mb-0.5" />
                          <span className="font-semibold text-center leading-none">
                            Tugas
                          </span>
                        </button>
                      </>
                    )}

                    {(isSuperadmin || currentUser?.jabatan === "Operator" || (currentUser?.jabatan as any) === "Admin") && (
                      <button
                        onClick={() => {
                          setActiveTab("rekap_presensi");
                          syncDataFromStorage();
                        }}
                        className={`flex flex-col items-center justify-center w-full py-2 transition-colors ${activeTab === "rekap_presensi" ? "text-emerald-600" : "text-slate-500 hover:text-slate-900"}`}
                      >
                        <ShieldCheck className="w-5 h-5 mb-0.5" />
                        <span className="font-semibold">Absensi</span>
                      </button>
                    )}
                    {(isSuperadmin || currentUser?.jabatan === "Operator" || (currentUser?.jabatan as any) === "Admin") && (
                      <button
                        onClick={() => {
                          setActiveTab("jadwal_tugas");
                          syncDataFromStorage();
                        }}
                        className={`flex flex-col items-center justify-center w-full py-2 transition-colors ${activeTab === "jadwal_tugas" ? "text-indigo-600" : "text-slate-500 hover:text-slate-900"}`}
                      >
                        <Calendar className="w-5 h-5 mb-0.5" />
                        <span className="font-semibold">Jadwal</span>
                      </button>
                    )}
                    {(isSuperadmin || currentUser?.jabatan === "Operator" || (currentUser?.jabatan as any) === "Admin") && (
                      <button
                        onClick={() => {
                          setActiveTab("superadmin");
                          syncDataFromStorage();
                        }}
                        className={`flex flex-col items-center justify-center w-full py-2 transition-colors ${activeTab === "superadmin" ? "text-red-500" : "text-slate-500 hover:text-slate-900"}`}
                      >
                        <Shield className="w-5 h-5 mb-0.5" />
                        <span className="font-semibold">Setelan</span>
                      </button>
                    )}

                    {/* Mobile Drawer Menu Toggle (More) */}
                    <button
                      onClick={() => setIsMobileMenuOpen(true)}
                      className="flex flex-col items-center justify-center w-full py-2 transition-colors text-slate-500 hover:text-slate-900"
                    >
                      <Menu className="w-5 h-5 mb-0.5" />
                      <span className="font-semibold">Semua Menu</span>
                    </button>
                  </div>

                  {/* MOBILE SIDEBAR DRAWER OVERLAY */}
                  {isMobileMenuOpen && (
                    <div
                      className="lg:hidden fixed inset-0 z-50 flex"
                      id="mobile-sidebar-drawer"
                    >
                      {/* Backdrop */}
                      <div
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity duration-300"
                        onClick={() => setIsMobileMenuOpen(false)}
                        id="mobile-drawer-backdrop"
                      />

                      {/* Drawer Content */}
                      <div
                        className="relative flex flex-col w-[280px] max-w-xs h-full bg-slate-900 text-slate-300 shadow-2xl animate-in slide-in-from-left duration-250 border-r border-slate-800"
                        id="mobile-drawer-content"
                      >
                        {/* Header */}
                        <div
                          className="p-4 border-b border-slate-800 flex items-center justify-between"
                          id="mobile-drawer-header"
                        >
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center text-white shrink-0">
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                                <circle cx="12" cy="12" r="3" />
                              </svg>
                            </div>
                            <div>
                              <h2 className="text-sm font-extrabold text-white tracking-tight">
                                Mete Wonogiri
                              </h2>
                              <p className="text-[9px] text-orange-400 font-mono tracking-wider font-semibold">
                                KPU WONOGIRI
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() => setIsMobileMenuOpen(false)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 transition-colors cursor-pointer"
                            id="mobile-drawer-close"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {/* User Info Block */}
                        <div
                          className={`p-4 bg-slate-950/40 border-b border-slate-800/65 flex items-center gap-3 ${
                            (!isSuperadmin && currentUser && currentUser.jabatan !== "Sekretaris" && currentUser.jabatan !== "Kepala Subbagian") 
                              ? "cursor-pointer hover:bg-slate-900/30 transition-colors" 
                              : ""
                          }`}
                          onClick={() => {
                            if (!isSuperadmin && currentUser && currentUser.jabatan !== "Sekretaris" && currentUser.jabatan !== "Kepala Subbagian") {
                              setSelectedPegawaiId(currentUser.id);
                              setActiveTab("beranda_pegawai");
                              setIsMobileMenuOpen(false);
                            }
                          }}
                          id="mobile-drawer-user-info"
                        >
                          <div className="w-10 h-10 rounded-full bg-slate-800 border border-orange-500/80 overflow-hidden ring-4 ring-orange-500/10 shrink-0">
                            <img
                              src={
                                isSuperadmin
                                  ? getAvatarSvg("S", "#0f172a")
                                  : resolveProfileImage(
                                      currentUser?.fotoProfile ||
                                        currentUser?.fotoProfileAsli,
                                      currentUser?.namaLengkap,
                                    )
                              }
                              alt="Avatar"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {isSuperadmin
                                ? "Administrator Utama KPU"
                                : currentUser?.namaLengkap}
                            </p>
                            <p className="text-[10px] text-slate-450 mt-0.5 truncate italic">
                              {isSuperadmin
                                ? "Pengendali Sistem"
                                : `${currentUser?.jabatan}`}
                            </p>
                          </div>
                        </div>

                        {/* Menu Navigation Items */}
                        <div
                          className="flex-1 overflow-y-auto p-4 py-3 space-y-1.5 no-scrollbar"
                          id="mobile-drawer-nav-items"
                        >
                          <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest px-3 mb-1">
                            Daftar Menu
                          </div>

                          <button
                            onClick={() => {
                              setActiveTab("dashboard");
                              setIsMobileMenuOpen(false);
                              syncDataFromStorage();
                            }}
                            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
                              activeTab === "dashboard"
                                ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                : "hover:bg-slate-800 text-slate-300"
                            }`}
                            id="mobile-nav-dashboard"
                          >
                            <Sliders className="w-4 h-4 shrink-0 text-orange-400" />
                            <span>Dashboard</span>
                          </button>

                          {/*
                          {!isSuperadmin &&
                            currentUser?.divisi &&
                            currentUser?.jabatan !== "Operator" &&
                            currentUser?.jabatan !== "Pegawai Pendukung" && (
                              <button
                                onClick={() => {
                                  setActiveTab("dashboard_divisi");
                                  setIsMobileMenuOpen(false);
                                  syncDataFromStorage();
                                }}
                                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
                                  activeTab === "dashboard_divisi"
                                    ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                    : "hover:bg-slate-800 text-slate-300"
                                }`}
                                id="mobile-nav-dashboard_divisi"
                              >
                                <Briefcase className="w-4 h-4 shrink-0 text-orange-400" />
                                <span>Dashboard Divisi</span>
                              </button>
                            )}
*/}

                          {!isSuperadmin &&
                            currentUser?.jabatan !== "Operator" && (
                              <>
                                <button
                                  onClick={() => {
                                    setActiveTab("reports_list");
                                    setIsMobileMenuOpen(false);
                                    syncDataFromStorage();
                                  }}
                                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
                                    activeTab === "reports_list"
                                      ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                      : "hover:bg-slate-800 text-slate-300"
                                  }`}
                                  id="mobile-nav-reports_list"
                                >
                                  <div className="flex items-center gap-3">
                                    <FileText className="w-4 h-4 shrink-0 text-orange-400" />
                                    <span>Laporan Saya</span>
                                  </div>
                                  {unreadUserReportsCount > 0 && (
                                    <span className="bg-red-500 text-white font-mono text-[9px] px-1.5 py-0.5 rounded-full font-bold shrink-0">
                                      {unreadUserReportsCount}
                                    </span>
                                  )}
                                </button>

                                <button
                                  onClick={() => {
                                    setActiveTab("dokumen_hub");
                                    setIsMobileMenuOpen(false);
                                    syncDataFromStorage();
                                  }}
                                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
                                    activeTab === "dokumen_hub" || activeTab === "dokumen_laporan" || activeTab === "kepegawaian" || activeTab === "manajemen_arsip"
                                      ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                      : "hover:bg-slate-800 text-slate-300"
                                  }`}
                                  id="mobile-nav-dokumen_hub"
                                >
                                  <FolderOpen className="w-4 h-4 shrink-0 text-orange-400" />
                                  <span>Dokumen</span>
                                </button>

                                <button
                                  onClick={() => {
                                    setActiveTab("presensi_user");
                                    setIsMobileMenuOpen(false);
                                    syncDataFromStorage();
                                  }}
                                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
                                    activeTab === "presensi_user"
                                      ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                      : "hover:bg-slate-800 text-slate-300"
                                  }`}
                                >
                                  <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />
                                  <span>Presensi Kehadiran</span>
                                </button>

                                {currentUser?.jabatan === "Jagat saksana" && (
                                  <button
                                    onClick={() => {
                                      setActiveTab("jagat_saksana_panel");
                                      syncDataFromStorage();
                                    }}
                                    className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-xs font-semibold transition-all cursor-pointer ${
                                      activeTab === "jagat_saksana_panel"
                                        ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                        : "hover:bg-slate-800 text-slate-300"
                                    }`}
                                  >
                                    <ShieldCheck className="w-4 h-4 shrink-0 text-amber-500" />
                                    <span>Panel Penjagaan</span>
                                  </button>
                                )}

                                {/*
                                <button
                                  onClick={() => {
                                    setActiveTab("tugas_khusus_user");
                                    setIsMobileMenuOpen(false);
                                    syncDataFromStorage();
                                  }}
                                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
                                    activeTab === "tugas_khusus_user"
                                      ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                      : "hover:bg-slate-800 text-slate-300"
                                  }`}
                                >
                                  <Briefcase className="w-4 h-4 shrink-0 text-amber-500" />
                                  <span>Tugas Khusus Saya</span>
                                </button>

                                <button
                                  onClick={() => {
                                    setActiveTab("history_kompetensi");
                                    setIsMobileMenuOpen(false);
                                    syncDataFromStorage();
                                  }}
                                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
                                    activeTab === "history_kompetensi"
                                      ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                      : "hover:bg-slate-800 text-slate-300"
                                  }`}
                                >
                                  <Award className="w-4 h-4 shrink-0 text-orange-400" />
                                  <span>Histori Kompetensi</span>
                                </button>
*/}

                                {currentUser?.jabatan ===
                                  "Kepala Subbagian" && (
                                  <button
                                    onClick={() => {
                                      setActiveTab("tugas_staf_saya");
                                      setIsMobileMenuOpen(false);
                                      syncDataFromStorage();
                                    }}
                                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
                                      activeTab === "tugas_staf_saya"
                                        ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                        : "hover:bg-slate-800 text-slate-300"
                                    }`}
                                  >
                                    <Users className="w-4 h-4 shrink-0 text-orange-400" />
                                    <span>Tugas Staf Saya</span>
                                  </button>
                                )}
                              </>
                            )}

                          {/* Verification Section */}
                          {!isSuperadmin &&
                            (currentUser?.jabatan === "Kepala Subbagian" ||
                              currentUser?.jabatan === "Sekretaris") && (
                              <>
                                <div className="pt-3 text-[9px] font-bold text-slate-500 uppercase tracking-widest px-3 mb-1">
                                  Verifikasi
                                </div>
                                {currentUser?.jabatan === "Kepala Subbagian" && (
                                  <button
                                    onClick={() => {
                                      setActiveTab("review_reports");
                                      setIsMobileMenuOpen(false);
                                      syncDataFromStorage();
                                    }}
                                    className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
                                      activeTab === "review_reports"
                                        ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                        : "hover:bg-slate-800 text-slate-300"
                                    }`}
                                    id="mobile-nav-review"
                                  >
                                    <div className="flex items-center gap-3">
                                      <CheckCircle className="w-4 h-4 shrink-0 text-orange-400" />
                                      <span>Verifikasi Laporan</span>
                                    </div>
                                    {incomingReportsToReview.length > 0 && (
                                      <span className="bg-rose-500 text-white font-mono text-[9px] px-1.5 py-0.5 rounded-full font-bold shrink-0">
                                        {incomingReportsToReview.length}
                                      </span>
                                    )}
                                  </button>
                                )}

                                {currentUser?.jabatan === "Sekretaris" && (
                                  <button
                                    id="mobile-nav-review-divisi"
                                    onClick={() => {
                                      setActiveTab("verifikasi_divisi");
                                      setIsMobileMenuOpen(false);
                                      syncDataFromStorage();
                                    }}
                                    className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
                                      activeTab === "verifikasi_divisi"
                                        ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                        : "hover:bg-slate-800 text-slate-300"
                                    }`}
                                  >
                                    <div className="flex items-center gap-3">
                                      <CheckCircle className="w-4 h-4 shrink-0 text-orange-400" />
                                      <span>Verifikasi Divisi</span>
                                    </div>
                                  </button>
                                )}


                                <button
                                  onClick={() => {
                                    setActiveTab("rekap_mingguan_bulanan");
                                    setIsMobileMenuOpen(false);
                                    syncDataFromStorage();
                                  }}
                                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
                                    activeTab === "rekap_mingguan_bulanan"
                                      ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                      : "hover:bg-slate-800 text-slate-300"
                                  }`}
                                  id="mobile-nav-rekap_mingguan_bulanan"
                                >
                                  <div className="flex items-center gap-3">
                                    <CalendarDays className="w-4 h-4 shrink-0 text-orange-400" />
                                    <span>Rekap Mingguan & Bulanan</span>
                                  </div>
                                </button>

                                {(currentUser?.jabatan === "Sekretaris" ||
                                  (currentUser?.jabatan ===
                                    "Kepala Subbagian" &&
                                    currentUser?.divisi ===
                                      "Keuangan, Umum, dan Logistik")) && (
                                  <button
                                    onClick={() => {
                                      setActiveTab("laporan_pengamanan");
                                      setIsMobileMenuOpen(false);
                                      syncDataFromStorage();
                                    }}
                                    className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl text-xs font-semibold transition-all cursor-pointer ${
                                      activeTab === "laporan_pengamanan"
                                        ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                        : "hover:bg-slate-800 text-slate-300"
                                    }`}
                                  >
                                    <div className="flex items-center gap-3">
                                      <ShieldCheck className="w-4 h-4 shrink-0 text-amber-500" />
                                      <span>Laporan Pengamanan</span>
                                    </div>
                                  </button>
                                )}

                                {currentUser?.jabatan === "Kepala Subbagian" &&
                                  currentUser?.divisi === "Hukum dan SDM" && (
                                    <button
                                      onClick={() => {
                                        setActiveTab(
                                          "verifikasi_tenaga_pendukung",
                                        );
                                        setIsMobileMenuOpen(false);
                                        syncDataFromStorage();
                                      }}
                                      className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
                                        activeTab ===
                                        "verifikasi_tenaga_pendukung"
                                          ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                          : "hover:bg-slate-800 text-slate-300"
                                      }`}
                                      id="mobile-nav-review-pendukung"
                                    >
                                      <div className="flex items-center gap-3">
                                        <CheckCircle className="w-4 h-4 shrink-0 text-orange-400" />
                                        <span>Verifikasi Pendukung</span>
                                      </div>
                                      {incomingPendukungReportsToReview.length >
                                        0 && (
                                        <span className="bg-rose-500 text-white font-mono text-[9px] px-1.5 py-0.5 rounded-full font-bold shrink-0">
                                          {
                                            incomingPendukungReportsToReview.length
                                          }
                                        </span>
                                      )}
                                    </button>
                                  )}
                              </>
                            )}

                          <div className="pt-6 pb-4 px-4">
                            <h3 className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-3">
                              Pengaturan & Akun
                            </h3>

                            <div className="space-y-1">
                              {!isSuperadmin && (
                                <>
                                  <button
                                    onClick={() => {
                                      setActiveTab("profile");
                                      setProfileMsg(null);
                                      setIsMobileMenuOpen(false);
                                    }}
                                    className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left cursor-pointer ${
                                      activeTab === "profile"
                                        ? "bg-white/10 text-white"
                                        : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                                    }`}
                                    id="mobile-nav-profile"
                                  >
                                    <User className="w-5 h-5 shrink-0" />
                                    <span className="flex-1">Profil Saya</span>
                                  </button>

                                  {/*
                                  <button
                                    onClick={() => {
                                      setActiveTab("galeri_foto");
                                      setIsMobileMenuOpen(false);
                                      syncDataFromStorage();
                                    }}
                                    className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left cursor-pointer ${
                                      activeTab === "galeri_foto"
                                        ? "bg-white/10 text-white"
                                        : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                                    }`}
                                  >
                                    <ImageIcon className="w-5 h-5 shrink-0" />
                                    <span className="flex-1">Galeri Foto</span>
                                  </button>
*/}
                                </>
                              )}

                              {(isSuperadmin ||
                                currentUser?.jabatan === "Operator" || (currentUser?.jabatan as any) === "Admin") && (
                                <>
                                  <button
                                    onClick={() => {
                                      setActiveTab("rekap_presensi");
                                      setIsMobileMenuOpen(false);
                                      syncDataFromStorage();
                                    }}
                                    className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left cursor-pointer ${
                                      activeTab === "rekap_presensi"
                                        ? "bg-white/10 text-white"
                                        : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                                    }`}
                                  >
                                    <ShieldCheck className="w-5 h-5 shrink-0" />
                                    <span className="flex-1">
                                      Rekap Presensi
                                    </span>
                                  </button>

                                  <button
                                    onClick={() => {
                                      setActiveTab("jadwal_tugas");
                                      setIsMobileMenuOpen(false);
                                      syncDataFromStorage();
                                    }}
                                    className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left cursor-pointer ${
                                      activeTab === "jadwal_tugas"
                                        ? "bg-white/10 text-white"
                                        : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                                    }`}
                                  >
                                    <Calendar className="w-5 h-5 shrink-0" />
                                    <span className="flex-1">
                                      Jadwal Tugas Khusus
                                    </span>
                                  </button>

                                  <button
                                    onClick={() => {
                                      setActiveTab("superadmin");
                                      setIsMobileMenuOpen(false);
                                      syncDataFromStorage();
                                    }}
                                    className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left cursor-pointer ${
                                      activeTab === "superadmin"
                                        ? "bg-white/10 text-white"
                                        : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                                    }`}
                                    id="mobile-nav-superadmin"
                                  >
                                    <Shield className="w-5 h-5 shrink-0" />
                                    <span className="flex-1">
                                      {currentUser?.jabatan === "Operator"
                                        ? "Manajemen User"
                                        : "Kontrol Sistem"}
                                    </span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Footer / Sign Out */}
                        <div
                          className="p-4 bg-slate-900 border-t border-slate-800 shrink-0"
                          id="mobile-drawer-footer"
                        >
                          <button
                            onClick={() => {
                              setIsMobileMenuOpen(false);
                              handleLogout();
                            }}
                            className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-white/5 hover:bg-red-500/10 text-slate-300 hover:text-red-400 transition-all font-medium text-sm border border-white/5 hover:border-red-500/20 rounded-2xl"
                            id="mobile-nav-logout"
                          >
                            <LogOut className="w-5 h-5 shrink-0" />
                            <span>Keluar Akun</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* MAIN PAGE VIEW CONTENT */}
                  <main className="flex-1 overflow-y-auto w-full px-3 sm:px-6 md:px-8 py-4 sm:py-6">
                    {quotaExceeded && (
                      <div className="mb-6 bg-amber-50 border border-amber-200 rounded-2xl p-5 shadow-xs text-amber-900 animate-in fade-in duration-300">
                        <div className="flex items-start gap-4">
                          <span className="p-2.5 bg-amber-100 text-amber-600 rounded-xl">
                            <Database className="w-5 h-5 flex-shrink-0" />
                          </span>
                          <div className="flex-1 space-y-1.5 min-w-0">
                            <h3 className="text-sm font-bold font-sans">
                              Batas Kuota Simpan Database Cloud Terlampaui (Mode
                              Offline Aktif)
                            </h3>
                            <p className="text-xs text-amber-800 leading-relaxed font-sans">
                              Aplikasi mendeteksi bahwa kuota tulis database
                              gratis Spark Plan harian Anda sementara ini telah
                              terlampaui (<strong>RESOURCE_EXHAUSTED</strong>).
                              Untuk menjamin sistem tetap handal dan data Anda
                              tidak hilang, aplikasi saat ini berjalan dalam{" "}
                              <strong>
                                Mode Cadangan Lokal &amp; Server-Side Recovery
                              </strong>
                              . Semua perubahan data disimpan dengan aman di
                              server backend serta penyimpanan lokal browser
                              Anda.
                            </p>
                            <div className="flex flex-wrap items-center gap-2.5 pt-1.5 font-sans">
                              <a
                                href="https://console.firebase.google.com/project/project-014e50b7-b5c6-4e4b-a44/firestore/databases/ai-studio-584747e2-00b7-481e-83d2-9c18bc523195/data?openUpgradeDialog=true"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 bg-amber-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg hover:bg-amber-700 transition"
                              >
                                Buka Konsol Database
                                <ExternalLink className="w-3" />
                              </a>
                              <button
                                onClick={() => {
                                  safeRemoveItem(window.localStorage, 
                                    "firestore_quota_exceeded",
                                  );
                                  safeRemoveItem(window.localStorage, 
                                    "firestore_quota_exceeded_time",
                                  );
                                  setQuotaExceeded(false);
                                }}
                                className="text-amber-800 text-[11px] font-bold border border-amber-200 bg-white px-3 py-1.5 rounded-lg hover:bg-amber-100 transition cursor-pointer"
                              >
                                Uji Coba Hubungkan Kembali
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TAB 1: DASHBOARD AND STATS RECAP */}
                    {(activeTab === "dashboard" ||
                      activeTab === "dashboard_stats") &&
                      (() => {
                        if (isMobile && activeTab === "dashboard") {
                          return (
                            <div className="space-y-6">
                              <MobileLauncher
                                currentUser={currentUser}
                                isSuperadmin={isSuperadmin}
                                setActiveTab={(tab) => {
                                  setActiveTab(tab);
                                  if (tab === "dashboard") {
                                    activateFullscreenAndWakeLock();
                                  }
                                  if (window.innerWidth < 768) {
                                    setIsMobileMenuOpen(false);
                                  }
                                }}
                                unreadMessagesCount={unreadMessagesCount}
                                activeUserReportsLength={
                                  activeUserReports.length
                                }
                                unreadUserReportsCount={unreadUserReportsCount}
                                onProfileClick={() => {
                                  if (currentUser) {
                                    setSelectedPegawaiId(currentUser.id);
                                    setActiveTab("beranda_pegawai");
                                  }
                                }}
                              />
                              <IntegratedInfographics
                                currentUser={currentUser}
                                isSuperadmin={isSuperadmin}
                                reports={reports}
                                latestPhotos={latestPhotos}
                                latestPhotoAlbums={latestPhotoAlbums}
                                users={users}
                                onNavigateTab={(tab, subTab) => {
                                  setActiveTab(tab);
                                  if (subTab) {
                                    setCompInitialTab(subTab as any);
                                  }
                                }}
                              />
                            </div>
                          );
                        }
                        if (
                          isSuperadmin ||
                          (currentUser?.jabatan as any) === "Admin" ||
                          (currentUser?.jabatan as any) === "Operator"
                        ) {
                          return (
                            <DashboardAnalitik
                              currentUser={currentUser}
                              isSuperadmin={isSuperadmin}
                              users={users}
                              reports={reports}
                              presensiRecords={presensiRecords}
                            />
                          );
                        }


                        const isPendukungDashboard =
                          (currentUser?.jabatan as any) === "Pegawai Pendukung" ||
                          ((currentUser?.jabatan as any) === "Operator" &&
                            currentUser?.operatorScope === "Pegawai Pendukung");
                        return (
                          <div className="space-y-4">
                            {isSuperadmin && (
                              <div className="flex bg-slate-100 p-1.5 rounded-xl border border-slate-200/50 w-full mb-4">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSuperDashboardView("regular")
                                  }
                                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                                    superDashboardView === "regular"
                                      ? "bg-white text-slate-900 shadow-sm"
                                      : "text-slate-500 hover:text-slate-700"
                                  }`}
                                >
                                  Dashboard Regulasi
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSuperDashboardView("pendukung")
                                  }
                                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                                    superDashboardView === "pendukung"
                                      ? "bg-teal-600 text-white shadow-sm"
                                      : "text-slate-500 hover:text-teal-700"
                                  }`}
                                >
                                  Dashboard Pendukung
                                </button>
                              </div>
                            )}
                            {isPendukungDashboard ? (
                              <div className="space-y-6 animate-in fade-in-50 duration-200">
                                {/* Custom Greeting Hero for Pegawai Pendukung */}
                                <div className="bg-gradient-to-r from-teal-600 to-emerald-600 rounded-3xl p-6 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                                  <div>
                                    <h2 className="text-lg md:text-xl font-bold font-sans">
                                      Portal Kinerja Pegawai Pendukung,{" "}
                                      {isSuperadmin
                                        ? "Administrator KPU"
                                        : currentUser?.namaLengkap}
                                      !
                                    </h2>
                                    <p className="text-xs text-teal-100 font-bold bg-teal-950/40 border border-teal-900/20 px-3 py-1 rounded inline-block mt-2 font-mono uppercase tracking-wider">
                                      Kepegawaian Dinas: Pegawai Pendukung KPU
                                    </p>
                                    <p className="text-xs text-teal-100 mt-2 font-sans">
                                      Sistem Informasi Pengawasan Mandiri &amp;
                                      Dokumentasi Kegiatan Terpadu Pegawai
                                      Pendukung KPU Kabupaten Wonogiri.
                                    </p>
                                  </div>
                                  {(() => {
                                    const shifts = jagatSaksanaShifts || [];
                                    const activeShift = shifts.find(
                                      (s: any) =>
                                        s.status === "aktif" && !s._deleted,
                                    );
                                    let activeUser = null;
                                    if (activeShift) {
                                      activeUser = users.find(
                                        (u) => u.id === activeShift.userId,
                                      );
                                    }
                                    if (activeUser) {
                                      return (
                                        <div className="bg-white/10 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/10 flex items-center gap-3 shrink-0 self-start md:self-auto font-sans">
                                          <div className="relative">
                                            <img
                                              src={
                                                activeUser.fotoProfile ||
                                                `https://ui-avatars.com/api/?name=${activeUser.namaLengkap}`
                                              }
                                              className="w-10 h-10 rounded-full object-cover border-2 border-white/20"
                                              alt="Petugas"
                                            />
                                            <span className="absolute -bottom-1 -right-1 w-3 h-3 bg-emerald-400 border-2 border-teal-900 rounded-full animate-pulse"></span>
                                          </div>
                                          <div>
                                            <p className="text-[10px] uppercase text-teal-200 font-bold font-mono">
                                              Aktif Bertugas
                                            </p>
                                            <p className="text-xs font-bold font-mono text-white mt-0.5">
                                              {activeUser.namaLengkap}
                                            </p>
                                          </div>
                                        </div>
                                      );
                                    } else {
                                      return (
                                        <div className="bg-white/10 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/10 flex items-center gap-2.5 shrink-0 self-start md:self-auto font-sans">
                                          <Shield className="w-5 h-5 text-teal-200" />
                                          <div>
                                            <p className="text-[10px] uppercase text-teal-200 font-bold font-mono">
                                              Aktif Bertugas
                                            </p>
                                            <p className="text-xs font-bold font-mono text-white mt-0.5">
                                              Tidak Ada
                                            </p>
                                          </div>
                                        </div>
                                      );
                                    }
                                  })()}
                                </div>

                                <IntegratedInfographics
                                  currentUser={currentUser}
                                  isSuperadmin={isSuperadmin}
                                  reports={reports}
                                  latestPhotos={latestPhotos}
                                  latestPhotoAlbums={latestPhotoAlbums}
                                  users={users}
                                  onNavigateTab={(tab, subTab) => {
                                    setActiveTab(tab);
                                    if (subTab) {
                                      setCompInitialTab(subTab as any);
                                    }
                                  }}
                                />

                                {/* Dashboard Metrics Cards (Info grafis Pegawai Pendukung) */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                  <div
                                    onClick={() => {
                                      if (!isSuperadmin && (currentUser?.jabatan as any) !== "Operator") {
                                        setEditingReport(null);
                                        setActiveTab("create_report");
                                        syncDataFromStorage();
                                      }
                                    }}
                                    title={!isSuperadmin && (currentUser?.jabatan as any) !== "Operator" ? "Buat Laporan Baru" : undefined}
                                    className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between min-h-[170px] h-full group text-left transition-all duration-200 ${
                                      !isSuperadmin && (currentUser?.jabatan as any) !== "Operator"
                                        ? "cursor-pointer hover:scale-[1.02] hover:border-teal-300 hover:ring-4 hover:ring-teal-50 hover:shadow-md active:scale-[0.98]"
                                        : ""
                                    }`}
                                  >
                                    <div className="flex items-start justify-between w-full">
                                      <div className="space-y-1">
                                        <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider font-mono">
                                          {isSuperadmin ||
                                          (currentUser?.jabatan as any) === "Operator"
                                            ? "Total Laporan"
                                            : "Laporan Harian Saya"}
                                        </p>
                                        <p className="text-3xl font-black text-slate-900 font-mono tracking-tight leading-none mt-1">
                                          {isSuperadmin ||
                                          (currentUser?.jabatan as any) === "Operator"
                                            ? reports.filter(
                                                (r: any) =>
                                                  !r._deleted &&
                                                  activeUsers.some(
                                                    (u) => u.id === r.userId,
                                                  ) &&
                                                  (r.authorRole ===
                                                    "Pegawai Pendukung" ||
                                                    activeUsers.find(
                                                      (u) => u.id === r.userId,
                                                    )?.jabatan ===
                                                      "Pegawai Pendukung"),
                                              ).length
                                            : activeUserReports.length}
                                        </p>
                                      </div>
                                      <div className="p-3 bg-teal-50 text-teal-600 rounded-xl group-hover:scale-105 transition-transform shrink-0">
                                        <FileText className="w-6 h-6" />
                                      </div>
                                    </div>
                                    <div className="mt-3 space-y-2">
                                      <p className="text-[11px] text-slate-500 leading-relaxed">
                                        {isSuperadmin ||
                                        (currentUser?.jabatan as any) === "Operator"
                                          ? "Akumulasi laporan kerja harian seluruh anggota tim pegawai pendukung."
                                          : "Jumlah keseluruhan laporan kerja harian yang telah berhasil Anda kirim ke verifikator."}
                                      </p>
                                      {!isSuperadmin &&
                                      (currentUser?.jabatan as any) !== "Operator" ? (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-teal-600">
                                          <span>✍️ Buat Laporan Baru</span>
                                          <span className="text-slate-400 font-normal">Form Input</span>
                                        </div>
                                      ) : (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-slate-500">
                                          <span>👁️ Hanya Tinjau</span>
                                          <span className="text-slate-400 font-normal">Superadmin/Operator</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  <div
                                    onClick={() => {
                                      if (!isSuperadmin && (currentUser?.jabatan as any) !== "Operator") {
                                        setActiveReportSubTab("Pending");
                                        setActiveTab("reports_list");
                                        syncDataFromStorage();
                                      }
                                    }}
                                    title={!isSuperadmin && (currentUser?.jabatan as any) !== "Operator" ? "Buka Laporan Menunggu Verifikasi" : undefined}
                                    className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between min-h-[170px] h-full group text-left transition-all duration-200 ${
                                      !isSuperadmin && (currentUser?.jabatan as any) !== "Operator"
                                        ? "cursor-pointer hover:scale-[1.02] hover:border-orange-300 hover:ring-4 hover:ring-orange-50 hover:shadow-md active:scale-[0.98]"
                                        : ""
                                    }`}
                                  >
                                    <div className="flex items-start justify-between w-full">
                                      <div className="space-y-1">
                                        <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider font-mono">
                                          Menunggu Verifikasi
                                        </p>
                                        <p className="text-3xl font-black text-slate-900 font-mono tracking-tight leading-none mt-1">
                                          {isSuperadmin ||
                                          (currentUser?.jabatan as any) === "Operator"
                                            ? reports.filter(
                                                (r: any) =>
                                                  !r._deleted &&
                                                  r.status === "Pending" &&
                                                  activeUsers.some(
                                                    (u) => u.id === r.userId,
                                                  ) &&
                                                  (r.authorRole ===
                                                    "Pegawai Pendukung" ||
                                                    activeUsers.find(
                                                      (u) => u.id === r.userId,
                                                    )?.jabatan ===
                                                      "Pegawai Pendukung"),
                                              ).length
                                            : activeUserReports.filter(
                                                (r) => r.status === "Pending",
                                              ).length}
                                        </p>
                                      </div>
                                      <div className="p-3 bg-orange-50 text-orange-600 rounded-xl group-hover:scale-105 transition-transform shrink-0">
                                        <Clock className="w-6 h-6" />
                                      </div>
                                    </div>
                                    <div className="mt-3 space-y-2">
                                      <p className="text-[11px] text-slate-500 leading-relaxed">
                                        {isSuperadmin ||
                                        (currentUser?.jabatan as any) === "Operator"
                                          ? "Laporan yang baru dikirim oleh staf pendukung dan belum sempat diverifikasi."
                                          : "Laporan harian yang sudah dikirim dan sedang mengantre untuk diperiksa & dinilai."}
                                      </p>
                                      {!isSuperadmin &&
                                      (currentUser?.jabatan as any) !== "Operator" ? (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-orange-600">
                                          <span>📋 Periksa Antrean Status</span>
                                          <span className="text-slate-400 font-normal">Lihat Daftar</span>
                                        </div>
                                      ) : (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-slate-500">
                                          <span>👁️ Hanya Tinjau</span>
                                          <span className="text-slate-400 font-normal">Superadmin/Operator</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  <div
                                    onClick={() => {
                                      if (!isSuperadmin && (currentUser?.jabatan as any) !== "Operator") {
                                        setActiveReportSubTab("Arsip Laporan");
                                        setActiveTab("reports_list");
                                        syncDataFromStorage();
                                      }
                                    }}
                                    title={!isSuperadmin && (currentUser?.jabatan as any) !== "Operator" ? "Buka Arsip Laporan" : undefined}
                                    className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between min-h-[170px] h-full group text-left transition-all duration-200 ${
                                      !isSuperadmin && (currentUser?.jabatan as any) !== "Operator"
                                        ? "cursor-pointer hover:scale-[1.02] hover:border-amber-300 hover:ring-4 hover:ring-amber-50 hover:shadow-md active:scale-[0.98]"
                                        : ""
                                    }`}
                                  >
                                    <div className="flex items-start justify-between w-full">
                                      <div className="space-y-1">
                                        <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider font-mono">
                                          Rata-rata Rating
                                        </p>
                                        <p className="text-3xl font-black text-slate-900 font-mono tracking-tight leading-none mt-1">
                                          {isSuperadmin ||
                                          (currentUser?.jabatan as any) === "Operator"
                                            ? (() => {
                                                const reps = reports.filter(
                                                  (r: any) =>
                                                    !r._deleted &&
                                                    r.status === "Disetujui" &&
                                                    activeUsers.some(
                                                      (u) => u.id === r.userId,
                                                    ) &&
                                                    (r.authorRole ===
                                                      "Pegawai Pendukung" ||
                                                      activeUsers.find(
                                                        (u) =>
                                                          u.id === r.userId,
                                                      )?.jabatan ===
                                                        "Pegawai Pendukung"),
                                                );
                                                return reps.length > 0
                                                  ? (
                                                      reps.reduce(
                                                        (acc, r: any) =>
                                                          acc +
                                                          (r.rating || 0),
                                                        0,
                                                      ) / reps.length
                                                    ).toFixed(1)
                                                  : "0.0";
                                              })()
                                            : averageUserRating}
                                        </p>
                                      </div>
                                      <div className="p-3 bg-amber-50 text-amber-500 rounded-xl group-hover:scale-105 transition-transform shrink-0">
                                        <Star className="w-6 h-6 fill-amber-400 text-amber-500" />
                                      </div>
                                    </div>
                                    <div className="mt-3 space-y-2">
                                      <p className="text-[11px] text-slate-500 leading-relaxed">
                                        {isSuperadmin ||
                                        (currentUser?.jabatan as any) === "Operator"
                                          ? "Rata-rata akumulasi bintang penilaian kinerja fungsional yang diberikan atasan."
                                          : "Nilai rata-rata dari seluruh laporan harian Anda yang telah diverifikasi dan diberi bintang."}
                                      </p>
                                      {!isSuperadmin &&
                                      (currentUser?.jabatan as any) !== "Operator" ? (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-amber-600">
                                          <span>⭐ Buka Arsip &amp; Bintang</span>
                                          <span className="text-slate-400 font-normal">Riwayat Kerja</span>
                                        </div>
                                      ) : (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-slate-500">
                                          <span>👁️ Hanya Tinjau</span>
                                          <span className="text-slate-400 font-normal">Superadmin/Operator</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  <div
                                    onClick={() => {
                                      if (!isSuperadmin && (currentUser?.jabatan as any) !== "Operator") {
                                        setActiveTab("presensi_user");
                                        syncDataFromStorage();
                                      }
                                    }}
                                    title={!isSuperadmin && (currentUser?.jabatan as any) !== "Operator" ? "Buka Presensi Kehadiran" : undefined}
                                    className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between min-h-[170px] h-full group text-left transition-all duration-200 ${
                                      !isSuperadmin && (currentUser?.jabatan as any) !== "Operator"
                                        ? "cursor-pointer hover:scale-[1.02] hover:border-indigo-300 hover:ring-4 hover:ring-indigo-50 hover:shadow-md active:scale-[0.98]"
                                        : ""
                                    }`}
                                  >
                                    <div className="flex items-start justify-between w-full">
                                      <div className="space-y-1">
                                        <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider font-mono">
                                          Total Staf Pendukung
                                        </p>
                                        <p className="text-3xl font-black text-slate-900 font-mono tracking-tight leading-none mt-1">
                                          {
                                            activeUsers.filter(
                                              (u) =>
                                                u.jabatan === "Pegawai Pendukung",
                                            ).length
                                          }
                                        </p>
                                      </div>
                                      <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl group-hover:scale-105 transition-transform shrink-0">
                                        <User className="w-6 h-6" />
                                      </div>
                                    </div>
                                    <div className="mt-3 space-y-2">
                                      <p className="text-[11px] text-slate-500 leading-relaxed">
                                        {isSuperadmin ||
                                        (currentUser?.jabatan as any) === "Operator"
                                          ? "Jumlah total pegawai pendukung yang saat ini terdaftar aktif di dalam sistem."
                                          : "Menu presensi kehadiran harian mandiri (Check-in/Check-out) untuk kehadiran hari ini."}
                                      </p>
                                      {!isSuperadmin &&
                                      (currentUser?.jabatan as any) !== "Operator" ? (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-indigo-600">
                                          <span>📅 Buka Presensi Mandiri</span>
                                          <span className="text-slate-400 font-normal">Check-in/out</span>
                                        </div>
                                      ) : (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-slate-500">
                                          <span>👁️ Hanya Tinjau</span>
                                          <span className="text-slate-400 font-normal">Superadmin/Operator</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* Activity Feed for Pegawai Pendukung */}
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 font-sans">
                                  <div 
                                    className="bg-white border border-slate-200 rounded-2xl p-6 lg:col-span-2 shadow-xs flex flex-col justify-between"
                                    style={{
                                      height: dashboardLeaderboardHeight ? `${dashboardLeaderboardHeight}px` : "auto"
                                    }}
                                  >
                                    <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
                                      <div>
                                        <h3 className="font-bold text-slate-900 text-sm font-sans">
                                          Riwayat Output Pegawai Pendukung
                                        </h3>
                                        <p className="text-[10px] text-slate-400">
                                          Daftar penugasan harian pendukung yang disetujui Kepala Subbagian
                                        </p>
                                      </div>
                                      <span className="text-[10px] bg-teal-50 text-teal-700 px-2.5 py-0.5 rounded font-mono font-bold border border-teal-100">
                                        Terverifikasi
                                      </span>
                                    </div>

                                    <div className="flex-1 overflow-y-auto pr-1.5 custom-scrollbar divide-y divide-slate-100 mt-4 space-y-3 font-sans text-xs min-h-0">
                                      {verifiedPendukungReports.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center h-full py-12 text-center text-slate-400">
                                          <p className="italic">Belum ada output terverifikasi.</p>
                                        </div>
                                      ) : (
                                        verifiedPendukungReports.map((rep) => (
                                          <div key={rep.id} className="pt-3 first:pt-0 pb-3 last:pb-0 hover:bg-slate-50/50 rounded-lg px-2 transition-all">
                                            <h4 className="font-bold text-slate-800 text-xs truncate" title={rep.judul}>
                                              {rep.judul}
                                            </h4>
                                            <p className="text-[11px] text-slate-500 truncate mt-0.5 leading-relaxed" title={rep.uraian}>
                                              {rep.uraian}
                                            </p>
                                            <div className="flex items-center gap-1.5 mt-1.5 text-[10px] text-slate-500 font-medium">
                                              <span className="text-amber-500 font-bold flex items-center shrink-0">
                                                {"★".repeat(rep.rating || 0)}
                                              </span>
                                              <span className="text-slate-300 shrink-0">•</span>
                                              <span className="truncate max-w-[140px] text-slate-600" title={rep.authorName || "Pegawai Pendukung"}>
                                                {rep.authorName || "Pegawai Pendukung"}
                                              </span>
                                            </div>
                                          </div>
                                        ))
                                      )}
                                    </div>
                                  </div>

                                  {/* Right column sidebar: Quick Guidelines for Pegawai Pendukung */}
                                  <div className="space-y-6">
                                    {/* Top Performers Leaderboard Widget for Pegawai Pendukung */}
                                    <div ref={dashboardLeaderboardRefCallback} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
                                      <div>
                                        <h3 className="font-bold text-slate-900 text-sm font-sans flex items-center gap-2">
                                          <span className="text-teal-600 text-base">
                                            🏆
                                          </span>
                                          Peringkat Kinerja Pendukung
                                        </h3>
                                        <p className="text-[10px] text-slate-400">
                                          Peringkat pegawai pendukung
                                          berdasarkan bintang verifikasi Kasubag
                                          Hukum &amp; SDM dan penilaian presensi.
                                        </p>
                                      </div>

                                      <div className="space-y-2.5">
                                        {pegawaiPendukungStarStats.length === 0 ? (
                                          <p className="text-slate-450 text-xs text-center py-4">
                                            Belum ada peringkat terhitung.
                                          </p>
                                        ) : (
                                          pegawaiPendukungStarStats.map((u, idx) => {
                                            const rankMedals = [
                                              "🥇",
                                              "🥈",
                                              "🥉",
                                            ];
                                            return (
                                              <div
                                                key={u.id}
                                                className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-100 transition-colors"
                                              >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                  <span className="text-xs font-mono font-bold text-slate-400 w-5 text-center">
                                                    {idx < 3
                                                      ? rankMedals[idx]
                                                      : `${idx + 1}`}
                                                  </span>
                                                  <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 overflow-hidden shrink-0">
                                                    <img
                                                      src={resolveProfileImage(
                                                        u.fotoProfile ||
                                                          u.fotoProfileAsli,
                                                        u.namaLengkap,
                                                      )}
                                                      className="w-full h-full object-cover"
                                                    />
                                                  </div>
                                                  <div className="min-w-0 flex-1">
                                                    <h4 className="font-bold text-slate-900 text-[11px] truncate leading-tight">
                                                      {u.namaLengkap}
                                                    </h4>
                                                    <p className="text-[9px] text-slate-500 font-medium truncate mt-0.5">
                                                      {u.divisi ||
                                                        "Pegawai Pendukung"}
                                                    </p>
                                                  </div>
                                                </div>
                                                <div className="text-right shrink-0">
                                                  <div className="flex items-center gap-0.5 justify-end">
                                                    <Star className="w-3 text-amber-500 fill-amber-500" />
                                                    <span className="font-mono font-black text-xs text-slate-950">
                                                      {u.totalStars}
                                                    </span>
                                                  </div>
                                                  <p className="text-[8px] text-slate-400 font-mono">
                                                    Ditinjau:{" "}
                                                    {u.approvedCount}
                                                  </p>
                                                </div>
                                              </div>
                                            );
                                          })
                                        )}
                                      </div>
                                    </div>

                                    <div className="bg-gradient-to-br from-indigo-900 via-slate-900 to-indigo-950 text-white rounded-2xl p-6 space-y-4 shadow-sm border border-slate-800 font-sans">
                                      <div className="flex items-center gap-2">
                                        <Shield className="w-5 h-5 text-indigo-400" />
                                        <h4 className="font-bold text-xs uppercase tracking-wider font-mono text-indigo-400 font-sans">
                                          Pilar Kinerja Pendukung
                                        </h4>
                                      </div>
                                      <p className="text-[11px] text-slate-300 leading-relaxed font-sans">
                                        Pegawai Pendukung KPU memiliki status
                                        penugasan khusus di bawah pengawasan
                                        Kepala Subbagian Hukum &amp; SDM.
                                        Seluruh kewajiban pelaporan dan
                                        koordinasi visual dipantau secara
                                        berkala melalui sistem evaluasi mandiri
                                        ini.
                                      </p>
                                      <div className="border-t border-slate-800 pt-3 space-y-2 text-[10px] text-slate-400 font-mono">
                                        <p className="flex justify-between">
                                          <span>Status Penugasan:</span>
                                          <span className="text-white font-bold">
                                            Hukum &amp; SDM
                                          </span>
                                        </p>
                                        <p className="flex justify-between">
                                          <span>Verifikator Langsung:</span>
                                          <span className="text-white font-bold">
                                            Kasubag Hukum &amp; SDM
                                          </span>
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ) : (!isSuperadmin && (currentUser?.jabatan === "Kepala Subbagian" || currentUser?.jabatan === "Sekretaris")) ? (
                              <DashboardVerifier
                                currentUser={currentUser!}
                                reports={reports}
                                users={users}
                                onNavigateTab={(tab, subTab) => {
                                  setActiveTab(tab);
                                  if (subTab) {
                                    setCompInitialTab(subTab as any);
                                  }
                                }}
                              />
                            ) : (
                              <div className="space-y-6 animate-in fade-in-50 duration-200">

                                {/* Greeting Hero - Command Center */}
                                <div className="bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
                                  {/* Subtle decorative background glow */}
                                  <div className="absolute right-0 top-0 w-80 h-80 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />

                                  <div className="relative z-10 space-y-2">
                                    <h2 className="text-xl md:text-2xl font-black font-sans tracking-tight text-white mt-1">
                                      Selamat Datang,{" "}
                                      <span className="text-orange-400">
                                        {isSuperadmin
                                          ? "Administrator Utama KPU"
                                          : currentUser?.namaLengkap}
                                      </span>
                                      .
                                    </h2>
                                    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-3 inline-block">
                                      <p className="text-[11px] md:text-xs text-slate-300 font-sans">
                                        <span className="font-bold text-emerald-400">👔 Info Seragam:</span> Pastikan Anda mengenakan <span className="font-bold text-white">{getDailyUniformAndQuote().uniform}</span> hari ini.
                                      </p>
                                      <p className="text-[11px] md:text-xs text-orange-200/90 font-sans mt-1.5 italic">
                                        "{getDailyUniformAndQuote().quote}"
                                      </p>
                                    </div>

                                  </div>

                                  {(() => {
                                    const shifts = jagatSaksanaShifts || [];
                                    const activeShift = shifts.find(
                                      (s: any) =>
                                        s.status === "aktif" && !s._deleted,
                                    );
                                    let activeUser = null;
                                    if (activeShift) {
                                      activeUser = users.find(
                                        (u) => u.id === activeShift.userId,
                                      );
                                    }
                                    if (activeUser) {
                                      return (
                                        <div className="relative z-10 bg-white/5 backdrop-blur-md px-5 py-4 rounded-2xl border border-white/10 flex items-center gap-3.5 shrink-0 self-start md:self-auto font-sans shadow-lg">
                                          <div className="relative">
                                            <img
                                              src={
                                                activeUser.fotoProfile ||
                                                `https://ui-avatars.com/api/?name=${activeUser.namaLengkap}`
                                              }
                                              className="w-12 h-12 rounded-full object-cover border-2 border-indigo-500/50"
                                              alt="Petugas"
                                            />
                                            <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-500 border-2 border-slate-900 rounded-full animate-pulse"></span>
                                          </div>
                                          <div>
                                            <p className="text-[9px] uppercase text-slate-400 font-bold font-mono tracking-widest">
                                              Aktif Bertugas
                                            </p>
                                            <p className="text-sm font-bold font-mono text-white mt-0.5">
                                              {activeUser.namaLengkap}
                                            </p>
                                          </div>
                                        </div>
                                      );
                                    } else {
                                      return (
                                        <div className="relative z-10 bg-white/5 backdrop-blur-md px-5 py-4 rounded-2xl border border-white/10 flex items-center gap-3.5 shrink-0 self-start md:self-auto font-sans shadow-lg">
                                          <div className="p-2.5 bg-slate-500/20 text-slate-400 rounded-xl">
                                            <Shield className="w-5 h-5" />
                                          </div>
                                          <div>
                                            <p className="text-[9px] uppercase text-slate-400 font-bold font-mono tracking-widest">
                                              Aktif Bertugas
                                            </p>
                                            <p className="text-sm font-bold font-mono text-white mt-0.5">
                                              Tidak Ada
                                            </p>
                                          </div>
                                        </div>
                                      );
                                    }
                                  })()}
                                </div>

                                <IntegratedInfographics
                                  currentUser={currentUser}
                                  isSuperadmin={isSuperadmin}
                                  reports={reports}
                                  latestPhotos={latestPhotos}
                                  latestPhotoAlbums={latestPhotoAlbums}
                                  users={users}
                                  onNavigateTab={(tab, subTab) => {
                                    setActiveTab(tab);
                                    if (subTab) {
                                      setCompInitialTab(subTab as any);
                                    }
                                  }}
                                />

                                {/* Dashboard Metrics Cards */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                  {/* Card 1: Laporan Dikirim */}
                                  <div
                                    onClick={() => {
                                      if (!isSuperadmin && (currentUser?.jabatan as any) !== "Operator") {
                                        setEditingReport(null);
                                        setActiveTab("create_report");
                                        syncDataFromStorage();
                                      }
                                    }}
                                    title={!isSuperadmin && (currentUser?.jabatan as any) !== "Operator" ? "Buat Laporan Baru" : undefined}
                                    className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between min-h-[170px] h-full group text-left transition-all duration-200 ${
                                      !isSuperadmin && (currentUser?.jabatan as any) !== "Operator"
                                        ? "cursor-pointer hover:scale-[1.02] hover:border-teal-300 hover:ring-4 hover:ring-teal-50 hover:shadow-md active:scale-[0.98]"
                                        : ""
                                    }`}
                                  >
                                    <div className="flex items-start justify-between w-full">
                                      <div className="space-y-1">
                                        <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider font-mono">
                                          Total Laporan Dikirim
                                        </p>
                                        <p className="text-3xl font-black text-slate-900 font-mono tracking-tight leading-none mt-1">
                                          {isSuperadmin ||
                                          (currentUser?.jabatan as any) === "Operator"
                                            ? dashboardReports.length
                                            : activeUserReports.length}
                                        </p>
                                      </div>
                                      <div className="p-3 bg-teal-50 border border-teal-100/50 text-teal-600 rounded-xl group-hover:scale-105 transition-transform shrink-0">
                                        <FileText className="w-6 h-6" />
                                      </div>
                                    </div>
                                    <div className="mt-3 space-y-2">
                                      <p className="text-[11px] text-slate-500 leading-relaxed">
                                        {isSuperadmin ||
                                        (currentUser?.jabatan as any) === "Operator"
                                          ? "Total akumulasi berkas log capaian kinerja harian seluruh pegawai terdaftar."
                                          : "Jumlah laporan harian Anda yang telah tercatat dan tersimpan aman di sistem."}
                                      </p>
                                      {!isSuperadmin &&
                                      (currentUser?.jabatan as any) !== "Operator" ? (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-teal-600">
                                          <span>✍️ Buat Laporan Baru</span>
                                          <span className="text-slate-400 font-normal">Form Input</span>
                                        </div>
                                      ) : (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-slate-500">
                                          <span>👁️ Hanya Tinjau</span>
                                          <span className="text-slate-400 font-normal">Superadmin/Operator</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {/* Card 2: Menunggu Verifikasi */}
                                  <div
                                    onClick={() => {
                                      if (!isSuperadmin && (currentUser?.jabatan as any) !== "Operator") {
                                        setActiveReportSubTab("Pending");
                                        setActiveTab("reports_list");
                                        syncDataFromStorage();
                                      }
                                    }}
                                    title={!isSuperadmin && (currentUser?.jabatan as any) !== "Operator" ? "Buka Laporan Menunggu Verifikasi" : undefined}
                                    className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between min-h-[170px] h-full group text-left transition-all duration-200 ${
                                      !isSuperadmin && (currentUser?.jabatan as any) !== "Operator"
                                        ? "cursor-pointer hover:scale-[1.02] hover:border-orange-300 hover:ring-4 hover:ring-orange-50 hover:shadow-md active:scale-[0.98]"
                                        : ""
                                    }`}
                                  >
                                    <div className="flex items-start justify-between w-full">
                                      <div className="space-y-1">
                                        <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider font-mono">
                                          Menunggu Verifikasi
                                        </p>
                                        <p className="text-3xl font-black text-slate-900 font-mono tracking-tight leading-none mt-1">
                                          {isSuperadmin ||
                                          (currentUser?.jabatan as any) === "Operator"
                                            ? dashboardReports.filter(
                                                (r) => r.status === "Pending",
                                              ).length
                                            : activeUserReports.filter(
                                                (r) => r.status === "Pending",
                                              ).length}
                                        </p>
                                      </div>
                                      <div className="p-3 bg-orange-50 border border-orange-100/50 text-orange-600 rounded-xl group-hover:scale-105 transition-transform shrink-0">
                                        <Clock className="w-6 h-6" />
                                      </div>
                                    </div>
                                    <div className="mt-3 space-y-2">
                                      <p className="text-[11px] text-slate-500 leading-relaxed">
                                        {isSuperadmin ||
                                        (currentUser?.jabatan as any) === "Operator"
                                          ? "Laporan harian pegawai yang baru dikirim dan sedang menunggu penilaian serta verifikasi."
                                          : "Laporan harian Anda yang sudah dikirim dan sedang mengantre untuk diperiksa & dinilai."}
                                      </p>
                                      {!isSuperadmin &&
                                      (currentUser?.jabatan as any) !== "Operator" ? (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-orange-600">
                                          <span>📋 Periksa Antrean Status</span>
                                          <span className="text-slate-400 font-normal">Lihat Daftar</span>
                                        </div>
                                      ) : (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-slate-500">
                                          <span>👁️ Hanya Tinjau</span>
                                          <span className="text-slate-400 font-normal">Superadmin/Operator</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {/* Card 3: Rata-rata Rating */}
                                  <div
                                    onClick={() => {
                                      if (!isSuperadmin && (currentUser?.jabatan as any) !== "Operator") {
                                        setActiveReportSubTab("Arsip Laporan");
                                        setActiveTab("reports_list");
                                        syncDataFromStorage();
                                      }
                                    }}
                                    title={!isSuperadmin && (currentUser?.jabatan as any) !== "Operator" ? "Buka Arsip Laporan" : undefined}
                                    className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between min-h-[170px] h-full group text-left transition-all duration-200 ${
                                      !isSuperadmin && (currentUser?.jabatan as any) !== "Operator"
                                        ? "cursor-pointer hover:scale-[1.02] hover:border-amber-300 hover:ring-4 hover:ring-amber-50 hover:shadow-md active:scale-[0.98]"
                                        : ""
                                    }`}
                                  >
                                    <div className="flex items-start justify-between w-full">
                                      <div className="space-y-1">
                                        <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider font-mono">
                                          Rata-rata Rating
                                        </p>
                                        <p className="text-3xl font-black text-slate-900 font-mono tracking-tight leading-none mt-1">
                                          {isSuperadmin ||
                                          (currentUser?.jabatan as any) === "Operator"
                                            ? dashboardReports.filter(
                                                (r) =>
                                                  r.status === "Disetujui" &&
                                                  r.rating,
                                              ).length > 0
                                              ? (
                                                  dashboardReports
                                                    .filter(
                                                      (r) =>
                                                        r.status ===
                                                          "Disetujui" &&
                                                        r.rating,
                                                    )
                                                    .reduce(
                                                      (sum, r) =>
                                                        sum + (r.rating || 0),
                                                      0,
                                                    ) /
                                                  dashboardReports.filter(
                                                    (r) =>
                                                      r.status ===
                                                        "Disetujui" && r.rating,
                                                  ).length
                                                ).toFixed(1)
                                              : "0.0"
                                            : averageUserRating}
                                        </p>
                                      </div>
                                      <div className="p-3 bg-amber-50 border border-amber-100/50 text-amber-500 rounded-xl group-hover:scale-105 transition-transform shrink-0">
                                        <Star className="w-6 h-6 fill-amber-300" />
                                      </div>
                                    </div>
                                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-1.5">
                                      <div className="flex gap-0.5 shrink-0">
                                        {Array.from({ length: 5 }).map(
                                          (_, i) => {
                                            const val = parseFloat(
                                              isSuperadmin ||
                                                currentUser?.jabatan ===
                                                  "Operator"
                                                ? dashboardReports.filter(
                                                    (r) =>
                                                      r.status ===
                                                        "Disetujui" && r.rating,
                                                  ).length > 0
                                                  ? (
                                                      dashboardReports
                                                        .filter(
                                                          (r) =>
                                                            r.status ===
                                                              "Disetujui" &&
                                                            r.rating,
                                                        )
                                                        .reduce(
                                                          (sum, r) =>
                                                            sum +
                                                            (r.rating || 0),
                                                          0,
                                                        ) /
                                                      dashboardReports.filter(
                                                        (r) =>
                                                          r.status ===
                                                            "Disetujui" &&
                                                          r.rating,
                                                      ).length
                                                    ).toFixed(1)
                                                  : "0.0"
                                                : averageUserRating,
                                            );
                                            return (
                                              <Star
                                                key={i}
                                                className={`w-3 h-3 ${i < Math.round(val) ? "text-amber-500 fill-amber-400" : "text-slate-200 fill-none"}`}
                                              />
                                            );
                                          },
                                        )}
                                      </div>
                                      <span className="text-[9px] font-black text-amber-800 uppercase tracking-wider font-mono bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100">
                                        {(() => {
                                          const val = parseFloat(
                                            isSuperadmin ||
                                              (currentUser?.jabatan as any) ===
                                                "Operator"
                                              ? dashboardReports.filter(
                                                  (r) =>
                                                    r.status === "Disetujui" &&
                                                    r.rating,
                                                ).length > 0
                                                ? (
                                                    dashboardReports
                                                      .filter(
                                                        (r) =>
                                                          r.status ===
                                                            "Disetujui" &&
                                                          r.rating,
                                                      )
                                                      .reduce(
                                                        (sum, r) =>
                                                          sum + (r.rating || 0),
                                                        0,
                                                      ) /
                                                    dashboardReports.filter(
                                                      (r) =>
                                                        r.status ===
                                                          "Disetujui" &&
                                                        r.rating,
                                                    ).length
                                                  ).toFixed(1)
                                                : "0.0"
                                              : averageUserRating,
                                          );
                                          return val >= 4.5
                                            ? "Unggul"
                                            : val >= 3.5
                                              ? "Baik"
                                              : val > 0
                                                ? "Cukup"
                                                : "N/A";
                                        })()}
                                      </span>
                                    </div>
                                    <div className="mt-3 space-y-2">
                                      <p className="text-[11px] text-slate-500 leading-relaxed">
                                        {isSuperadmin ||
                                        (currentUser?.jabatan as any) === "Operator"
                                          ? "Rata-rata akumulasi bintang penilaian kinerja fungsional yang diberikan atasan."
                                          : "Nilai rata-rata dari seluruh laporan harian Anda yang telah diverifikasi dan diberi bintang."}
                                      </p>
                                      {!isSuperadmin &&
                                      (currentUser?.jabatan as any) !== "Operator" ? (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-amber-600">
                                          <span>⭐ Buka Arsip &amp; Bintang</span>
                                          <span className="text-slate-400 font-normal">Riwayat Kerja</span>
                                        </div>
                                      ) : (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-slate-500">
                                          <span>👁️ Hanya Tinjau</span>
                                          <span className="text-slate-400 font-normal">Superadmin/Operator</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {/* Card 4: Karyawan Aktif dengan Avatar Bubbles */}
                                  <div
                                    onClick={() => {
                                      if (!isSuperadmin && (currentUser?.jabatan as any) !== "Operator") {
                                        setActiveTab("presensi_user");
                                        syncDataFromStorage();
                                      }
                                    }}
                                    title={!isSuperadmin && (currentUser?.jabatan as any) !== "Operator" ? "Buka Presensi Kehadiran" : undefined}
                                    className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between min-h-[170px] h-full group text-left transition-all duration-200 ${
                                      !isSuperadmin && (currentUser?.jabatan as any) !== "Operator"
                                        ? "cursor-pointer hover:scale-[1.02] hover:border-indigo-300 hover:ring-4 hover:ring-indigo-50 hover:shadow-md active:scale-[0.98]"
                                        : ""
                                    }`}
                                  >
                                    <div className="flex items-start justify-between w-full">
                                      <div className="space-y-1">
                                        <p className="text-[10px] text-slate-400 uppercase font-black tracking-wider font-mono">
                                          Pegawai Terdaftar
                                        </p>
                                        <p className="text-3xl font-black text-slate-900 font-mono tracking-tight leading-none mt-1">
                                          {activeUsers.filter(
                                            (u) =>
                                              u.jabatan !== "Operator" &&
                                              u.username !== "Superadmin" &&
                                              u.jabatan !== "Pegawai Pendukung"
                                          ).length}
                                        </p>
                                      </div>
                                      <div className="p-3 bg-indigo-50 border border-indigo-100/50 text-indigo-600 rounded-xl group-hover:scale-105 transition-transform shrink-0">
                                        <Users className="w-6 h-6" />
                                      </div>
                                    </div>

                                    <div className="mt-3 space-y-2">
                                      <p className="text-[11px] text-slate-500 leading-relaxed">
                                        Pegawai terdaftar aktif di lingkup sekretariat ini. Klik untuk meninjau log presensi harian secara lengkap.
                                      </p>
                                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5">
                                      <div className="flex -space-x-1.5 overflow-hidden">
                                        {activeUsers
                                          .filter(
                                            (usr) =>
                                              usr.jabatan !== "Operator" &&
                                              usr.username !== "Superadmin" &&
                                              usr.jabatan !== "Pegawai Pendukung"
                                          )
                                          .slice(0, 4)
                                          .map((usr, i) => (
                                            <img
                                              key={usr.id || i}
                                              className="inline-block h-5 w-5 rounded-full ring-2 ring-white object-cover shadow-2xs shrink-0"
                                              src={resolveProfileImage(
                                                usr.fotoProfile ||
                                                  usr.fotoProfileAsli,
                                                usr.namaLengkap,
                                              )}
                                              referrerPolicy="no-referrer"
                                              alt={usr.namaLengkap}
                                              onError={(e) => {
                                                (
                                                  e.currentTarget as HTMLImageElement
                                                ).src =
                                                  `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(usr.namaLengkap || "staf")}`;
                                              }}
                                            />
                                          ))}
                                        {activeUsers.filter(
                                          (usr) =>
                                            usr.jabatan !== "Operator" &&
                                            usr.username !== "Superadmin" &&
                                            usr.jabatan !== "Pegawai Pendukung"
                                        ).length > 4 && (
                                          <span className="flex items-center justify-center h-5 w-5 rounded-full bg-slate-100 ring-2 ring-white text-[8px] font-black text-slate-600 shrink-0">
                                            +{activeUsers.filter(
                                              (usr) =>
                                                usr.jabatan !== "Operator" &&
                                                usr.username !== "Superadmin" &&
                                                usr.jabatan !== "Pegawai Pendukung"
                                            ).length - 4}
                                          </span>
                                        )}
                                      </div>
                                      <span className="text-[8px] font-mono font-bold text-slate-400 uppercase tracking-widest bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100">
                                        Live
                                      </span>
                                    </div>
                                    </div>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                  {/* Left Column: Unified stacked Live Feed items with independent scroll bars */}
                                  <div className="lg:col-span-2 h-auto space-y-4 flex flex-col">
                                    {/* Unique Dark Dashboard Header Bar */}
                                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md shrink-0 text-left">
                                      <div>
                                        <h3 className="font-extrabold text-white text-base font-sans flex items-center gap-2">
                                          <span>📡 Live Feed Dashboard</span>
                                          <span className="text-[9px] bg-red-500 text-white border border-red-400 px-2 py-0.5 rounded-full font-mono font-bold animate-pulse">
                                            LIVE
                                          </span>
                                        </h3>
                                        <p className="text-[10px] text-slate-300 font-sans leading-relaxed">
                                          Aktivitas penugasan harian, arsip
                                          dokumen sekretariat, dan rilis
                                          dokumentasi visual secara berkala
                                        </p>
                                      </div>

                                      {isSuperadmin && (
                                        <div className="flex items-center gap-2">
                                          <button
                                            onClick={() => {
                                              setNewFeedCategoryName("");
                                              setNewFeedCategoryDesc("");
                                              setIsAddingFeedCategory(true);
                                            }}
                                            className="text-[10px] bg-teal-600 hover:bg-teal-700 border border-teal-500 text-white px-2.5 py-1.5 rounded-lg font-bold flex items-center gap-1 transition-all cursor-pointer shadow-sm"
                                            title="Tambah Kategori Live Feed Baru"
                                          >
                                            <Plus className="w-3.5 h-3.5" />
                                            Kategori Baru
                                          </button>
                                          <button
                                            onClick={() => {
                                              setNewFeedItemTitle("");
                                              setNewFeedItemDesc("");
                                              setNewFeedItemAuthor(
                                                "Superadmin",
                                              );
                                              setNewFeedItemTag("Umum");
                                              setIsAddingFeedItem(true);
                                            }}
                                            className="text-[10px] bg-amber-600 hover:bg-amber-700 border border-amber-500 text-white px-2.5 py-1.5 rounded-lg font-bold flex items-center gap-1 transition-all cursor-pointer shadow-sm"
                                            title="Tambahkan Informasi/Item ke Live Feed"
                                          >
                                            <Plus className="w-3.5 h-3.5" />
                                            Hubungkan Item
                                          </button>
                                        </div>
                                      )}
                                    </div>

                                    {/* Tab Navigation */}
                                    <div className="flex gap-2 overflow-x-auto custom-scrollbar pb-1 pt-1 shrink-0">
                                      <button
                                        onClick={() =>
                                          setActiveLiveFeedTab("laporan")
                                        }
                                        className={`px-4 py-2 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                                          activeLiveFeedTab === "laporan"
                                            ? "bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-sm"
                                            : "bg-white text-slate-500 border border-slate-200 hover:bg-slate-50"
                                        }`}
                                      >
                                        📋 Laporan Terbaru
                                      </button>
                                      <button
                                        onClick={() =>
                                          setActiveLiveFeedTab("dokumen")
                                        }
                                        className={`px-4 py-2 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                                          activeLiveFeedTab === "dokumen"
                                            ? "bg-blue-50 text-blue-700 border border-blue-200 shadow-sm"
                                            : "bg-white text-slate-500 border border-slate-200 hover:bg-slate-50"
                                        }`}
                                      >
                                        📁 Dokumen Arsip
                                      </button>
                                      <button
                                        onClick={() =>
                                          setActiveLiveFeedTab("galeri")
                                        }
                                        className={`px-4 py-2 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                                          activeLiveFeedTab === "galeri"
                                            ? "bg-amber-50 text-amber-700 border border-amber-200 shadow-sm"
                                            : "bg-white text-slate-500 border border-slate-200 hover:bg-slate-50"
                                        }`}
                                      >
                                        📷 Galeri Publik
                                      </button>
                                      {customLiveFeedCategories.map((cat) => (
                                        <button
                                          key={cat.id}
                                          onClick={() =>
                                            setActiveLiveFeedTab(cat.id)
                                          }
                                          className={`px-4 py-2 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                                            activeLiveFeedTab === cat.id
                                              ? "bg-teal-50 text-teal-700 border border-teal-200 shadow-sm"
                                              : "bg-white text-slate-500 border border-slate-200 hover:bg-slate-50"
                                          }`}
                                        >
                                          🔔 {cat.name}
                                        </button>
                                      ))}
                                    </div>

                                    {/* Card 1: 📋 Aktivitas Laporan Terbaru */}
                                    {activeLiveFeedTab === "laporan" && (() => {
                                      const filteredFeedReports = [...dashboardReports]
                                        .filter(r => r.status !== "Draft")
                                        .sort((a, b) => {
                                          const timeA = a.updatedAt ? new Date(a.updatedAt).getTime() : new Date(a.tanggal).getTime();
                                          const timeB = b.updatedAt ? new Date(b.updatedAt).getTime() : new Date(b.tanggal).getTime();
                                          return timeB - timeA;
                                        });
                                      const paginatedFeedReports = filteredFeedReports.slice(0, 10);
                                      const totalFeedReports = paginatedFeedReports.length;
                                      return (
                                      <div className="bg-white border border-slate-200 border-l-4 border-l-indigo-600 rounded-2xl p-5 shadow-xs flex flex-col flex-1 shrink-0 text-left transition-all duration-200 min-h-[400px]">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-2.5 mb-2.5 shrink-0 gap-2">
                                          <div className="flex flex-col">
                                            <h4 className="font-extrabold text-slate-900 text-xs font-sans uppercase tracking-wider flex items-center gap-2">
                                              <span>
                                                📋 Aktivitas Laporan Terbaru
                                              </span>
                                              <span className="text-[10px] bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded-full font-mono">
                                                {totalFeedReports}
                                              </span>
                                            </h4>
                                            <p className="text-[10px] text-slate-400 mt-0.5">
                                              Seluruh laporan kinerja harian
                                              terbaru pegawai harian
                                            </p>
                                          </div>
                                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                                            <span className="text-[8px] bg-indigo-50 border border-indigo-200 text-indigo-800 px-2 py-0.5 rounded font-mono font-bold uppercase tracking-wider hidden sm:inline-block">
                                              LOG LAPORAN
                                            </span>
                                          </div>
                                        </div>

                                        <div className="flex-1 h-auto divide-y divide-slate-100 space-y-3 pb-2">
                                          {paginatedFeedReports.length === 0 ? (
                                            <p className="text-slate-450 text-center py-12 text-xs font-medium font-sans">
                                              Belum ada berkas laporan harian
                                              terunggah.
                                            </p>
                                          ) : (
                                            paginatedFeedReports.map((rep) => {
                                              const authorUser =
                                                activeUsers.find(
                                                  (u) => u.id === rep.userId,
                                                );
                                              const currentAuthorName =
                                                authorUser?.namaLengkap ||
                                                rep.authorName;
                                              const currentAuthorRole =
                                                authorUser?.jabatan ||
                                                rep.authorRole;
                                              const currentAuthorDivisi =
                                                authorUser?.divisi ||
                                                rep.authorDivisi;
                                              const currentFotoProfile =
                                                authorUser
                                                  ? authorUser.fotoProfile ||
                                                    authorUser.fotoProfileAsli
                                                  : null;

                                              return (
                                                <div
                                                  key={rep.id}
                                                  className="pt-3 pb-3 border-b border-slate-100 last:border-0 last:pb-0 flex gap-3.5 animate-in fade-in duration-150"
                                                >
                                                  <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 overflow-hidden shrink-0 mt-0.5 relative ring-2 ring-slate-100">
                                                    <img
                                                      src={resolveProfileImage(
                                                        currentFotoProfile,
                                                        currentAuthorName,
                                                      )}
                                                      className="w-full h-full object-cover"
                                                      referrerPolicy="no-referrer"
                                                      alt={currentAuthorName}
                                                      onError={(e) => {
                                                        (
                                                          e.currentTarget as HTMLImageElement
                                                        ).src =
                                                          `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(currentAuthorName)}`;
                                                      }}
                                                    />
                                                    <span className="absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                                                  </div>

                                                  <div className="flex-1 flex flex-col gap-1.5">
                                                    <div className="flex items-start justify-between gap-1.5 font-sans">
                                                      <div className="flex items-center gap-2 flex-wrap">
                                                        <h4 className="font-bold text-slate-800 text-xs font-sans" title={rep.judul}>
                                                          {rep.judul.length > 50 ? rep.judul.substring(0, 50) + "..." : rep.judul}
                                                        </h4>
                                                      </div>
                                                      <span className="text-[9px] text-slate-400 shrink-0 font-mono font-medium">
                                                        {new Date(
                                                          rep.tanggal,
                                                        ).toLocaleDateString(
                                                          "id-ID",
                                                          {
                                                            day: "numeric",
                                                            month: "short",
                                                            year: "numeric",
                                                          },
                                                        )}
                                                      </span>
                                                    </div>

                                                    <div className="flex flex-col items-start w-full">
                                                      <div className="text-slate-600 text-xs leading-relaxed whitespace-pre-wrap break-words line-clamp-2">
                                                        {rep.uraian}
                                                      </div>
                                                      <button
                                                        onClick={() => setEditingReport(rep)}
                                                        className="mt-1 text-[11px] font-bold text-orange-600 hover:text-orange-700 hover:underline flex items-center gap-1 focus:outline-none cursor-pointer"
                                                      >
                                                        Lihat Selengkapnya
                                                      </button>
                                                    </div>
                                                    {rep.externalLinks && rep.externalLinks.length > 0 && (
                                                      <div className="flex flex-wrap gap-2">
                                                        {rep.externalLinks.map((link, i) => (
                                                          <a 
                                                            key={i} 
                                                            href={link.url} 
                                                            target="_blank" 
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-150 rounded text-[9px] font-bold transition-colors truncate max-w-full"
                                                          >
                                                            <span className="truncate">{link.title || link.url}</span>
                                                          </a>
                                                        ))}
                                                      </div>
                                                    )}
                                                    <AttachedDocuments reportId={rep.id} />

                                                    <div className="bg-slate-50 border border-slate-100 p-2 rounded-lg text-[9px] text-slate-600 font-sans flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                                      <div className="flex items-center gap-2 flex-1 min-w-0">
                                                        <div className="text-slate-500 shrink-0 font-mono flex items-center gap-1.5">
                                                          <span className="font-sans font-bold text-slate-800">
                                                            {currentAuthorName}
                                                          </span>
                                                        </div>
                                                        <div className="truncate min-w-0 flex-1">
                                                          <span className="font-extrabold text-slate-800">Output:</span> {rep.output.length > 20 ? rep.output.substring(0, 20) + "..." : rep.output}
                                                        </div>
                                                      </div>

                                                    </div>
                                                  </div>
                                                </div>
                                              );
                                            })
                                          )}
                                        </div>
                                      </div>
                                    )})()}

                                    {/* Card 2: 📁 Aktivitas Dokumen Arsip Terbaru */}
                                    {activeLiveFeedTab === "dokumen" && (
                                      <div className="bg-white border border-slate-200 border-l-4 border-l-sky-500 rounded-2xl p-5 shadow-xs flex flex-col flex-1 shrink-0 text-left transition-all duration-200 min-h-[400px]">
                                        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-2.5 shrink-0">
                                          <div className="flex flex-col">
                                            <h4 className="font-extrabold text-slate-900 text-xs font-sans uppercase tracking-wider flex items-center gap-2">
                                              <span>
                                                📁 Aktivitas Dokumen Arsip
                                              </span>
                                              <span className="text-[10px] bg-sky-50 text-sky-700 font-bold px-2 py-0.5 rounded-full font-mono">
                                                {
                                                  latestArsips.filter((arc) => {
                                                    if (arc._deleted)
                                                      return false;
                                                    if (
                                                      arc.userId &&
                                                      !activeUsers.some(
                                                        (u: any) =>
                                                          u.id === arc.userId,
                                                      )
                                                    )
                                                      return false;
                                                    return isForCurrentDashboardView(
                                                      arc.targetRole,
                                                      arc.userId,
                                                    );
                                                  }).length
                                                }
                                              </span>
                                            </h4>
                                            <p className="text-[10px] text-slate-400 mt-0.5">
                                              Dokumen kepegawaian umum dan
                                              produk hukum sekretariat
                                            </p>
                                          </div>
                                          <span className="text-[8px] bg-sky-50 border border-sky-200 text-sky-850 px-2 py-0.5 rounded font-mono font-bold uppercase tracking-wider shrink-0">
                                            ARSIP DIGITAL
                                          </span>
                                        </div>

                                        <div className="flex-1 h-auto divide-y divide-slate-100 space-y-3 pb-2">
                                          {(() => {
                                            const displayLiveArsips =
                                              latestArsips
                                                .filter((arc) => {
                                                  if (arc._deleted)
                                                    return false;
                                                  if (
                                                    arc.userId &&
                                                    !activeUsers.some(
                                                      (u: any) =>
                                                        u.id === arc.userId,
                                                    )
                                                  )
                                                    return false;
                                                  return isForCurrentDashboardView(
                                                    arc.targetRole,
                                                    arc.userId,
                                                  );
                                                })
                                                .sort((a, b) =>
                                                  new Date(b.tanggalDibuat).getTime() - new Date(a.tanggalDibuat).getTime(),
                                                );

                                            if (
                                              displayLiveArsips.length === 0
                                            ) {
                                              return (
                                                <p className="text-slate-450 text-center py-12 text-xs font-medium font-sans">
                                                  Belum ada dokumen kearsipan
                                                  yang diunggah.
                                                </p>
                                              );
                                            }

                                            return displayLiveArsips.map(
                                              (arc) => {
                                                const resolvedCategories =
                                                  arc.kategoriIds &&
                                                  Array.isArray(arc.kategoriIds)
                                                    ? arc.kategoriIds
                                                        .map(
                                                          (id) =>
                                                            latestKategoriArsips.find(
                                                              (k) =>
                                                                k.id === id,
                                                            )?.nama,
                                                        )
                                                        .filter(Boolean)
                                                        .join(", ")
                                                    : "";

                                                return (
                                                  <div
                                                    key={arc.id}
                                                    className="pt-3 pb-3 border-b border-slate-100 last:border-0 last:pb-0 flex gap-3.5 animate-in fade-in duration-150"
                                                  >
                                                    <div className="p-2.5 bg-sky-50 border border-sky-100 rounded-xl text-sky-600 shrink-0 mt-0.5 flex items-center justify-center h-10 w-10">
                                                      <FileText className="w-5 h-5 animate-pulse" />
                                                    </div>
                                                    <div className="flex-1 flex flex-col gap-1 font-sans">
                                                      <div className="flex items-start justify-between gap-1.5">
                                                        <h4 className="font-bold text-slate-800 text-xs">
                                                          {arc.nama}
                                                        </h4>
                                                        <span className="text-[9px] text-slate-400 shrink-0 font-mono font-medium">
                                                          {arc.nomor ||
                                                            "Tanpa Nomor"}
                                                        </span>
                                                      </div>

                                                      <p className="text-[10px] text-slate-500 leading-relaxed mt-0.5">
                                                        {arc.deskripsi ||
                                                          "Berkas kearsipan dinas Pemilihan Umum Kabupaten Wonogiri."}
                                                      </p>

                                                      <div className="mt-2.5 flex items-center justify-between gap-2.5">
                                                        <div className="flex flex-wrap items-center gap-1.5 text-[8px] font-mono">
                                                          <span className="bg-sky-50 text-sky-800 border border-sky-150 px-2 py-0.5 rounded font-extrabold uppercase align-middle">
                                                            {arc.subbagian ||
                                                              "UMUM"}
                                                          </span>
                                                          {resolvedCategories && (
                                                            <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded uppercase font-semibold">
                                                              {
                                                                resolvedCategories
                                                              }
                                                            </span>
                                                          )}
                                                        </div>
                                                        {arc.fileUrl && (
                                                          <a
                                                            href={`/api/arsip/download?id=${arc.id}&nama=${encodeURIComponent(arc.nama || arc.originalFileName || "Arsip")}&nomor=${encodeURIComponent(arc.nomor || "No_Arsip")}`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="text-[9.5px] bg-slate-900 hover:bg-slate-800 text-white font-extrabold px-3 py-1.5 rounded-xl transition-all cursor-pointer shadow-3xs flex items-center gap-1 font-sans shrink-0 hover:scale-102"
                                                          >
                                                            Unduh Berkas 🗎
                                                          </a>
                                                        )}
                                                      </div>
                                                    </div>
                                                  </div>
                                                );
                                              },
                                            );
                                          })()}
                                        </div>
                                      </div>
                                    )}

                                    {/* Card 3: 📷 Aktivitas Galeri Publik */}
                                    {activeLiveFeedTab === "galeri" && (
                                      <div className="bg-white border border-slate-200 border-l-4 border-l-amber-500 rounded-2xl p-5 shadow-xs flex flex-col flex-1 shrink-0 text-left transition-all duration-200 min-h-[400px]">
                                        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-2.5 shrink-0">
                                          <div className="flex flex-col">
                                            <h4 className="font-extrabold text-slate-900 text-xs font-sans uppercase tracking-wider flex items-center gap-2">
                                              <span>
                                                📷 Aktivitas Galeri Publik
                                              </span>
                                              <span className="text-[10px] bg-amber-50 text-amber-700 font-bold px-2 py-0.5 rounded-full font-mono">
                                                {
                                                  latestPhotos.filter((p) => {
                                                    if (p._deleted)
                                                      return false;
                                                    if (
                                                      p.userId &&
                                                      !activeUsers.some(
                                                        (u: any) =>
                                                          u.id === p.userId,
                                                      )
                                                    )
                                                      return false;
                                                    const album =
                                                      latestPhotoAlbums.find(
                                                        (a) =>
                                                          a.id === p.albumId,
                                                      );
                                                    if (
                                                      !album ||
                                                      album._deleted ||
                                                      album.privacy !== "public"
                                                    )
                                                      return false;
                                                    return isForCurrentDashboardView(
                                                      p.targetRole,
                                                      p.userId,
                                                    );
                                                  }).length
                                                }
                                              </span>
                                            </h4>
                                            <p className="text-[10px] text-slate-400 mt-0.5">
                                              Rilis cetak pers, rilis visual
                                              publikasi, dan dokumentasi
                                              lapangan
                                            </p>
                                          </div>
                                          <span className="text-[8px] bg-amber-50 border border-amber-200 text-amber-850 px-2 py-0.5 rounded font-mono font-bold uppercase tracking-wider shrink-0">
                                            KEHUMASAN
                                          </span>
                                        </div>

                                        <div className="flex-1 h-auto divide-y divide-slate-100 space-y-3 pb-2">
                                          {(() => {
                                            const displayLivePhotos =
                                              latestPhotos
                                                .filter((p) => {
                                                  if (p._deleted) return false;
                                                  if (
                                                    p.userId &&
                                                    !activeUsers.some(
                                                      (u: any) =>
                                                        u.id === p.userId,
                                                    )
                                                  )
                                                    return false;
                                                  const album =
                                                    latestPhotoAlbums.find(
                                                      (a) => a.id === p.albumId,
                                                    );
                                                  if (
                                                    !album ||
                                                    album._deleted ||
                                                    album.privacy !== "public"
                                                  )
                                                    return false;
                                                  return isForCurrentDashboardView(
                                                    p.targetRole,
                                                    p.userId,
                                                  );
                                                })
                                                .sort(
                                                  (a, b) =>
                                                    new Date(
                                                      b.uploadedAt,
                                                    ).getTime() -
                                                    new Date(
                                                      a.uploadedAt,
                                                    ).getTime(),
                                                );

                                            if (
                                              displayLivePhotos.length === 0
                                            ) {
                                              return (
                                                <p className="text-slate-455 text-center py-12 text-xs font-medium font-sans">
                                                  Belum ada foto kegiatan humas
                                                  yang diunggah.
                                                </p>
                                              );
                                            }

                                            return displayLivePhotos.map(
                                              (photo) => {
                                                const authorUser = users.find(
                                                  (u) => u.id === photo.userId,
                                                );
                                                const currentAuthorName =
                                                  authorUser?.namaLengkap ||
                                                  "Humas KPU Wonogiri";

                                                return (
                                                  <div
                                                    key={photo.id}
                                                    className="pt-3 pb-3 border-b border-slate-100 last:border-0 last:pb-0 flex gap-4 animate-in fade-in duration-150"
                                                  >
                                                    <div
                                                      className="aspect-video w-24 overflow-hidden rounded-xl bg-slate-150 border border-slate-200 shrink-0 mt-0.5 relative shadow-3xs group cursor-pointer"
                                                      onClick={() =>
                                                        window.open(
                                                          photo.fileUrl,
                                                          "_blank",
                                                        )
                                                      }
                                                    >
                                                      <img
                                                        src={photo.fileUrl}
                                                        alt={photo.title}
                                                        className="w-full h-full object-cover rounded-xl group-hover:scale-105 transition-transform duration-200"
                                                        referrerPolicy="no-referrer"
                                                        onError={(e) => {
                                                          e.currentTarget.src =
                                                            "https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=500&auto=format&fit=crop&q=60";
                                                        }}
                                                      />
                                                    </div>
                                                    <div className="flex-1 flex flex-col gap-1.5 font-sans">
                                                      <div className="flex items-start justify-between gap-1.5">
                                                        <h4 className="font-bold text-slate-800 text-xs leading-normal">
                                                          {photo.title ||
                                                            "Dokumentasi Galeri"}
                                                        </h4>
                                                        <span className="text-[9px] text-slate-400 shrink-0 font-mono font-medium">
                                                          {new Date(
                                                            photo.uploadedAt,
                                                          ).toLocaleDateString(
                                                            "id-ID",
                                                            {
                                                              day: "numeric",
                                                              month: "short",
                                                            },
                                                          )}
                                                        </span>
                                                      </div>

                                                      <p className="text-[10px] text-slate-500 leading-relaxed font-sans">
                                                        Dokumentasi kehumasan
                                                        Pemilu/Pilkada resmi KPU
                                                        Kabupaten Wonogiri.
                                                      </p>

                                                      <div className="mt-2 flex items-center justify-between text-[8px] text-slate-450 font-mono">
                                                        <span>
                                                          Fotografer:{" "}
                                                          <strong className="text-slate-700 font-sans font-bold">
                                                            {currentAuthorName}
                                                          </strong>
                                                        </span>
                                                        <button
                                                          onClick={() =>
                                                            window.open(
                                                              photo.fileUrl,
                                                              "_blank",
                                                            )
                                                          }
                                                          className="text-[9.5px] bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 hover:text-amber-850 px-3 py-1.5 rounded-xl font-extrabold font-sans cursor-pointer transition-all shrink-0 hover:scale-102"
                                                        >
                                                          Display Penuh ↗
                                                        </button>
                                                      </div>
                                                    </div>
                                                  </div>
                                                );
                                              },
                                            );
                                          })()}
                                        </div>
                                      </div>
                                    )}

                                    {/* Custom Categories Stacked dynamically from Superadmin definitions */}
                                    {customLiveFeedCategories.map((cat) => {
                                      const listItems =
                                        customLiveFeedItems
                                          .filter((i) => i.categoryId === cat.id)
                                          .sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime());
                                      return (
                                        activeLiveFeedTab === cat.id && (
                                          <div
                                            key={cat.id}
                                            className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col flex-1 shrink-0 text-left animate-in fade-in duration-200 min-h-[400px]"
                                          >
                                            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-2.5 shrink-0">
                                              <div className="flex flex-col">
                                                <h4 className="font-extrabold text-slate-900 text-xs font-sans uppercase tracking-wider flex items-center gap-2">
                                                  <span>🔔 {cat.name}</span>
                                                  <span className="text-[10px] bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded-full font-mono">
                                                    {listItems.length}
                                                  </span>
                                                </h4>
                                                <p className="text-[10px] text-slate-400 mt-0.5">
                                                  {cat.description ||
                                                    "Saluran siaran kustom"}
                                                </p>
                                              </div>
                                              <div className="flex items-center gap-2">
                                                {isSuperadmin && (
                                                  <button
                                                    onClick={() =>
                                                      handleDeleteLiveFeedCategory(
                                                        cat.id,
                                                      )
                                                    }
                                                    className="text-[9px] bg-red-50 hover:bg-red-100 text-red-700 px-2 py-0.5 rounded border border-red-200 font-bold transition-all cursor-pointer font-sans"
                                                    title="Cabut Kategori"
                                                  >
                                                    ✕ Hapus
                                                  </button>
                                                )}
                                                <span className="text-[8px] bg-indigo-50 border border-indigo-200 text-indigo-800 px-2 py-0.5 rounded font-mono font-bold uppercase">
                                                  Kustom
                                                </span>
                                              </div>
                                            </div>

                                            <div className="flex-1 h-auto divide-y divide-slate-100 space-y-3 pb-2">
                                              {listItems.length === 0 ? (
                                                <div className="text-center py-12 flex flex-col items-center gap-2 font-sans">
                                                  <span className="text-2xl">
                                                    📭
                                                  </span>
                                                  <p className="text-slate-405 text-xs font-medium">
                                                    Kanal informasi ini masih
                                                    kosong.
                                                  </p>
                                                </div>
                                              ) : (
                                                listItems.map((item) => (
                                                  <div
                                                    key={item.id}
                                                    className="pt-2.5 pb-2.5 border-b border-slate-100 last:border-0 last:pb-0 flex gap-3 animate-in fade-in duration-150 text-left"
                                                  >
                                                    <div className="p-2 bg-indigo-50 border border-indigo-100 rounded-xl text-indigo-600 shrink-0 mt-0.5 flex items-center justify-center h-9 w-9">
                                                      <BookOpen className="w-5 h-5" />
                                                    </div>
                                                    <div className="flex-1 flex flex-col gap-1.5 font-sans">
                                                      <div className="flex items-start justify-between gap-1.5 animate-in">
                                                        <h4 className="font-bold text-slate-800 text-xs">
                                                          {item.title}
                                                        </h4>
                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                          <span className="text-[9px] text-slate-400 font-mono">
                                                            {new Date(
                                                              item.tanggal,
                                                            ).toLocaleDateString(
                                                              "id-ID",
                                                              {
                                                                day: "numeric",
                                                                month: "short",
                                                              },
                                                            )}
                                                          </span>
                                                          {isSuperadmin && (
                                                            <button
                                                              onClick={() =>
                                                                handleDeleteLiveFeedItem(
                                                                  item.id,
                                                                )
                                                              }
                                                              className="text-red-500 hover:text-red-700 hover:bg-red-50 p-1 rounded transition-colors cursor-pointer"
                                                              title="Cabut Item Feed"
                                                            >
                                                              <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                          )}
                                                        </div>
                                                      </div>

                                                      <p className="text-[10px] text-slate-600 leading-relaxed">
                                                        {item.uraian}
                                                      </p>

                                                      <div className="mt-2 flex items-center justify-between text-[8px] text-slate-400 font-mono">
                                                        <span>
                                                          Oleh:{" "}
                                                          <strong className="text-slate-700 font-sans">
                                                            {item.author}
                                                          </strong>
                                                        </span>
                                                        {item.tag && (
                                                          <span className="bg-indigo-50 border border-indigo-150 text-indigo-800 font-bold px-1.5 py-0.5 rounded text-[8px]">
                                                            {item.tag}
                                                          </span>
                                                        )}
                                                      </div>
                                                    </div>
                                                  </div>
                                                ))
                                              )}
                                            </div>
                                          </div>
                                        )
                                      );
                                    })}
                                  </div>

                                  {/* Right Column: Leaderboard Widget & Office Division Statistics */}
                                  <div className="lg:col-span-1 h-auto flex flex-col gap-4 text-left">
                                    {/* Top Performers Leaderboard Widget */}
                                    <div className="bg-white border border-slate-200 border-l-4 border-l-amber-500 rounded-2xl p-5 shadow-xs h-max flex flex-col transition-all duration-200 hover:shadow-xs">
                                      <div className="shrink-0 mb-4 border-b border-slate-100 pb-3 flex flex-col gap-2">
                                        <div className="flex justify-between items-start">
                                          <div>
                                            <h3 className="font-extrabold text-slate-900 text-xs font-sans uppercase tracking-wider flex items-center gap-2">
                                              <span className="text-amber-500 text-sm">
                                                🏆
                                              </span>
                                              Peringkat Kinerja Terbaik
                                            </h3>
                                            <p className="text-[10px] text-slate-400 mt-1">
                                              Staf dengan akumulasi verifikasi
                                              bintang terbanyak dari pimpinan.
                                            </p>
                                          </div>
                                          <select 
                                            value={kinerjaMonth} 
                                            onChange={(e) => setKinerjaMonth(e.target.value)}
                                            className="text-[10px] border border-slate-200 rounded-lg px-2 py-1 outline-none bg-slate-50 cursor-pointer hover:bg-slate-100"
                                          >
                                            <option value="all">Semua Waktu (Akumulasi)</option>
                                            <option value={new Date().toISOString().slice(0, 7)}>Bulan Ini</option>
                                            <option value={(() => {
                                              const d = new Date();
                                              d.setMonth(d.getMonth() - 1);
                                              return d.toISOString().slice(0, 7);
                                            })()}>Bulan Lalu</option>
                                          </select>
                                        </div>
                                      </div>
                                      <div className="h-auto space-y-2.5 pr-1">
                                        {userStarStats
                                          .filter(
                                            (u) =>
                                              u.username !== "Superadmin" &&
                                              u.namaLengkap,
                                          )
                                          .map((u, idx) => {
                                            const rankMedals = [
                                              "🥇",
                                              "🥈",
                                              "🥉",
                                            ];
                                            const isTopThree = idx < 3;
                                            return (
                                              <div
                                                key={u.id}
                                                onClick={() => {
                                                  const isEligible = ["Staf Pelaksana", "Jagat saksana"].includes(u.jabatan || "");
                                                  if (isEligible) {
                                                    setSelectedPegawaiId(u.id);
                                                    setActiveTab("beranda_pegawai");
                                                  }
                                                }}
                                                className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                                                  ["Staf Pelaksana", "Jagat saksana"].includes(u.jabatan || "") ? "cursor-pointer hover:bg-orange-100 hover:border-orange-200" : ""
                                                } ${
                                                  idx === 0
                                                    ? "bg-amber-50/40 border-amber-200/60"
                                                    : idx === 1
                                                      ? "bg-slate-50/50 border-slate-200/50"
                                                      : idx === 2
                                                        ? "bg-orange-50/30 border-orange-200/30"
                                                        : "bg-white border-slate-100"
                                                }`}
                                                title={["Staf Pelaksana", "Jagat saksana"].includes(u.jabatan || "") ? "Lihat Beranda Pegawai" : ""}
                                              >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                  <span
                                                    className={`text-xs font-mono font-black w-5 text-center shrink-0 ${isTopThree ? "text-base scale-110" : "text-slate-400"}`}
                                                  >
                                                    {idx < 3
                                                      ? rankMedals[idx]
                                                      : `${idx + 1}`}
                                                  </span>
                                                  <div className="w-8.5 h-8.5 rounded-full bg-slate-100 border border-slate-200 overflow-hidden shrink-0 relative">
                                                    <img
                                                      src={resolveProfileImage(
                                                        u.fotoProfile ||
                                                          u.fotoProfileAsli,
                                                        u.namaLengkap,
                                                      )}
                                                      className="w-full h-full object-cover"
                                                      referrerPolicy="no-referrer"
                                                      alt={u.namaLengkap}
                                                      onError={(e) => {
                                                        (
                                                          e.currentTarget as HTMLImageElement
                                                        ).src =
                                                          `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(u.namaLengkap)}`;
                                                      }}
                                                    />
                                                  </div>
                                                  <div className="min-w-0">
                                                    <h4 className="font-extrabold text-slate-900 text-[11px] truncate leading-tight font-sans">
                                                      {u.namaLengkap}
                                                    </h4>
                                                    <p className="text-[9px] text-slate-500 font-mono font-medium truncate mt-0.5">
                                                      {u.jabatan}
                                                    </p>
                                                  </div>
                                                </div>
                                                <div className="text-right shrink-0">
                                                  <div className="flex items-center gap-1 justify-end">
                                                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                                                    <span className="font-mono font-black text-xs text-slate-950">
                                                      {u.totalStars}
                                                    </span>
                                                  </div>
                                                  <p className="text-[8px] text-slate-450 font-mono tracking-tighter mt-0.5">
                                                    Tervalidasi:{" "}
                                                    {u.approvedCount}
                                                  </p>
                                                </div>
                                              </div>
                                            );
                                          })}
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* Division heads checklist directory (Moved to bottom) */}
                                <div className="bg-white border border-slate-200 border-l-4 border-l-slate-800 rounded-2xl p-6 shadow-xs flex flex-col transition-all duration-200 hover:shadow-xs w-full mt-4">
                                  <div className="shrink-0 mb-4 border-b border-slate-100 pb-4">
                                    <h3 className="font-extrabold text-slate-900 text-sm font-sans uppercase tracking-wider flex items-center gap-2">
                                      <span className="text-slate-700">
                                        🏢
                                      </span>
                                      Status Divisi Penyelenggara
                                    </h3>
                                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed font-sans font-medium">
                                      Rasio kontribusi pelaporan program harian subbagian dinas. Klik divisi untuk langsung membuka Dashboard Divisi terkait.
                                    </p>
                                  </div>

                                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pb-1 text-xs">
                                    {DIVISIONS.map((div) => {
                                      const divStaf = activeUsers.filter(
                                        (u) =>
                                          u.divisi === div &&
                                          u.jabatan === "Staf Pelaksana",
                                      ).length;
                                      const divTotalStaf = activeUsers.filter(
                                        (u) =>
                                          u.divisi === div &&
                                          u.jabatan !== "Pegawai Pendukung" &&
                                          u.jabatan !== "Operator" &&
                                          u.username !== "Superadmin",
                                      ).length;
                                      const divReports =
                                        dashboardReports.filter(
                                          (r) => r.authorDivisi === div,
                                        ).length;
                                      const approvedDivReports =
                                        dashboardReports.filter(
                                          (r) => r.authorDivisi === div && r.status === "Disetujui",
                                        ).length;
                                      const pendingDivReports =
                                        dashboardReports.filter(
                                          (r) => r.authorDivisi === div && r.status === "Pending",
                                        ).length;
                                      const revisiDivReports =
                                        dashboardReports.filter(
                                          (r) => r.authorDivisi === div && r.status === "Direvisi",
                                        ).length;

                                      const divDocsCount = kepegawaianDocs.filter((d) => {
                                        const uploader = activeUsers.find(u => u.id === d.userId);
                                        return uploader?.divisi === div;
                                      }).length;

                                      const divPhotosCount = latestPhotos.filter((p) => {
                                        const uploader = activeUsers.find(u => u.id === p.userId);
                                        return uploader?.divisi === div;
                                      }).length;

                                      const ratedReports = dashboardReports.filter(
                                        (r) => r.authorDivisi === div && r.rating !== undefined && r.rating !== null
                                      );
                                      const avgRating = ratedReports.length > 0 
                                        ? (ratedReports.reduce((acc, curr) => acc + (curr.rating || 0), 0) / ratedReports.length).toFixed(1)
                                        : "0.0";

                                      const totalReports =
                                        dashboardReports.length || 1;
                                      const ratio = Math.min(
                                        100,
                                        Math.round(
                                          (divReports / totalReports) * 100,
                                        ),
                                      );
                                      return (
                                        <div
                                          key={div}
                                          onClick={() => {
                                            if (currentUser && currentUser.jabatan !== "Pegawai Pendukung") {
                                              setSelectedDivisiForDashboard(div);
                                              setActiveTab("dashboard_divisi");
                                              if (typeof window !== "undefined") {
                                                window.scrollTo({ top: 0, behavior: "smooth" });
                                              }
                                            } else {
                                              showNotification("Pegawai Pendukung tidak memiliki akses ke Dashboard Divisi", "error");
                                            }
                                          }}
                                          className="bg-white border border-slate-200 p-5 rounded-xl hover:border-orange-400 hover:shadow-xs transition-all duration-300 text-left cursor-pointer flex flex-col justify-between group relative overflow-hidden"
                                        >
                                          {/* Mini Top-Right Accent Gradient */}
                                          <div className="absolute right-0 top-0 w-16 h-16 bg-gradient-to-bl from-orange-500/5 to-transparent rounded-full pointer-events-none" />

                                          <div>
                                            <div className="flex justify-between items-start gap-2">
                                              <h4 className="font-extrabold text-slate-800 text-sm font-sans leading-snug group-hover:text-orange-600 transition-colors">
                                                {div}
                                              </h4>
                                              <span className="shrink-0 bg-orange-50 text-orange-600 p-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                                                <ChevronRight className="w-3.5 h-3.5" />
                                              </span>
                                            </div>

                                            {/* Contribution Progress */}
                                            <div className="mt-3.5 text-xs text-slate-500 font-sans">
                                              <div className="flex justify-between items-center mb-1.5">
                                                <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Kontribusi</span>
                                                <span className="text-orange-600 font-extrabold text-xs">
                                                  {divReports} Lap ({ratio}%)
                                                </span>
                                              </div>
                                              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200/30">
                                                <div
                                                  className="bg-orange-500 h-full rounded-full transition-all duration-300"
                                                  style={{
                                                    width: `${ratio}%`,
                                                  }}
                                                />
                                              </div>
                                            </div>

                                            {/* Rich Details Grid */}
                                            <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-slate-100 text-xs font-sans">
                                              <div className="space-y-1">
                                                <p className="text-slate-500 font-bold text-[10px] uppercase tracking-wider">Personel</p>
                                                <p className="text-slate-800 font-extrabold flex items-center gap-1 text-xs">
                                                  👥 {divTotalStaf} <span className="text-[10px] text-slate-500 font-semibold">({divStaf} Staf)</span>
                                                </p>
                                              </div>
                                              <div className="space-y-1 pl-1.5 border-l border-slate-100">
                                                <p className="text-slate-500 font-bold text-[10px] uppercase tracking-wider">Kinerja</p>
                                                <p className="text-slate-800 font-extrabold flex items-center gap-1 text-xs">
                                                  ⭐ {avgRating}
                                                </p>
                                              </div>
                                            </div>

                                            {/* Verification Breakdown */}
                                            <div className="grid grid-cols-3 gap-1 mt-3 bg-slate-50 p-2 rounded-lg text-[10px] font-sans border border-slate-200/50 text-center">
                                              <div>
                                                <p className="text-slate-500 font-semibold text-[9px] uppercase tracking-wide">Setuju</p>
                                                <p className="text-emerald-600 font-extrabold text-xs">{approvedDivReports}</p>
                                              </div>
                                              <div className="border-x border-slate-200">
                                                <p className="text-slate-500 font-semibold text-[9px] uppercase tracking-wide">Revisi</p>
                                                <p className="text-amber-600 font-extrabold text-xs">{revisiDivReports}</p>
                                              </div>
                                              <div>
                                                <p className="text-slate-500 font-semibold text-[9px] uppercase tracking-wide">Pending</p>
                                                <p className="text-blue-600 font-extrabold text-xs">{pendingDivReports}</p>
                                              </div>
                                            </div>
                                          </div>

                                          {/* Document & Media Count Footer */}
                                          <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-sans font-semibold text-slate-500">
                                            <span>📂 {divDocsCount} Dokumen</span>
                                            <span>🖼️ {divPhotosCount} Galeri</span>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                    {/* TAB: BERANDA PEGAWAI */}
                    {activeTab === "beranda_pegawai" && selectedPegawaiId && (
                      <div className="h-full w-full animate-in fade-in-50 duration-200">
                        {(() => {
                          const pegawai = users.find(u => u.id === selectedPegawaiId);
                          if (!pegawai) return <div className="p-8 text-center text-slate-500">Pegawai tidak ditemukan.</div>;
                          return (
                            <BerandaPegawai 
                              pegawai={pegawai} 
                              currentUser={currentUser}
                              onClose={() => setActiveTab("dashboard")} 
                              globalReports={reports}
                              onNavigateTab={(tab, initialSubTab) => {
                                if (tab === "history_kompetensi") {
                                  setCompInitialTab(initialSubTab === "leaderboard" ? "leaderboard" : "pribadi");
                                }
                                setActiveTab(tab);
                                syncDataFromStorage();
                              }}
                            />
                          );
                        })()}
                      </div>
                    )}

                    {/* TAB: DASHBOARD DIVISI */}
                    {activeTab === "dashboard_divisi" &&
                      currentUser &&
                      currentUser.jabatan !== "Pegawai Pendukung" && (
                        <div className="space-y-6 animate-in fade-in-50 duration-200">
                          <DashboardDivisi
                            currentUser={currentUser}
                            users={users}
                            reports={reports}
                            galleryPhotos={latestPhotos}
                            photoAlbums={latestPhotoAlbums}
                            docs={kepegawaianDocs}
                            onPegawaiClick={(pegawaiId) => {
                              setSelectedPegawaiId(pegawaiId);
                              setActiveTab("beranda_pegawai");
                            }}
                            selectedDivisi={selectedDivisiForDashboard}
                            onDivisiChange={(div) => setSelectedDivisiForDashboard(div)}
                          />
                        </div>
                      )}

                    {/* TAB 2: MY OWN SUBMITTED REPORTS */}
                    {activeTab === "reports_list" && (
                      <div className="space-y-6 animate-in fade-in-50 duration-200">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                          <div>
                            <h2 className="font-display font-bold text-lg text-slate-900">
                              Bundel Laporan Harian Saya
                            </h2>
                            <p className="text-xs text-slate-500 font-sans">
                              Kelola laporan capaian harian Anda secara
                              terstruktur.
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await Promise.all([fetchAllFromApi(true), fetchNonCoreCollections()]);
                                  syncDataFromStorage();
                                  showNotification("Data berhasil diperbarui.", "success");
                                } catch (e) {
                                  showNotification("Gagal menyegarkan data.", "error");
                                }
                              }}
                              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                              <RefreshCw className="w-3.5 h-3.5 text-slate-500 animate-hover-spin" />
                              <span>Segarkan</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleDownloadMyReportsCSV}
                              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                              <Download className="w-3.5 h-3.5 text-slate-500" />
                              <span>Unduh Rekap (CSV)</span>
                            </button>
                            <button
                              onClick={() => {
                                setEditingReport(null);
                                setActiveTab("create_report");
                              }}
                              className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
                            >
                              Kirim Laporan Baru
                            </button>
                          </div>
                        </div>

                        {/* Status Tabs Restructured */}
                        <div className="flex flex-col lg:flex-row gap-4 mb-4">
                          {/* Group 1: Dalam Proses */}
                          <div className="flex-1">
                            <h3 className="text-[10px] font-extrabold text-slate-500 mb-2 px-2 uppercase tracking-wider">
                              Dalam Proses
                            </h3>
                            <div className="flex overflow-x-auto custom-scrollbar bg-slate-100 p-1 rounded-xl gap-1 snap-x">
                              {["Draft", "Pending", "Direvisi"].map((status) => {
                                const count = activeUserReports.filter((r) => r.status === status).length;
                                if (status === "Direvisi" && count === 0) return null;
                                return (
                                  <button
                                    key={status}
                                    onClick={() => setActiveReportSubTab(status as any)}
                                    className={`flex-1 min-w-[120px] snap-center py-2 px-3 text-xs font-bold rounded-lg transition-all ${
                                      activeReportSubTab === status
                                        ? "bg-white text-orange-600 shadow-sm"
                                        : "text-slate-500 hover:text-slate-700"
                                    }`}
                                  >
                                    {status === "Pending" ? "Menunggu Verifikasi" : status} ({count})
                                  </button>

                                );
                              })}
                            </div>
                          </div>

                          {/* Group 2: Riwayat Laporan */}
                          <div className="flex-1">
                            <h3 className="text-[10px] font-extrabold text-slate-500 mb-2 px-2 uppercase tracking-wider">
                              Riwayat Laporan
                            </h3>
                            <div className="flex overflow-x-auto custom-scrollbar bg-slate-100 p-1 rounded-xl gap-1 snap-x">
                              {["Disetujui", "Arsip Laporan"].map((status) => {
                                const count = activeUserReports.filter((r) =>
                                  status === "Arsip Laporan"
                                    ? r.status === "Disetujui" && r.rating !== null
                                    : r.status === status
                                ).length;
                                return (
                                  <button
                                    key={status}
                                    onClick={() => setActiveReportSubTab(status as any)}
                                    className={`flex-1 min-w-[120px] snap-center py-2 px-3 text-xs font-bold rounded-lg transition-all ${
                                      activeReportSubTab === status
                                        ? "bg-white text-orange-600 shadow-sm"
                                        : "text-slate-500 hover:text-slate-700"
                                    }`}
                                  >
                                    {status} ({count})
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {/* Report List */}
                        {activeReportSubTab === "Disetujui" ? (
                          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                            <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div>
                                <h3 className="font-bold text-slate-800 text-sm">
                                  Rekap Laporan Harian "{currentUser?.namaLengkap}"
                                </h3>
                                <p className="text-xs text-slate-500 mt-1">
                                  {rekapFilterMode === "day"
                                    ? "Rekap Harian"
                                    : rekapFilterMode === "week"
                                    ? "Rekap Mingguan (7 Hari)"
                                    : rekapFilterMode === "month"
                                    ? "Rekap Bulanan"
                                    : "Semua Laporan Disetujui"}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <select
                                  value={rekapFilterMode}
                                  onChange={(e) => setRekapFilterMode(e.target.value as any)}
                                  className="text-xs border border-slate-300 rounded-lg px-2 py-1.5 bg-white font-medium text-slate-700 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                                >
                                  <option value="day">Per Hari</option>
                                  <option value="week">Per Minggu (7 Hari)</option>
                                  <option value="month">Per Bulan</option>
                                  <option value="all">Keseluruhan</option>
                                </select>
                                {rekapFilterMode !== "all" && (
                                  <input
                                    type={rekapFilterMode === "month" ? "month" : "date"}
                                    value={rekapFilterDate.substring(0, rekapFilterMode === "month" ? 7 : 10)}
                                    onChange={(e) => {
                                      let val = e.target.value;
                                      if (rekapFilterMode === "month" && val.length === 7) {
                                        val = val + "-01";
                                      }
                                      if (val) setRekapFilterDate(val);
                                    }}
                                    className="text-xs border border-slate-300 rounded-lg px-2 py-1.5 bg-white font-medium text-slate-700 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                                  />
                                )}
                              </div>
                            </div>
                            <div className="overflow-x-auto custom-scrollbar">
                              <table className="w-full text-left border-collapse min-w-[800px]">
                                <thead>
                                  <tr className="bg-slate-100 text-slate-600 text-[11px] uppercase tracking-wider">
                                    <th className="p-3 border-b border-slate-200 font-extrabold w-12 text-center">No</th>
                                    <th className="p-3 border-b border-slate-200 font-extrabold w-28">Tanggal</th>
                                    <th className="p-3 border-b border-slate-200 font-extrabold w-48">Judul</th>
                                    <th className="p-3 border-b border-slate-200 font-extrabold min-w-[250px]">Uraian</th>
                                    <th className="p-3 border-b border-slate-200 font-extrabold w-48 text-center">Aksi / Unduh</th>
                                  </tr>
                                </thead>
                                <tbody className="text-xs text-slate-700">
                                  {(() => {
                                    const filtered = activeUserReports.filter((r) => {
                                      if (r.status !== "Disetujui") return false;
                                      if (rekapFilterMode === "all") return true;

                                      const rDate = new Date(r.tanggal);
                                      const fDate = new Date(rekapFilterDate);

                                      if (rekapFilterMode === "day") {
                                        return (
                                          rDate.getFullYear() === fDate.getFullYear() &&
                                          rDate.getMonth() === fDate.getMonth() &&
                                          rDate.getDate() === fDate.getDate()
                                        );
                                      }
                                      if (rekapFilterMode === "month") {
                                        return (
                                          rDate.getFullYear() === fDate.getFullYear() &&
                                          rDate.getMonth() === fDate.getMonth()
                                        );
                                      }
                                      if (rekapFilterMode === "week") {
                                        // 7 days window (fDate to fDate + 6 days)
                                        const diffTime = rDate.getTime() - fDate.getTime();
                                        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                                        return diffDays >= 0 && diffDays < 7;
                                      }
                                      return true;
                                    }).sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime());

                                    if (filtered.length === 0) {
                                      return (
                                        <tr>
                                          <td colSpan={5} className="p-8 text-center text-slate-400 border-b border-slate-100 border-dashed">
                                            Tidak ada rekap laporan untuk periode ini.
                                          </td>
                                        </tr>
                                      );
                                    }

                                    return filtered.map((rep, idx) => (
                                      <tr key={rep.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                                        <td className="p-3 text-center font-mono text-slate-500 align-top">{idx + 1}</td>
                                        <td className="p-3 font-mono text-slate-600 align-top">
                                          {new Date(rep.tanggal).toLocaleDateString("id-ID")}
                                        </td>
                                        <td className="p-3 font-bold text-slate-800 align-top">
                                          {rep.judul}
                                        </td>
                                        <td className="p-3 align-top">
                                          <ExpandableText text={rep.uraian} externalLinks={rep.externalLinks} />
                                        </td>
                                        <td className="p-3 align-top">
                                          <div className="flex flex-col gap-2 items-center">
                                            {rep.dokumenData ? (
                                              <a
                                                href={`/api/file/download?collection=laporan_harian&id=${rep.id}&field=dokumenData&nama=${encodeURIComponent(rep.dokumenName || "Dokumen")}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex w-full justify-center items-center gap-1.5 bg-white border border-slate-200 text-blue-700 hover:bg-blue-50 px-2 py-1.5 rounded text-[10px] font-bold transition-colors shadow-sm"
                                              >
                                                <FileText className="w-3.5 h-3.5" />
                                                Unduh Dokumen
                                              </a>
                                            ) : (
                                              <span className="text-[10px] text-slate-400 italic">Tidak ada dokumen</span>
                                            )}
                                            {rep.fotoData ? (
                                              <a
                                                href={`/api/file/download?collection=laporan_harian&id=${rep.id}&field=fotoData&nama=${encodeURIComponent(rep.fotoName || "Foto")}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex w-full justify-center items-center gap-1.5 bg-white border border-slate-200 text-amber-700 hover:bg-amber-50 px-2 py-1.5 rounded text-[10px] font-bold transition-colors shadow-sm"
                                              >
                                                <ImageIcon className="w-3.5 h-3.5" />
                                                Unduh Dokumentasi
                                              </a>
                                            ) : (
                                              <span className="text-[10px] text-slate-400 italic">Tidak ada foto</span>
                                            )}
                                          </div>
                                        </td>
                                      </tr>
                                    ));
                                  })()}
                                </tbody>
                              </table>
                            </div>
                            
                            {/* Card Footer: Buat & Unduh Rekap Laporan */}
                            <div className="p-4 border-t border-slate-150 bg-slate-50/50 flex flex-col sm:flex-row justify-between items-center gap-3">
                              <span className="text-[11px] text-slate-500 font-sans">
                                Anda dapat mengunduh rekapitulasi seluruh data laporan yang disetujui di atas ke dalam format Excel (.xlsx).
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDownloadRekapXlsx(activeUserReports)}
                                className="inline-flex items-center gap-2 px-4.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm hover:shadow hover:scale-[1.01]"
                              >
                                <FileSpreadsheet className="w-4 h-4 text-emerald-100" />
                                <span>Buat & Unduh Rekap Laporan</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {activeUserReports
                              .filter((r) => activeReportSubTab === "Arsip Laporan" ? r.status === "Disetujui" && r.rating !== null : r.status === activeReportSubTab)
                              .map((rep) => (
                                <div
                                  key={rep.id}
                                  className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col gap-3 shadow-sm"
                                >
                                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <h4 className="font-bold text-sm text-slate-900 leading-tight">
                                        {rep.judul}
                                      </h4>
                                      <p className="text-[10px] text-slate-500 font-mono mt-1">
                                        {new Date(rep.tanggal).toLocaleDateString(
                                          "id-ID",
                                        )}
                                      </p>
                                    </div>
                                    <div className="flex flex-wrap gap-1 sm:gap-2 sm:shrink-0 bg-slate-50 p-1 sm:bg-transparent sm:p-0 rounded-lg">
                                    {(rep.status === "Draft" || rep.status === "Direvisi") ? (
                                      <button
                                        onClick={() => setEditingReport(rep)}
                                        className="p-2 text-slate-500 hover:text-orange-600"
                                        title="Edit Laporan"
                                      >
                                        <Edit3 className="w-4 h-4" />
                                      </button>
                                    ) : rep.status === "Pending" ? (
                                      <button
                                        onClick={() => {
                                          setAppConfirmDialog({
                                            isOpen: true,
                                            title: "Batalkan Pengiriman Laporan",
                                            message: "Apakah Anda yakin ingin membatalkan pengiriman laporan ini? Laporan ini akan kembali ke status Draf agar dapat Anda edit kembali sebelum dikirim ulang.",
                                            onConfirm: async () => {
                                              const updated = reports.map((r) => {
                                                if (r.id === rep.id) {
                                                  return {
                                                    ...r,
                                                    status: "Draft" as const,
                                                    updatedAt: new Date().toISOString(),
                                                  };
                                                }
                                                return r;
                                              });
                                              setReports(updated);

                                              await saveReports(updated);
                                              showNotification(
                                                "Pengiriman laporan berhasil dibatalkan. Laporan kembali menjadi draf di menu 'Draft'.",
                                                "success",
                                              );
                                              syncDataFromStorage();
                                              setAppConfirmDialog((prev) => ({ ...prev, isOpen: false }));
                                            },
                                          });
                                        }}
                                        className="p-2 text-rose-500 hover:text-rose-600 flex items-center gap-1"
                                        title="Batalkan Pengiriman Laporan"
                                      >
                                        <XCircle className="w-4 h-4" />
                                        <span className="text-[10px] font-semibold hidden md:inline">Batal Kirim</span>
                                      </button>
                                    ) : null}
                                    {(rep.status === "Draft" ||
                                      rep.status === "Direvisi") && (
                                      <button
                                        onClick={() => {
                                          setAppConfirmDialog({
                                            isOpen: true,
                                            title: "Konfirmasi Pengiriman Laporan",
                                            message: "Apakah anda sudah memeriksa kembali laporan ini? Pastikan seluruh data capaian, dokumentasi, dan berkas pendukung sudah benar.",
                                            variant: "success",
                                            confirmText: "Ya, Kirim Sekarang",
                                            cancelText: "Batal",
                                            onConfirm: async () => {
                                              setAppConfirmDialog((prev) => ({ ...prev, isOpen: false }));
                                              setIsSubmittingReport(true);
                                              try {
                                                let finalStatus = "Pending";
                                                const updated = reports.map((r) => {
                                                  if (r.id === rep.id) {
                                                    return {
                                                      ...r,
                                                      status: finalStatus as any,
                                                      updatedAt: new Date().toISOString(),
                                                      isReadByUser: true,
                                                    };
                                                  }
                                                  return r;
                                                });
                                                setReports(updated);

                                                await saveReports(updated);
                                                
                                                setReports(loadReports());
                                                
                                                showNotification(
                                                  "Laporan Anda berhasil dikirim!",
                                                  "success",
                                                );
                                                
                                                setActiveReportSubTab("Pending");
                                                syncDataFromStorage();
                                              } catch (err) {
                                                console.error(err);
                                                showNotification("Gagal mengirim laporan. Silakan coba lagi.", "error");
                                              } finally {
                                                setIsSubmittingReport(false);
                                              }
                                            },
                                          });
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-md hover:shadow-lg active:scale-95 duration-200"
                                        title="Kirim Laporan"
                                      >
                                        <Send className="w-3.5 h-3.5" />
                                        <span>Kirim Laporan</span>
                                      </button>
                                    )}
                                    <button
                                      onClick={() =>
                                        handleDownloadSingleReport(rep)
                                      }
                                      className="p-2 text-slate-500 hover:text-slate-800"
                                    >
                                      <Download className="w-4 h-4" />
                                    </button>
                                    {rep.status === "Pending" && (
                                      <button
                                        onClick={() => setEditingReport(rep)}
                                        className="p-2 text-slate-500 hover:text-blue-600"
                                        title="Lihat Laporan"
                                      >
                                        <Eye className="w-4 h-4" />
                                      </button>
                                    )}
                                    {rep.status === "Draft" && (
                                      <button
                                        onClick={() => handleDeleteReport(rep.id)}
                                        className="p-2 text-slate-500 hover:text-red-600"
                                        title="Hapus Laporan"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    )}
                                    {rep.dokumenData && (
                                      <a
                                        href={`/api/file/download?collection=laporan_harian&id=${rep.id}&field=dokumenData&nama=${encodeURIComponent(rep.dokumenName || "Dokumen")}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="p-2 text-slate-500 hover:text-blue-600"
                                        title="Download Dokumen"
                                      >
                                        <FileText className="w-4 h-4" />
                                      </a>
                                    )}
                                    {rep.fotoData && (
                                      <a
                                        href={`/api/file/download?collection=laporan_harian&id=${rep.id}&field=fotoData&nama=${encodeURIComponent(rep.fotoName || "Foto")}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="p-2 text-slate-500 hover:text-amber-600"
                                        title={`Download Berkas Dokumentasi (${rep.fotoName})`}
                                      >
                                        {rep.fotoName &&
                                        (() => {
                                          const lower =
                                            rep.fotoName.toLowerCase();
                                          return (
                                            lower.endsWith(".png") ||
                                            lower.endsWith(".jpg") ||
                                            lower.endsWith(".jpeg") ||
                                            lower.endsWith(".webp") ||
                                            lower.endsWith(".gif")
                                          );
                                        })() ? (
                                          <ImageIcon className="w-4 h-4" />
                                        ) : (
                                          <Paperclip className="w-4 h-4" />
                                        )}
                                      </a>
                                    )}
                                  </div>
                                  </div>
                                  {activeReportSubTab === "Arsip Laporan" && (
                                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 flex flex-col mt-2">
                                      <div className="flex items-center gap-1">
                                        {Array.from({ length: 5 }).map((_, i) => (
                                          <Star
                                            key={i}
                                            className={`w-4 h-4 ${i < (rep.rating || 0) ? "text-amber-400 fill-amber-400" : "text-slate-300"}`}
                                          />
                                        ))}
                                        <span className="text-xs font-bold text-slate-700 ml-2">{rep.rating} / 5</span>
                                      </div>
  
                                      {rep.catatanKoreksi && (
                                        <div className="text-sm text-orange-800 bg-orange-50 p-3 rounded border border-orange-100 mt-3">
                                          <span className="font-semibold block mb-1 text-xs uppercase tracking-wider">Uraian Penilaian (Koreksi):</span>
                                          {rep.catatanKoreksi}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              ))}
                            {activeUserReports.filter(
                              (r) => activeReportSubTab === "Arsip Laporan" ? r.status === "Disetujui" && r.rating !== null : r.status === activeReportSubTab,
                            ).length === 0 && (
                              <div className="lg:col-span-2 text-center py-10 bg-slate-50 rounded-xl border border-dashed text-slate-400 text-xs">
                                Tidak ada laporan dengan status{" "}
                                {activeReportSubTab}.
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 3: CREATE NEW REPORT (Wizard layout) */}
                    {activeTab === "create_report" && (
                      <div className="space-y-4">
                        <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                          <div className="flex items-center gap-3">
                            <div className="p-2 bg-orange-100 text-orange-600 rounded-lg">
                              <FileText className="w-5 h-5" />
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-slate-800">Kembali ke Laporan Saya</h3>
                              <p className="text-xs text-slate-500 font-sans">Lihat atau cari laporan-laporan yang telah Anda kirim sebelumnya</p>
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              setActiveTab("reports_list");
                              syncDataFromStorage();
                            }}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer self-start sm:self-auto"
                          >
                            <span>Buka Laporan Saya</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>

                        {currentUser?.jabatan === "Kepala Subbagian" ? (
                          <ReportCreatorKasubbag
                            key={editingReport?.id || "new-report"}
                            currentUser={currentUser}
                            initialReport={editingReport || undefined}
                            onSuccess={(redirectToPending?: boolean) => {
                              setEditingReport(null);
                              syncDataFromStorage();
                              setActiveTab("reports_list");
                              if (redirectToPending) {
                                setActiveReportSubTab("Pending");
                              }
                            }}
                          />
                        ) : (
                          <ReportCreator
                            key={editingReport?.id || "new-report"}
                            currentUser={currentUser || ({} as UserProfile)}
                            initialReport={editingReport || undefined}
                            onSuccess={(redirectToPending?: boolean) => {
                              setEditingReport(null);
                              syncDataFromStorage();
                              setActiveTab("reports_list");
                              if (redirectToPending) {
                                setActiveReportSubTab("Pending");
                              }
                            }}
                          />
                        )}
                      </div>
                    )}

                    {activeTab === "dokumen_laporan" && (
                      <div className="space-y-4 animate-in fade-in-50 duration-200">
                        <div className="flex items-center">
                          <button
                            onClick={() => {
                              setActiveTab("dokumen_hub");
                              syncDataFromStorage();
                            }}
                            className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-orange-600 transition-colors cursor-pointer bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-xs"
                          >
                            <ArrowLeft className="w-4 h-4 text-orange-500" />
                            <span>Kembali ke Menu Dokumen</span>
                          </button>
                        </div>
                        <DokumenLaporanList currentUser={currentUser!} reports={activeUserReports} />
                      </div>
                    )}

                    {activeTab === "dokumen_hub" && (
                      <div className="space-y-6 animate-in fade-in-50 duration-200">
                        <div className="border-b border-slate-200 pb-4">
                          <h2 className="font-display font-bold text-lg text-slate-900">
                            Pusat Dokumen KPU Wonogiri
                          </h2>
                          <p className="text-xs text-slate-500 font-sans">
                            Akses dan kelola seluruh jenis berkas, laporan, arsip surat, serta administrasi kepegawaian Anda secara aman di satu tempat.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          {/* Card 1: Dokumen Saya */}
                          <div 
                            onClick={() => {
                              setActiveTab("dokumen_laporan");
                              syncDataFromStorage();
                            }}
                            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:scale-[1.02] hover:border-orange-300 hover:ring-4 hover:ring-orange-50/50 active:scale-[0.98] transition-all duration-200 cursor-pointer flex flex-col justify-between h-56"
                          >
                            <div>
                              <div className="p-3 bg-orange-50 text-orange-600 rounded-xl w-fit mb-4">
                                <FileText className="w-6 h-6" />
                              </div>
                              <h3 className="font-bold text-sm text-slate-800 mb-1">Dokumen Saya</h3>
                              <p className="text-xs text-slate-500 font-sans leading-relaxed">
                                Akses, cari, dan tinjau seluruh berkas laporan harian yang telah Anda buat dan kirimkan sebelumnya.
                              </p>
                            </div>
                            <div className="text-xs font-bold text-orange-600 flex items-center gap-1.5 mt-4">
                              <span>Buka Dokumen</span>
                              <ChevronRight className="w-4 h-4" />
                            </div>
                          </div>

                          {/* Card 2: Dokumen Arsip */}
                          <div 
                            onClick={() => {
                              setActiveTab("manajemen_arsip");
                              syncDataFromStorage();
                            }}
                            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:scale-[1.02] hover:border-orange-300 hover:ring-4 hover:ring-orange-50/50 active:scale-[0.98] transition-all duration-200 cursor-pointer flex flex-col justify-between h-56"
                          >
                            <div>
                              <div className="p-3 bg-amber-50 text-amber-600 rounded-xl w-fit mb-4">
                                <BookOpen className="w-6 h-6" />
                              </div>
                              <h3 className="font-bold text-sm text-slate-800 mb-1">Dokumen Arsip</h3>
                              <p className="text-xs text-slate-500 font-sans leading-relaxed">
                                Lihat dan kelola dokumen arsip dinas, surat masuk, surat keluar, serta arsip persuratan digital lainnya.
                              </p>
                            </div>
                            <div className="text-xs font-bold text-amber-600 flex items-center gap-1.5 mt-4">
                              <span>Buka Dokumen</span>
                              <ChevronRight className="w-4 h-4" />
                            </div>
                          </div>

                          {/* Card 3: Dokumen Kepegawaian */}
                          <div 
                            onClick={() => {
                              setActiveTab("kepegawaian");
                              syncDataFromStorage();
                            }}
                            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:scale-[1.02] hover:border-orange-300 hover:ring-4 hover:ring-orange-50/50 active:scale-[0.98] transition-all duration-200 cursor-pointer flex flex-col justify-between h-56"
                          >
                            <div>
                              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl w-fit mb-4">
                                <FolderOpen className="w-6 h-6" />
                              </div>
                              <h3 className="font-bold text-sm text-slate-800 mb-1">Dokumen Kepegawaian</h3>
                              <p className="text-xs text-slate-500 font-sans leading-relaxed">
                                Akses berkas personal, kelengkapan berkas kepangkatan, dan data administrasi kepegawaian pribadi Anda secara aman.
                              </p>
                            </div>
                            <div className="text-xs font-bold text-emerald-600 flex items-center gap-1.5 mt-4">
                              <span>Buka Dokumen</span>
                              <ChevronRight className="w-4 h-4" />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {activeTab === "rekap_mingguan_bulanan" &&
                      (currentUser?.jabatan === "Kepala Subbagian" ||
                        currentUser?.jabatan === "Sekretaris") && (
                        <div className="space-y-6 animate-in fade-in-50 duration-200">
                          <RekapLaporanMingguanBulanan
                            currentUser={currentUser}
                            reports={reports.filter(r => r.authorRole !== "Pegawai Pendukung")}
                          />
                        </div>
                      )}

                    
                    {activeTab === "verifikasi_divisi" && currentUser?.jabatan === "Sekretaris" && (
                      <VerifikasiDivisi 
                        currentUser={currentUser} 
                        reports={reports} 
                        onUpdateReport={async (reportId, status, rating, notes) => {
                          const updatedReports = reports.map((r) => {
                            if (r.id === reportId) {
                              return {
                                ...r,
                                status: status as any,
                                rating,
                                catatanKoreksi: notes,
                                verifiedBy: currentUser?.username || null,
                                verifiedAt: new Date().toISOString(),
                                updatedAt: new Date().toISOString(),
                              };
                            }
                            return r;
                          });
                          setReports(updatedReports);
                          await saveReports(updatedReports);
                          showNotification(status === "Disetujui" ? "Rekap laporan berhasil disetujui." : "Rekap laporan ditolak/direvisi.", "success");
                        }}
                      />
                    )}

                    {/* TAB 4: VERIFICATION AND APPROVALS */}
                    {activeTab === "review_reports" && currentUser?.jabatan !== "Sekretaris" && (
                      <div className="space-y-6 animate-in fade-in-50 duration-200">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                          <div>
                            <h2 className="font-display font-bold text-lg text-slate-900">
                              Evaluasi & Verifikasi Laporan Pegawai
                            </h2>
                            <p className="text-xs text-slate-500 font-sans">
                              Menu persetujuan dan verifikasi capaian hasil
                              kerja staf atau Kasubbag.
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await Promise.all([fetchAllFromApi(true), fetchNonCoreCollections()]);
                                  syncDataFromStorage();
                                  showNotification("Data berhasil diperbarui.", "success");
                                } catch (e) {
                                  showNotification("Gagal menyegarkan data.", "error");
                                }
                              }}
                              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                              <RefreshCw className="w-3.5 h-3.5 text-slate-500 animate-hover-spin" />
                              <span>Segarkan</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleDownloadIncomingReportsCSV}
                              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-250 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 self-start md:self-auto shrink-0"
                            >
                              <Download className="w-3.5 h-3.5 text-slate-500" />
                              <span>Unduh Rekap Evaluasi (CSV)</span>
                            </button>
                          </div>
                        </div>

                        {/* Tabs for Antrean vs Hasil */}
                        <div className="flex border-b border-slate-200 gap-4 mb-4">
                          <button
                            onClick={() => setActiveVerificationTab("Antrian")}
                            className={`px-4 py-3 text-xs font-bold font-sans uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                              activeVerificationTab === "Antrian" 
                                ? "border-orange-500 text-orange-600" 
                                : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                            }`}
                          >
                            Antrean Verifikasi ({incomingReportsToReview.length})
                          </button>
                          <button
                            onClick={() => setActiveVerificationTab("Hasil")}
                            className={`px-4 py-3 text-xs font-bold font-sans uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                              activeVerificationTab === "Hasil" 
                                ? "border-orange-500 text-orange-600" 
                                : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                            }`}
                          >
                            Hasil Verifikasi
                          </button>
                        </div>

                        {activeVerificationTab === "Antrian" && (
                          <>
                            {incomingReportsToReview.length > 0 && (
                              <div className="mb-6 bg-orange-50 border border-orange-200 rounded-2xl p-5 shadow-sm">
                                <div className="flex justify-between items-center cursor-pointer" onClick={() => setShowBulkVerify(!showBulkVerify)}>
                                  <div>
                                    <h3 className="font-bold text-orange-900 flex items-center gap-2">
                                      <CheckCircle className="w-5 h-5 text-orange-600" />
                                      Verifikasi Serentak
                                    </h3>
                                    <p className="text-[11px] text-orange-700 mt-0.5">
                                      Verifikasi beberapa laporan secara bersamaan pada rentang tanggal yang sama.
                                    </p>
                                  </div>
                                  <button type="button" className="p-2 bg-orange-200/50 hover:bg-orange-200 rounded-full text-orange-800 transition-colors">
                                    <ChevronRight className={`w-4 h-4 transition-transform ${showBulkVerify ? "rotate-90" : ""}`} />
                                  </button>
                                </div>
                                {showBulkVerify && (
                                  <div className="mt-4 pt-4 border-t border-orange-200/60 flex flex-col gap-4 animate-in slide-in-from-top-2">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                      <div>
                                        <label className="block text-[10px] font-bold text-orange-800 uppercase tracking-wide mb-1">Pilih Tanggal Laporan <span className="text-red-500">*</span></label>
                                        <button
                                          type="button"
                                          onClick={() => setShowDatePickerFor("pns")}
                                          className="w-full text-left text-2xl font-black font-display text-slate-800 px-4 py-3 rounded-2xl border-2 border-orange-200 outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 bg-white shadow-sm cursor-pointer transition-all hover:border-orange-300 flex items-center justify-between group"
                                        >
                                          {bulkVerifyDate ? (
                                            (() => {
                                              const dateOnly = bulkVerifyDate.split('T')[0];
                                              const parts = dateOnly.split('-');
                                              const day = parts.length >= 3 ? parts[2] : dateOnly;
                                              const monthStr = parts.length >= 3 ? parts[1] : "";
                                              const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
                                              const monthName = monthStr ? months[parseInt(monthStr, 10) - 1] : "";
                                              return (
                                                <span className="flex items-baseline gap-2">
                                                  <span>{day.padStart(2, '0')}</span>
                                                  <span className="text-sm font-bold text-orange-500 uppercase tracking-wider">{monthName}</span>
                                                </span>
                                              );
                                            })()
                                          ) : (
                                            <span className="text-sm font-normal text-slate-400">-- Pilih --</span>
                                          )}
                                          <CalendarDays className="w-6 h-6 text-orange-400 group-hover:text-orange-600 transition-colors" />
                                        </button>
                                      </div>
                                      <div>
                                        <label className="block text-[10px] font-bold text-orange-800 uppercase tracking-wide mb-1">Berikan Penilaian (Rating)</label>
                                        <div className="flex items-center gap-1.5 h-full pb-2">
                                          {[1, 2, 3, 4, 5].map((star) => (
                                            <button
                                              type="button"
                                              key={star}
                                              onClick={() => setBulkVerifyRating(star)}
                                              className="p-1 hover:scale-110 transition-transform cursor-pointer"
                                            >
                                              <Star
                                                className={`w-6 h-6 ${
                                                  star <= bulkVerifyRating
                                                    ? "fill-amber-400 text-amber-500"
                                                    : "text-slate-300 hover:text-amber-300"
                                                }`}
                                              />
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold text-orange-800 uppercase tracking-wide mb-1">Catatan Seragam</label>
                                      <textarea
                                        value={bulkVerifyNotes}
                                        onChange={e => setBulkVerifyNotes(e.target.value)}
                                        rows={2}
                                        className="w-full text-xs p-2.5 rounded-xl border border-orange-200 outline-none focus:border-orange-500 bg-white shadow-sm"
                                        placeholder="Catatan seragam untuk semua laporan..."
                                      />
                                    </div>
                                    <div className="flex justify-end pt-2">
                                      <button
                                        type="button"
                                        disabled={isBulkSubmitting || !bulkVerifyDate}
                                        onClick={(e) => submitBulkReview(e, incomingReportsToReview)}
                                        className="px-6 py-2.5 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-orange-200 flex items-center justify-center gap-2 cursor-pointer"
                                      >
                                        {isBulkSubmitting ? (
                                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                        ) : (
                                          <Check className="w-4 h-4" />
                                        )}
                                        <span>Konfirmasi Serentak</span>
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                            {(() => {
                              const displayedReports = showBulkVerify && bulkVerifyDate
                                ? incomingReportsToReview.filter((r) => r.tanggal === bulkVerifyDate)
                                : incomingReportsToReview;
                                
                              return displayedReports.length === 0 ? (
                                <div className="bg-white border border-slate-200 p-12 text-center rounded-2xl">
                                  {showBulkVerify && bulkVerifyDate ? (
                                    <>
                                      <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                                      <p className="text-slate-800 font-bold text-sm">
                                        Tidak ada laporan pada tanggal tersebut.
                                      </p>
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                                      <p className="text-slate-800 font-bold text-sm">
                                        Semua Laporan Selesai Diverifikasi.
                                      </p>
                                      <p className="text-xs text-slate-400 mt-1">
                                        Belum ada laporan masuk dari staf divisi Anda yang
                                        butuh tindak lanjut saat ini.
                                      </p>
                                    </>
                                  )}
                                </div>
                              ) : (
                                <div className="grid grid-cols-1 gap-4">
                                  {displayedReports.map((rep) => (
                              <div
                                key={rep.id}
                                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row gap-5 justify-between"
                              >
                                <div className="flex-1 min-w-0 space-y-3.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[10px] text-slate-500 font-bold font-mono">
                                      PENGIRIM: {rep.authorName} (
                                      {rep.authorRole})
                                    </span>
                                    <span className="text-[10px] text-slate-300 hidden sm:inline">
                                      •
                                    </span>
                                    <span className="text-[10px] text-orange-600 font-medium font-sans">
                                      {rep.authorDivisi || "Manajemen Pimpinan"}
                                    </span>
                                    <span className="text-[10px] text-slate-300 hidden sm:inline">
                                      •
                                    </span>
                                    <span className="text-[10px] text-emerald-600 font-bold font-mono">
                                      TANGGAL: {new Date(rep.tanggal).toLocaleDateString("id-ID", {
                                        weekday: "long",
                                        day: "numeric",
                                        month: "long",
                                        year: "numeric"
                                      })}
                                    </span>
                                  </div>

                                  <h3 className="font-bold text-slate-900 text-sm font-sans mb-1 leading-snug">
                                    {rep.judul}
                                  </h3>

                                  {rep.isRekap && rep.rekapData ? (
                                    <div className="mt-4 border border-slate-200 rounded-xl overflow-hidden bg-white">
                                      <div className="overflow-x-auto">
                                        <table className="w-full text-left text-[10px] min-w-[600px]">
                                          <thead className="bg-slate-50 border-b border-slate-200">
                                            <tr>
                                              <th className="px-3 py-2 font-bold text-slate-700 w-8 text-center">
                                                No
                                              </th>
                                              <th className="px-3 py-2 font-bold text-slate-700 w-48">
                                                Judul Capaian
                                              </th>
                                              <th className="px-3 py-2 font-bold text-slate-700">
                                                Uraian Detail
                                              </th>
                                              <th className="px-3 py-2 font-bold text-slate-700 w-24 text-center">
                                                Data Dukung
                                              </th>
                                              <th className="px-3 py-2 font-bold text-slate-700 w-24 text-center">
                                                Dokumentasi
                                              </th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-slate-100">
                                            {rep.rekapData.map(
                                              (row: any, idx: number) => (
                                                <tr
                                                  key={idx}
                                                  className="hover:bg-slate-50"
                                                >
                                                  <td className="px-3 py-2 text-center text-slate-500">
                                                    {row.no}
                                                  </td>
                                                  <td className="px-3 py-2 text-slate-700">
                                                    {row.judulCapaian}
                                                  </td>
                                                  <td className="px-3 py-2 text-slate-600 whitespace-pre-wrap">
                                                    {row.uraianDetail}
                                                  </td>
                                                  <td className="px-3 py-2 text-center">
                                                    {row.dataDukung &&
                                                    row.dataDukung !== "-" ? (
                                                      <a
                                                        href={row.dataDukung}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-blue-600 hover:underline font-bold"
                                                      >
                                                        File
                                                      </a>
                                                    ) : (
                                                      <span className="text-slate-400">
                                                        -
                                                      </span>
                                                    )}
                                                  </td>
                                                  <td className="px-3 py-2 text-center">
                                                    {row.dokumentasi ? (
                                                      <a
                                                        href={row.dokumentasi}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-emerald-600 hover:underline font-bold"
                                                      >
                                                        Foto
                                                      </a>
                                                    ) : (
                                                      <span className="text-slate-400">
                                                        -
                                                      </span>
                                                    )}
                                                  </td>
                                                </tr>
                                              ),
                                            )}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  ) : (
                                    <>
                                      <ExpandableText text={rep.uraian} externalLinks={rep.externalLinks} />
                                      <AttachedDocuments reportId={rep.id} />
                                    </>
                                  )}

                                  <div className="bg-slate-50 border border-slate-100 p-3 rounded-xl space-y-2 text-xs">
                                    <p className="text-[11px] text-slate-700">
                                      <strong className="text-slate-900">
                                        Output Terlapor:
                                      </strong>{" "}
                                      {rep.output}
                                    </p>
                                    {rep.catatanPenahbisan && (
                                      <p className="text-[11px] text-slate-700">
                                        <strong className="text-slate-900">
                                          Butir Handover Jaga / Security:
                                        </strong>{" "}
                                        {rep.catatanPenahbisan}
                                      </p>
                                    )}

                                    {/* Attachement links */}
                                    <div className="flex flex-wrap gap-3 pt-2 text-[10px] font-mono">
                                      {rep.dokumenData ? (
                                        <a
                                          href={`/api/file/download?collection=laporan_harian&id=${rep.id}&field=dokumenData&nama=${encodeURIComponent(rep.dokumenName || "Dokumen_Dukung")}`}
                                          className="text-orange-600 hover:underline font-bold"
                                          title="Klik untuk mendownload"
                                        >
                                          📎 Download:{" "}
                                          {rep.dokumenName || "Dokumen"}
                                        </a>
                                      ) : null}
                                      {rep.fotoData ? (
                                        <a
                                          href={`/api/file/download?collection=laporan_harian&id=${rep.id}&field=fotoData&nama=${encodeURIComponent(rep.fotoName || "Foto_Dokumentasi")}`}
                                          className="text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-100 hover:bg-amber-100/70 transition-all cursor-pointer decoration-none inline-flex items-center gap-1"
                                          title="Klik untuk mendownload foto"
                                        >
                                          🖼️ Download Foto:{" "}
                                          {rep.fotoName || "Foto"}
                                        </a>
                                      ) : null}
                                    </div>
                                  </div>

                                  {rep.fotoData && (
                                    <div className="pt-2">
                                      <p className="text-[10px] font-bold text-slate-400 mb-1">
                                        Bukti Foto Dokumentasi:
                                      </p>
                                      <img
                                        src={
                                          rep.fotoThumbUrl ||
                                          getGoogleDrivePreviewUrl(rep.fotoData)
                                        }
                                        alt="Visual proof"
                                        className="w-56 h-36 object-cover rounded-xl border border-slate-250 shadow-xs bg-slate-100 cursor-pointer"
                                        onClick={() =>
                                          setSelectedImageForModal(rep.fotoData!)
                                        }
                                        title="Klik untuk memuat data penuh / file ukuran asli"
                                      />
                                    </div>
                                  )}
                                </div>

                                {/* Interactive Verification Checklist Box */}
                                <div className="w-full md:w-80 bg-orange-50/45 border border-orange-100 rounded-2xl p-5 shrink-0 flex flex-col justify-between">
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                    }}
                                    className="space-y-4"
                                  >
                                    <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider font-mono border-b border-orange-100 pb-2 flex items-center gap-1">
                                      <Send className="w-3.5 h-3.5 text-orange-500" />
                                      {currentUser?.jabatan === "Sekretaris" ? "Laporan Pegawai " : "Verifikasi Laporan"}
                                    </h4>

                                    {/* Give Star Rating */}
                                    <div>
                                      <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                                        Berikan Penilaian (Rating) <span className="text-red-500">*</span>
                                      </span>
                                      <div className="flex items-center gap-1.5">
                                        {[1, 2, 3, 4, 5].map((star) => (
                                          <button
                                            type="button"
                                            key={star}
                                            onClick={() =>
                                              setReviewRatings((prev) => ({
                                                ...prev,
                                                [rep.id]: star,
                                              }))
                                            }
                                            className="p-1 hover:scale-115 transition-transform cursor-pointer"
                                          >
                                            <Star
                                              className={`w-6 h-6 ${
                                                star <= (reviewRatings[rep.id] || 0)
                                                  ? "fill-amber-400 text-amber-500"
                                                  : "text-slate-300 hover:text-amber-300"
                                              }`}
                                            />
                                          </button>
                                        ))}
                                      </div>
                                    </div>

                                    {/* Review Notes */}
                                    <div>
                                      <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1">
                                        Berikan Catatan / Keterangan Revisi
                                      </span>
                                      <textarea
                                        value={reviewNotesMap[rep.id] || ""}
                                        onChange={(e) =>
                                          setReviewNotesMap((prev) => ({
                                            ...prev,
                                            [rep.id]: e.target.value,
                                          }))
                                        }
                                        onFocus={(e) =>
                                          setTimeout(
                                            () =>
                                              e.target.scrollIntoView({
                                                behavior: "smooth",
                                                block: "center",
                                              }),
                                            300,
                                          )
                                        }
                                        rows={2}
                                        placeholder="Ketik persetujuan atau keterangan revisi (wajib untuk revisi)..."
                                        className="w-full text-xs p-2 rounded-xl border border-orange-200 outline-none focus:border-orange-500 bg-white"
                                      />
                                    </div>

                                    <div className="flex flex-col gap-2">
                                      <button
                                        type="button"
                                        disabled={reviewLoading[rep.id]}
                                        onClick={(e) => {
                                          submitReview(e, rep, "Disetujui");
                                        }}
                                        className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-emerald-100 flex items-center justify-center gap-1 cursor-pointer"
                                      >
                                        {reviewLoading[rep.id] ? (
                                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                        ) : (
                                          <Check className="w-3.5 h-3.5" />
                                        )}
                                        <span>{reviewLoading[rep.id] ? "Memproses..." : "Konfirmasi & Checklist"}</span>
                                      </button>
                                      
                                      <button
                                        type="button"
                                        disabled={reviewLoading[rep.id]}
                                        onClick={(e) => {
                                          submitReview(e, rep, "Direvisi");
                                        }}
                                        className="w-full py-2 bg-orange-100 hover:bg-orange-200 disabled:opacity-50 text-orange-700 border border-orange-200 text-xs font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-1 cursor-pointer"
                                      >
                                        {reviewLoading[rep.id] ? (
                                          <div className="w-4 h-4 border-2 border-orange-700 border-t-transparent rounded-full animate-spin" />
                                        ) : (
                                          <XCircle className="w-3.5 h-3.5" />
                                        )}
                                        <span>{reviewLoading[rep.id] ? "Memproses..." : "Revisi Laporan"}</span>
                                      </button>
                                    </div>
                                  </form>
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                          </>
                        )}
                        
                        {/* Hasil Verifikasi Pegawai & Gunakan Bahan Laporan */}
                        {activeVerificationTab === "Hasil" && (
                          <RekapHasilVerifikasi 
                            verifiedReports={verifiedReportsByCurrentUser} 
                            onToggleBahanLaporan={handleToggleBahanLaporan} 
                            finalizedRecapReportIds={finalizedRecapReportIds}
                          />
                        )}
                      </div>
                    )}

                    {/* TAB: VERIFIKASI TENAGA PENDUKUNG (Kasubag Hukum & SDM Only) */}
                    {activeTab === "verifikasi_tenaga_pendukung" &&
                      currentUser?.jabatan === "Kepala Subbagian" &&
                      currentUser?.divisi === "Hukum dan SDM" && (
                        <div className="space-y-6 animate-in fade-in-50 duration-200">
                          <div className="border-b border-slate-200 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                              <h2 className="font-display font-bold text-lg text-slate-900">
                                Verifikasi & Checklist Laporan Kerja Tenaga
                                Pendukung
                              </h2>
                              <p className="text-xs text-slate-500 font-sans">
                                Panel khusus Kepala Subbagian Hukum & SDM untuk
                                memverifikasi laporan harian serta mengevaluasi
                                prestasi personil Tenaga Pendukung.
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await Promise.all([fetchAllFromApi(true), fetchNonCoreCollections()]);
                                    syncDataFromStorage();
                                    showNotification("Data berhasil diperbarui.", "success");
                                  } catch (e) {
                                    showNotification("Gagal menyegarkan data.", "error");
                                  }
                                }}
                                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
                              >
                                <RefreshCw className="w-3.5 h-3.5 text-slate-500 animate-hover-spin" />
                                <span>Segarkan</span>
                              </button>
                              <span className="text-xs bg-orange-50 font-semibold text-orange-700 px-3.5 py-1.5 rounded-full border border-orange-100 font-sans shrink-0 uppercase tracking-wide">
                                📋 Total Laporan Masuk:{" "}
                                {incomingPendukungReportsToReview.length}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                            {/* LEFT: REPORTS FOR VERIFICATION (Cols: 8) */}
                            <div className="lg:col-span-8 space-y-4">
                              {/* Tabs for Antrean vs Hasil */}
                              <div className="flex border-b border-slate-200 gap-4 mb-4">
                                <button
                                  onClick={() => setActiveVerificationTab("Antrian")}
                                  className={`px-4 py-3 text-xs font-bold font-sans uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                                    activeVerificationTab === "Antrian" 
                                      ? "border-orange-500 text-orange-600" 
                                      : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                                  }`}
                                >
                                  Antrean Verifikasi ({incomingPendukungReportsToReview.length})
                                </button>
                                <button
                                  onClick={() => setActiveVerificationTab("Hasil")}
                                  className={`px-4 py-3 text-xs font-bold font-sans uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                                    activeVerificationTab === "Hasil" 
                                      ? "border-orange-500 text-orange-600" 
                                      : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                                  }`}
                                >
                                  Hasil Verifikasi
                                </button>
                              </div>

                              {activeVerificationTab === "Antrian" && (
                                <>
                                  {incomingPendukungReportsToReview.length > 0 && (
                                    <div className="mb-6 bg-orange-50 border border-orange-200 rounded-2xl p-5 shadow-sm">
                                      <div className="flex justify-between items-center cursor-pointer" onClick={() => setShowBulkVerify(!showBulkVerify)}>
                                        <div>
                                          <h3 className="font-bold text-orange-900 flex items-center gap-2">
                                            <CheckCircle className="w-5 h-5 text-orange-600" />
                                            Verifikasi Serentak
                                          </h3>
                                          <p className="text-[11px] text-orange-700 mt-0.5">
                                            Verifikasi beberapa laporan secara bersamaan pada rentang tanggal yang sama.
                                          </p>
                                        </div>
                                        <button type="button" className="p-2 bg-orange-200/50 hover:bg-orange-200 rounded-full text-orange-800 transition-colors">
                                          <ChevronRight className={`w-4 h-4 transition-transform ${showBulkVerify ? "rotate-90" : ""}`} />
                                        </button>
                                      </div>
                                      {showBulkVerify && (
                                        <div className="mt-4 pt-4 border-t border-orange-200/60 flex flex-col gap-4 animate-in slide-in-from-top-2">
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                              <label className="block text-[10px] font-bold text-orange-800 uppercase tracking-wide mb-1">Pilih Tanggal Laporan <span className="text-red-500">*</span></label>
                                              <button
                                                type="button"
                                                onClick={() => setShowDatePickerFor("pendukung")}
                                                className="w-full text-left text-2xl font-black font-display text-slate-800 px-4 py-3 rounded-2xl border-2 border-orange-200 outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 bg-white shadow-sm cursor-pointer transition-all hover:border-orange-300 flex items-center justify-between group"
                                              >
                                                {bulkVerifyDate ? (
                                                  (() => {
                                                    const dateOnly = bulkVerifyDate.split('T')[0];
                                                    const parts = dateOnly.split('-');
                                                    const day = parts.length >= 3 ? parts[2] : dateOnly;
                                                    const monthStr = parts.length >= 3 ? parts[1] : "";
                                                    const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
                                                    const monthName = monthStr ? months[parseInt(monthStr, 10) - 1] : "";
                                                    return (
                                                      <span className="flex items-baseline gap-2">
                                                        <span>{day.padStart(2, '0')}</span>
                                                        <span className="text-sm font-bold text-orange-500 uppercase tracking-wider">{monthName}</span>
                                                      </span>
                                                    );
                                                  })()
                                                ) : (
                                                  <span className="text-sm font-normal text-slate-400">-- Pilih --</span>
                                                )}
                                                <CalendarDays className="w-6 h-6 text-orange-400 group-hover:text-orange-600 transition-colors" />
                                              </button>
                                            </div>
                                            <div>
                                              <label className="block text-[10px] font-bold text-orange-800 uppercase tracking-wide mb-1">Berikan Penilaian (Rating)</label>
                                              <div className="flex items-center gap-1.5 h-full pb-2">
                                                {[1, 2, 3, 4, 5].map((star) => (
                                                  <button
                                                    type="button"
                                                    key={star}
                                                    onClick={() => setBulkVerifyRating(star)}
                                                    className="p-1 hover:scale-110 transition-transform cursor-pointer"
                                                  >
                                                    <Star
                                                      className={`w-6 h-6 ${
                                                        star <= bulkVerifyRating
                                                          ? "fill-amber-400 text-amber-500"
                                                          : "text-slate-300 hover:text-amber-300"
                                                      }`}
                                                    />
                                                  </button>
                                                ))}
                                              </div>
                                            </div>
                                          </div>
                                          <div>
                                            <label className="block text-[10px] font-bold text-orange-800 uppercase tracking-wide mb-1">Catatan Seragam</label>
                                            <textarea
                                              value={bulkVerifyNotes}
                                              onChange={e => setBulkVerifyNotes(e.target.value)}
                                              rows={2}
                                              className="w-full text-xs p-2.5 rounded-xl border border-orange-200 outline-none focus:border-orange-500 bg-white shadow-sm"
                                              placeholder="Catatan seragam untuk semua laporan..."
                                            />
                                          </div>
                                          <div className="flex justify-end pt-2">
                                            <button
                                              type="button"
                                              disabled={isBulkSubmitting || !bulkVerifyDate}
                                              onClick={(e) => submitBulkReview(e, incomingPendukungReportsToReview)}
                                              className="px-6 py-2.5 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-orange-200 flex items-center justify-center gap-2 cursor-pointer"
                                            >
                                              {isBulkSubmitting ? (
                                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                              ) : (
                                                <Check className="w-4 h-4" />
                                              )}
                                              <span>Konfirmasi Serentak</span>
                                            </button>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                  {(() => {
                                    const displayedPendukungReports = showBulkVerify && bulkVerifyDate
                                      ? incomingPendukungReportsToReview.filter((r) => r.tanggal === bulkVerifyDate)
                                      : incomingPendukungReportsToReview;

                                    return displayedPendukungReports.length === 0 ? (
                                  <div className="bg-white border border-slate-200 p-12 text-center rounded-2xl">
                                    {showBulkVerify && bulkVerifyDate ? (
                                      <>
                                        <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                                        <p className="text-slate-800 font-bold text-sm">
                                          Tidak ada laporan pada tanggal tersebut.
                                        </p>
                                      </>
                                    ) : (
                                      <>
                                        <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                                        <p className="text-slate-800 font-bold text-sm">
                                          Semua Laporan Selesai Diverifikasi.
                                        </p>
                                        <p className="text-xs text-slate-400 mt-1">
                                          Belum ada laporan masuk dari tenaga
                                          pendukung yang butuh tindak lanjut saat ini.
                                        </p>
                                      </>
                                    )}
                                  </div>
                                ) : (
                                  displayedPendukungReports.map((rep) => (
                                  <div
                                    key={rep.id}
                                    className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row gap-5 justify-between"
                                  >
                                    <div className="flex-1 min-w-0 space-y-3.5">
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10px] text-slate-500 font-bold font-mono uppercase bg-slate-100 py-1 px-2 rounded-xl">
                                          PENGIRIM: {rep.authorName} (
                                          {rep.authorRole})
                                        </span>
                                        <span className="text-[10px] text-slate-300">
                                          •
                                        </span>
                                        <span className="text-[10px] font-mono font-bold text-orange-600">
                                          {new Date(
                                            rep.tanggal,
                                          ).toLocaleDateString("id-ID", {
                                            weekday: "long",
                                            year: "numeric",
                                            month: "long",
                                            day: "numeric",
                                          })}
                                        </span>
                                      </div>

                                      <h4 className="font-bold text-slate-900 text-sm font-sans leading-snug">
                                        {rep.judul}
                                      </h4>
                                      <div className="bg-slate-50 border border-slate-100/50 p-3 rounded-xl"><ExpandableText text={rep.uraian} externalLinks={rep.externalLinks} /><AttachedDocuments reportId={rep.id} /></div>

                                      <div className="bg-orange-50/20 border border-orange-100/50 p-3 rounded-xl space-y-2 text-xs">
                                        <p className="text-[11px] text-slate-700">
                                          <strong className="text-slate-900">
                                            Output Terlapor:
                                          </strong>{" "}
                                          {rep.output}
                                        </p>

                                        {/* Document/Photo supports */}
                                        <div className="flex flex-wrap gap-3 pt-2 text-[10px] font-mono">
                                          {rep.dokumenData ? (
                                            <a
                                              href={`/api/file/download?collection=laporan_harian&id=${rep.id}&field=dokumenData&nama=${encodeURIComponent(rep.dokumenName || "Dokumen_Tenaga_Pendukung")}`}
                                              className="text-orange-600 hover:underline font-bold"
                                              title="Klik untuk mengunduh berkas"
                                            >
                                              📎 Lampiran:{" "}
                                              {rep.dokumenName || "Dokumen"}
                                            </a>
                                          ) : null}
                                          {rep.fotoData ? (
                                            <a
                                              href={`/api/file/download?collection=laporan_harian&id=${rep.id}&field=fotoData&nama=${encodeURIComponent(rep.fotoName || "Foto_Dokumentasi_Pendukung")}`}
                                              className="text-amber-700 font-bold bg-amber-50 px-2.5 py-1 rounded border border-amber-100 hover:bg-amber-100/70 transition-all cursor-pointer decoration-none inline-flex items-center gap-1"
                                              title="Unduh foto bukti"
                                            >
                                              🖼️ Foto Kinerja:{" "}
                                              {rep.fotoName || "Foto"}
                                            </a>
                                          ) : null}
                                        </div>
                                      </div>

                                      {rep.fotoData && (
                                        <div className="pt-2">
                                          <p className="text-[10px] font-bold text-slate-400 mb-1">
                                            Bukti Foto Dokumentasi:
                                          </p>
                                          <img
                                            src={
                                              rep.fotoThumbUrl ||
                                              getGoogleDrivePreviewUrl(
                                                rep.fotoData,
                                              )
                                            }
                                            alt="Laporan Bukti Fisik"
                                            className="w-56 h-36 object-cover rounded-xl border border-slate-200 shadow-xs bg-slate-100 cursor-pointer"
                                            onClick={() =>
                                              setSelectedImageForModal(rep.fotoData!)
                                            }
                                            title="Klik untuk memuat data penuh / file ukuran asli"
                                          />
                                        </div>
                                      )}
                                    </div>

                                    {/* ACTION PANEL FORM */}
                                    <div className="w-full md:w-72 bg-gradient-to-b from-slate-50 to-white border border-slate-200 rounded-2xl p-5 shrink-0 flex flex-col justify-between">
                                      <form
                                        onSubmit={(e) => {
                                          e.preventDefault();
                                        }}
                                        className="space-y-4"
                                      >
                                        <h5 className="font-bold text-slate-800 text-[11px] uppercase tracking-wider font-mono border-b border-slate-200 pb-2 flex items-center gap-1.5">
                                          <CheckCircle className="w-3.5 h-3.5 text-orange-500" />
                                          Form Verifikasi
                                        </h5>

                                        {/* Rating stars */}
                                        <div>
                                          <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                                            Rating Kinerja Laporan <span className="text-red-500">*</span>
                                          </span>
                                          <div className="flex items-center gap-1.5">
                                            {[1, 2, 3, 4, 5].map((star) => (
                                              <button
                                                type="button"
                                                key={star}
                                                onClick={() => {
                                                  setReviewRatings((prev) => ({
                                                    ...prev,
                                                    [rep.id]: star,
                                                  }));
                                                }}
                                                className="p-0.5 hover:scale-115 transition-transform cursor-pointer"
                                              >
                                                <Star
                                                  className={`w-6 h-6 ${
                                                    star <= (reviewRatings[rep.id] || 0)
                                                      ? "fill-amber-400 text-amber-500"
                                                      : "text-slate-350 hover:text-amber-300"
                                                  }`}
                                                />
                                              </button>
                                            ))}
                                          </div>
                                        </div>

                                        {/* Notes */}
                                        <div>
                                          <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1">
                                            Catatan / Umpan Balik
                                          </span>
                                          <textarea
                                            rows={2}
                                            value={reviewNotesMap[rep.id] || ""}
                                            onFocus={(e) =>
                                              setTimeout(
                                                () =>
                                                  e.target.scrollIntoView({
                                                    behavior: "smooth",
                                                    block: "center",
                                                  }),
                                                300,
                                              )
                                            }
                                            placeholder="Ketik catatan evaluasi..."
                                            onChange={(e) => {
                                              setReviewNotesMap((prev) => ({
                                                ...prev,
                                                [rep.id]: e.target.value,
                                              }));
                                            }}
                                            className="w-full text-xs p-2 rounded-xl border border-slate-250 outline-none focus:border-orange-500 bg-white shadow-inner"
                                          />
                                        </div>

                                        {/* Status Action triggers */}
                                        <div className="grid grid-cols-2 gap-2 pt-2">
                                          <button
                                            type="button"
                                            disabled={reviewLoading[rep.id]}
                                            onClick={(e) => {
                                              submitReview(e, rep, "Disetujui");
                                            }}
                                            className="py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-bold rounded-xl transition-all shadow-md shadow-emerald-500/10 flex items-center justify-center gap-1 cursor-pointer"
                                          >
                                            {reviewLoading[rep.id] ? (
                                              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                            ) : (
                                              <Check className="w-3.5 h-3.5" />
                                            )}
                                            <span>{reviewLoading[rep.id] ? "Memproses..." : "Setujui"}</span>
                                          </button>

                                          <button
                                            type="button"
                                            disabled={reviewLoading[rep.id]}
                                            onClick={(e) => {
                                              submitReview(e, rep, "Direvisi");
                                            }}
                                            className="py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-[11px] font-bold rounded-xl transition-all shadow-md shadow-rose-500/10 flex items-center justify-center gap-1 cursor-pointer"
                                          >
                                            {reviewLoading[rep.id] ? (
                                              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                            ) : (
                                              <AlertCircle className="w-3.5 h-3.5" />
                                            )}
                                            <span>{reviewLoading[rep.id] ? "Memproses..." : "Revisi"}</span>
                                          </button>
                                        </div>
                                      </form>
                                    </div>
                                  </div>
                                ))
                              );
                            })()}
                                </>
                              )}
                              
                              {activeVerificationTab === "Hasil" && (
                                <RekapHasilVerifikasi 
                                  verifiedReports={verifiedPendukungReportsByCurrentUser} 
                                  onToggleBahanLaporan={handleToggleBahanLaporan} 
                                  title="Hasil Verifikasi Pegawai Pendukung" 
                                  description="Daftar laporan tenaga pendukung yang sudah diverifikasi." 
                                  finalizedRecapReportIds={finalizedRecapReportIds}
                                />
                              )}
                            </div>

                            {/* RIGHT: LEADERBOARD & PERFORMANCE METRICS (Cols: 4) */}
                            <div className="lg:col-span-4 space-y-6">
                              {/* Leaderboard Widget Pendukung */}
                              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
                                <div>
                                  <h3 className="font-bold text-slate-900 text-sm font-sans flex items-center gap-2">
                                    <span className="text-amber-500 text-base">
                                      🏆
                                    </span>
                                    Peringkat Kinerja Pendukung
                                  </h3>
                                  <p className="text-[10px] text-slate-400">
                                    Peringkat pegawai hanya untuk kategori
                                    Tenaga Pendukung berdasarkan bintang
                                    terbanyak.
                                  </p>
                                </div>

                                <div className="space-y-2.5">
                                  {pegawaiPendukungStarStats.length === 0 ? (
                                    <p className="text-slate-400 text-xs italic text-center py-6">
                                      Belum ada penilaian terekam.
                                    </p>
                                  ) : (
                                    pegawaiPendukungStarStats.map((u, idx) => {
                                      const medals = ["🥇", "🥈", "🥉"];
                                      return (
                                        <div
                                          key={u.id}
                                          onClick={() => {
                                            const isEligible = ["Staf Pelaksana", "Jagat saksana"].includes(u.jabatan || "");
                                            if (isEligible) {
                                              setSelectedPegawaiId(u.id);
                                              setActiveTab("beranda_pegawai");
                                            }
                                          }}
                                          className={`flex items-center justify-between p-2.5 rounded-xl border transition-colors ${["Staf Pelaksana", "Jagat saksana"].includes(u.jabatan || "") ? "cursor-pointer bg-slate-50 border-slate-100 hover:bg-orange-100 hover:border-orange-200" : "border-slate-100 bg-slate-50/70"}`}
                                          title={["Staf Pelaksana", "Jagat saksana"].includes(u.jabatan || "") ? "Lihat Beranda Pegawai" : ""}
                                        >
                                          <div className="flex items-center gap-2.5 min-w-0">
                                            <span className="text-xs font-mono font-bold text-slate-400 w-5 text-center">
                                              {idx < 3
                                                ? medals[idx]
                                                : `${idx + 1}`}
                                            </span>
                                            <div className="w-8 h-8 rounded-full bg-slate-105 border border-slate-200 overflow-hidden shrink-0">
                                              <img
                                                src={resolveProfileImage(
                                                  u.fotoProfile ||
                                                    u.fotoProfileAsli,
                                                  u.namaLengkap,
                                                )}
                                                className="w-full h-full object-cover"
                                              />
                                            </div>
                                            <div className="min-w-0">
                                              <h4 className="font-bold text-slate-900 text-[11px] truncate leading-tight">
                                                {u.namaLengkap}
                                              </h4>
                                              <p className="text-[9px] text-slate-500 font-mono mt-0.5">
                                                @{u.username}
                                              </p>
                                            </div>
                                          </div>
                                          <div className="text-right shrink-0">
                                            <div className="flex items-center gap-0.5 justify-end">
                                              <Star className="w-3 text-amber-500 fill-amber-400" />
                                              <span className="font-mono font-black text-xs text-slate-950">
                                                {u.totalStars}
                                              </span>
                                            </div>
                                            <p className="text-[8px] text-slate-400 font-mono">
                                              Ditinjau: {u.approvedCount}
                                            </p>
                                          </div>
                                        </div>
                                      );
                                    })
                                  )}
                                </div>
                              </div>

                              {/* Quick Guide */}
                              <div className="bg-orange-50/45 border border-orange-100 rounded-2xl p-5 text-xs text-slate-700 space-y-2 leading-relaxed">
                                <h4 className="font-bold text-[11px] uppercase tracking-wider text-orange-850 flex items-center gap-1.5">
                                  <AlertCircle className="w-3.5 h-3.5 text-orange-600" />
                                  Panduan Verifikator
                                </h4>
                                <p>
                                  Laporan harian yang diajukan oleh tenaga
                                  pendukung akan masuk ke antrean ini secara
                                  real-time.
                                </p>
                                <p>
                                  Kasubag Hukum dan SDM diwajibkan membaca
                                  lampiran deskripsi, memeriksa berkas pendukung
                                  yang dilampirkan, dan memberikan bintang
                                  (rating) antara 1-5 berdasarkan output serta
                                  kualitas hasil kerja.
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="mt-8 pt-4">
                            <RekapLaporanMingguanBulanan
                              currentUser={currentUser}
                              reports={reports.filter(r => r.authorRole === "Pegawai Pendukung")}
                              title="Rekap Kinerja Mingguan & Bulanan (Pendukung)"
                              description="Rekapitulasi capaian kinerja khusus Tenaga Pendukung."
                            />
                          </div>
                        </div>
                      )}

                    {/* TAB: PRESENSI USER */}
                    {activeTab === "presensi_user" &&
                      !isSuperadmin &&
                      currentUser && (
                        <PresensiUser
                          currentUser={currentUser}
                          presensiRecords={presensiRecords}
                          users={users}
                          getWibDateStr={getWibDateStr}
                          onRequestPresensi={(type) => {
                            setPresensiTypeActive(type);
                            setIsManualPresensi(true);
                            setShowPresensiLanding(true);
                          }}
                        />
                      )}

                    {/* TAB: TUGAS KHUSUS USER */}
                    {activeTab === "tugas_khusus_user" &&
                      !isSuperadmin &&
                      currentUser && (
                        <TugasKhususUser currentUser={currentUser} />
                      )}

                    {/* TAB: JAGAT SAKSANA PANEL */}
                    {activeTab === "jagat_saksana_panel" &&
                      !isSuperadmin &&
                      currentUser?.jabatan === "Jagat saksana" && (
                        <JagatSaksanaPanel currentUser={currentUser} />
                      )}

                    {/* TAB: LAPORAN PENGAMANAN */}
                    {activeTab === "laporan_pengamanan" &&
                      !isSuperadmin &&
                      currentUser && (
                        <LaporanPengamanan currentUser={currentUser} />
                      )}

                    {/* TAB: HISTORY/HISTORI KOMPETENSI */}
                    {activeTab === "history_kompetensi" &&
                      !isSuperadmin &&
                      currentUser && (
                        <HistoryKompetensi currentUser={currentUser} initialTab={compInitialTab} />
                      )}

                    {/* TAB: TUGAS STAF SAYA */}
                    {activeTab === "tugas_staf_saya" &&
                      currentUser?.jabatan === "Kepala Subbagian" && (
                        <div className="space-y-6 animate-in fade-in-50 duration-200">
                          <div className="border-b border-slate-200 pb-4">
                            <h2 className="font-display font-bold text-lg text-slate-900">
                              Tugas Staf Saya
                            </h2>
                            <p className="text-xs text-slate-500 font-sans">
                              Supervisi tugas dan verifikasi penyelesaian
                              laporan kerja staf pelaksana di lingkungan
                              subbagian Anda.
                            </p>
                          </div>
                          <VerifikasiTugasKhusus currentUser={currentUser} />
                        </div>
                      )}

                    {/* TAB: PERINGKAT KINERJA PEGAWAI */}
                    {activeTab === "peringkat_kinerja_pegawai" &&
                      !isSuperadmin &&
                      currentUser && (
                        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6 animate-in fade-in-50 duration-200">
                          <PeringkatKinerjaPegawai
                            currentUser={currentUser}
                            users={users}
                            reports={reports}
                            presensiRecords={presensiRecords}
                            onBack={() => setActiveTab("dashboard")}
                          />
                        </div>
                      )}

                    {/* TAB: REKAP PRESENSI ADMIN */}
                    {activeTab === "rekap_presensi" &&
                      (isSuperadmin || currentUser?.jabatan === "Operator" || (currentUser?.jabatan as any) === "Admin") && (
                        <React.Suspense fallback={<div className="p-8 text-center text-slate-500 bg-white rounded-2xl shadow-sm">Memuat rekap presensi...</div>}>
                          <RekapPresensi
                            users={users}
                            presensiRecords={presensiRecords}
                            getWibDateStr={getWibDateStr}
                            isSuperadmin={isSuperadmin}
                            currentUser={currentUser}
                            presensiConfig={presensiConfig}
                            updatePresensiConfig={updatePresensiConfig}
                          />
                        </React.Suspense>
                      )}

                    {/* TAB: DOKUMEN KEPEGAWAIAN MY ARCHIVES */}
                    {activeTab === "kepegawaian" &&
                      !isSuperadmin &&
                      currentUser && (
                        <div className="space-y-6 animate-in fade-in-50 duration-200">
                          <div className="flex items-center">
                            <button
                              onClick={() => {
                                setActiveTab("dokumen_hub");
                                syncDataFromStorage();
                              }}
                              className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-orange-600 transition-colors cursor-pointer bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-xs"
                            >
                              <ArrowLeft className="w-4 h-4 text-orange-500" />
                              <span>Kembali ke Menu Dokumen</span>
                            </button>
                          </div>
                          <div className="border-b border-slate-200 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                              <h2 className="font-display font-bold text-lg text-slate-900">
                                Arsip Dokumen Kepegawaian Saya
                              </h2>
                              <p className="text-xs text-slate-500 font-sans">
                                Kelola dan unggah dokumen administrasi
                                kepegawaian pribadi Anda secara aman dan
                                terenkripsi.
                              </p>
                            </div>
                            <span className="text-xs bg-orange-50 font-semibold text-orange-700 px-3 py-1 rounded-full border border-orange-100 font-sans self-start md:self-auto shrink-0">
                              🔒 Cloud Secured
                            </span>
                          </div>

                          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                            {/* Left Column: Form to Upload Document */}
                            <div className="lg:col-span-1 bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-4">
                              <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider font-mono border-b border-slate-100 pb-2">
                                Unggah Dokumen Baru
                              </h3>

                              <form
                                onSubmit={handleUploadKepegawaianDoc}
                                className="space-y-3.5"
                              >
                                {newDocError && (
                                  <div className="p-3 bg-red-50 text-red-800 text-[10px] rounded-xl border border-red-100 font-semibold font-sans leading-normal">
                                    ⚠️ {newDocError}
                                  </div>
                                )}

                                <div>
                                  <label className="block text-[10px] font-bold text-slate-700 mb-1 font-sans uppercase tracking-wider">
                                    Nama/Keterangan Dokumen
                                  </label>
                                  <input
                                    type="text"
                                    value={newDocName}
                                    onChange={(e) => {
                                      setNewDocError("");
                                      setNewDocName(e.target.value);
                                    }}
                                    placeholder="Contoh: SK Kenaikan Pangkat IV/a"
                                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 bg-white font-sans text-slate-700 hover:border-slate-350 transition-colors"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[10px] font-bold text-slate-700 mb-1 font-sans uppercase tracking-wider">
                                    Tipe/Kategori Dokumen
                                  </label>
                                  <select
                                    value={newDocType}
                                    onChange={(e) =>
                                      setNewDocType(e.target.value)
                                    }
                                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 bg-white font-sans text-slate-705 cursor-pointer hover:border-slate-350 transition-colors"
                                  >
                                    <option value="Tanpa Tipe">
                                      Tanpa Tipe / Belum Dikategorikan
                                    </option>
                                    <option value="SK KPU">
                                      SK KPU / Pengangkatan
                                    </option>
                                    <option value="SK Kenaikan Pangkat">
                                      SK Kenaikan Pangkat
                                    </option>
                                    <option value="Ijazah / Sertifikat">
                                      Ijazah / Sertifikat
                                    </option>
                                    <option value="Identitas Pribadi (KTP/KK)">
                                      Identitas Pribadi (KTP/KK)
                                    </option>
                                    <option value="NPWP / BPJS">
                                      NPWP / BPJS
                                    </option>
                                    <option value="Dokumen Kerja Lainnya">
                                      Dokumen Kerja Lainnya
                                    </option>
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-[10px] font-bold text-slate-700 mb-1 font-sans uppercase tracking-wider">
                                    Unggah Berkas (Maks 8MB)
                                  </label>
                                  <label className="cursor-pointer font-sans text-center flex flex-col justify-center items-center border border-dashed border-orange-200 w-full h-32 hover:bg-orange-50/20 rounded-xl transition-all p-3">
                                    <FolderOpen className="w-8 h-8 text-orange-400 mb-1.5" />
                                    {newDocFileName ? (
                                      <div className="text-slate-800 text-[10px] font-bold line-clamp-1 w-full bg-slate-50 border border-slate-100 p-1 px-2 rounded-md">
                                        {newDocFileName}
                                      </div>
                                    ) : (
                                      <>
                                        <span className="text-[10px] text-slate-700 font-bold block">
                                          Pilih Berkas PDF/Foto
                                        </span>
                                        <span className="text-[8px] text-slate-400 block mt-0.5">
                                          Drag-and-drop atau klik telusuri
                                        </span>
                                      </>
                                    )}
                                    <input
                                      type="file"
                                      accept=".pdf,image/*,.doc,.docx"
                                      onChange={handleDocFileChange}
                                      className="hidden"
                                    />
                                  </label>
                                </div>

                                {isUploadingKepegawaian && (
                                  <div className="space-y-1.5">
                                    <div className="flex justify-between items-center text-[10px] font-bold text-slate-600 font-sans">
                                      <span>
                                        Sistem sedang mengunggah berkas...
                                      </span>
                                      <span>{kepegawaianUploadProgress}%</span>
                                    </div>
                                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden shadow-inner">
                                      <div
                                        className="bg-orange-600 h-full rounded-full transition-all duration-300"
                                        style={{
                                          width: `${kepegawaianUploadProgress}%`,
                                        }}
                                      />
                                    </div>
                                  </div>
                                )}

                                <button
                                  type="submit"
                                  disabled={isUploadingKepegawaian}
                                  className="w-full py-2.5 bg-orange-600 hover:bg-orange-700 disabled:bg-slate-350 disabled:scale-100 disabled:cursor-not-allowed active:scale-95 text-white font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm font-sans cursor-pointer"
                                >
                                  {isUploadingKepegawaian ? (
                                    <>
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      <span>Mengunggah Berkas...</span>
                                    </>
                                  ) : (
                                    <>
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>Simpan Ke Arsip</span>
                                    </>
                                  )}
                                </button>
                              </form>
                            </div>

                            {/* Right Column: List of Personal Documents */}
                            <div className="lg:col-span-3 space-y-4">
                              {(() => {
                                // Filter documents belonging to currently logged in user
                                const userDocs = kepegawaianDocs
                                  .filter((d: any) => !d._deleted)
                                  .filter((d) => d.userId === currentUser.id);

                                if (userDocs.length === 0) {
                                  return (
                                    <div className="bg-white border border-slate-200 p-12 text-center rounded-2xl">
                                      <FolderOpen className="w-12 h-12 text-slate-300 mx-auto mb-3 animate-pulse" />
                                      <p className="text-slate-650 font-bold text-xs">
                                        Belum ada dokumen kepegawaian terarsip.
                                      </p>
                                      <p className="text-[10px] text-slate-400 mt-1 font-medium">
                                        Gunakan bilah kemudi kiri untuk
                                        menambahkan dokumen pertama Anda.
                                      </p>
                                    </div>
                                  );
                                }

                                // Group docs by tipeDokumen
                                const groupedDocs: {
                                  [key: string]: DokumenKepegawaian[];
                                } = {};
                                userDocs.forEach((doc) => {
                                  const type =
                                    doc.tipeDokumen?.trim() || "Tanpa Tipe";
                                  if (!groupedDocs[type]) {
                                    groupedDocs[type] = [];
                                  }
                                  groupedDocs[type].push(doc);
                                });

                                return (
                                  <div className="space-y-6">
                                    {Object.entries(groupedDocs).map(
                                      ([category, docsList]) => (
                                        <div
                                          key={category}
                                          className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs"
                                        >
                                          <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                                            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                                              <span>📁</span>{" "}
                                              {category === "Tanpa Tipe"
                                                ? "Tanpa Tipe / Belum Dikategorikan"
                                                : category}{" "}
                                              ({docsList.length})
                                            </span>
                                            <span className="text-[9px] font-mono text-slate-450 uppercase tracking-wide">
                                              Arsip Aman Terenkripsi KPU
                                            </span>
                                          </div>

                                          <div className="divide-y divide-slate-100">
                                            {docsList.map((doc) => {
                                              const isEditing =
                                                editingDocId === doc.id;
                                              return (
                                                <div
                                                  key={doc.id}
                                                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors"
                                                >
                                                  {isEditing ? (
                                                    <div className="w-full space-y-3 p-1">
                                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                        <div>
                                                          <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                                            Nama / Keterangan
                                                            Dokumen
                                                          </label>
                                                          <input
                                                            type="text"
                                                            value={
                                                              editingDocName
                                                            }
                                                            onChange={(e) =>
                                                              setEditingDocName(
                                                                e.target.value,
                                                              )
                                                            }
                                                            className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white font-sans text-slate-705 outline-none focus:border-orange-500"
                                                          />
                                                        </div>
                                                        <div>
                                                          <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                                            Kategori / Tipe
                                                            Dokumen
                                                          </label>
                                                          <select
                                                            value={
                                                              editingDocType
                                                            }
                                                            onChange={(e) =>
                                                              setEditingDocType(
                                                                e.target.value,
                                                              )
                                                            }
                                                            className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white font-sans text-slate-705 outline-none focus:border-orange-500 cursor-pointer"
                                                          >
                                                            <option value="Tanpa Tipe">
                                                              Tanpa Tipe / Belum
                                                              Dikategorikan
                                                            </option>
                                                            <option value="SK KPU">
                                                              SK KPU /
                                                              Pengangkatan
                                                            </option>
                                                            <option value="SK Kenaikan Pangkat">
                                                              SK Kenaikan
                                                              Pangkat
                                                            </option>
                                                            <option value="Ijazah / Sertifikat">
                                                              Ijazah /
                                                              Sertifikat
                                                            </option>
                                                            <option value="Identitas Pribadi (KTP/KK)">
                                                              Identitas Pribadi
                                                              (KTP/KK)
                                                            </option>
                                                            <option value="NPWP / BPJS">
                                                              NPWP / BPJS
                                                            </option>
                                                            <option value="Dokumen Kerja Lainnya">
                                                              Dokumen Kerja
                                                              Lainnya
                                                            </option>
                                                          </select>
                                                        </div>
                                                      </div>
                                                      <div className="flex gap-2 justify-end">
                                                        <button
                                                          type="button"
                                                          onClick={() =>
                                                            setEditingDocId(
                                                              null,
                                                            )
                                                          }
                                                          className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-705 text-[10px] font-bold rounded-xl transition-all cursor-pointer"
                                                        >
                                                          Batal
                                                        </button>
                                                        <button
                                                          type="button"
                                                          onClick={
                                                            handleSaveEditDoc
                                                          }
                                                          className="px-3.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white text-[10px] font-bold rounded-xl transition-all cursor-pointer"
                                                        >
                                                          Simpan Perubahan
                                                        </button>
                                                      </div>
                                                    </div>
                                                  ) : (
                                                    <>
                                                      <div className="flex items-start gap-3 min-w-0 flex-1">
                                                        <div className="p-2.5 bg-orange-50 text-orange-600 rounded-xl shrink-0 mt-0.5">
                                                          <FolderOpen className="w-5 h-5" />
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                          <h4
                                                            className="font-bold text-slate-850 text-xs truncate leading-tight"
                                                            title={
                                                              doc.namaDokumen
                                                            }
                                                          >
                                                            {doc.namaDokumen}
                                                          </h4>
                                                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1 text-[10px] text-slate-450 font-medium">
                                                            <span className="bg-slate-100 border border-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-bold uppercase text-[8.5px]">
                                                              {doc.tipeDokumen ||
                                                                "Tanpa Tipe"}
                                                            </span>
                                                            <span className="font-mono text-[9px]">
                                                              Nama File:{" "}
                                                              {doc.fileName}
                                                            </span>
                                                            <span>•</span>
                                                            <span>
                                                              {(
                                                                doc.fileSize /
                                                                1024
                                                              ).toFixed(1)}{" "}
                                                              KB
                                                            </span>
                                                            <span>•</span>
                                                            <span className="font-mono text-[9px]">
                                                              {new Date(
                                                                doc.tanggalUnggah,
                                                              ).toLocaleString()}
                                                            </span>
                                                          </div>
                                                        </div>
                                                      </div>
                                                      <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-auto shrink-0">
                                                        <a
                                                          href={`/api/file/download?collection=dokumen_kepegawaian&id=${doc.id}&field=fileData&nama=${encodeURIComponent(doc.namaDokumen || doc.fileName || "Dokumen")}`}
                                                          onClick={(e) => {
                                                            if (
                                                              typeof doc.fileData ===
                                                                "string" &&
                                                              doc.fileData.startsWith(
                                                                "[Keterangan:",
                                                              )
                                                            ) {
                                                              e.preventDefault();
                                                              alert(
                                                                "Dokumen ini tidak dapat diunduh (terlalu besar atau tersimpan di GCS backup). Silakan hubungi admin untuk pemulihan akses berkas.",
                                                              );
                                                            }
                                                          }}
                                                          className={`px-3 py-1.5 font-bold rounded-xl text-[10px] tracking-tight transition-colors cursor-pointer decoration-none font-sans ${typeof doc.fileData === "string" && doc.fileData.startsWith("[Keterangan:") ? "bg-red-100 text-red-700 hover:bg-red-200" : "bg-slate-100 hover:bg-slate-200 text-slate-705"}`}
                                                        >
                                                          {typeof doc.fileData ===
                                                            "string" &&
                                                          doc.fileData.startsWith(
                                                            "[Keterangan:",
                                                          )
                                                            ? "Gagal Akses"
                                                            : "Unduh File"}
                                                        </a>

                                                        <button
                                                          type="button"
                                                          onClick={() =>
                                                            handleStartEditDoc(
                                                              doc,
                                                            )
                                                          }
                                                          className="px-3 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-700 font-bold rounded-xl text-[10px] tracking-tight transition-colors cursor-pointer font-sans"
                                                        >
                                                          Edit
                                                        </button>

                                                        <button
                                                          type="button"
                                                          onClick={() =>
                                                            handleDeleteKepegawaianDoc(
                                                              doc.id,
                                                            )
                                                          }
                                                          className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-650 font-bold rounded-xl text-[10px] tracking-tight transition-colors cursor-pointer font-sans"
                                                        >
                                                          Hapus
                                                        </button>
                                                      </div>
                                                    </>
                                                  )}
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      ),
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                          </div>
                        </div>
                      )}

                    {activeTab === "galeri_foto" && (
                      <PhotoGallery
                        currentUser={currentUser}
                        isSuperadmin={isSuperadmin}
                        showNotification={showNotification}
                      />
                    )}

                    {activeTab === "manajemen_arsip" && (
                      <div className="space-y-4 animate-in fade-in-50 duration-200">
                        <div className="flex items-center">
                          <button
                            onClick={() => {
                              setActiveTab("dokumen_hub");
                              syncDataFromStorage();
                            }}
                            className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-orange-600 transition-colors cursor-pointer bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-xs"
                          >
                            <ArrowLeft className="w-4 h-4 text-orange-500" />
                            <span>Kembali ke Menu Dokumen</span>
                          </button>
                        </div>
                        <ArsipManager
                          currentUser={currentUser}
                          isSuperadmin={isSuperadmin}
                        />
                      </div>
                    )}

                    {/* TAB 8: PROFILE COMPONENT CONTROL (Update profile picture <5MB & change password) */}
                    {activeTab === "profile" && currentUser && (
                      <div className="space-y-6 animate-in fade-in-50 duration-200">
                        <div className="border-b border-slate-200 pb-4">
                          <h2 className="font-display font-bold text-lg text-slate-900">
                            Pengaturan Profil KPU Saya
                          </h2>
                          <p className="text-xs text-slate-500 font-sans">
                            Lengkapi atau mutasikan foto biodata, alamat e-mail
                            dinas, dan pengamanan sandi pegiat pemilu.
                          </p>
                        </div>

                        {profileMsg && (
                          <div
                            className={`p-4 rounded-xl text-xs flex items-start gap-2.5 font-medium leading-relaxed font-sans ${
                              profileMsg.type === "success"
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-100"
                                : "bg-rose-50 text-rose-800 border border-rose-100"
                            }`}
                          >
                            <Check className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                            <span>{profileMsg.text}</span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                          {/* Left Column: Profile Card widget */}
                          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col items-center text-center space-y-4">
                            <div className="relative group">
                              <div className="w-24 h-24 rounded-2xl overflow-hidden ring-4 ring-orange-500/10">
                                <img
                                  src={resolveProfileImage(
                                    profileImage,
                                    currentUser.namaLengkap,
                                  )}
                                  alt="Current Profile"
                                  className="w-full h-full object-cover"
                                />
                              </div>

                              <label className="absolute bottom-1 right-1 bg-orange-600 hover:bg-orange-700 text-white p-1.5 rounded-lg cursor-pointer shadow-md transition-all">
                                <Camera className="w-4 h-4" />
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={handlePhotoUpload}
                                  className="hidden"
                                />
                              </label>
                            </div>

                            <div>
                              <h3 className="font-bold text-slate-950 text-sm">
                                {currentUser.namaLengkap}
                              </h3>
                              <p className="text-[11px] text-orange-600 font-mono mt-0.5 uppercase tracking-wide font-semibold bg-orange-50 px-2 py-0.5 rounded-full inline-block">
                                {currentUser.jabatan}
                              </p>
                            </div>

                            <div className="w-full border-t border-slate-100 pt-3 text-[11px] text-slate-500 text-left space-y-1.5 font-sans">
                              <p className="flex justify-between">
                                <span>Nama Pengguna:</span>
                                <span className="font-bold text-slate-800">
                                  @{currentUser.username}
                                </span>
                              </p>
                              <p className="flex justify-between">
                                <span>Divisi Jurnal:</span>
                                <span
                                  className="font-bold text-slate-800 text-right select-all max-w-[150px] truncate"
                                  title={currentUser.divisi || "Pimpinan"}
                                >
                                  {currentUser.divisi || "Pimpinan"}
                                </span>
                              </p>
                              <p className="flex justify-between">
                                <span>Kontak Email:</span>
                                <span
                                  className="font-bold text-slate-800 truncate"
                                  title={currentUser.email}
                                >
                                  {currentUser.email}
                                </span>
                              </p>
                              {currentUser.nip && (
                                <p className="flex justify-between">
                                  <span>NIP Pegawai:</span>
                                  <span className="font-bold text-slate-800">
                                    {currentUser.nip}
                                  </span>
                                </p>
                              )}
                              {currentUser.nomorPhone && (
                                <p className="flex justify-between">
                                  <span>No. Telepon:</span>
                                  <span className="font-bold text-slate-800">
                                    {currentUser.nomorPhone}
                                  </span>
                                </p>
                              )}
                              {currentUser.pangkatGolongan && (
                                <p className="flex justify-between">
                                  <span>Pangkat / Gol:</span>
                                  <span className="font-bold text-slate-800">
                                    {currentUser.pangkatGolongan}
                                  </span>
                                </p>
                              )}
                            </div>

                            <div className="w-full mt-4 pt-4 border-t border-slate-100 space-y-2">
                              <button
                                onClick={() => setShowFaceRegistration(true)}
                                className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${currentUser.faceDescriptor ? "bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100" : "bg-orange-50 text-orange-600 border border-orange-200 hover:bg-orange-100"}`}
                              >
                                <ScanFace className="w-4 h-4" />
                                {currentUser.faceDescriptor
                                  ? "Ulangi Rekam Wajah (Face Data)"
                                  : "Rekam Wajah Baru (Face Data)"}
                              </button>

                              <button
                                type="button"
                                onClick={() => setShowFaceBaseModal(true)}
                                className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                                  currentUser.faceBase && (
                                    currentUser.faceBase.mainFront || 
                                    currentUser.faceBase.mainRight || 
                                    currentUser.faceBase.mainLeft
                                  )
                                    ? "bg-amber-50 text-amber-600 border border-amber-200 hover:bg-amber-100"
                                    : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"
                                }`}
                              >
                                <Sparkles className="w-4 h-4" />
                                Face Recognition Base
                              </button>
                            </div>
                          </div>

                          {/* Center Column: Edit Profile details */}
                          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs lg:col-span-2 space-y-6">
                            <form
                              onSubmit={handleUpdateProfile}
                              className="space-y-4"
                            >
                              <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider font-mono border-b border-slate-100 pb-2">
                                Biodata Umum & Penyelenggara
                              </h4>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Nama Lengkap & Gelar
                                  </label>
                                  <input
                                    type="text"
                                    value={profileName}
                                    onChange={(e) =>
                                      setProfileName(e.target.value)
                                    }
                                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 bg-white"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Alamat Email Dinas
                                  </label>
                                  <input
                                    type="email"
                                    value={profileEmail}
                                    onChange={(e) =>
                                      setProfileEmail(e.target.value)
                                    }
                                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 bg-white"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Divisi Penugasan
                                  </label>
                                  <select
                                    value={profileDivisi}
                                    onChange={(e) =>
                                      setProfileDivisi(e.target.value)
                                    }
                                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 bg-white"
                                  >
                                    <option value="">
                                      -- Melayani Tanpa Divisi --
                                    </option>
                                    {DIVISIONS.map((div) => (
                                      <option key={div} value={div}>
                                        {div}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Jabatan Fungsional
                                  </label>
                                  <input
                                    type="text"
                                    disabled
                                    value={currentUser.jabatan}
                                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 font-medium"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    NIP (Nomor Induk Pegawai)
                                  </label>
                                  <input
                                    type="text"
                                    value={profileNip}
                                    onChange={(e) =>
                                      setProfileNip(e.target.value)
                                    }
                                    placeholder="Ketik NIP..."
                                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 bg-white"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Nomor Phone / Telepon
                                  </label>
                                  <input
                                    type="tel"
                                    value={profileNomorPhone}
                                    onChange={(e) =>
                                      setProfileNomorPhone(e.target.value)
                                    }
                                    placeholder="Ketik No. HP..."
                                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 bg-white"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Pangkat / Golongan
                                  </label>
                                  <input
                                    type="text"
                                    value={profilePangkatGolongan}
                                    onChange={(e) =>
                                      setProfilePangkatGolongan(e.target.value)
                                    }
                                    placeholder="Ketik Pangkat Golongan..."
                                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 bg-white"
                                  />
                                </div>
                              </div>

                              <button
                                type="submit"
                                className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
                              >
                                Simpan Perubahan Hubungan Profil
                              </button>
                            </form>

                            {/* Change password container widget */}
                            <form
                              onSubmit={handleChangePassword}
                              className="space-y-4 border-t border-slate-100 pt-5"
                            >
                              <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider font-mono border-b border-slate-100 pb-2">
                                Penggantian Kata Sandi Akun
                              </h4>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Kata Sandi Lama
                                  </label>
                                  <input
                                    type="password"
                                    required
                                    value={oldPassword}
                                    onChange={(e) =>
                                      setOldPassword(e.target.value)
                                    }
                                    placeholder="Ketik password lama..."
                                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 bg-white"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Kata Sandi Baru
                                  </label>
                                  <input
                                    type="password"
                                    required
                                    value={newPassword1}
                                    onChange={(e) =>
                                      setNewPassword1(e.target.value)
                                    }
                                    placeholder="Sandi baru..."
                                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 bg-white"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Ulangi Sandi Baru
                                  </label>
                                  <input
                                    type="password"
                                    required
                                    value={newPassword2}
                                    onChange={(e) =>
                                      setNewPassword2(e.target.value)
                                    }
                                    placeholder="Ulangi Sandi..."
                                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 bg-white"
                                  />
                                </div>
                              </div>

                              <button
                                type="submit"
                                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
                              >
                                Perbarui Sandi KPU Anda
                              </button>
                            </form>

                            {/* Aplikasi Authenticator (TOTP) Setup Section */}
                            <div className="space-y-4 border-t border-slate-100 pt-5 font-sans">
                              <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider font-mono border-b border-slate-100 pb-2 flex items-center gap-2">
                                <span className="text-sm">🛡️</span>
                                Aplikasi Authenticator (Pengamanan TOTP)
                              </h4>

                              {totpSetupSuccess && (
                                <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-100 rounded-xl text-xs flex items-start gap-2.5 font-medium leading-relaxed font-sans">
                                  <Check className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                                  <span>{totpSetupSuccess}</span>
                                </div>
                              )}

                              {currentUser.totpEnabled ? (
                                /* TOTP IS CURRENTLY ENABLED */
                                <div className="bg-emerald-50/20 border border-emerald-100 rounded-2xl p-5 space-y-4 font-sans max-w-xl">
                                  <div className="flex items-start gap-3">
                                    <span className="text-xl shrink-0 mt-0.5">
                                      🟢
                                    </span>
                                    <div>
                                      <h5 className="font-bold text-slate-900 text-xs font-sans">
                                        Pengamanan Dua Langkah Aktif &amp; Aman
                                      </h5>
                                      <p className="text-[11px] text-slate-600 leading-normal mt-1 font-sans">
                                        Akun Anda saat ini diamankan menggunakan
                                        Kode Sandi Berbasis Waktu (TOTP). Anda
                                        diwajibkan untuk memasukkan kode 6 digit
                                        dari aplikasi authenticator ponsel Anda
                                        setiap kali login demi melindungi
                                        integritas data pemilu.
                                      </p>
                                    </div>
                                  </div>

                                  {showingDeactivateConfirm ? (
                                    <div className="bg-rose-50 border border-rose-100 rounded-xl p-4 space-y-3 font-sans animate-in zoom-in-95 duration-150">
                                      <p className="text-[10px] text-rose-950 font-semibold font-sans">
                                        ⚠️ PERINGATAN: Menonaktifkan
                                        Authenticator akan menurunkan tingkat
                                        keamanan akun Anda. Apakah Anda yakin?
                                      </p>
                                      <div className="flex gap-2">
                                        <button
                                          type="button"
                                          onClick={handleDeactivateTotp}
                                          className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg text-xs transition-colors cursor-pointer"
                                        >
                                          Ya, Nonaktifkan Sekarang
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setShowingDeactivateConfirm(false)
                                          }
                                          className="px-3.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg text-xs transition-colors cursor-pointer"
                                        >
                                          Batalkan
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setShowingDeactivateConfirm(true)
                                      }
                                      className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/50 font-bold rounded-xl text-xs transition-colors cursor-pointer flex items-center gap-1.5"
                                    >
                                      Nonaktifkan Authenticator
                                    </button>
                                  )}
                                </div>
                              ) : (
                                /* TOTP IS NOT YET ENABLED */
                                <div className="border border-slate-200 rounded-2xl p-5 space-y-4 font-sans max-w-xl bg-slate-50/50">
                                  <p className="text-xs text-slate-600 leading-relaxed font-sans">
                                    Tambahkan proteksi ekstra luar biasa pada
                                    akun KPU Anda dengan menautkan aplikasi
                                    authenticator eksternal (Google
                                    Authenticator, Microsoft Authenticator,
                                    Aegis, 1Password, dsb).
                                  </p>

                                  {!qrcodeSecret ? (
                                    <button
                                      type="button"
                                      onClick={handleInitializeTotpSetup}
                                      className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer flex items-center gap-1.5"
                                    >
                                      Aktifkan Kode TOTP Authenticator
                                    </button>
                                  ) : (
                                    /* IN THE MIDDLE OF CONFIRMATION/SETUP */
                                    <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 space-y-4 font-sans animate-in zoom-in-95 duration-150">
                                      <h5 className="font-bold text-slate-900 text-xs font-mono border-b border-slate-100 pb-2">
                                        LANGKAH PENYETELAN AKSES DUA-LANGKAH:
                                      </h5>

                                      <div className="space-y-3.5 text-xs text-slate-600 font-sans">
                                        <p className="leading-relaxed">
                                          <strong>1. Pindai Kode QR</strong>{" "}
                                          menggunakan aplikasi authenticator di
                                          HP Anda. Jika tidak dapat memindai,
                                          masukkan secara manual kunci rahasia
                                          teks di bawah ini.
                                        </p>

                                        <div className="flex flex-col sm:flex-row items-center gap-5 bg-slate-50 p-4 rounded-xl border border-slate-150">
                                          <div className="bg-white p-2.5 rounded-lg border border-slate-200 shrink-0">
                                            <img
                                              src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
                                                `otpauth://totp/KPU%20Wonogiri:${encodeURIComponent(currentUser.username)}?secret=${qrcodeSecret}&issuer=KPU%20Kabupaten%20Wonogiri`,
                                              )}`}
                                              alt="Authenticator QR Code"
                                              className="w-32 h-32"
                                              referrerPolicy="no-referrer"
                                            />
                                          </div>
                                          <div className="space-y-2 text-center sm:text-left">
                                            <span className="block text-[10px] uppercase font-bold text-slate-400 font-mono tracking-wider">
                                              Kunci Rahasia Penautan (Manual):
                                            </span>
                                            <code className="block bg-orange-50 text-orange-950 font-mono text-xs px-2.5 py-1.5 rounded-lg border border-orange-100 font-bold select-all tracking-widest break-all">
                                              {qrcodeSecret
                                                .match(/.{1,4}/g)
                                                ?.join(" ")}
                                            </code>
                                            <span className="text-[10px] text-slate-400 leading-normal block font-sans">
                                              Pilih tipe{" "}
                                              <strong>
                                                "Time-based / Berbasis Waktu"
                                              </strong>{" "}
                                              jika diminta oleh aplikasi HP
                                              manual.
                                            </span>
                                          </div>
                                        </div>

                                        <p className="leading-relaxed">
                                          <strong>
                                            2. Masukkan Kode Pengaman
                                          </strong>{" "}
                                          yang dimunculkan oleh aplikasi
                                          authenticator Anda di bawah ini untuk
                                          memverifikasi penautan yang tepat.
                                        </p>

                                        {totpSetupError && (
                                          <div className="p-3 bg-red-50 text-rose-800 border border-rose-100 rounded-lg text-xs flex items-center gap-2 font-sans font-medium">
                                            <AlertCircle className="w-4 h-4 shrink-0" />
                                            <span>{totpSetupError}</span>
                                          </div>
                                        )}

                                        <form
                                          onSubmit={handleVerifyAndActivateTotp}
                                          className="space-y-3"
                                        >
                                          <div>
                                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-mono">
                                              Kode Verifikasi 6 Digit
                                            </label>
                                            <input
                                              type="text"
                                              maxLength={6}
                                              required
                                              value={totpVerificationInput}
                                              onChange={(e) =>
                                                setTotpVerificationInput(
                                                  e.target.value.replace(
                                                    /\D/g,
                                                    "",
                                                  ),
                                                )
                                              }
                                              placeholder="Contoh: 123456"
                                              className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 outline-none focus:border-orange-500 font-mono bg-white font-bold"
                                            />
                                          </div>

                                          <div className="flex gap-2">
                                            <button
                                              type="submit"
                                              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
                                            >
                                              Konfirmasi &amp; Aktifkan
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setQrcodeSecret("");
                                                setTotpVerificationInput("");
                                                setTotpSetupError("");
                                              }}
                                              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold border border-slate-200 rounded-xl text-xs transition-colors cursor-pointer"
                                            >
                                              Batalkan Setup
                                            </button>
                                          </div>
                                        </form>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TAB 12: SECRET SUPERADMIN EXCLUSIVE PANEL */}
                    {activeTab === "superadmin" &&
                      (isSuperadmin || currentUser?.jabatan === "Operator" || (currentUser?.jabatan as any) === "Admin") && (
                        <SuperadminDashboard
                          maintenanceMode={maintenanceMode}
                          updateMaintenanceMode={updateMaintenanceMode}
                          contactVisibility={contactVisibility}
                          updateContactVisibility={updateContactVisibility}
                          chatPollingInterval={chatPollingInterval}
                          updateChatPollingInterval={updateChatPollingInterval}
                          globalNotification={globalNotification}
                          updateGlobalNotification={updateGlobalNotification}
                          autoLogoutMinutes={autoLogoutMinutes}
                          updateAutoLogoutMinutes={updateAutoLogoutMinutes}
                          enableWhatsappReset={enableWhatsappReset}
                          updateEnableWhatsappReset={updateEnableWhatsappReset}
                          operatorFeatures={operatorFeatures}
                          updateOperatorFeatures={updateOperatorFeatures}
                          presensiConfig={presensiConfig}
                          updatePresensiConfig={updatePresensiConfig}
                          users={users}
                          setUsers={setUsers}
                          unreadMessagesCount={unreadMessagesCount}
                          markAsRead={() => {}}
                          currentUser={currentUser}
                          allReports={reports}
                          allKepegawaianDocs={kepegawaianDocs}
                          allChatMessages={chatMessages}
                          presensiRecords={presensiRecords}
                        />
                      )}

                    {/* TAB 13: JADWAL TUGAS KHUSUS OPERATOR/SUPERADMIN */}
                    {activeTab === "jadwal_tugas" &&
                      (isSuperadmin || currentUser?.jabatan === "Operator" || (currentUser?.jabatan as any) === "Admin") && (
                        <JadwalTugas
                          users={users}
                          currentUser={currentUser || ({} as UserProfile)}

                        />
                      )}
                  </main>

                  {/* Bottom Status Bar */}
                  <footer className="hidden md:flex bg-white border-t border-slate-200 h-8 flex-shrink-0 items-center justify-between px-6">
                    <div className="flex items-center gap-4 text-[10px] text-slate-400">
                      <span className="flex items-center gap-1.5 font-medium">
                        <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
                        Sistem Online: KPU Wonogiri Cluster-01
                      </span>
                      <span>Cloud Sync: OK</span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium font-sans">
                      Versi 2.1.0-RC • © 2026 Komisi Pemilihan Umum
                    </div>
                  </footer>
                </div>
              </div>
            </div>
          )}

          {/* 3. FLOATING TECHNICAL UTILITIES */}
          {/* Reset Password Modal Overlay */}
          {showingResetModal && (
            <ResetPasswordModal
              onClose={() => {
                setShowingResetModal(false);
                setInitialResetToken("");
                setInitialResetUsername("");
              }}
              initialToken={initialResetToken}
              initialUsername={initialResetUsername}
              initialStep={
                initialResetToken && initialResetUsername
                  ? "ENTER_TOKEN"
                  : "SEARCH"
              }
            />
          )}

          {/* Compulsory Password Change after reset */}
          {forcePasswordChangeNeeded && (currentUser || isSuperadmin) && (
            <CompulsoryPasswordChange
              isSuperadmin={isSuperadmin}
              currentUser={currentUser}
              onSuccess={() => {
                setForcePasswordChangeNeeded(false);
                syncDataFromStorage();
              }}
            />
          )}

          {/* Editorial Popup Modal to edit/revise reports */}
          {editingReport && activeTab !== "create_report" && (
            <ReportEditModal isReadonly={editingReport?.status !== "Draft" && editingReport?.status !== "Direvisi"}
              report={editingReport}
              onClose={() => setEditingReport(null)}
              onSuccess={() => {
                setEditingReport(null);
                syncDataFromStorage();
              }}
            />
          )}

          {/* Custom Date Picker Modal */}
          {showDatePickerFor && (
            <div className="fixed inset-0 z-[10000] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300">
              <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-[0_20px_50px_-12px_rgba(0,0,0,0.25)] animate-in slide-in-from-bottom-10 zoom-in-95 duration-300 flex flex-col max-h-[85vh]">
                <div className="p-6 md:p-8 pb-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-br from-orange-50 to-white">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-white rounded-2xl shadow-sm border border-orange-100 flex items-center justify-center text-orange-500">
                      <CalendarDays className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-slate-800 tracking-tight">Pilih Tanggal</h3>
                      <p className="text-xs font-medium text-slate-500 mt-0.5">Pilih tanggal untuk verifikasi serentak</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setShowDatePickerFor(null)}
                    className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                
                <div className="p-6 overflow-y-auto custom-scrollbar flex-1 bg-slate-50">
                  {(() => {
                    const reportsSource = showDatePickerFor === "pns" 
                      ? incomingReportsToReview 
                      : incomingPendukungReportsToReview;
                    
                    const uniqueDates = Array.from(new Set(reportsSource.map(r => r.tanggal))).sort((a, b) => b.localeCompare(a));
                    
                    if (uniqueDates.length === 0) {
                      return (
                        <div className="text-center py-10">
                          <p className="text-slate-400 text-sm font-medium">Tidak ada tanggal yang tersedia.</p>
                        </div>
                      );
                    }
                    
                    return (
                      <div className="grid grid-cols-3 gap-3">
                        {uniqueDates.map(date => {
                          const dateOnly = date.split('T')[0];
                          const parts = dateOnly.split('-');
                          const day = parts.length >= 3 ? parts[2] : dateOnly;
                          const monthStr = parts.length >= 3 ? parts[1] : "";
                          const yearStr = parts.length >= 3 ? parts[0] : "";
                          
                          const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
                          const monthName = monthStr ? months[parseInt(monthStr, 10) - 1] : "";

                          const isSelected = bulkVerifyDate === date;

                          return (
                            <button
                              key={date}
                              onClick={() => {
                                setBulkVerifyDate(date);
                                setShowDatePickerFor(null);
                              }}
                              className={`flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all duration-200 group relative overflow-hidden ${isSelected ? 'border-orange-500 bg-orange-500 text-white shadow-lg shadow-orange-500/30' : 'border-transparent bg-white hover:border-orange-200 text-slate-700 shadow-sm hover:shadow-md'}`}
                            >
                              <span className={`text-3xl font-black tracking-tighter ${isSelected ? 'text-white' : 'text-slate-800 group-hover:text-orange-600'}`}>
                                {day.padStart(2, '0')}
                              </span>
                              {(monthName || yearStr) && (
                                <span className={`text-[10px] font-bold uppercase tracking-wider mt-1 ${isSelected ? 'text-orange-100' : 'text-slate-400'}`}>
                                  {monthName} {yearStr}
                                </span>
                              )}
                              {isSelected && (
                                <div className="absolute top-2 right-2 w-2 h-2 bg-white rounded-full animate-pulse" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}

                    {/* Bulk Verify Progress Modal */}
          {bulkVerifyProgress.isOpen && (
            <div className="fixed inset-0 z-[10000] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300">
              <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-[0_20px_50px_-12px_rgba(0,0,0,0.25)] flex flex-col relative animate-in slide-in-from-bottom-10 zoom-in-95 duration-300">
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                   <div className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-orange-100/40 via-transparent to-transparent opacity-60 animate-[spin_10s_linear_infinite]" />
                </div>
                
                <div className="p-8 text-center relative z-10 flex flex-col items-center">
                  <h3 className="text-xl font-black text-slate-800 tracking-tight mb-2">Memverifikasi Laporan...</h3>
                  
                  {(() => {
                    const currentReport = bulkVerifyProgress.reports[bulkVerifyProgress.currentIndex];
                    if (!currentReport) return null;
                    
                    const progressPercentage = ((bulkVerifyProgress.currentIndex + (bulkVerifyProgress.completed ? 1 : 0)) / bulkVerifyProgress.reports.length) * 100;

                    return (
                      <div className="flex flex-col items-center w-full">
                        <p className="text-sm font-bold text-orange-600 mb-6">
                          {bulkVerifyProgress.currentIndex + (bulkVerifyProgress.completed ? 1 : 0)} dari {bulkVerifyProgress.reports.length}
                        </p>
                        
                        <div className="relative mb-6">
                          <div className="w-24 h-24 rounded-full bg-slate-100 border-4 border-white shadow-lg overflow-hidden flex items-center justify-center animate-in zoom-in-50 fade-in duration-500" key={currentReport.id}>
                            <User className="w-12 h-12 text-slate-400" />
                          </div>
                          
                          {bulkVerifyProgress.completed ? (
                            <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-emerald-500 rounded-full border-2 border-white flex items-center justify-center shadow-sm">
                              <CheckCheck className="w-4 h-4 text-white" />
                            </div>
                          ) : (
                            <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-orange-500 rounded-full border-2 border-white flex items-center justify-center shadow-sm">
                              <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            </div>
                          )}
                        </div>
                        
                        <div className="animate-in slide-in-from-bottom-2 fade-in duration-300 w-full" key={`text-${currentReport.id}`}>
                          <h4 className="text-lg font-black text-slate-800 line-clamp-1">{currentReport.authorName}</h4>
                          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1">{currentReport.authorDivisi || "Komisioner/Sekretariat"}</p>
                          
                          <div className="flex justify-center items-center gap-1 mt-4">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star 
                                key={star} 
                                className={`w-5 h-5 ${star <= bulkVerifyRating ? 'text-orange-500 fill-orange-500' : 'text-slate-200'}`} 
                              />
                            ))}
                          </div>
                        </div>
                        
                        <div className="w-full bg-slate-100 h-2 rounded-full mt-8 overflow-hidden">
                          <div 
                            className="bg-orange-500 h-full transition-all duration-300 ease-out"
                            style={{ width: `${progressPercentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}


          
      {selectedImageForModal && (
        <ImageViewerModal
          isOpen={true}
          onClose={() => setSelectedImageForModal(null)}
          imageUrl={selectedImageForModal}
          downloadName="Laporan_Foto.webp"
        />
      )}

      {/* Global Application Confirm Dialog */}
          {appConfirmDialog.isOpen && (
            <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white rounded-[24px] w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200 text-center p-6 md:p-8">
                <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 ${
                  appConfirmDialog.variant === "success" ? "bg-emerald-100" :
                  appConfirmDialog.variant === "info" ? "bg-blue-100" : "bg-red-100"
                }`}>
                  {appConfirmDialog.variant === "success" ? (
                    <CheckCircle className="w-8 h-8 text-emerald-600" />
                  ) : appConfirmDialog.variant === "info" ? (
                    <FileText className="w-8 h-8 text-blue-600" />
                  ) : (
                    <AlertTriangle className="w-8 h-8 text-red-600" />
                  )}
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2 font-display">
                  {appConfirmDialog.title}
                </h3>
                <p className="text-sm text-slate-600 mb-8 font-sans leading-relaxed">
                  {appConfirmDialog.message}
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={() =>
                      setAppConfirmDialog((prev) => ({
                        ...prev,
                        isOpen: false,
                      }))
                    }
                    className="flex-1 px-6 py-3.5 text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
                  >
                    {appConfirmDialog.cancelText || "Batal"}
                  </button>
                  <button
                    onClick={appConfirmDialog.onConfirm}
                    className={`flex-1 px-6 py-3.5 text-sm font-bold text-white rounded-xl transition-all shadow-lg cursor-pointer ${
                      appConfirmDialog.variant === "success" ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20" :
                      appConfirmDialog.variant === "info" ? "bg-blue-600 hover:bg-blue-700 shadow-blue-600/20" :
                      "bg-red-600 hover:bg-red-700 shadow-red-600/20"
                    }`}
                  >
                    {appConfirmDialog.confirmText || "Ya, Hapus"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Submitting Report Full Screen Overlay */}
          {isSubmittingReport && (
            <div className="fixed inset-0 z-[10000] bg-slate-900/70 backdrop-blur-md flex flex-col items-center justify-center p-4">
              <div className="bg-white rounded-3xl p-8 max-w-xs w-full flex flex-col items-center shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
                <div className="relative flex items-center justify-center">
                  <div className="w-16 h-16 border-4 border-emerald-100 border-t-emerald-600 rounded-full animate-spin" />
                  <Send className="w-6 h-6 text-emerald-600 absolute animate-pulse" />
                </div>
                <h3 className="text-lg font-bold text-slate-950 mt-6 font-display text-center">
                  Mengirim Laporan
                </h3>
                <p className="text-xs text-slate-500 mt-2 text-center leading-relaxed">
                  Sedang memproses pengiriman laporan Anda ke sistem. Mohon tunggu beberapa saat...
                </p>
              </div>
            </div>
          )}

          {/* ⚠️ LIVE FEED NEW CATEGORY MODAL */}
          {isAddingFeedCategory && (
            <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
              <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 font-sans">
                <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="font-extrabold text-base text-slate-950">
                      Tambah Kategori Live Feed
                    </h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Buat klasifikasi siaran publik baru di halaman utama
                      dashboard
                    </p>
                  </div>
                  <button
                    onClick={() => setIsAddingFeedCategory(false)}
                    className="w-8 h-8 rounded-full bg-slate-100 text-slate-650 flex items-center justify-center font-bold hover:bg-slate-200 cursor-pointer transition-colors"
                  >
                    ✕
                  </button>
                </div>

                <div className="px-6 py-5 space-y-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 uppercase tracking-wider mb-1">
                      Nama Kategori
                    </label>
                    <input
                      type="text"
                      value={newFeedCategoryName}
                      onChange={(e) => setNewFeedCategoryName(e.target.value)}
                      placeholder="Contoh: Pengumuman Internal, Pers Rilis..."
                      className="w-full text-xs font-medium px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-900 focus:border-slate-900 bg-slate-50/50"
                      maxLength={40}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 uppercase tracking-wider mb-1">
                      Deskripsi Kategori
                    </label>
                    <textarea
                      value={newFeedCategoryDesc}
                      onChange={(e) => setNewFeedCategoryDesc(e.target.value)}
                      placeholder="Deskripsikan fungsi dari kategori live feed ini..."
                      className="w-full text-xs font-medium px-3 py-2 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-900 focus:border-slate-900 bg-slate-50/50 min-h-[80px] resize-none"
                      maxLength={180}
                    />
                  </div>
                </div>

                <div className="px-6 py-4 bg-slate-50 flex items-center justify-end gap-3 border-t border-slate-100">
                  <button
                    onClick={() => setIsAddingFeedCategory(false)}
                    className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
                  >
                    Batalkan
                  </button>
                  <button
                    onClick={() =>
                      handleAddLiveFeedCategory(
                        newFeedCategoryName,
                        newFeedCategoryDesc,
                      )
                    }
                    disabled={!newFeedCategoryName.trim()}
                    className="px-5 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-850 disabled:bg-slate-350 disabled:cursor-not-allowed rounded-xl transition-all cursor-pointer shadow-md shadow-slate-900/10"
                  >
                    Simpan Kategori
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 📡 LIVE FEED NEW ITEM MODAL */}
          {isAddingFeedItem && (
            <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
              <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 font-sans">
                <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="font-extrabold text-base text-slate-950 flex items-center gap-1.5">
                      <span>Hubungkan Item Baru</span>
                    </h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Tambahkan item laporan atau informasi ke kanal live feed
                      terpilih
                    </p>
                  </div>
                  <button
                    onClick={() => setIsAddingFeedItem(false)}
                    className="w-8 h-8 rounded-full bg-slate-100 text-slate-650 flex items-center justify-center font-bold hover:bg-slate-200 cursor-pointer transition-colors"
                  >
                    ✕
                  </button>
                </div>

                <div className="px-6 py-5 space-y-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 uppercase tracking-wider mb-1">
                      Target Kategori Live Feed
                    </label>
                    <select
                      value={
                        newFeedItemCategorySelect ||
                        customLiveFeedCategories[0]?.id ||
                        ""
                      }
                      onChange={(e) =>
                        setNewFeedItemCategorySelect(e.target.value)
                      }
                      className="w-full text-xs font-semibold px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-900 focus:border-slate-900 bg-slate-50/50"
                    >
                      {customLiveFeedCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 uppercase tracking-wider mb-1">
                      Judul / Headline
                    </label>
                    <input
                      type="text"
                      value={newFeedItemTitle}
                      onChange={(e) => setNewFeedItemTitle(e.target.value)}
                      placeholder="Masukkan judul informasi..."
                      className="w-full text-xs font-medium px-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-900 focus:border-slate-900 bg-slate-50/50"
                      maxLength={60}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 uppercase tracking-wider mb-1">
                      Uraian / Deskripsi Laporan
                    </label>
                    <textarea
                      value={newFeedItemDesc}
                      onChange={(e) => setNewFeedItemDesc(e.target.value)}
                      placeholder="Tuliskan uraian lengkap kejadian atau pengumuman yang ingin disiarkan..."
                      className="w-full text-xs font-medium px-3 py-2 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-900 focus:border-slate-900 bg-slate-50/50 min-h-[100px] resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 uppercase tracking-wider mb-1">
                        Sumber / Penulis
                      </label>
                      <input
                        type="text"
                        value={newFeedItemAuthor}
                        onChange={(e) => setNewFeedItemAuthor(e.target.value)}
                        placeholder="Contoh: Superadmin, Humas..."
                        className="w-full text-xs font-medium px-3 py-2 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-900 focus:border-slate-900 bg-slate-50/50"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 uppercase tracking-wider mb-1">
                        Label / Tag
                      </label>
                      <input
                        type="text"
                        value={newFeedItemTag}
                        onChange={(e) => setNewFeedItemTag(e.target.value)}
                        placeholder="Contoh: Pilkada 2026, Internal..."
                        className="w-full text-xs font-medium px-3 py-2 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-900 focus:border-slate-900 bg-slate-50/50"
                      />
                    </div>
                  </div>
                </div>

                <div className="px-6 py-4 bg-slate-50 flex items-center justify-end gap-3 border-t border-slate-100">
                  <button
                    onClick={() => setIsAddingFeedItem(false)}
                    className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
                  >
                    Batalkan
                  </button>
                  <button
                    onClick={() => {
                      const targetCat =
                        newFeedItemCategorySelect ||
                        customLiveFeedCategories[0]?.id ||
                        "pengumuman";
                      handleAddLiveFeedItem(
                        targetCat,
                        newFeedItemTitle,
                        newFeedItemDesc,
                        newFeedItemAuthor,
                        newFeedItemTag,
                      );
                    }}
                    disabled={
                      !newFeedItemTitle.trim() || !newFeedItemDesc.trim()
                    }
                    className="px-5 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-850 disabled:bg-slate-350 disabled:cursor-not-allowed rounded-xl transition-all cursor-pointer shadow-md shadow-slate-900/10"
                  >
                    Siarkan Sekarang
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {showFaceRegistration && currentUser && (
        <React.Suspense fallback={<div className="fixed inset-0 bg-black/50 flex items-center justify-center text-white z-50">Memuat modul deteksi wajah...</div>}>
          <FaceRegistration
            currentUser={currentUser}
            users={users}
            setUsers={(newUsers) => {
              setUsers(newUsers);
              const freshCurrentUser = newUsers.find(
                (u) => u.id === currentUser.id,
              );
              if (freshCurrentUser) {
                setCurrentUser(freshCurrentUser);
              }
            }}
            onClose={() => setShowFaceRegistration(false)}
          />
        </React.Suspense>
      )}

      {showFaceBaseModal && currentUser && (
        <React.Suspense fallback={<div className="fixed inset-0 bg-black/50 flex items-center justify-center text-white z-50">Memuat modul wajah referensi...</div>}>
          <FaceBaseModal
            currentUser={currentUser}
            users={users}
            setUsers={(newUsers) => {
              setUsers(newUsers);
            }}
            setCurrentUser={(user) => {
              setCurrentUser(user);
            }}
            onClose={() => setShowFaceBaseModal(false)}
          />
        </React.Suspense>
      )}
    </NotificationContext.Provider>
  );
}
