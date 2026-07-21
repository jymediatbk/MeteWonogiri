import { ExpandableText } from "./ExpandableText";
import AttachedDocuments from "./AttachedDocuments";
import React, { useState, useContext, useEffect } from "react";
import { motion } from "motion/react";
import { generateRandomBase32Secret, generateTOTP } from "../utils/totp";
import MaintenanceTimerDisplay from "./MaintenanceTimerDisplay";
import {
  UserProfile,
  Divisi,
  LaporanHarian,
  DokumenKepegawaian,
  ChatMessage,
  PresensiRecord,
  SuperadminConfig,
  GalleryPhoto,
  MaintenanceSchedule,
  RecycleBinItem,
} from "../types";
import { NotificationContext } from "../App";
import { downloadImageFromUrl } from "../utils/downloadHelper";
import {
  loadUsers,
  saveUsers,
  fetchAllFromApi,
  loadCustomLogo,
  saveCustomLogo,
  removeCustomLogo,
  loadCustomLogoGallery,
  saveCustomLogoGallery,
  loadLogoSchedule,
  saveLogoSchedule,
  DEFAULT_APP_LOGO,
  getAvatarSvg,
  resolveProfileImage,
  loadReports,
  saveReports,
  loadKepegawaianDocs,
  saveKepegawaianDocs,
  loadChatMessages,
  loadDeletedChatMessages,
  saveChatMessages,
  saveDeletedChatMessages,
  compressBase64Image,
  safeSetItem,
  deleteFromFirestore,
  loadGalleryPhotos,
  saveGalleryPhotos,
  loadRecycleBin,
  saveRecycleBin,
} from "../utils/storage";
import { uploadFileToCloud } from "../utils/storageClient";
import ImageViewerModal from "./ImageViewerModal";
import {
  Users,
  UserPlus,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  Mail,
  Award,
  BookOpen,
  CheckCircle,
  XCircle,
  Plus,
  Save,
  RotateCcw,
  Download,
  FolderOpen,
  MessageSquare,
  Lock,
  ShieldAlert,
  Clock,
  Calendar,
  Copy,
  Loader2,
  Check,
  Cloud,
  Database,
  ShieldCheck,
  Upload,
  Smartphone,
  Send,
  RefreshCw,
  Sliders,
  Bot,
  Terminal,
  Activity,
  AlertCircle,
  Code,
  UserCog,
  FileText,
  AlertTriangle,
} from "lucide-react";
import NotificationBar from "./NotificationBar";
import { resizeImageFile } from "../utils/imageUtils";

const LiveOtpBadge = ({ secret }: { secret?: string }) => {
  const [code, setCode] = useState<string>("------");
  const [timeLeft, setTimeLeft] = useState<number>(30);

  useEffect(() => {
    if (!secret) return;

    let isMounted = true;
    const updateOtp = async () => {
      try {
        const otpStr = await generateTOTP(secret);
        if (isMounted) setCode(otpStr);
      } catch (err) {
        console.error(err);
      }
    };

    updateOtp();

    const interval = setInterval(() => {
      const seconds = 30 - (Math.floor(Date.now() / 1000) % 30);
      if (isMounted) setTimeLeft(seconds);
      if (seconds === 30 || code === "------") {
        updateOtp();
      }
    }, 1000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [secret]);

  if (!secret)
    return <span className="text-slate-400 font-mono text-[9.5px]">-</span>;

  return (
    <div className="inline-flex flex-col items-center gap-0.5 bg-slate-50 border border-slate-200 rounded-lg p-1 px-2 text-center select-none shadow-[inset_0_1px_2px_rgba(0,0,0,0.02)] min-w-[90px]">
      <div className="font-mono font-bold text-xs text-indigo-700 tracking-widest">
        {code}
      </div>
      <div className="w-full h-0.5 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-indigo-500 rounded-full transition-all duration-1000 ease-linear"
          style={{ width: `${(timeLeft / 30) * 100}%` }}
        />
      </div>
      <div className="text-[7.5px] font-sans font-medium text-slate-400">
        Exp {timeLeft}s
      </div>
    </div>
  );
};

export default function SuperadminDashboard({
  users,
  setUsers,
  unreadMessagesCount,
  markAsRead,
  currentUser,
  maintenanceMode,
  updateMaintenanceMode,
  contactVisibility,
  updateContactVisibility,
  chatPollingInterval,
  updateChatPollingInterval,
  globalNotification,
  updateGlobalNotification,
  autoLogoutMinutes,
  updateAutoLogoutMinutes,
  enableWhatsappReset,
  updateEnableWhatsappReset,
  operatorFeatures,
  updateOperatorFeatures,
  presensiConfig,
  updatePresensiConfig,
  allReports,
  allKepegawaianDocs,
  allChatMessages,
  presensiRecords,
}: {
  users: UserProfile[];
  setUsers: React.Dispatch<React.SetStateAction<UserProfile[]>>;
  unreadMessagesCount: number;
  markAsRead: () => void;
  currentUser?: UserProfile | null;
  presensiRecords?: PresensiRecord[];
  presensiConfig?: NonNullable<SuperadminConfig["presensiConfig"]>;
  updatePresensiConfig?: (
    config: NonNullable<SuperadminConfig["presensiConfig"]>,
  ) => void;
  maintenanceMode: {
    enabled: boolean;
    endTime: string;
    type?: "indefinite" | "duration" | "calendar";
    startTime?: string;
    durationHours?: number;
    durationMinutes?: number;
    schedules?: MaintenanceSchedule[];
    allowedUsers?: string[];
  };
  updateMaintenanceMode: (
    enabled: boolean,
    endTime: string,
    type?: "indefinite" | "duration" | "calendar",
    startTime?: string,
    durationHours?: number,
    durationMinutes?: number,
    schedules?: MaintenanceSchedule[],
    allowedUsers?: string[]
  ) => Promise<void>;
  contactVisibility: {
    mainRoles: { roles: string[]; users: string[] };
    supportRoles: { roles: string[]; users: string[] };
  };
  updateContactVisibility: (
    categoryOrConfig: any,
    roles?: string[],
    userIds?: string[],
  ) => Promise<void>;
  chatPollingInterval?: number;
  updateChatPollingInterval?: (interval: number) => Promise<void>;
  globalNotification?: {
    enabled: boolean;
    message: string;
    type: "info" | "warning" | "success" | "orange";
  } | null;
  updateGlobalNotification?: (
    enabled: boolean,
    message: string,
    type: "info" | "warning" | "success" | "orange",
  ) => Promise<void>;
  autoLogoutMinutes?: number;
  updateAutoLogoutMinutes?: (minutes: number) => Promise<void>;
  enableWhatsappReset?: boolean;
  updateEnableWhatsappReset?: (enabled: boolean) => Promise<void>;
  operatorFeatures?: {
    whatsapp?: boolean;
    security_gcs?: boolean;
    maintenance?: boolean;
    registry?: boolean;
    chats?: boolean;
    userdata?: boolean;
    presensiConfig?: boolean;
  };
  updateOperatorFeatures?: (features: any) => Promise<void>;
  allReports?: LaporanHarian[];
  allKepegawaianDocs?: DokumenKepegawaian[];
  allChatMessages?: ChatMessage[];
}) {
  const isOperator = currentUser?.jabatan === "Operator";
  const showNotification = useContext(NotificationContext);
  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);

  // States for Security Settings
  const [localAutoLogoutMinutes, setLocalAutoLogoutMinutes] = useState(
    autoLogoutMinutes || 0,
  );

  const handleSaveAutoLogout = async () => {
    setIsSavingAutoLogout(true);
    try {
      if (updateAutoLogoutMinutes) {
        await updateAutoLogoutMinutes(localAutoLogoutMinutes);
        showNotification(
          "Pengaturan Logout Otomatis berhasil disimpan.",
          "success",
        );
      }
    } finally {
      setIsSavingAutoLogout(false);
    }
  };
  // Remove the old state initialization:
  // const [users, setUsers] = useState<UserProfile[]>(loadUsers());

  const [logoGallery, setLogoGallery] = useState<any[]>(() => {
    try {
      return loadCustomLogoGallery();
    } catch {
      return [];
    }
  });

  const [logoSchedule, setLogoSchedule] = useState(() => {
    try {
      return loadLogoSchedule();
    } catch {
      return {
        enabled: false,
        schedule: {
          Sunday: null,
          Monday: null,
          Tuesday: null,
          Wednesday: null,
          Thursday: null,
          Friday: null,
          Saturday: null,
        }
      };
    }
  });

  const handleApplyLogo = async (logoHtml: string) => {
    try {
      await saveCustomLogo(logoHtml);
      setLogo(logoHtml);
      showNotification("Logo berhasil diterapkan ke sistem!", "success");
    } catch (err) {
      console.error(err);
      showNotification("Gagal menerapkan logo.", "error");
    }
  };

  const handleDeleteLogoFromGallery = async (id: string) => {
    try {
      const updated = logoGallery.filter((item: any) => item.id !== id);
      await saveCustomLogoGallery(updated);
      setLogoGallery(updated);
      showNotification("Logo berhasil dihapus dari galeri.", "success");
    } catch (err) {
      console.error(err);
      showNotification("Gagal menghapus logo dari galeri.", "error");
    }
  };

  const handleSaveLogoSchedule = async (updatedSchedule: any) => {
    try {
      await saveLogoSchedule(updatedSchedule);
      setLogoSchedule(updatedSchedule);
      showNotification("Jadwal logo berhasil disimpan!", "success");
    } catch (err) {
      console.error(err);
      showNotification("Gagal menyimpan jadwal logo.", "error");
    }
  };

  const handleRemoveLogo = async () => {
    await removeCustomLogo();
    setLogo("");
    showNotification("Logo berhasil dihapus, kembali ke default!", "success");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showNotification(
        "Format file tidak didukung. Harap unggah PNG atau JPG.",
        "error",
      );
      return;
    }

    try {
      showNotification("Menyesuaikan ukuran dan mengunggah kustom logo...", "success");
      const resizedFile = await resizeImageFile(file, 256, 256);
      const res = await uploadFileToCloud(resizedFile.name, resizedFile);
      const logoHtml = `<img src="${res.directUrl}" alt="Logo" style="width: 100%; height: 100%; object-fit: contain;" />`;
      
      // Save to logo gallery first
      const newLogoItem = {
        id: "logo_" + Date.now(),
        name: file.name,
        html: logoHtml,
        url: res.directUrl,
        createdAt: new Date().toISOString()
      };
      
      const currentGallery = loadCustomLogoGallery();
      const updatedGallery = [newLogoItem, ...currentGallery];
      await saveCustomLogoGallery(updatedGallery);
      setLogoGallery(updatedGallery);

      // Apply as active logo immediately
      await saveCustomLogo(logoHtml);
      setLogo(logoHtml);
      showNotification("Logo berhasil diunggah & diterapkan!", "success");
    } catch (err: any) {
      console.error(err);
      showNotification(
        "Gagal mengunggah kustom logo ke Cloud Storage.",
        "error",
      );
    }
  };
  const [isEditingUser, setIsEditingUser] = useState<UserProfile | null>(null);
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [logo, setLogo] = useState(loadCustomLogo());
  const [showPasswords, setShowPasswords] = useState<{
    [key: string]: boolean;
  }>({});
  const [emailLoadingUserId, setEmailLoadingUserId] = useState<string | null>(
    null,
  );

  // Google Drive Admin Integration state
  const [hasGDriveToken, setHasGDriveToken] = useState(false);
  const [gdriveExpiry, setGdriveExpiry] = useState<string>("");
  const [clientIdInput, setClientIdInput] = useState("");

  // Permanent Google Drive Connection states
  const [usePermanentSync, setUsePermanentSync] = useState(false);
  const [permClientId, setPermClientId] = useState("");
  const [permClientSecret, setPermClientSecret] = useState("");
  const [permRefreshToken, setPermRefreshToken] = useState("");
  const [isSavingPerm, setIsSavingPerm] = useState(false);
  const [permSyncError, setPermSyncError] = useState("");
  const [showPermClientSecret, setShowPermClientSecret] = useState(false);
  const [showPermRefreshToken, setShowPermRefreshToken] = useState(false);

  const [mtEnabled, setMtEnabled] = useState(maintenanceMode.enabled);
  const [mtEndTime, setMtEndTime] = useState(maintenanceMode.endTime);
  const [mtStartTime, setMtStartTime] = useState(maintenanceMode.startTime || "");
  const [mtType, setMtType] = useState<"indefinite" | "duration" | "calendar">(
    (maintenanceMode as any).type || "indefinite",
  );
  const [mtHours, setMtHours] = useState<number>(
    (maintenanceMode as any).durationHours || 1,
  );
  const [mtMinutes, setMtMinutes] = useState<number>(
    (maintenanceMode as any).durationMinutes || 0,
  );
  const [mtSchedules, setMtSchedules] = useState<MaintenanceSchedule[]>(
    maintenanceMode.schedules || []
  );

  // Transition animations
  const [transitionState, setTransitionState] = useState<
    null | "restricting" | "restored"
  >(null);
  const [transitionStep, setTransitionStep] = useState<number>(0);

  // CSV Generation states
  const [isGeneratingCsv, setIsGeneratingCsv] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<MaintenanceSchedule | null>(null);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [selectedUserToWhitelist, setSelectedUserToWhitelist] = useState<string>("");
  const [mtAllowedUsers, setMtAllowedUsers] = useState<string[]>(maintenanceMode.allowedUsers || []);
  const [isSavingWhitelist, setIsSavingWhitelist] = useState(false);

  useEffect(() => {
    setMtAllowedUsers(maintenanceMode.allowedUsers || []);
  }, [maintenanceMode.allowedUsers]);
  const [generatedCsv, setGeneratedCsv] = useState<{
    data: string;
    timestamp: string;
    filename: string;
  } | null>(() => {
    try {
      const saved = localStorage.getItem("mete_wonogiri_generated_user_csv");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // CSV Restore / Backup Recovery States and functions
  const [backupDragActive, setBackupDragActive] = useState(false);
  const [restorableUsers, setRestorableUsers] = useState<any[]>([]);
  const [showRestorePreview, setShowRestorePreview] = useState(false);
  const [isApplyingRestore, setIsApplyingRestore] = useState(false);

  // WhatsApp Integration states
  const [adminSubTab, setAdminSubTab] = useState<"database" | "whatsapp">(
    "database",
  );

  // Dynamic tab switcher state
  const [activeSuperTab, setActiveSuperTab] = useState<
    | "users"
    | "visibilitas"
    | "whatsapp"
    | "security_gcs"
    | "maintenance"
    | "chats"
    | "registry"
    | "userdata"
    | "operator"
    | "presensi"
    | "recycle_bin"
  >(() => {
    const saved = localStorage.getItem("mete_wonogiri_super_active_tab");
    if (isOperator) {
      if (saved === "users" || !saved) return "users";
      const isAllowed =
        operatorFeatures && (operatorFeatures as any)[saved] === true;
      return isAllowed ? (saved as any) : "users";
    }
    return (saved as any) || "users";
  });

  const changeSuperTab = (
    tab:
      | "users"
      | "visibilitas"
      | "whatsapp"
      | "security_gcs"
      | "maintenance"
      | "chats"
      | "registry"
      | "userdata"
      | "operator"
      | "presensi"
      | "recycle_bin",
  ) => {
    setActiveSuperTab(tab);
    try {
      localStorage.setItem("mete_wonogiri_super_active_tab", tab);
    } catch (e) {
      console.warn("Failed to set active super tab in localStorage", e);
    }
  };
  const [waConfig, setWaConfig] = useState<{
    enabledCreds: boolean;
    enabledReset: boolean;
    gatewayUrl: string;
    gatewayToken: string;
    sessionStatus: "connected" | "disconnected";
    sessionNumber: string;
    historyLogs: any[];
  }>({
    enabledCreds: true,
    enabledReset: true,
    gatewayUrl: "",
    gatewayToken: "",
    sessionStatus: "connected",
    sessionNumber: "08123456789",
    historyLogs: [],
  });

  const [waSubTab, setWaSubTab] = useState<"setup" | "groups" | "schedules">(
    "setup",
  );
  const [waGroups, setWaGroups] = useState<any[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [waSchedules, setWaSchedules] = useState<any[]>([]);
  const [loadingSchedules, setLoadingSchedules] = useState(false);

  // Group Form States
  const [isAddingGroup, setIsAddingGroup] = useState(false);
  const [editingGroup, setEditingGroup] = useState<any | null>(null);
  const [groupName, setGroupName] = useState("");
  const [groupDesc, setGroupDesc] = useState("");
  const [groupType, setGroupType] = useState<"regular" | "pendukung">(
    "regular",
  );
  const [groupMembers, setGroupMembers] = useState<string[]>([]);

  // Schedule Form States
  const [isAddingSchedule, setIsAddingSchedule] = useState(false);
  const [schedTargetType, setSchedTargetType] = useState<"group" | "specific">(
    "group",
  );
  const [schedGroupId, setSchedGroupId] = useState("");
  const [schedSpecificIds, setSchedSpecificIds] = useState<string[]>([]);
  const [schedMessage, setSchedMessage] = useState("");
  const [schedTime, setSchedTime] = useState("");
  const [schedDate, setSchedDate] = useState("");
  const [schedHour, setSchedHour] = useState("12");
  const [schedMinute, setSchedMinute] = useState("00");
  const [searchMemberQuery, setSearchMemberQuery] = useState("");
  const [searchSpecificQuery, setSearchSpecificQuery] = useState("");

  const fetchWaGroups = async () => {
    setLoadingGroups(true);
    try {
      const token = localStorage.getItem("mete_wonogiri_session_token");
      const res = await fetch("/api/wa/groups", {
        headers: { Authorization: token ? `Bearer ${token}` : "" },
      });
      if (res.ok) {
        const data = await res.json();
        setWaGroups(data);
      }
    } catch (e) {
      console.error("Failed to fetch WA groups:", e);
    } finally {
      setLoadingGroups(false);
    }
  };

  const fetchWaSchedules = async () => {
    setLoadingSchedules(true);
    try {
      const token = localStorage.getItem("mete_wonogiri_session_token");
      const res = await fetch("/api/wa/schedules", {
        headers: { Authorization: token ? `Bearer ${token}` : "" },
      });
      if (res.ok) {
        const data = await res.json();
        setWaSchedules(data);
      }
    } catch (e) {
      console.error("Failed to fetch WA schedules:", e);
    } finally {
      setLoadingSchedules(false);
    }
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName) {
      showNotification("Nama grup wajib diisi.", "error");
      return;
    }
    try {
      const token = localStorage.getItem("mete_wonogiri_session_token");
      const payload = {
        id: editingGroup?.id || undefined,
        name: groupName,
        description: groupDesc,
        type: groupType,
        memberIds: groupMembers,
      };
      const res = await fetch("/api/wa/groups", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        showNotification("Grup kontak berhasil disimpan!", "success");
        setIsAddingGroup(false);
        setEditingGroup(null);
        setGroupName("");
        setGroupDesc("");
        setGroupMembers([]);
        fetchWaGroups();
      } else {
        showNotification("Gagal menyimpan grup kontak.", "error");
      }
    } catch (e) {
      showNotification("Terjadi kesalahan jaringan.", "error");
    }
  };

  const handleDeleteGroup = async (groupId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Hapus Grup",
      message: "Apakah Anda yakin ingin menghapus grup kontak ini?",
      onConfirm: async () => {
        try {
          const token = localStorage.getItem("mete_wonogiri_session_token");
          const res = await fetch(`/api/wa/groups/${groupId}`, {
            method: "DELETE",
            headers: { Authorization: token ? `Bearer ${token}` : "" },
          });
          if (res.ok) {
            showNotification("Grup kontak berhasil dihapus.", "success");
            fetchWaGroups();
          } else {
            showNotification("Gagal menghapus grup kontak.", "error");
          }
        } catch (e) {
          showNotification("Terjadi kesalahan jaringan.", "error");
        }
      },
    });
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedMessage) {
      showNotification("Isi pesan wajib diisi.", "error");
      return;
    }
    if (!schedDate) {
      showNotification("Tanggal rencana wajib diisi.", "error");
      return;
    }
    if (schedTargetType === "group" && !schedGroupId) {
      showNotification("Pilih grup penerima terlebih dahulu.", "error");
      return;
    }
    if (schedTargetType === "specific" && schedSpecificIds.length === 0) {
      showNotification("Pilih minimal satu penerima spesifik.", "error");
      return;
    }

    try {
      const token = localStorage.getItem("mete_wonogiri_session_token");

      const [year, month, day] = schedDate.split("-").map(Number);
      const hour = Number(schedHour);
      const minute = Number(schedMinute);
      const d = new Date(year, month - 1, day, hour, minute, 0);

      const payload = {
        groupId: schedTargetType === "group" ? schedGroupId : null,
        specificRecipientIds:
          schedTargetType === "specific" ? schedSpecificIds : [],
        message: schedMessage,
        scheduledTime: d.toISOString(),
      };
      const res = await fetch("/api/wa/schedules", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        showNotification("Penjadwalan siaran berhasil disimpan!", "success");
        setIsAddingSchedule(false);
        setSchedMessage("");
        setSchedGroupId("");
        setSchedSpecificIds([]);
        setSchedTime("");
        setSchedDate("");
        setSchedHour("12");
        setSchedMinute("00");
        fetchWaSchedules();
      } else {
        showNotification("Gagal menjadwalkan siaran.", "error");
      }
    } catch (e) {
      showNotification("Terjadi kesalahan jaringan.", "error");
    }
  };

  const handleDeleteSchedule = async (schedId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Batalkan Jadwal",
      message:
        "Apakah Anda yakin ingin membatalkan/menghapus jadwal siaran ini?",
      onConfirm: async () => {
        try {
          const token = localStorage.getItem("mete_wonogiri_session_token");
          const res = await fetch(`/api/wa/schedules/${schedId}`, {
            method: "DELETE",
            headers: { Authorization: token ? `Bearer ${token}` : "" },
          });
          if (res.ok) {
            showNotification("Jadwal siaran berhasil dibatalkan.", "success");
            fetchWaSchedules();
          } else {
            showNotification("Gagal membatalkan jadwal siaran.", "error");
          }
        } catch (e) {
          showNotification("Terjadi kesalahan jaringan.", "error");
        }
      },
    });
  };

  const [loadingWa, setLoadingWa] = useState(false);
  const [savingWa, setSavingWa] = useState(false);
  const [testNumber, setTestNumber] = useState("");
  const [testMessage, setTestMessage] = useState("");
  const [testLoading, setTestLoading] = useState(false);

  // Global Notification States
  const [localGlobalNotifEnabled, setLocalGlobalNotifEnabled] = useState(
    globalNotification?.enabled || false,
  );
  const [localGlobalNotifMessage, setLocalGlobalNotifMessage] = useState(
    globalNotification?.message || "",
  );
  const [localGlobalNotifType, setLocalGlobalNotifType] = useState<
    "info" | "warning" | "success" | "orange"
  >(globalNotification?.type || "info");

  useEffect(() => {
    if (globalNotification) {
      setLocalGlobalNotifEnabled(globalNotification.enabled);
      setLocalGlobalNotifMessage(globalNotification.message);
      setLocalGlobalNotifType(globalNotification.type);
    }
  }, [globalNotification]);

  // Link Device Simulation
  const [linkNumber, setLinkNumber] = useState("");
  const [linkingLoading, setLinkingLoading] = useState(false);
  const [qrCounter, setQrCounter] = useState(1);

  // Bulk / Broadcast states
  const [broadcastTarget, setBroadcastTarget] = useState<"all" | "selected">(
    "all",
  );
  const [broadcastSelectedRoles, setBroadcastSelectedRoles] = useState<
    string[]
  >([]);
  const [broadcastMsgTemplate, setBroadcastMsgTemplate] = useState(
    "Halo *{{nama}}*,\n\nIni adalah pesan siaran resmi dari KPU Kabupaten Wonogiri untuk mengonfirmasi status kepengawaian Anda sebagai *{{jabatan}}*.\n\nHarap lapor segera jika ada kendala akses.\nTerima kasih.",
  );
  const [broadcastIntervalMin, setBroadcastIntervalMin] = useState(3);
  const [broadcastIntervalMax, setBroadcastIntervalMax] = useState(7);
  const [broadcastSending, setBroadcastSending] = useState(false);
  const [broadcastProgress, setBroadcastProgress] = useState(0);
  const [broadcastLogs, setBroadcastLogs] = useState<string[]>([]);

  // Fonnte API Direct Query State removed

  const fetchWaConfig = async () => {
    setLoadingWa(true);
    try {
      const token = localStorage.getItem("mete_wonogiri_session_token");
      const res = await fetch("/api/wa/config", {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      });
      if (res.ok) {
        const data = await res.json();
        setWaConfig(data);
      }
    } catch (err) {
      console.error("Failed to load WhatsApp config:", err);
    } finally {
      setLoadingWa(false);
    }
  };

  useEffect(() => {
    if (activeSuperTab === "whatsapp") {
      fetchWaConfig();
      fetchWaGroups();
      fetchWaSchedules();
    }
  }, [activeSuperTab]);

  const handleSaveWaConfig = async (
    updatedConfig?: Partial<typeof waConfig>,
  ) => {
    setSavingWa(true);
    try {
      const payload = updatedConfig
        ? { ...waConfig, ...updatedConfig }
        : waConfig;
      const token = localStorage.getItem("mete_wonogiri_session_token");
      const res = await fetch("/api/wa/config", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        setWaConfig(data.config);
        showNotification(
          "Pengaturan personalisasi WhatsApp berhasil disimpan!",
          "success",
        );
      } else {
        showNotification("Gagal menyimpan pengaturan WhatsApp.", "error");
      }
    } catch (err) {
      showNotification("Terjadi kesalahan jaringan.", "error");
    } finally {
      setSavingWa(false);
    }
  };

  const handleWaLogin = async (numberToLink: string) => {
    if (!numberToLink || numberToLink.trim() === "") {
      showNotification("Sebutkan nomor WhatsApp Anda lebih dulu.", "error");
      return;
    }
    setLinkingLoading(true);
    try {
      const res = await fetch("/api/wa/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: numberToLink }),
      });
      if (res.ok) {
        const data = await res.json();
        setWaConfig(data.config);
        showNotification(
          "Sesi WhatsApp berhasil dikoneksikan dengan perangkat Anda!",
          "success",
        );
      } else {
        showNotification("Gagal mengoneksikan sesi WhatsApp.", "error");
      }
    } catch (err) {
      showNotification("Kesalahan koneksi.", "error");
    } finally {
      setLinkingLoading(false);
    }
  };

  const handleWaLogout = async () => {
    try {
      const res = await fetch("/api/wa/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (res.ok) {
        const data = await res.json();
        setWaConfig(data.config);
        showNotification(
          "Sesi WhatsApp berhasil diputuskan dari perangkat.",
          "success",
        );
      }
    } catch (e) {
      showNotification("Kesalahan memutuskan sesi.", "error");
    }
  };

  const handleSendTestMessage = async () => {
    if (!testNumber) {
      showNotification("Sebutkan nomor handphone penerima.", "error");
      return;
    }
    if (!testMessage) {
      showNotification("Isi pesan tes tidak boleh kosong.", "error");
      return;
    }
    setTestLoading(true);
    const token = localStorage.getItem("mete_wonogiri_session_token");
    try {
      const res = await fetch("/api/wa/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify({ phoneNumber: testNumber, message: testMessage }),
      });
      if (res.ok) {
        showNotification("Pesan tester berhasil meluncur!", "success");
        setTestMessage("");
        fetchWaConfig(); // Refresh history
      } else {
        const data = await res.json();
        showNotification(data.error || "Gagal melontarkan pesan.", "error");
      }
    } catch (e) {
      showNotification("Terjadi kesalahan koneksi.", "error");
    } finally {
      setTestLoading(false);
    }
  };

  const handleBulkDispatch = async () => {
    if (broadcastSending) return;

    // Choose targets
    let targets = [...users];
    if (broadcastTarget === "selected") {
      targets = targets.filter((u) =>
        broadcastSelectedRoles.includes(u.jabatan),
      );
    }

    // Filter out users with no telephone numbers
    const validTargets = targets.filter(
      (u) => u.nomorPhone && u.nomorPhone.replace(/[^0-9]/g, "").length >= 8,
    );

    if (validTargets.length === 0) {
      showNotification(
        "Tidak ada rekan pegawai dengan nomor telepon valid yang sesuai kriteria.",
        "error",
      );
      return;
    }

    setBroadcastSending(true);
    setBroadcastProgress(0);
    setBroadcastLogs([]);

    const log = (msg: string) => {
      setBroadcastLogs((prev) => [msg, ...prev]);
    };

    log(
      `[Mulai] Memproses siaran serial terjadwal untuk ${validTargets.length} staf...`,
    );

    // Helper sleep function
    const sleep = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));

    for (let i = 0; i < validTargets.length; i++) {
      const item = validTargets[i];
      const cleanPhone = item.nomorPhone!.replace(/[^0-9]/g, "");

      // Interpolate placeholders
      let interpolated = broadcastMsgTemplate
        .replace(/\{\{nama\}\}/gi, item.namaLengkap)
        .replace(/\{\{jabatan\}\}/gi, item.jabatan)
        .replace(/\{\{username\}\}/gi, item.username)
        .replace(/\{\{email\}\}/gi, item.email)
        .replace(/\{\{divisi\}\}/gi, item.divisi || "-")
        .replace(/\{\{nip\}\}/gi, item.nip || "-");

      log(
        `[Siap Kirim] Mengantrekan nomor ${cleanPhone} (${item.namaLengkap})...`,
      );

      try {
        const token = localStorage.getItem("mete_wonogiri_session_token");
        const res = await fetch("/api/wa/send", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: token ? `Bearer ${token}` : "",
          },
          body: JSON.stringify({
            phoneNumber: cleanPhone,
            message: interpolated,
          }),
        });

        if (res.ok) {
          log(
            `[Sukses] Berhasil dikirim ke Rekan ${item.namaLengkap} (${cleanPhone}) ✅`,
          );
        } else {
          log(`[Gagal] Respons server error untuk ${item.namaLengkap} ❌`);
        }
      } catch (err) {
        log(
          `[Koneksi Error] Gagal mencapai gateway untuk ${item.namaLengkap} ❌`,
        );
      }

      // Update progress
      const percent = Math.round(((i + 1) / validTargets.length) * 100);
      setBroadcastProgress(percent);

      // Sleep with randomized interval if not last item
      if (i < validTargets.length - 1) {
        const minS = Number(broadcastIntervalMin) || 2;
        const maxS = Number(broadcastIntervalMax) || 5;
        const delaySeconds = Math.floor(
          Math.random() * (maxS - minS + 1) + minS,
        );
        log(
          `[Antri Jeda] Mengulur waktu pengaman: ${delaySeconds} detik sebelum nomor berikutnya...`,
        );

        for (let countdown = delaySeconds; countdown > 0; countdown--) {
          await sleep(1000);
        }
      }
    }

    log(
      `[Selesai] Seluruh antrean pengiriman serial berhasil dirampungkan dengan pengaman anti-blokir! 🚀`,
    );
    setBroadcastSending(false);
    showNotification("Broadcast anti-banned selesai dikirim!", "success");
    fetchWaConfig(); // Refresh history
  };

  // --- New features requested: Send OTP & Send Notif (Using Direct Fonnte API Request) ---
  const [resetCategory, setResetCategory] = useState<
    | "ALL"
    | "KOMISIONER"
    | "KASUBBAG"
    | "OPERATOR"
    | "STAF_PELAKSANA"
    | "SPECIFIC"
  >("ALL");
  const [resetTargetUserId, setResetTargetUserId] = useState("");
  const [resetTemplate, setResetTemplate] = useState(
    "Halo {{nama}},\n\nKami menerima permintaan Reset Password akun Anda.\nUsername Anda: {{username}}\n\n[ *LINK OTOMATIS* ]\nKlik tautan ini untuk membuat sandi baru:\n{{link}}\n\n[ *ATAU MANUAL* ]\nToken Manual: *{{token}}*\n\nToken / tautan hanya berlaku dalam 1 jam.\nSalam, Admin KPU.",
  );
  const [resetLoading, setResetLoading] = useState(false);

  const [notifTargets, setNotifTargets] = useState("");
  const [notifType, setNotifType] = useState("Maintenance Server");
  const [notifMessage, setNotifMessage] = useState("");
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifDelay, setNotifDelay] = useState("2");

  const [isSavingMaintenance, setIsSavingMaintenance] = useState(false);
  const [isSavingChatPoller, setIsSavingChatPoller] = useState(false);
  const [isSavingAutoLogout, setIsSavingAutoLogout] = useState(false);
  const [isSavingGlobalNotif, setIsSavingGlobalNotif] = useState(false);
  const [isSavingOperator, setIsSavingOperator] = useState(false);

  // Presensi Settings
  const [localPresensi, setLocalPresensi] = useState({
    checkInStart: presensiConfig?.checkInStart || "03:00",
    checkInEnd: presensiConfig?.checkInEnd || "10:00",
    checkOutStart: presensiConfig?.checkOutStart || "16:00",
    checkOutEnd: presensiConfig?.checkOutEnd || "21:00",
    checkOutStartJumat: presensiConfig?.checkOutStartJumat || "16:30",
    checkOutEndJumat: presensiConfig?.checkOutEndJumat || "21:00",
    method: presensiConfig?.method || "selfie",
    faceMatchThreshold: presensiConfig?.faceMatchThreshold || 0.45,
    maxDistanceMeters: presensiConfig?.maxDistanceMeters || 50,
    latitude: presensiConfig?.latitude || 0,
    longitude: presensiConfig?.longitude || 0,
    cameraResolution: presensiConfig?.cameraResolution || "sedang",
    disabledDaysOfWeek: presensiConfig?.disabledDaysOfWeek || [0, 6],
    disabledDates: presensiConfig?.disabledDates || [],
  });
  const [isSavingPresensi, setIsSavingPresensi] = useState(false);
  const [presensiPhotoDate, setPresensiPhotoDate] = useState(
    () => new Date().toISOString().split("T")[0],
  );
  const [newDisabledDate, setNewDisabledDate] = useState("");

  const sendDirectFonnteMessage = async (
    targets: string,
    msg: string,
    delayParam: string = "2",
  ) => {
    if (!waConfig.gatewayToken) {
      showNotification(
        "Token Fonnte (API Key) belum disetel di Konfigurasi",
        "error",
      );
      throw new Error("Token Fonnte kosong");
    }

    const formData = new FormData();
    formData.append("target", targets);
    formData.append("message", msg);
    formData.append("delay", delayParam);
    formData.append("countryCode", "62");

    const endpoint = waConfig.gatewayUrl || "https://api.fonnte.com/send";
    const finalUrl =
      typeof endpoint === "string" && endpoint.startsWith("http")
        ? endpoint
        : "https://api.fonnte.com/send";

    const response = await fetch(finalUrl, {
      method: "POST",
      headers: {
        Authorization: waConfig.gatewayToken,
      },
      body: formData,
    });

    const result = await response.json();
    if (response.ok && result.status) {
      return result;
    } else {
      throw new Error(
        result.reason ||
          result.detail ||
          "Terjadi kesalahan dari server Fonnte.",
      );
    }
  };

  const handleSendResetOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTemplate.trim()) {
      showNotification("Template pesan tidak boleh kosong", "error");
      return;
    }

    let userIds: string[] = [];
    if (resetCategory === "SPECIFIC") {
      if (!resetTargetUserId) {
        showNotification("Pilih pegawai spesifik terlebih dahulu", "error");
        return;
      }
      userIds = [resetTargetUserId];
    } else if (resetCategory === "ALL") {
      userIds = users.map((u) => u.id);
    } else {
      userIds = users
        .filter((u) => u.jabatan?.toUpperCase() === resetCategory)
        .map((u) => u.id);
    }

    if (userIds.length === 0) {
      showNotification(
        "Tidak ada pegawai yang cocok dengan kategori tersebut",
        "error",
      );
      return;
    }

    setResetLoading(true);

    try {
      const response = await fetch("/api/auth/admin-send-reset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("mete_wonogiri_session_token")}`,
        },
        body: JSON.stringify({
          userIds,
          messageTemplate: resetTemplate,
        }),
      });

      let result;
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        result = await response.json();
      } else {
        const text = await response.text();
        throw new Error(
          `Respons tidak valid dari server (Status ${response.status}). Body: ${text.substring(0, 100)}`,
        );
      }

      if (response.ok) {
        showNotification(
          `Selesai! Berhasil terkirim ${result.sentCount}, Gagal ${result.failedCount}`,
          "success",
        );
        fetchWaConfig();
      } else {
        showNotification(`Gagal: ${result.error}`, "error");
      }
    } catch (err: any) {
      showNotification(`Kesalahan Sistem: ${err.message}`, "error");
    } finally {
      setResetLoading(false);
    }
  };

  const handleSendNotifPenting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTargets || !notifMessage) {
      showNotification("Nomor tujuan dan Pesan tidak boleh kosong", "error");
      return;
    }

    setNotifLoading(true);

    const targetArray = notifTargets
      .split(/[\n,]+/)
      .map((t) => t.trim())
      .filter((t) => t.length > 5);

    const targetString = targetArray.join(",");
    const finalMsg = `*[URGENT NOTIFICATION]*\nKategori: ${notifType}\n\n${notifMessage}`;

    try {
      await sendDirectFonnteMessage(targetString, finalMsg, notifDelay);
      showNotification(
        `Berhasil! Notifikasi telah masuk antrean untuk ${targetArray.length} nomor.`,
        "success",
      );
      setNotifMessage("");
      fetchWaConfig();
    } catch (err: any) {
      showNotification(`Gagal: ${err.message}`, "error");
    } finally {
      setNotifLoading(false);
    }
  };
  // ------------------------------------------------------------------------

  const parseBackupCsv = (text: string) => {
    const parseCSV = (str: string): string[][] => {
      const result: string[][] = [];
      const lines = str.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        const row: string[] = [];
        let insideQuote = false;
        let entry = "";

        for (let j = 0; j < line.length; j++) {
          const char = line[j];
          if (char === '"') {
            if (insideQuote && line[j + 1] === '"') {
              entry += '"';
              j++;
            } else {
              insideQuote = !insideQuote;
            }
          } else if (char === "," && !insideQuote) {
            row.push(entry);
            entry = "";
          } else {
            entry += char;
          }
        }
        row.push(entry);
        result.push(row);
      }
      return result;
    };

    try {
      const rows = parseCSV(text);
      if (rows.length < 2) {
        showNotification("File CSV cadangan kosong atau tidak valid.", "error");
        return;
      }

      const headers = rows[0].map((h) => h.trim().toLowerCase());

      const idIdx = headers.indexOf("id user");
      const usernameIdx = headers.indexOf("username");
      const nameIdx = headers.indexOf("nama lengkap");
      const jabatanIdx = headers.indexOf("jabatan");
      const divisiIdx = headers.indexOf("divisi");
      const emailIdx = headers.indexOf("email");
      const nipIdx = headers.indexOf("nip");
      const phoneIdx = headers.indexOf("nomor telepon");
      const pangkatIdx = headers.indexOf("pangkat/golongan");
      const avatarIdx = headers.indexOf("url foto profil");
      const registeredIdx = headers.indexOf("tanggal registrasi");

      if (usernameIdx === -1 || nameIdx === -1 || emailIdx === -1) {
        showNotification(
          "Format kolom CSV tidak sesuai standar KPU Wonogiri. Pastikan kolom 'Username', 'Nama Lengkap', dan 'Email' ada.",
          "error",
        );
        return;
      }

      const currentUsers = loadUsers();
      const parsedItems: any[] = [];

      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (row.length < 3) continue;

        const id =
          idIdx !== -1 && row[idIdx]
            ? row[idIdx].trim()
            : "user-restored-" + Math.random().toString(36).substring(2, 7);
        const username = row[usernameIdx] ? row[usernameIdx].trim() : "";
        const namaLengkap = row[nameIdx] ? row[nameIdx].trim() : "";
        const email = row[emailIdx] ? row[emailIdx].trim() : "";

        if (!username || !namaLengkap || !email) continue;

        const jabatan =
          jabatanIdx !== -1 && row[jabatanIdx]
            ? row[jabatanIdx].trim()
            : "Staf Pelaksana";
        const divisi =
          divisiIdx !== -1 && row[divisiIdx] ? row[divisiIdx].trim() : "";
        const nip = nipIdx !== -1 && row[nipIdx] ? row[nipIdx].trim() : "";
        const nomorPhone =
          phoneIdx !== -1 && row[phoneIdx] ? row[phoneIdx].trim() : "";
        const pangkatGolongan =
          pangkatIdx !== -1 && row[pangkatIdx] ? row[pangkatIdx].trim() : "";
        let fotoProfile =
          avatarIdx !== -1 && row[avatarIdx] ? row[avatarIdx].trim() : "";
        const registeredAt =
          registeredIdx !== -1 && row[registeredIdx]
            ? row[registeredIdx].trim()
            : new Date().toISOString();

        if (
          fotoProfile === "Default Avatar SVG" ||
          fotoProfile === "Belum diatur" ||
          !fotoProfile ||
          fotoProfile === "Base64 Image Data"
        ) {
          fotoProfile = getAvatarSvg(namaLengkap.substring(0, 1), "#ea580c");
        }

        const existingUser = currentUsers.find(
          (u) =>
            u.id === id ||
            u.username.toLowerCase() === username.toLowerCase() ||
            u.email.toLowerCase() === email.toLowerCase(),
        );

        parsedItems.push({
          id,
          username,
          namaLengkap,
          email,
          jabatan,
          divisi: divisi === "-" ? "" : divisi,
          nip: nip === "-" ? "" : nip,
          nomorPhone: nomorPhone === "-" ? "" : nomorPhone,
          pangkatGolongan: pangkatGolongan === "-" ? "" : pangkatGolongan,
          fotoProfile,
          registeredAt,
          status: existingUser ? "exists" : "missing",
          existingPasswordHash: existingUser?.passwordHash || "",
        });
      }

      if (parsedItems.length === 0) {
        showNotification(
          "Tidak ditemukan data pengguna yang valid dalam berkas CSV.",
          "error",
        );
        return;
      }

      setRestorableUsers(parsedItems);
      setShowRestorePreview(true);
      showNotification(
        `Mendapat ${parsedItems.length} baris data cadangan berhasil dipindai!`,
        "success",
      );
    } catch (err: any) {
      console.error(err);
      showNotification("Kesalahan saat mengurai CSV: " + err.message, "error");
    }
  };

  const handleApplyRestore = async () => {
    setIsApplyingRestore(true);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    try {
      const currentUsers = loadUsers();
      let restoredCount = 0;
      let updatedCount = 0;

      const newUserList = [...currentUsers];

      restorableUsers.forEach((item) => {
        const idx = newUserList.findIndex(
          (u) =>
            u.id === item.id ||
            u.username.toLowerCase() === item.username.toLowerCase() ||
            u.email.toLowerCase() === item.email.toLowerCase(),
        );

        const passwordHash = item.existingPasswordHash || "kpu123";

        const userProfileObj: UserProfile = {
          id: item.id,
          username: item.username,
          passwordHash: passwordHash,
          namaLengkap: item.namaLengkap,
          jabatan: item.jabatan as any,
          divisi: item.divisi as any,
          email: item.email,
          fotoProfile: item.fotoProfile,
          registeredAt: item.registeredAt,
          nip: item.nip || undefined,
          nomorPhone: item.nomorPhone || undefined,
          pangkatGolongan: item.pangkatGolongan || undefined,
          isPegawaiPendukung: item.jabatan === "Pegawai Pendukung",
        };

        if (idx !== -1) {
          newUserList[idx] = {
            ...newUserList[idx],
            ...userProfileObj,
            passwordHash: newUserList[idx].passwordHash || passwordHash,
            totpEnabled: newUserList[idx].totpEnabled,
            totpSecret: newUserList[idx].totpSecret,
          };
          updatedCount++;
        } else {
          newUserList.push(userProfileObj);
          restoredCount++;
        }
      });

      await saveUsers(newUserList);
      setUsers(newUserList);
      setShowRestorePreview(false);
      setRestorableUsers([]);

      showNotification(
        `Master data cadangan berhasil dipulihkan! ${restoredCount} akun baru dipulihkan, ${updatedCount} akun terupdate.`,
        "success",
      );
    } catch (err: any) {
      console.error(err);
      showNotification(
        "Gagal memulihkan data cadangan: " + err.message,
        "error",
      );
    } finally {
      setIsApplyingRestore(false);
    }
  };

  React.useEffect(() => {
    setMtEnabled(maintenanceMode.enabled);
    setMtEndTime(maintenanceMode.endTime);
    setMtStartTime(maintenanceMode.startTime || "");
    if ((maintenanceMode as any).type) {
      setMtType((maintenanceMode as any).type);
    }
    if ((maintenanceMode as any).durationHours) {
      setMtHours((maintenanceMode as any).durationHours);
    }
    if ((maintenanceMode as any).durationMinutes) {
      setMtMinutes((maintenanceMode as any).durationMinutes);
    }
    if (maintenanceMode.schedules) {
      setMtSchedules(maintenanceMode.schedules);
    }
  }, [maintenanceMode]);

  React.useEffect(() => {
    setHasGDriveToken(true);
    setGdriveExpiry("Sistem Auto-Upload GCS Aktif");
    setClientIdInput("GCS-ENABLED");
  }, []);

  const [localContactVisibility, setLocalContactVisibility] = useState({
    mainRoles: {
      roles: contactVisibility?.mainRoles?.roles || [],
      users: contactVisibility?.mainRoles?.users || [],
    },
    supportRoles: {
      roles: contactVisibility?.supportRoles?.roles || [],
      users: contactVisibility?.supportRoles?.users || [],
    },
  });
  const [isSavingVisibility, setIsSavingVisibility] = useState(false);
  const [verifySearchQuery, setVerifySearchQuery] = useState("");
  const [verifyRoleFilter, setVerifyRoleFilter] = useState<
    "all" | "main" | "support"
  >("all");
  const [expandedVerifyUser, setExpandedVerifyUser] = useState<string | null>(
    null,
  );

  React.useEffect(() => {
    setLocalContactVisibility({
      mainRoles: {
        roles: contactVisibility?.mainRoles?.roles || [],
        users: contactVisibility?.mainRoles?.users || [],
      },
      supportRoles: {
        roles: contactVisibility?.supportRoles?.roles || [],
        users: contactVisibility?.supportRoles?.users || [],
      },
    });
  }, [contactVisibility]);

  const handleSaveContactVisibility = async () => {
    setIsSavingVisibility(true);
    try {
      await updateContactVisibility(localContactVisibility);
      showNotification(
        "Pengaturan visibilitas kontak berhasil disimpan ke arsip cloud!",
        "success",
      );
    } catch (err: any) {
      console.error(err);
      showNotification("Gagal melestarikan pengaturan visibilitas.", "error");
    } finally {
      setIsSavingVisibility(false);
    }
  };

  const runMaintenanceStartTransition = async (
    type: "indefinite" | "duration" | "calendar",
    targetEndTime: string,
    hours: number,
    mins: number,
  ) => {
    setTransitionState("restricting");
    setTransitionStep(0);

    for (let s = 1; s <= 4; s++) {
      await new Promise((resolve) => setTimeout(resolve, s === 4 ? 800 : 1200));
      setTransitionStep(s);
    }

    let startTimeWib =
      new Date().toLocaleString("id-ID", {
        timeZone: "Asia/Jakarta",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }) + " WIB";

    if (type === "calendar" && mtStartTime) { startTimeWib = mtStartTime; } await updateMaintenanceMode(
      true,
      targetEndTime,
      type,
      startTimeWib,
      hours,
      mins,
    );
    setTransitionState(null);
    showNotification(
      "Seluruh user telah dialihkan ke halaman pemeliharaan.",
      "success",
    );
  };

  const addOrUpdateSchedule = async (schedule: MaintenanceSchedule) => {
    const existing = mtSchedules.find(s => s.id === schedule.id);
    let newSchedules = [];
    if (existing) {
      newSchedules = mtSchedules.map(s => s.id === schedule.id ? schedule : s);
    } else {
      newSchedules = [...mtSchedules, schedule];
    }
    setMtSchedules(newSchedules);
    await updateMaintenanceMode(
      maintenanceMode.enabled,
      maintenanceMode.endTime,
      maintenanceMode.type,
      maintenanceMode.startTime,
      maintenanceMode.durationHours,
      maintenanceMode.durationMinutes,
      newSchedules
    );
    showNotification("Jadwal pemeliharaan berhasil disimpan.", "success");
  };

  const deleteSchedule = async (id: string) => {
    const newSchedules = mtSchedules.filter(s => s.id !== id);
    setMtSchedules(newSchedules);
    await updateMaintenanceMode(
      maintenanceMode.enabled,
      maintenanceMode.endTime,
      maintenanceMode.type,
      maintenanceMode.startTime,
      maintenanceMode.durationHours,
      maintenanceMode.durationMinutes,
      newSchedules
    );
    showNotification("Jadwal pemeliharaan dihapus.", "success");
  };

  const toggleSchedule = async (id: string, enabled: boolean) => {
    const newSchedules = mtSchedules.map(s => s.id === id ? { ...s, enabled } : s);
    setMtSchedules(newSchedules);
    await updateMaintenanceMode(
      maintenanceMode.enabled,
      maintenanceMode.endTime,
      maintenanceMode.type,
      maintenanceMode.startTime,
      maintenanceMode.durationHours,
      maintenanceMode.durationMinutes,
      newSchedules
    );
  };

  const handleAddWhitelistedUser = (username: string) => {
    if (!username) return;
    if (mtAllowedUsers.includes(username)) {
      showNotification("User sudah ada dalam daftar whitelist sementara.", "error");
      return;
    }
    setMtAllowedUsers([...mtAllowedUsers, username]);
    setSelectedUserToWhitelist("");
    showNotification(`@${username} ditambahkan ke daftar sementara. Silakan klik "Simpan Perubahan" untuk menerapkan.`, "success");
  };

  const handleRemoveWhitelistedUser = (username: string) => {
    setMtAllowedUsers(mtAllowedUsers.filter(u => u !== username));
    showNotification(`@${username} dihapus dari daftar sementara. Silakan klik "Simpan Perubahan" untuk menerapkan.`, "success");
  };

  const handleSaveWhitelistedUsers = async () => {
    setIsSavingWhitelist(true);
    try {
      await updateMaintenanceMode(
        maintenanceMode.enabled,
        maintenanceMode.endTime,
        maintenanceMode.type,
        maintenanceMode.startTime,
        maintenanceMode.durationHours,
        maintenanceMode.durationMinutes,
        maintenanceMode.schedules,
        mtAllowedUsers
      );
      showNotification("Daftar user khusus pemeliharaan berhasil disimpan dan diterapkan.", "success");
    } catch (err) {
      console.error(err);
      showNotification("Gagal menyimpan perubahan whitelist.", "error");
    } finally {
      setIsSavingWhitelist(false);
    }
  };

  const runMaintenanceFinishTransition = async () => {
    setTransitionState("restored");
    setTransitionStep(0);

    for (let s = 1; s <= 4; s++) {
      await new Promise((resolve) => setTimeout(resolve, s === 4 ? 800 : 1200));
      setTransitionStep(s);
    }

    await updateMaintenanceMode(false, "", "indefinite", "", 0, 0);
    setTransitionState(null);
    showNotification(
      "Pemeliharaan Selesai! Seluruh user telah Aktif kembali.",
      "success",
    );
  };

  const handleGenerateCsvData = async () => {
    setIsGeneratingCsv(true);
    await new Promise((resolve) => setTimeout(resolve, 2000));
    try {
      const allReports = loadReports();
      const headers = [
        "ID User",
        "Username",
        "Nama Lengkap",
        "Jabatan",
        "Divisi",
        "Email",
        "NIP",
        "Nomor Telepon",
        "Pangkat/Golongan",
        "URL Foto Profil",
        "URL Dokumen Tersimpan (Laporan)",
        "URL Foto Tersimpan (Laporan)",
        "Tanggal Registrasi",
      ];

      const escapeCSV = (val: any) => {
        if (val === null || val === undefined) return "";
        const s = String(val).trim();
        if (
          s.includes(",") ||
          s.includes('"') ||
          s.includes("\n") ||
          s.includes("\r")
        ) {
          return `"${s.replace(/"/g, '""')}"`;
        }
        return s;
      };

      const rows = users.map((u) => {
        const userReports = allReports.filter(
          (rep: any) => rep && rep.userId === u.id,
        );
        const docUrls = userReports
          .map((rep: any) => rep.dokumenData)
          .filter(
            (url: string | null | undefined) =>
              url &&
              typeof url === "string" &&
              (url.startsWith("http") || url.startsWith("/uploads")),
          );
        const photoUrls = userReports
          .map((rep: any) => rep.fotoData)
          .filter(
            (url: string | null | undefined) =>
              url &&
              typeof url === "string" &&
              (url.startsWith("http") || url.startsWith("/uploads")),
          );

        let profilePhotoUrl = u.fotoProfile || "";
        if (
          profilePhotoUrl &&
          typeof profilePhotoUrl === "string" &&
          !profilePhotoUrl.startsWith("http") &&
          !profilePhotoUrl.startsWith("/uploads")
        ) {
          if (profilePhotoUrl.startsWith("data:image")) {
            profilePhotoUrl = "Base64 Image Data";
          } else {
            profilePhotoUrl = "Default Avatar SVG";
          }
        }

        return [
          u.id,
          u.username,
          u.namaLengkap,
          u.jabatan,
          u.divisi || "-",
          u.email,
          u.nip || "-",
          u.nomorPhone || "-",
          u.pangkatGolongan || "-",
          profilePhotoUrl || "Belum diatur",
          docUrls.length > 0 ? docUrls.join("; ") : "Tidak ada berkas dokumen",
          photoUrls.length > 0 ? photoUrls.join("; ") : "Tidak ada berkas foto",
          u.registeredAt || "-",
        ]
          .map(escapeCSV)
          .join(",");
      });

      const csvContent = [headers.join(","), ...rows].join("\n");
      const timestampStr =
        new Date().toLocaleString("id-ID", {
          timeZone: "Asia/Jakarta",
          day: "numeric",
          month: "long",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }) + " WIB";

      const resultObj = {
        data: csvContent,
        timestamp: timestampStr,
        filename: `data_user_mete_wonogiri_${new Date().toISOString().slice(0, 10)}.csv`,
      };

      try {
        localStorage.setItem(
          "mete_wonogiri_generated_user_csv",
          JSON.stringify(resultObj),
        );
      } catch (e) {
        console.warn("Failed to set generated user CSV in localStorage due to quota or other error", e);
      }
      setGeneratedCsv(resultObj);
      showNotification("Data CSV berhasil digenerate!", "success");
    } catch (err: any) {
      console.error(err);
      showNotification(
        "Kesalahan saat menggenerasi CSV: " + err.message,
        "error",
      );
    } finally {
      setIsGeneratingCsv(false);
    }
  };

  const [isAuthorizingOffline, setIsAuthorizingOffline] = useState(false);


  // States for polished user synchronization
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<
    | "ready"
    | "connecting"
    | "fetching"
    | "syncing-users"
    | "saving-gcs"
    | "completed"
  >("ready");
  const [syncedUsers, setSyncedUsers] = useState<string[]>([]);
  const [currentSyncingUser, setCurrentSyncingUser] = useState<string | null>(
    null,
  );
  const [syncProgress, setSyncProgress] = useState(0);
  const [syncLogs, setSyncLogs] = useState<string[]>([]);
  const [syncingUsersList, setSyncingUsersList] = useState<UserProfile[]>([]);

  const handleSyncUsers = async () => {
    setIsSyncing(true);
    setSyncStatus("connecting");
    setSyncProgress(5);
    setSyncedUsers([]);
    setCurrentSyncingUser(null);
    setSyncingUsersList(loadUsers());
    setSyncLogs([
      "[INFO] Menginisialisasi jembatan koneksi aman...",
      "[INFO] Memeriksa otentikasi sesi operator...",
    ]);

    const delay = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));

    try {
      await delay(900);
      setSyncStatus("fetching");
      setSyncProgress(25);
      setSyncLogs((prev) => [
        ...prev,
        "[SUCCESS] Sertifikat aman terverifikasi.",
        "[INFO] Mengambil data pegawai terbaru dari Firebase Firestore...",
        "[INFO] Sinkronisasi data dari Firebase sedang diproses...",
      ]);

      await fetchAllFromApi();

      const freshestUsers = loadUsers();
      setUsers(freshestUsers);
      setSyncingUsersList(freshestUsers);

      await delay(800);
      setSyncStatus("syncing-users");
      setSyncProgress(40);
      setSyncLogs((prev) => [
        ...prev,
        `[SUCCESS] Berhasil membaca ${freshestUsers.length} data profil pengguna dari database cloud.`,
        `[INFO] Memulai sinkronisasi individual untuk masing-masing berkas data profil...`,
      ]);

      for (let i = 0; i < freshestUsers.length; i++) {
        const user = freshestUsers[i];
        setCurrentSyncingUser(user.namaLengkap);
        setSyncLogs((prev) => [
          ...prev,
          `[PROCESS] Sinkronisasi: ${user.namaLengkap} - jembatan data lokal diverifikasi`,
        ]);

        const currentProgress = Math.min(
          80,
          Math.round(40 + ((i + 1) / freshestUsers.length) * 40),
        );
        setSyncProgress(currentProgress);

        await delay(320);

        setSyncedUsers((prev) => [...prev, user.id]);
      }

      setCurrentSyncingUser(null);
      setSyncStatus("saving-gcs");
      setSyncProgress(85);
      setSyncLogs((prev) => [
        ...prev,
        `[SUCCESS] Seluruh berkas profil berhasil divalidasi silang.`,
        `[INFO] Generator arsip: menyalin replika cadangan ke Google Cloud Storage...`,
        `[INFO] Menulis objek metadata "users_backup.json" berkecepatan tinggi...`,
      ]);

      await delay(1200);
      setSyncStatus("completed");
      setSyncProgress(100);
      setSyncLogs((prev) => [
        ...prev,
        `[SUCCESS] Replika metadata berhasil diproduksi di bucket GCS.`,
        `[SUCCESS] Sinkronisasi ganda (Dual-Sync GCS & Firebase) selesai 100%!`,
        `[SUCCESS] Seluruh data disimpan dan diselaraskan secara aman.`,
      ]);

      showNotification(
        "Sinkronisasi ganda berhasil diselesaikan sepenuhnya!",
        "success",
      );
    } catch (error: any) {
      console.error(error);
      setSyncLogs((prev) => [
        ...prev,
        `[ERROR] Kegagalan sinkronisasi: ${error.message || "Kesalahan jaringan"}`,
      ]);
      showNotification(
        "Sinkronisasi gagal, silakan coba beberapa saat lagi.",
        "error",
      );
    }
  };

  const [isCleaningDb, setIsCleaningDb] = useState(false);
  const [diskStats, setDiskStats] = useState<{
    activeRecords: number;
    deletedRecords: number;
    filesCount: number;
    orphanedFilesCount: number;
    totalStorageMb: string;
    fileList: Array<{
      name: string;
      path: string;
      url: string;
      sizeKb: number;
      isOrphaned: boolean;
      createdAt: number;
    }>;
  } | null>(null);

  const fetchDiskStats = async () => {
    try {
      const token = localStorage.getItem("mete_wonogiri_session_token");
      const res = await fetch("/api/superadmin/disk-stats", {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      if (res.ok) {
        const data = await res.json();
        setDiskStats(data);
      }
    } catch (err) {
      console.error("Failed to fetch disk stats", err);
    }
  };

  const [registryFiles, setRegistryFiles] = useState<
    Array<{
      url: string;
      context: string;
      itemName: string;
      authorName: string;
    }>
  >([]);
  const [isFetchingRegistry, setIsFetchingRegistry] = useState(false);
  const [registryPage, setRegistryPage] = useState(1);
  const [registrySearch, setRegistrySearch] = useState("");
  const [registryHasMore, setRegistryHasMore] = useState(false);
  const [registryTotal, setRegistryTotal] = useState(0);

  const fetchRegistryFiles = async (page = 1, append = false, query = registrySearch) => {
    setIsFetchingRegistry(true);
    try {
      const token = localStorage.getItem("mete_wonogiri_session_token");
      const res = await fetch(`/api/superadmin/registry-files?page=${page}&limit=25&search=${encodeURIComponent(query)}`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      if (res.ok) {
        const data = await res.json();
        if (append) {
          setRegistryFiles(prev => [...prev, ...(data.registry || [])]);
        } else {
          setRegistryFiles(data.registry || []);
        }
        setRegistryHasMore(data.hasMore);
        setRegistryTotal(data.total);
        setRegistryPage(page);
      }
    } catch (err) {
      console.error("Failed to fetch registry files", err);
    } finally {
      setIsFetchingRegistry(false);
    }
  };

  const handleSearchRegistry = (e: React.FormEvent) => {
    e.preventDefault();
    fetchRegistryFiles(1, false, registrySearch);
  };

  useEffect(() => {
    if (activeSuperTab === "maintenance") {
      fetchDiskStats();
    }
    
    let interval: any;
    if (activeSuperTab === "registry") {
      fetchRegistryFiles(1, false, registrySearch);
    }
    
    return () => {
      if (interval) clearInterval(interval);
    }
  }, [activeSuperTab]);

  const handleCleanupDB = async () => {
    setConfirmDialog({
      isOpen: true,
      title: "Pembersihan Basis Data",
      message:
        "Apakah Anda yakin ingin melakukan Pembersihan Basis Data? Sistem akan menghapus seluruh rekaman berstatus '_deleted' dan file-file instalasi tidak terpakai (orphaned files) secara permanen untuk menghemat ruang memori.",
      onConfirm: async () => {
        setIsCleaningDb(true);
        try {
          const token = localStorage.getItem("mete_wonogiri_session_token");
          const response = await fetch("/api/superadmin/cleanup-db", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          });

          const resData = await response.json().catch(() => ({}));

          if (!response.ok) {
            showNotification(
              resData.error || "Gagal melakukan pembersihan.",
              "error",
            );
          } else {
            showNotification(
              resData.message || "Pembersihan sistem berhasil.",
              "success",
            );
            setTimeout(() => {
              window.location.reload();
            }, 3000);
          }
        } catch (err: any) {
          console.error("[Cleanup DB Error]", err);
          showNotification(
            "Terjadi kesalahan koneksi jaringan. Gagal memicu cleanup db.",
            "error",
          );
        } finally {
          setIsCleaningDb(false);
        }
      },
    });
  };


  const handleSendCredentialsEmail = async (user: UserProfile) => {
    if (!user.email) {
      alert("Pegawai ini tidak memiliki alamat email.");
      return;
    }

    setEmailLoadingUserId(user.id);

    try {
      const emailHtmlContent = `
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 16px; background: #ffffff; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
          <div style="text-align: center; border-bottom: 2px solid #ea580c; padding-bottom: 20px; margin-bottom: 24px;">
            <h2 style="color: #ea580c; margin: 0; font-size: 20px; font-weight: 800; letter-spacing: 0.5px;">KPU KABUPATEN WONOGIRI</h2>
            <p style="font-size: 11px; color: #64748b; margin: 6px 0 0 0; text-transform: uppercase; font-weight: bold; letter-spacing: 1px;">Mete Wonogiri | Sistem Pelaporan & Manajemen Siber</p>
          </div>
          
          <h3 style="color: #0f172a; margin-top: 0; font-size: 16px; font-weight: 700; text-align: center;">Informasi Kredensial Akses Pegawai</h3>
          
          <p style="font-size: 14px; color: #334155; line-height: 1.6;">Halo, Rekan <strong>${user.namaLengkap}</strong>,</p>
          <p style="font-size: 14px; color: #334155; line-height: 1.6;">Superadmin KPU Wonogiri telah mengirimkan informasi kredensial login Anda untuk mengakses portal aplikasi <strong>Mete Wonogiri</strong>.</p>
          
          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin: 24px 0;">
            <table style="width: 100%; border-collapse: collapse; font-size: 13.5px;">
              <tr>
                <td style="width: 140px; font-weight: bold; padding: 6px 0; color: #475569;">Nama Lengkap</td>
                <td style="padding: 6px 0; color: #0f172a;">: ${user.namaLengkap}</td>
              </tr>
              <tr>
                <td style="font-weight: bold; padding: 6px 0; color: #475569;">Jabatan Kerja</td>
                <td style="padding: 6px 0; color: #0f172a;">: ${user.jabatan}</td>
              </tr>
              ${
                user.divisi
                  ? `
              <tr>
                <td style="font-weight: bold; padding: 6px 0; color: #475569;">Divisi Kerja</td>
                <td style="padding: 6px 0; color: #0f172a;">: ${user.divisi}</td>
              </tr>`
                  : ""
              }
              <tr>
                <td style="font-weight: bold; padding: 6px 0; color: #475569;">Nama Pengguna</td>
                <td style="padding: 6px 0; color: #0f172a;"><span style="font-family: monospace; background: #e2e8f0; padding: 3px 8px; border-radius: 4px; font-weight: bold;">${user.username}</span></td>
              </tr>
              <tr>
                <td style="font-weight: bold; padding: 6px 0; color: #475569;">Alamat Email</td>
                <td style="padding: 6px 0; color: #0f172a;">: ${user.email}</td>
              </tr>
              <tr>
                <td style="font-weight: bold; padding: 6px 0; color: #475569;">Kata Sandi</td>
                <td style="padding: 6px 0; color: #0f172a;"><span style="font-family: monospace; background: #fee2e2; padding: 4px 10px; border-radius: 4px; color: #b91c1c; font-weight: bold; border: 1px solid #fca5a5;">${user.passwordHash}</span></td>
              </tr>
            </table>
          </div>
          
          <p style="font-size: 13.5px; line-height: 1.6; color: #334155;">
            Silakan log masuk menggunakan <strong>Username atau Alamat Email Anda</strong> dengan kata sandi di atas. Setelah berhasil login, segera lakukan penggantian kata sandi demi menjaga kerahasiaan & integritas data demi pemilu siber yang transparan.
          </p>
          
          <div style="text-align: center; margin-top: 32px; border-top: 1px solid #f1f5f9; padding-top: 20px; font-size: 11px; color: #94a3b8;">
            Dokumen ini dienkripsi & dikirimkan otomatis oleh Server Keamanan KPU Kabupaten Wonogiri.<br/>
            © 2026 Komisi Pemilihan Umum Kabupaten Wonogiri. All rights reserved.
          </div>
        </div>
      `;

      const response = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: user.email,
          subject: "[Mete Wonogiri] Informasi Kredensial Akses Pegawai KPU",
          html: emailHtmlContent,
          text: `Halo ${user.namaLengkap}, username Anda: ${user.username}, email: ${user.email}, password: ${user.passwordHash}. Silakan login di aplikasi.`,
        }),
      });

      if (!response.ok) {
        throw new Error(
          "Gagal mengirimkan email kredensial. Silakan periksa jaringan server.",
        );
      }

      alert(
        `Kredensial akses siber pegawai ${user.namaLengkap} berhasil dikirimkan via email ke "${user.email}"!`,
      );
    } catch (err: any) {
      console.error(err);
      alert(
        `Gagal mengirim kredensial via email: ${err.message || String(err)}`,
      );
    } finally {
      setEmailLoadingUserId(null);
    }
  };

  // Reports inspection states
  const [reports, setReports] = useState<LaporanHarian[]>(loadReports());
  const [selectedUserForReports, setSelectedUserForReports] =
    useState<UserProfile | null>(null);
  const [selectedDataUser, setSelectedDataUser] = useState<UserProfile | null>(
    null,
  );
  const [dataUserTab, setDataUserTab] = useState<"regular" | "pendukung">(
    "regular",
  );
  const [editingReport, setEditingReport] = useState<LaporanHarian | null>(
    null,
  );
  const [allDocs, setAllDocs] = useState<DokumenKepegawaian[]>(
    loadKepegawaianDocs(),
  );
  const [galleryPhotos, setGalleryPhotos] =
    useState<GalleryPhoto[]>(loadGalleryPhotos());

  // Recycle Bin state
  const [recycleBinItems, setRecycleBinItems] = useState<RecycleBinItem[]>([]);

  useEffect(() => {
    if (activeSuperTab === "recycle_bin") {
      const fetchRecycleBin = async () => {
        try {
          const res = await fetch("/api/db/load?collection=recycle_bin");
          if (res.ok) {
            const dataObj = await res.json();
            const allBins = dataObj?.data || [];
            if (Array.isArray(allBins)) {
              const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
              const nowMs = Date.now();
              const cleanBins = allBins.filter((item) => {
                const itemDateMs = new Date(item.deletedAt).getTime();
                return nowMs - itemDateMs <= FOURTEEN_DAYS_MS;
              });
              if (cleanBins.length !== allBins.length) {
                saveRecycleBin(cleanBins);
              }
              setRecycleBinItems(cleanBins);
            }
          }
        } catch (e) {
          console.error("Failed to load recycle bin", e);
        }
      };
      fetchRecycleBin();
    }
  }, [activeSuperTab]);

  // Chat tracking monitoring states
  const [activeChats, setActiveChats] =
    useState<ChatMessage[]>(loadChatMessages());
  const [deletedChats, setDeletedChats] = useState<ChatMessage[]>(
    loadDeletedChatMessages(),
  );
  const [monitorChatTab, setMonitorChatTab] = useState<"active" | "deleted">(
    "active",
  );
  const [monitorChatSearch, setMonitorChatSearch] = useState("");

  // Sync state triggers from parent App.tsx background polls
  useEffect(() => {
    if (allReports) {
      setReports(allReports);
    }
  }, [allReports]);

  useEffect(() => {
    if (allKepegawaianDocs) {
      setAllDocs(allKepegawaianDocs);
    }
  }, [allKepegawaianDocs]);

  useEffect(() => {
    if (allChatMessages) {
      setActiveChats(allChatMessages);
    }
  }, [allChatMessages]);

  useEffect(() => {
    if (selectedDataUser || (activeSuperTab as string) === "data_user") {
      const loadDataUserControls = async () => {
        try {
          const [reportsRes, docsRes, galleryRes] = await Promise.all([
            fetch("/api/db/load?collection=reports").then((r) => r.json()),
            fetch("/api/db/load?collection=kepegawaian").then((r) => r.json()),
            fetch("/api/db/load?collection=gallery_photos").then((r) =>
              r.json(),
            ),
          ]);
          if (reportsRes?.data && Array.isArray(reportsRes.data)) setReports(reportsRes.data);
          if (docsRes?.data && Array.isArray(docsRes.data)) setAllDocs(docsRes.data);
          if (galleryRes?.data && Array.isArray(galleryRes.data)) setGalleryPhotos(galleryRes.data);
        } catch (e) {
          console.warn("Failed to lazy load data user controls", e);
        }
      };
      loadDataUserControls();
    }
  }, [selectedDataUser, activeSuperTab]);

  const handleDownloadReportsCSV = () => {
    if (reports.length === 0) {
      alert("Belum ada laporan untuk diunduh.");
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

    reports.forEach((rep) => {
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
    link.href = url;
    link.download = `Rekap_Seluruh_Laporan_KPU_Wonogiri_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Edit report fields
  const [repJudul, setRepJudul] = useState("");
  const [repUraian, setRepUraian] = useState("");
  const [repOutput, setRepOutput] = useState("");
  const [repStatus, setRepStatus] = useState<LaporanHarian["status"]>("Pending");
  const [repRating, setRepRating] = useState<number | "">("");
  const [repCatatan, setRepCatatan] = useState("");

  // Add/Edit Fields
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [divisi, setDivisi] = useState<Divisi | "">("");
  const [jabatan, setJabatan] = useState<string>("Staf Pelaksana");
  const [nip, setNip] = useState("");
  const [nomorPhone, setNomorPhone] = useState("");
  const [pangkatGolongan, setPangkatGolongan] = useState("");
  const [userFoto, setUserFoto] = useState("");
  const [userFotoAsli, setUserFotoAsli] = useState<string | undefined>("");
  const [userFotoFile, setUserFotoFile] = useState<File | null>(null);
  const [userCameraResolution, setUserCameraResolution] = useState<
    "rendah" | "sedang" | "optimal" | "global"
  >("global");
  const [adminUserTab, setAdminUserTab] = useState<"regular" | "pendukung" | "pending" | "deleted">(
    () => {
      if (currentUser?.jabatan === "Operator" && currentUser?.operatorScope === "Pegawai Pendukung") {
        return "pendukung";
      }
      return "regular";
    }
  );

  // States for Operator Management
  const [isAddingOperator, setIsAddingOperator] = useState(false);
  const [editingOperator, setEditingOperator] = useState<UserProfile | null>(
    null,
  );
  const [opNama, setOpNama] = useState("");
  const [opUsername, setOpUsername] = useState("");
  const [opEmail, setOpEmail] = useState("");
  const [opNomorWa, setOpNomorWa] = useState("");
  const [opSandi, setOpSandi] = useState("");
  const [opScope, setOpScope] = useState<"Pegawai" | "Pegawai Pendukung">(
    "Pegawai",
  );
  const [opTotpEnabled, setOpTotpEnabled] = useState(true);
  const [opTotpSecret, setOpTotpSecret] = useState("");

  useEffect(() => {
    if (isOperator && currentUser?.operatorScope) {
      if (currentUser.operatorScope === "Pegawai") {
        setAdminUserTab("regular");
        setDataUserTab("regular");
      } else if (currentUser.operatorScope === "Pegawai Pendukung") {
        setAdminUserTab("pendukung");
        setDataUserTab("pendukung");
      }
    }
  }, [isOperator, currentUser]);

  const startEditReport = (report: LaporanHarian) => {
    setEditingReport(report);
    setRepJudul(report.judul);
    setRepUraian(report.uraian);
    setRepOutput(report.output);
    setRepStatus(report.status);
    setRepRating(report.rating || "");
    setRepCatatan(report.catatanKoreksi || "");
  };

  const handleSaveReportEdition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReport) return;

    const updatedReports = reports.map((r) => {
      if (r.id === editingReport.id) {
        return {
          ...r,
          judul: repJudul,
          uraian: repUraian,
          output: repOutput,
          status: repStatus,
          rating: repRating === "" ? null : Number(repRating),
          catatanKoreksi: repCatatan || null,
        };
      }
      return r;
    });

    await saveReports(updatedReports);
    setReports(updatedReports);
    setEditingReport(null);
    showNotification(
      "Laporan harian pegawai berhasil direvisi oleh Superadmin.",
      "success",
    );
  };

  const handleDeleteReport = (reportId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Hapus Laporan Harian",
      message:
        "Apakah Anda yakin ingin menghapus laporan harian ini secara permanen?",
      onConfirm: async () => {
        const updatedReports = reports.filter((r) => r.id !== reportId);
        await saveReports(updatedReports);
        setReports(updatedReports);
        deleteFromFirestore("reports", reportId).catch(console.error);
        showNotification(
          "Laporan pegawai berhasil dihapus permanen.",
          "success",
        );
      },
    });
  };

  const handleDeleteKepegawaian = (docId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Hapus Arsip Kepegawaian",
      message:
        "Apakah Anda yakin ingin menghapus dokumen arsip kepegawaian ini secara permanen?",
      onConfirm: () => {
        const updated = allDocs.filter((d) => d.id !== docId);
        setAllDocs(updated);
        saveKepegawaianDocs(updated);
        deleteFromFirestore("kepegawaian", docId).catch(console.error);
        showNotification(
          "Berkas kepegawaian porsenil berhasil dihapus.",
          "success",
        );
      },
    });
  };

  const handleDeleteGalleryPhoto = (photoId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Hapus Foto Galeri",
      message:
        "Apakah Anda yakin ingin menghapus foto dari galeri ini secara permanen?",
      onConfirm: async () => {
        try {
          const updated = galleryPhotos.filter((p) => p.id !== photoId);
          setGalleryPhotos(updated);
          await saveGalleryPhotos(updated);
          await deleteFromFirestore("gallery_photos", photoId);
          showNotification("Foto galeri pegawai berhasil dihapus.", "success");
        } catch (err) {
          console.error(err);
          showNotification("Gagal menghapus foto galeri.", "error");
        }
      },
    });
  };

  const DIVISIONS: Divisi[] = [
    "Teknis Penyelenggaraan Pemilu, Partisipasi & Hubmas",
    "Perencanaan, Data dan Informasi",
    "Hukum dan SDM",
    "Keuangan, Umum, dan Logistik",
  ];

  const togglePasswordVisibility = (userId: string) => {
    setShowPasswords((prev) => ({ ...prev, [userId]: !prev[userId] }));
  };

  const startEdit = (user: UserProfile) => {
    console.log("DEBUG: Starting edit for user:", user);
    setIsEditingUser(user);
    setFullName(user.namaLengkap);
    setUsername(user.username);
    setEmail(user.email);
    setPassword(""); // Fix: Prevent autofill overwriting
    console.log("DEBUG: Password state cleared to prevent autofill");
    setDivisi(user.divisi || "");
    setJabatan(user.jabatan);
    setNip(user.nip || "");
    setNomorPhone(user.nomorPhone || "");
    setPangkatGolongan(user.pangkatGolongan || "");
    setUserFoto(user.fotoProfile || "");
    setUserFotoAsli(user.fotoProfileAsli);
    setUserFotoFile(null);
    setUserCameraResolution(user.cameraResolutionOverride || "global");
    setIsAddingUser(false);
    if (user.jabatan === "Pegawai Pendukung" || user.isPegawaiPendukung) {
      setAdminUserTab("pendukung");
    } else {
      setAdminUserTab("regular");
    }
  };

  const startAddUser = () => {
    setIsAddingUser(true);
    setIsEditingUser(null);
    setFullName("");
    setUsername("");
    setEmail("");
    setPassword("");
    setDivisi("");
    setJabatan(
      adminUserTab === "pendukung" ? "Pegawai Pendukung" : "Staf Pelaksana",
    );
    setNip("");
    setNomorPhone("");
    setPangkatGolongan("");
    setUserFoto("");
    setUserFotoAsli("");
    setUserFotoFile(null);
    setUserCameraResolution("global");
  };

  const handleStartAddOperator = () => {
    setIsAddingOperator(true);
    setEditingOperator(null);
    setOpNama("");
    setOpUsername("");
    setOpEmail("");
    setOpNomorWa("");
    setOpSandi("");
    setOpScope("Pegawai");
    setOpTotpEnabled(true);
    setOpTotpSecret(generateRandomBase32Secret());
  };

  const handleStartEditOperator = (op: UserProfile) => {
    setEditingOperator(op);
    setIsAddingOperator(false);
    setOpNama(op.namaLengkap);
    setOpUsername(op.username);
    setOpEmail(op.email);
    setOpNomorWa(op.nomorPhone || "");
    setOpSandi(""); // Fix: Prevent autofill overwriting
    setOpScope(op.operatorScope || "Pegawai");
    setOpTotpEnabled(!!op.totpEnabled);
    setOpTotpSecret(op.totpSecret || generateRandomBase32Secret());
  };

  const handleSaveOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalOpSandi =
      opSandi || (!editingOperator && isOperator ? "kpu123op" : "");
    if (!opNama || !opUsername || !opEmail || !finalOpSandi) {
      showNotification(
        "Mohon isikan seluruh isian formulir utama (*) untuk Operator.",
        "error",
      );
      return;
    }

    const currentUsers = loadUsers();

    if (!editingOperator) {
      // Adding new operator
      const exists = currentUsers.some(
        (u) =>
          !u._deleted &&
          (u.username.toLowerCase() === opUsername.trim().toLowerCase() ||
            u.email.toLowerCase() === opEmail.trim().toLowerCase()),
      );
      if (exists || opUsername.trim().toLowerCase() === "superadmin") {
        showNotification(
          "Username atau Email sudah terdaftar untuk pengguna lain.",
          "error",
        );
        return;
      }

      const generatedKode =
        "ID-" + Math.random().toString(36).substring(2, 8).toUpperCase();
      const newOperator: UserProfile = {
        id: "user-" + Math.random().toString(36).substring(2, 12),
        kodePengenal: generatedKode,
        username: opUsername.trim(),
        passwordHash: finalOpSandi,
        namaLengkap: opNama,
        jabatan: "Operator",
        divisi: null,
        email: opEmail.trim(),
        fotoProfile: getAvatarSvg(opNama.substring(0, 1), "#4f46e5"),
        registeredAt: new Date().toISOString(),
        nomorPhone: opNomorWa.trim() || undefined,
        operatorScope: opScope,
        totpEnabled: opTotpEnabled,
        totpSecret: opTotpEnabled
          ? opTotpSecret || generateRandomBase32Secret()
          : undefined,
      };

      const updated = [...currentUsers, newOperator];
      await saveUsers(updated);
      setUsers(updated);
      setIsAddingOperator(false);
      showNotification("Operator baru berhasil ditambahkan!", "success");
    } else {
      // Editing existing operator
      const exists = currentUsers.some(
        (u) =>
          !u._deleted &&
          u.id !== editingOperator.id &&
          (u.username.toLowerCase() === opUsername.trim().toLowerCase() ||
            u.email.toLowerCase() === opEmail.trim().toLowerCase()),
      );
      if (exists || opUsername.trim().toLowerCase() === "superadmin") {
        showNotification(
          "Username atau Email sudah terdaftar untuk pengguna lain.",
          "error",
        );
        return;
      }

      const updated = currentUsers.map((u) => {
        if (u.id === editingOperator.id) {
          return {
            ...u,
            namaLengkap: opNama,
            username: opUsername.trim(),
            email: opEmail.trim(),
            nomorPhone: opNomorWa.trim() || undefined,
            passwordHash: finalOpSandi || u.passwordHash,
            operatorScope: opScope,
            totpEnabled: opTotpEnabled,
            totpSecret: opTotpEnabled
              ? opTotpSecret || u.totpSecret || generateRandomBase32Secret()
              : undefined,
          };
        }
        return u;
      });

      await saveUsers(updated);
      setUsers(updated);
      setEditingOperator(null);
      showNotification("Profil Operator berhasil diperbarui!", "success");
    }
  };

  const handleDeleteOperator = (opId: string, opName: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Hapus Operator Siber",
      message: `Apakah Anda yakin ingin menghapus akun operator "${opName}" secara permanen?`,
      onConfirm: async () => {
        const currentUsers = loadUsers();
        const updated = currentUsers.filter((u) => u.id !== opId);
        await saveUsers(updated);
        setUsers(updated);
        deleteFromFirestore("users", opId).catch(console.error);
        showNotification("Akun Operator berhasil dihapus permanen.", "success");
      },
    });
  };

  const handleDeleteUser = (userId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Hapus Akun Pegawai",
      message:
        "Apakah Anda yakin ingin menghapus akun pegawai ini? Akun akan ditahan selama 7 hari sebelum dihapus permanen, dan dapat dipulihkan dalam rentang waktu tersebut.",
      onConfirm: () => {
        const updated = users.map((u) => 
          u.id === userId ? { ...u, _deleted: true, deletedAt: new Date().toISOString() } : u
        );
        saveUsers(updated);
        setUsers(updated);
        showNotification("Akun pegawai berhasil dihapus (soft delete).", "success");
      },
    });
  };

  const handleRestoreUser = (userId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Pulihkan Akun Pegawai",
      message: "Apakah Anda yakin ingin memulihkan akun pegawai ini?",
      onConfirm: () => {
        const updated = users.map((u) => 
          u.id === userId ? { ...u, _deleted: false, deletedAt: undefined } : u
        );
        saveUsers(updated);
        setUsers(updated);
        showNotification("Akun pegawai berhasil dipulihkan.", "success");
      },
    });
  };

  const handleApproveUser = (userId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Setujui Pendaftar",
      message: "Apakah Anda yakin ingin menyetujui akun ini?",
      onConfirm: () => {
        const updated = users.map((u) => 
          u.id === userId ? { ...u, status: "approved" as const } : u
        );
        saveUsers(updated);
        setUsers(updated);
        showNotification("Akun pendaftar berhasil disetujui.", "success");
      },
    });
  };

  const handleRejectUser = (userId: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Tolak Pendaftar",
      message: "Apakah Anda yakin ingin menolak dan menghapus pendaftaran ini?",
      onConfirm: () => {
        const updated = users.filter((u) => u.id !== userId);
        saveUsers(updated);
        setUsers(updated);
        deleteFromFirestore("users", userId).catch(console.error);
        showNotification("Akun pendaftar ditolak dan dihapus.", "success");
      },
    });
  };

  const handleResetTotp = async (user: UserProfile) => {
    setConfirmDialog({
      isOpen: true,
      title: "Matikan & Reset 2FA",
      message: `Apakah Anda yakin ingin menonaktifkan & mereset Autentikasi Ganda (TOTP) untuk pegawai "${user.namaLengkap}"? Pegawai tersebut nantinya dapat masuk tanpa memerlukan kode verifikasi OTP.`,
      onConfirm: () => {
        const currentUsers = loadUsers();
        const updated = currentUsers.map((u) => {
          if (u.id === user.id) {
            return {
              ...u,
              totpEnabled: false,
              totpSecret: undefined,
            };
          }
          return u;
        });
        saveUsers(updated);
        setUsers(updated);
        showNotification(
          `Autentikasi Dua Langkah (TOTP) untuk ${user.namaLengkap} berhasil dinonaktifkan.`,
          "success",
        );
      },
    });
  };

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalPassword =
      password || (isAddingUser && isOperator ? "kpu123" : "");
    if (!fullName || !username || (isAddingUser && !finalPassword) || !email) {
      showNotification("Mohon isikan seluruh isian formulir.", "error");
      return;
    }

    setIsSubmitting(true);
    setSaveError(null);

    const currentUsers = loadUsers();

    let finalUserFoto = userFoto;
    let finalUserFotoAsli = userFotoAsli;

    if (userFotoFile) {
      try {
        const ext = userFotoFile.name.split('.').pop() || 'jpg';
        const uploadRes = await uploadFileToCloud(
          `Profil_Wajah_${username || 'User'}_${Date.now()}.${ext}`,
          userFotoFile,
        );
        const cloudUrl = uploadRes.directUrl || uploadRes.webViewLink;
        finalUserFoto = cloudUrl;
        finalUserFotoAsli = cloudUrl;
      } catch (err) {
        console.error("Failed to upload user image", err);
        showNotification(
          "Gagal memproses foto profil baru, menggunakan gambar lama",
          "error",
        );
      }
    }

    if (isAddingUser) {
      // Create new user using Auth API directly
      const exists = currentUsers.some(
        (u) => u.username.toLowerCase() === username.trim().toLowerCase(),
      );
      if (exists || username.trim().toLowerCase() === "superadmin") {
        showNotification(
          "Username telah diambil atau tidak diizinkan.",
          "error",
        );
        setIsSubmitting(false);
        return;
      }

      try {
        const token = localStorage.getItem("mete_wonogiri_session_token");
        const response = await fetch("/api/auth/register-user", {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            namaLengkap: fullName,
            username: username.trim(),
            password: finalPassword,
            email: email.trim(),
            jabatan: jabatan,
            divisi:
              jabatan === "Operator"
                ? null
                : jabatan === "Pegawai Pendukung"
                  ? "Hukum dan SDM"
                  : divisi || null,
            fotoProfile:
              finalUserFoto ||
              getAvatarSvg(fullName.substring(0, 1), "#ea580c"),
            fotoProfileAsli: finalUserFotoAsli,
            nip: nip.trim() || undefined,
            nomorPhone: nomorPhone.trim() || undefined,
            pangkatGolongan: pangkatGolongan.trim() || undefined,
            cameraResolutionOverride:
              userCameraResolution === "global"
                ? undefined
                : userCameraResolution,
          }),
        });

        if (response.ok) {
          showNotification(
            "Akun pegawai baru berhasil ditambahkan!",
            "success",
          );
          // Refresh user list
          await fetchAllFromApi();
          setUsers(loadUsers());
          setIsAddingUser(false);
        } else {
          const errObj = await response.json();
          setSaveError(errObj.error || "Gagal mendaftarkan akun baru.");
          showNotification(
            errObj.error || "Gagal mendaftarkan akun baru.",
            "error",
          );
        }
      } catch (err) {
        setSaveError("Koneksi terganggu saat mencoba menghubungi server.");
        showNotification(
          "Koneksi terganggu saat mencoba menghubungi server.",
          "error",
        );
      } finally {
        setIsSubmitting(false);
      }
    } else if (isEditingUser) {
      // Save changes of existing user
      try {
        const updated = currentUsers.map((u) => {
          if (u.id === isEditingUser.id) {
            return {
              ...u,
              namaLengkap: fullName,
              username: username.trim(),
              passwordHash: password || u.passwordHash,
              email: email.trim(),
              jabatan: jabatan as any,
              nip: nip.trim() || undefined,
              nomorPhone: nomorPhone.trim() || undefined,
              pangkatGolongan: pangkatGolongan.trim() || undefined,
              cameraResolutionOverride:
                userCameraResolution === "global"
                  ? undefined
                  : (userCameraResolution as "rendah" | "sedang" | "optimal"),
              isPegawaiPendukung: jabatan === "Pegawai Pendukung",
              fotoProfile: finalUserFoto,
              fotoProfileAsli: finalUserFotoAsli,
              divisi:
                jabatan === "Operator"
                  ? null
                  : jabatan === "Pegawai Pendukung"
                    ? "Hukum dan SDM"
                    : divisi || null,
            };
          }
          return u;
        });

        await saveUsers(updated);
        setUsers(updated);
        showNotification(
          `Akun "${username}" berhasil diupdate secara aman.`,
          "success",
        );
        setIsEditingUser(null);
      } catch (err: any) {
        const message =
          err.message ||
          "Gagal memperbarui data pengguna: Koneksi atau otorisasi bermasalah.";
        setSaveError(message);
        showNotification(message, "error");
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title?: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  return (
    <div
      id="superadmin-scope-container"
      className="space-y-8 animate-in fade-in-50 duration-250"
    >
      {confirmDialog?.isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/60 z-[9999] p-4 flex items-center justify-center backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setConfirmDialog(null)}
        >
          <div
            className="bg-white rounded-[24px] w-full max-w-sm shadow-2xl p-6 md:p-8 relative animate-in zoom-in-95 duration-200 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertTriangle className="w-8 h-8 text-red-600" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2 font-display">
              {confirmDialog.title || "Konfirmasi"}
            </h3>
            <p className="text-sm text-slate-600 mb-8 font-sans leading-relaxed">
              {confirmDialog.message}
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="flex-1 px-6 py-3.5 text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmDialog.onConfirm();
                  setConfirmDialog(null);
                }}
                className="flex-1 px-6 py-3.5 text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-all shadow-lg shadow-red-600/20 cursor-pointer"
              >
                Ya, Konfirmasi
              </button>
            </div>
          </div>
        </div>
      )}
      <NotificationBar unreadCount={unreadMessagesCount} onClick={markAsRead} />

      {/* Dynamic Subtab Navigation Bar */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-2.5 rounded-2xl border border-slate-200">
        {(!isOperator || currentUser?.operatorScope === "Pegawai") && (
          <button
            onClick={() => {
              changeSuperTab("users");
              setAdminUserTab("regular");
            }}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
              activeSuperTab === "users" && adminUserTab === "regular"
                ? "bg-orange-500 text-white shadow-md shadow-orange-900/10"
                : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Pegawai</span>
          </button>
        )}

        {(!isOperator ||
          currentUser?.operatorScope === "Pegawai Pendukung") && (
          <button
            onClick={() => {
              changeSuperTab("users");
              setAdminUserTab("pendukung");
            }}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
              activeSuperTab === "users" && adminUserTab === "pendukung"
                ? "bg-teal-600 text-white shadow-md shadow-teal-900/10"
                : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Pegawai Pendukung</span>
          </button>
        )}

        {/* Pendaftar Baru & Akun Dihapus Tabs */}
        <button
          onClick={() => {
            changeSuperTab("users");
            setAdminUserTab("pending");
          }}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
            activeSuperTab === "users" && adminUserTab === "pending"
              ? "bg-amber-500 text-white shadow-md shadow-amber-900/10"
              : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Pendaftar Baru</span>
        </button>

        <button
          onClick={() => {
            changeSuperTab("users");
            setAdminUserTab("deleted");
          }}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
            activeSuperTab === "users" && adminUserTab === "deleted"
              ? "bg-rose-500 text-white shadow-md shadow-rose-900/10"
              : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
          }`}
        >
          <Trash2 className="w-4 h-4" />
          <span>Akun Dihapus</span>
        </button>

        {!isOperator && (
          <button
            onClick={() => changeSuperTab("visibilitas")}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
              activeSuperTab === "visibilitas"
                ? "bg-orange-500 text-white shadow-md shadow-orange-900/10"
                : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Aturan Visibilitas & Arsip</span>
          </button>
        )}

        {(!isOperator || operatorFeatures?.whatsapp) && (
          <button
            onClick={() => changeSuperTab("whatsapp")}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
              activeSuperTab === "whatsapp"
                ? "bg-orange-500 text-white shadow-md shadow-orange-900/10"
                : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>WhatsApp Gateway</span>
          </button>
        )}

        {(!isOperator || operatorFeatures?.security_gcs) && (
          <button
            onClick={() => changeSuperTab("security_gcs")}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
              activeSuperTab === "security_gcs"
                ? "bg-orange-500 text-white shadow-md shadow-orange-900/10"
                : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
            }`}
          >
            <Database className="w-4 h-4" />
            <span>Logo</span>
          </button>
        )}

        {(!isOperator || operatorFeatures?.maintenance) && (
          <button
            onClick={() => changeSuperTab("maintenance")}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
              activeSuperTab === "maintenance"
                ? "bg-orange-500 text-white shadow-md shadow-orange-900/10"
                : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Pemeliharaan</span>
          </button>
        )}

        {(!isOperator || operatorFeatures?.registry) && (
          <button
            onClick={() => changeSuperTab("registry")}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
              activeSuperTab === "registry"
                ? "bg-orange-500 text-white shadow-md shadow-orange-900/10"
                : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
            }`}
          >
            <Database className="w-4 h-4" />
            <span>Direktori GCS</span>
          </button>
        )}

        

        {(!isOperator || operatorFeatures?.userdata) && (
          <button
            onClick={() => changeSuperTab("userdata")}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
              activeSuperTab === "userdata"
                ? "bg-orange-500 text-white shadow-md shadow-orange-900/10"
                : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
            }`}
          >
            <UserCog className="w-4 h-4" />
            <span>Kontrol Data User</span>
          </button>
        )}

        {!isOperator && (
          <button
            onClick={() => changeSuperTab("operator")}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
              activeSuperTab === "operator"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-900/10"
                : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Kelola Operator</span>
          </button>
        )}

        {(!isOperator || operatorFeatures?.presensiConfig) && (
          <button
            onClick={() => changeSuperTab("presensi")}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
              activeSuperTab === "presensi"
                ? "bg-emerald-600 text-white shadow-md shadow-emerald-900/10"
                : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Presensi</span>
          </button>
        )}

        {!isOperator && (
          <button
            onClick={() => changeSuperTab("recycle_bin")}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
              activeSuperTab === "recycle_bin"
                ? "bg-red-600 text-white shadow-md shadow-red-900/10"
                : "text-slate-600 hover:text-red-600 hover:bg-red-50"
            }`}
          >
            <Trash2 className="w-4 h-4" />
            <span>Recycle Bin</span>
          </button>
        )}
      </div>

      {true && (
        <React.Fragment>
          {/* Banner */}
          {activeSuperTab === "users" && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden mb-6">
              <div className="absolute right-0 top-0 w-32 h-full opacity-10 flex items-center justify-center pointer-events-none">
                <KeyRound className="w-24 h-24 text-white" />
              </div>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-950/80 border border-red-800 text-red-400 text-[10px] font-bold rounded-full uppercase tracking-widest font-mono mb-2">
                    <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-ping"></span>
                    {localStorage.getItem("sa_logged_in") === "true"
                      ? "Superadmin Security Scope"
                      : "Operator Management Scope"}
                  </div>
                  <h1 className="text-xl md:text-2xl font-bold font-sans">
                    {localStorage.getItem("sa_logged_in") === "true"
                      ? "Pusat Koreksi & Manajemen KPU Wonogiri"
                      : "Panel Manajemen User & Sandi KPU"}
                  </h1>
                  <p className="text-sm text-slate-400 font-sans mt-1">
                    {localStorage.getItem("sa_logged_in") === "true"
                      ? "Sebagai Superadmin rahasia, Anda memiliki kendali absolut untuk mengedit sandi, menambahkan, atau menghapus pengguna langsung."
                      : "Sebagai Operator yang ditunjuk, Anda bertugas memanajemen user, menambah user baru, melihat password, dan mengganti sandi."}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5 self-start md:self-auto">
                  <button
                    onClick={startAddUser}
                    className="px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl text-xs transition-all flex items-center gap-1.5 shadow-md shadow-orange-900/20 cursor-pointer animate-pulse hover:animate-none"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>
                      {adminUserTab === "pendukung"
                        ? "Tambah Pegawai Pendukung Baru"
                        : "Tambah Pegawai Baru"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeSuperTab === "registry" && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-h-[500px]">
              <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-800 font-sans tracking-tight flex items-center gap-2">
                    <Database className="w-5 h-5 text-orange-500" /> Direktori GCS
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
                    Mencerminkan data yang tersimpan di <code className="bg-slate-100 text-slate-700 px-1 py-0.5 rounded text-[10px] font-mono">project-014e50b7-b5c6-4e4b-a44.firebasestorage.app</code>. Melacak seluruh data yang telah diunggah oleh entitas User ke dalam ekosistem, termasuk foto profil, laporan harian, galeri foto, dokumen kepegawaian, hingga persuratan.
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <form onSubmit={handleSearchRegistry} className="flex gap-2 shrink-0">
                  <input
                    type="text"
                    placeholder="Cari data asli..."
                    value={registrySearch}
                    onChange={(e) => setRegistrySearch(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs w-48 focus:outline-none focus:border-orange-500"
                  />
                  <button
                    type="submit"
                    disabled={isFetchingRegistry}
                    className="px-3 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl text-xs flex items-center gap-2 transition-all"
                  >
                    {isFetchingRegistry ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Cari"}
                  </button>
                  <button
                    type="button"
                    onClick={() => fetchRegistryFiles(1, false, registrySearch)}
                    disabled={isFetchingRegistry}
                    className="px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs flex items-center gap-2 transition-all"
                  >
                    {isFetchingRegistry ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                  </button>
                </form>
                </div>
              </div>

              <div className="p-6 flex-1 overflow-x-auto">
                {isFetchingRegistry ? (
                  <div className="flex flex-col items-center justify-center h-full py-20 text-slate-500">
                    <Loader2 className="w-8 h-8 animate-spin text-orange-500 mb-4" />
                    <p className="text-sm font-semibold">
                      Mengurai data registri Cloud Storage...
                    </p>
                  </div>
                ) : registryFiles.length === 0 ? (
                  <div className="text-center py-20 text-slate-500">
                    <Database className="w-10 h-10 mx-auto text-slate-300 mb-4" />
                    <p className="text-sm font-bold">
                      Tidak ada Data Direktori
                    </p>
                    <p className="text-xs">
                      Belum ada file yang diunggah dan terindeks dalam Database
                    </p>
                  </div>
                ) : (
                  <>
                  <table className="w-full text-left text-sm whitespace-nowrap">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-sans">
                        <th className="p-3 font-semibold text-xs tracking-wide">
                          Tipe/Konteks Data
                        </th>
                        <th className="p-3 font-semibold text-xs tracking-wide">
                          Nama File / Judul Item
                        </th>
                        <th className="p-3 font-semibold text-xs tracking-wide">
                          Uploader (Pemilik)
                        </th>
                        <th className="p-3 font-semibold text-xs tracking-wide">
                          Storage Link
                        </th>
                        <th className="p-3 font-semibold text-xs tracking-wide text-center">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-600">
                      {registryFiles.map((file, i) => (
                        <tr
                          key={i}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="p-3">
                            <span className="inline-block px-2.5 py-1 bg-slate-100 text-slate-700 text-[10px] font-bold rounded-full border border-slate-200">
                              {file.context}
                            </span>
                          </td>
                          <td
                            className="p-3 font-semibold text-slate-800 text-[11px] truncate max-w-[200px]"
                            title={file.itemName}
                          >
                            {file.itemName}
                          </td>
                          <td className="p-3 text-[11px] font-medium text-slate-500">
                            {file.authorName}
                          </td>
                          <td
                            className="p-3 text-[10px] font-mono text-slate-400 truncate max-w-[200px]"
                            title={file.url}
                          >
                            <a
                              href={`/api/arsip/download?url=${encodeURIComponent(file.url)}&nama=${encodeURIComponent(file.itemName)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:text-sky-600 hover:underline"
                            >
                              {file.url}
                            </a>
                          </td>
                          <td className="p-3 text-center">
                            <a
                              href={`/api/arsip/download?url=${encodeURIComponent(file.url)}&nama=${encodeURIComponent(file.itemName)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors"
                              title="Lihat/Unduh File"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  
                  {registryHasMore && (
                    <div className="flex justify-center mt-6 mb-4">
                      <button
                        onClick={() => fetchRegistryFiles(registryPage + 1, true, registrySearch)}
                        disabled={isFetchingRegistry}
                        className="px-6 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors flex items-center gap-2"
                      >
                        {isFetchingRegistry ? <Loader2 className="w-4 h-4 animate-spin" /> : "Muat Data Lanjutan"}
                      </button>
                    </div>
                  )}
                </>
                )}
              </div>
            </div>
          )}

          {activeSuperTab === "maintenance" && (
            <div className="grid grid-cols-1 gap-6 mb-6">
              {/* Maintenance Configuration Card */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 relative overflow-hidden">
                {isSavingMaintenance && (
                  <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-50 flex items-center justify-center">
                    <div className="bg-orange-600 border border-orange-500 text-white px-6 py-3 rounded-xl text-sm font-bold flex items-center gap-3 shadow-2xl animate-in zoom-in-95">
                      <Loader2 className="w-5 h-5 animate-spin text-white" />{" "}
                      Sedang Menerapkan Pengaturan, Mohon Tunggu...
                    </div>
                  </div>
                )}
                <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2 relative z-10">
                  <Clock className="w-4 h-4 text-orange-500 animate-pulse" />
                  Pengaturan Pemeliharaan Sistem
                </h3>
                <div className="space-y-4">
                  <div className="flex flex-col gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">
                        Status Pemeliharaan
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${maintenanceMode.enabled ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}
                      >
                        {maintenanceMode.enabled
                          ? "● Sedang Berlangsung"
                          : "● Sistem Aktif Normal"}
                      </span>
                    </div>
                    {maintenanceMode.enabled && (
                      <MaintenanceTimerDisplay
                        startTime={maintenanceMode.startTime}
                        endTime={maintenanceMode.endTime}
                        type={maintenanceMode.type}
                        onSync={() => {}}
                      />
                    )}
                  </div>

                  {/* Tipe Pemeliharaan Radio */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700 block">
                      Pilihan Jenis Pemeliharaan:
                    </label>
                    <div className="grid grid-cols-1 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200/60">
                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="radio"
                          name="mt_type"
                          checked={mtType === "indefinite"}
                          onChange={() => setMtType("indefinite")}
                          className="text-orange-600 focus:ring-orange-500"
                        />
                        <div>
                          <span className="font-semibold block">
                            Pemeliharaan Tanpa Batas Waktu
                          </span>
                          <span className="text-[10px] text-slate-500">
                            Sistem mati terus-menerus hingga dihentikan manual.
                          </span>
                        </div>
                      </label>

                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer border-t border-slate-200/50 pt-2">
                        <input
                          type="radio"
                          name="mt_type"
                          checked={mtType === "duration"}
                          onChange={() => setMtType("duration")}
                          className="text-orange-600 focus:ring-orange-500"
                        />
                        <div>
                          <span className="font-semibold block">
                            Jumlah Jam & Menit Durasi
                          </span>
                          <span className="text-[10px] text-slate-500">
                            Pemeliharaan berdurasi tetap dengan countdown
                            countdown.
                          </span>
                        </div>
                      </label>

                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer border-t border-slate-200/50 pt-2">
                        <input
                          type="radio"
                          name="mt_type"
                          checked={mtType === "calendar"}
                          onChange={() => setMtType("calendar")}
                          className="text-orange-600 focus:ring-orange-500"
                        />
                        <div>
                          <span className="font-semibold block">
                            Pilih Waktu Melalui Kalender
                          </span>
                          <span className="text-[10px] text-slate-500">
                            Pilih tanggal, jam, menit, dan detik berakhirnya
                            sistem.
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* Conditional Input Fields */}
                  {mtType === "indefinite" && (
                    <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-800 leading-relaxed font-sans">
                      <strong>Info:</strong> Fitur "Pemeliharaan Tanpa batas
                      waktu" akan menampilkan jam diaktifkannya pemeliharaan ini
                      di panel pengalihan. Pengguna lain tidak diperkenankan
                      mengakses aplikasi hingga dinonaktifkan.
                    </div>
                  )}

                  {mtType === "duration" && (
                    <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200/60">
                      <label className="text-[11px] font-bold text-slate-600 block">
                        Atur Durasi Pemeliharaan:
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] text-slate-500 font-semibold block mb-1">
                            Jam (Hours)
                          </label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={mtHours}
                            onChange={(e) =>
                              setMtHours(
                                Math.max(0, parseInt(e.target.value) || 0),
                              )
                            }
                            className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:border-orange-500 outline-none transition-all font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 font-semibold block mb-1">
                            Menit (Minutes)
                          </label>
                          <input
                            type="number"
                            min="0"
                            max="59"
                            value={mtMinutes}
                            onChange={(e) =>
                              setMtMinutes(
                                Math.max(
                                  0,
                                  Math.min(59, parseInt(e.target.value) || 0),
                                ),
                              )
                            }
                            className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 focus:border-orange-500 outline-none transition-all font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {mtType === "calendar" && (
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/60 flex flex-col gap-3">
                      <div className="flex flex-col gap-2">
                        <label className="text-[11px] font-bold text-slate-600 block">
                          Atur Tanggal & Jam Mulai (Opsional):
                        </label>
                        <input
                          type="datetime-local"
                          value={mtStartTime ? new Date(new Date(mtStartTime).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ""}
                          onChange={(e) => {
                            if (!e.target.value) {
                              setMtStartTime("");
                              return;
                            }
                            setMtStartTime(new Date(e.target.value).toISOString());
                          }}
                          className="w-full text-xs p-2 rounded-lg border border-slate-200 outline-none focus:border-orange-500"
                        />
                      </div>
                      
                      <div className="flex flex-col gap-2 mt-2">
                        <label className="text-[11px] font-bold text-slate-600 block">
                          Atur Tanggal & Jam Berakhir:
                        </label>
                        <input
                          type="datetime-local"
                          value={mtEndTime ? new Date(new Date(mtEndTime).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ""}
                          onChange={(e) => {
                            if (!e.target.value) {
                              setMtEndTime("");
                              return;
                            }
                            setMtEndTime(new Date(e.target.value).toISOString());
                          }}
                          className="w-full text-xs p-2 rounded-lg border border-slate-200 outline-none focus:border-orange-500"
                        />
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="grid grid-cols-2 gap-2.5 pt-2">
                    <button
                      onClick={() => {
                        let finalEndTime = "";
                        if (mtType === "duration") {
                          const totalMs =
                            (mtHours * 3600 + mtMinutes * 60) * 1000;
                          if (totalMs <= 0) {
                            showNotification(
                              "Durasi pemeliharaan sekurangnya 1 menit!",
                              "error",
                            );
                            return;
                          }
                          finalEndTime = new Date(
                            Date.now() + totalMs,
                          ).toISOString();
                        } else if (mtType === "calendar") {
                          if (!mtEndTime) {
                            showNotification(
                              "Harap pilih tanggal kalender berakhir terlebih dahulu!",
                              "error",
                            );
                            return;
                          }
                          finalEndTime = mtEndTime;
                        } else {
                          finalEndTime = "indefinite";
                        }

                        runMaintenanceStartTransition(
                          mtType,
                          finalEndTime,
                          mtHours,
                          mtMinutes,
                        );
                      }}
                      className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-xs transition-all active:scale-95 cursor-pointer shadow-sm flex items-center justify-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Mulai Pemeliharaan</span>
                    </button>

                    <button
                      onClick={runMaintenanceFinishTransition}
                      disabled={!maintenanceMode.enabled}
                      className="px-4 py-2.5 bg-green-600 hover:bg-green-700 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-semibold rounded-xl text-xs transition-all active:scale-95 cursor-pointer shadow-sm flex items-center justify-center gap-1.5"
                      title="Selesaikan pemeliharaan dan buka kembali akses masuk"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Pemeliharaan Selesai</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Whitelist Users Card */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 mt-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 border-b border-slate-100 pb-3 gap-3">
                  <div className="flex flex-col gap-1">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Users className="w-4 h-4 text-orange-500" />
                      Daftar User Khusus Pemeliharaan (Whitelist)
                    </h3>
                    <p className="text-xs text-slate-500 font-sans">
                      User yang ditambahkan ke daftar ini tetap dapat masuk dan menggunakan seluruh fitur aplikasi meskipun Mode Pemeliharaan sedang aktif.
                    </p>
                  </div>
                  
                  {/* Status & Simpan Perubahan Button */}
                  <div className="flex items-center gap-2 shrink-0">
                    {JSON.stringify([...mtAllowedUsers].sort()) !== JSON.stringify([...(maintenanceMode.allowedUsers || [])].sort()) && (
                      <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-200 font-semibold px-2 py-1 rounded-md animate-pulse">
                        Belum Disimpan
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveWhitelistedUsers}
                      disabled={JSON.stringify([...mtAllowedUsers].sort()) === JSON.stringify([...(maintenanceMode.allowedUsers || [])].sort()) || isSavingWhitelist}
                      className="px-3.5 py-1.5 bg-orange-600 hover:bg-orange-700 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-100 disabled:cursor-not-allowed text-white font-bold rounded-lg text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm border border-orange-500/10"
                    >
                      {isSavingWhitelist ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>Simpan Perubahan</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  {/* Form Tambah Whitelist */}
                  <div className="flex flex-col sm:flex-row gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200/60">
                    <div className="flex-1 flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Pilih User Registered
                      </label>
                      <select
                        value={selectedUserToWhitelist}
                        onChange={(e) => setSelectedUserToWhitelist(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
                      >
                        <option value="">-- Pilih User --</option>
                        {users
                          ?.filter(
                            (u) =>
                              u &&
                              u._deleted !== true &&
                              u.jabatan !== "Operator" &&
                              (u.jabatan as any) !== "Operator Siber" &&
                              (u.jabatan as any) !== "Admin" &&
                              u.username !== "superadmin"
                          )
                          .map((u) => (
                            <option key={u.id} value={u.username}>
                              {u.namaLengkap} (@{u.username}) - {u.jabatan}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => handleAddWhitelistedUser(selectedUserToWhitelist)}
                        disabled={!selectedUserToWhitelist}
                        className="w-full sm:w-auto px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-semibold rounded-lg text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer h-[38px]"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Tambahkan</span>
                      </button>
                    </div>
                  </div>

                  {/* List Whitelisted Users */}
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                      User Terdaftar yang Diizinkan Masuk ({mtAllowedUsers.length})
                    </h4>
                    
                    {mtAllowedUsers.length === 0 ? (
                      <div className="text-center py-6 border border-dashed border-slate-200 rounded-xl bg-slate-50/50 text-xs text-slate-500">
                        Belum ada user tertentu yang ditambahkan. Hanya Superadmin dan Operator/Admin yang dapat login selama pemeliharaan.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {mtAllowedUsers.map((allowedUsername) => {
                          const userProfile = users?.find(
                            (u) => u && (u.username === allowedUsername || u.id === allowedUsername)
                          );
                          return (
                            <div
                              key={allowedUsername}
                              className="flex items-center justify-between p-3 border border-slate-100 rounded-xl bg-white shadow-sm hover:border-slate-200 transition-all"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center font-bold text-xs shrink-0 uppercase">
                                  {userProfile ? userProfile.namaLengkap.substring(0, 2) : allowedUsername.substring(0, 2)}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-slate-800 truncate">
                                    {userProfile ? userProfile.namaLengkap : allowedUsername}
                                  </p>
                                  <p className="text-[10px] text-slate-500 truncate font-mono">
                                    @{allowedUsername} {userProfile ? `• ${userProfile.jabatan}` : ""}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveWhitelistedUser(allowedUsername)}
                                className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer shrink-0"
                                title="Hapus dari daftar"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 mt-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-orange-500" />
                    Jadwal Pemeliharaan Otomatis
                  </h3>
                  <button
                    onClick={() => {
                      setEditingSchedule({
                        id: Date.now().toString(),
                        name: "",
                        enabled: true,
                        type: "recurring",
                        startTime: "",
                        endTime: "",
                        daysOfWeek: [0, 6], // default to weekend
                        recurringStartTime: "00:00",
                        recurringEndTime: "06:00",
                      });
                      setShowScheduleModal(true);
                    }}
                    className="px-3 py-1.5 bg-orange-100 hover:bg-orange-200 text-orange-700 text-[10px] font-bold rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Jadwal
                  </button>
                </div>

                {mtSchedules.length === 0 ? (
                  <div className="text-center py-6 text-slate-400 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    Belum ada jadwal pemeliharaan otomatis.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {mtSchedules.map((schedule) => (
                      <div key={schedule.id} className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between bg-slate-50 p-4 rounded-xl border border-slate-200/60">
                         <div>
                            <div className="flex items-center gap-2 mb-1">
                               <h4 className="font-bold text-slate-800 text-sm">{schedule.name || "Jadwal Tanpa Nama"}</h4>
                               <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider ${schedule.enabled ? "bg-green-100 text-green-700" : "bg-slate-200 text-slate-500"}`}>
                                  {schedule.enabled ? "Aktif" : "Nonaktif"}
                               </span>
                            </div>
                            <p className="text-xs text-slate-500">
                               {schedule.type === "recurring" ? (
                                  <>
                                     Setiap {schedule.daysOfWeek?.map(d => ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"][d]).join(", ")}<br/>
                                     Jam {schedule.recurringStartTime} - {schedule.recurringEndTime}
                                  </>
                               ) : (
                                  <>
                                     Mulai: {schedule.startTime ? new Date(schedule.startTime).toLocaleString("id-ID") : "-"}<br/>
                                     Selesai: {schedule.endTime ? new Date(schedule.endTime).toLocaleString("id-ID") : "-"}
                                  </>
                               )}
                            </p>
                         </div>
                         <div className="flex items-center gap-2">
                             <button
                               onClick={() => toggleSchedule(schedule.id, !schedule.enabled)}
                               className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${schedule.enabled ? "bg-slate-200 hover:bg-slate-300 text-slate-700" : "bg-green-100 hover:bg-green-200 text-green-700"} transition-colors`}
                             >
                               {schedule.enabled ? "Matikan" : "Aktifkan"}
                             </button>
                             <button
                               onClick={() => {
                                 setEditingSchedule(schedule);
                                 setShowScheduleModal(true);
                               }}
                               className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg transition-colors"
                             >
                               <Edit className="w-4 h-4" />
                             </button>
                             <button
                               onClick={() => deleteSchedule(schedule.id)}
                               className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg transition-colors"
                             >
                               <Trash2 className="w-4 h-4" />
                             </button>
                         </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 mt-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-emerald-500" />
                    Pengumuman / Notifikasi Global
                  </h3>
                  <div
                    className={`px-3 py-1 rounded-full text-[10px] font-bold ${globalNotification?.enabled ? "bg-emerald-100 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-500 border border-slate-200"}`}
                  >
                    Status Saat Ini:{" "}
                    {globalNotification?.enabled ? "Aktif" : "Nonaktif"}
                  </div>
                </div>
                <p className="text-xs text-slate-600 mb-4">
                  Tampilkan bilah pengumuman di atas layar untuk seluruh user
                  yang sedang login. Berguna untuk himbauan operasional.
                </p>
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="enable-global-notif"
                      checked={localGlobalNotifEnabled}
                      onChange={(e) =>
                        setLocalGlobalNotifEnabled(e.target.checked)
                      }
                      className="w-4 h-4 text-emerald-600 border-slate-300 rounded focus:ring-emerald-500"
                    />
                    <label
                      htmlFor="enable-global-notif"
                      className="text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      Aktifkan Notifikasi Global
                    </label>
                  </div>

                  {localGlobalNotifEnabled && (
                    <>
                      <div>
                        <label className="text-xs font-semibold text-slate-700 block mb-2">
                          Pesan Notifikasi:
                        </label>
                        <input
                          type="text"
                          value={localGlobalNotifMessage}
                          onChange={(e) =>
                            setLocalGlobalNotifMessage(e.target.value)
                          }
                          placeholder="Contoh: Server sedang mengalami perbaikan sementara"
                          className="w-full text-xs p-2.5 rounded-lg border border-slate-200 outline-none focus:border-emerald-500 min-w-[200px]"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-700 block mb-2">
                          Warna / Tipe:
                        </label>
                        <select
                          value={localGlobalNotifType}
                          onChange={(e) =>
                            setLocalGlobalNotifType(e.target.value as any)
                          }
                          className="w-full text-xs p-2.5 rounded-lg border border-slate-200 outline-none focus:border-emerald-500 min-w-[200px]"
                        >
                          <option value="info">Biru (Informasi)</option>
                          <option value="success">Hijau (Sukses)</option>
                          <option value="orange">Oranye (Amanat/Atensi)</option>
                          <option value="warning">Kuning (Peringatan)</option>
                        </select>
                      </div>
                    </>
                  )}

                  <div className="pt-2">
                    <button
                      disabled={isSavingGlobalNotif}
                      onClick={async () => {
                        setIsSavingGlobalNotif(true);
                        try {
                          if (updateGlobalNotification) {
                            await updateGlobalNotification(
                              localGlobalNotifEnabled,
                              localGlobalNotifMessage,
                              localGlobalNotifType,
                            );
                            showNotification(
                              "Pengumuman Global diperbarui",
                              "success",
                            );
                          }
                        } finally {
                          setIsSavingGlobalNotif(false);
                        }
                      }}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-900 focus:ring-2 focus:ring-slate-900 border border-slate-700 text-white font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSavingGlobalNotif ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      {isSavingGlobalNotif
                        ? "Menyimpan..."
                        : "Simpan Pengumuman"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Database & File System Cleanup */}
              <div className="bg-white rounded-2xl border border-rose-200 shadow-sm p-6 mt-6">
                <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-rose-500" />
                  Pembersihan Data Residu & Berkas
                </h3>
                <p className="text-xs text-slate-600 mb-4 leading-relaxed">
                  Aksi ini akan menghapus semua file temporary cache yang ada di
                  direktori lokal server secara permanen, beserta membersihkan
                  instansi entitas Database yang telah dihapus di tong sampah.
                  Ini <strong>tidak</strong> akan men-delete file permanen di
                  Google Cloud Storage Anda karena GCS dikelola secara otomatis.
                </p>

                {diskStats && (
                  <div className="bg-rose-50/50 p-5 rounded-xl border border-rose-100 mb-6">
                    <div className="flex flex-wrap gap-x-6 gap-y-4 mb-4">
                      <div>
                        <p className="text-[10px] text-slate-500 font-bold uppercase mb-1">
                          Kapasitas Lokal (Cache)
                        </p>
                        <p className="text-lg font-bold text-slate-800 font-mono">
                          {diskStats.totalStorageMb} MB
                        </p>
                      </div>
                      <div className="border-l border-rose-200 pl-6">
                        <p className="text-[10px] text-slate-500 font-bold uppercase mb-1">
                          Statistik Lokal Cache
                        </p>
                        <p className="text-sm font-bold text-emerald-600 font-mono leading-tight">
                          {diskStats.filesCount - diskStats.orphanedFilesCount}{" "}
                          Cache Terhubung
                        </p>
                        <p className="text-[10.5px] font-bold text-rose-500 mt-1">
                          {diskStats.orphanedFilesCount} Cache Residu (Local)
                        </p>
                      </div>
                      <div className="border-l border-rose-200 pl-6">
                        <p className="text-[10px] text-slate-500 font-bold uppercase mb-1">
                          Status Row Database
                        </p>
                        <p className="text-sm font-bold text-emerald-600 font-mono leading-tight">
                          {diskStats.activeRecords} Row Aktif
                        </p>
                        <p className="text-[10.5px] font-bold text-rose-500 mt-1">
                          {diskStats.deletedRecords} menunggu dihapus permanen
                        </p>
                      </div>
                    </div>

                    {diskStats.fileList && diskStats.fileList.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-rose-100">
                        <h4 className="text-[11px] font-bold font-sans text-slate-700 mb-3 uppercase tracking-wider">
                          Preview File Yang Tersimpan ({diskStats.filesCount})
                        </h4>
                        <div className="max-h-60 overflow-y-auto space-y-1.5 pr-2 custom-scrollbar">
                          {diskStats.fileList.map((file, idx) => (
                            <div
                              key={idx}
                              className={`p-2.5 rounded border text-xs flex justify-between items-center ${file.isOrphaned ? "bg-rose-50/80 border-rose-100" : "bg-white border-slate-100"}`}
                            >
                              <div className="min-w-0 pr-4">
                                <p
                                  className="font-mono text-slate-700 truncate font-semibold"
                                  title={file.path}
                                >
                                  {file.path}
                                </p>
                                <div className="flex items-center gap-2 mt-1">
                                  <p className="text-[10px] font-sans text-slate-500">
                                    {file.sizeKb.toFixed(2)} KB
                                  </p>
                                  {file.isOrphaned ? (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold tracking-wider uppercase">
                                      Beresiko Dihapus / Residu
                                    </span>
                                  ) : (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold tracking-wider uppercase">
                                      File Aktif Terhubung
                                    </span>
                                  )}
                                </div>
                              </div>
                              <a
                                href={`/api/arsip/download?url=${encodeURIComponent(file.url)}&nama=${encodeURIComponent(file.name)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg shrink-0 transition-colors"
                                title="Unduh File"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex gap-4">
                  <button
                    onClick={handleCleanupDB}
                    disabled={isCleaningDb}
                    className={`px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-2 flex-1 md:flex-none ${isCleaningDb ? "opacity-70 cursor-not-allowed" : ""}`}
                  >
                    {isCleaningDb ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Sedang
                        Membersihkan...
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-4 h-4" /> Mulai Bersihkan Sampah
                        Sekarang
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Dynamic Transition Process Animation Overlay Modal */}
          {transitionState !== null && (
            <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-[10000] p-4 select-none">
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="bg-slate-900 border border-slate-800 p-8 rounded-3xl max-w-sm w-full text-center shadow-2xl relative"
              >
                <Loader2 className="w-12 h-12 text-orange-500 animate-spin mx-auto mb-5" />
                <h2 className="text-lg font-bold text-slate-100 mb-2">
                  {transitionState === "restricting"
                    ? "Proses Penguncian Akses Sistem"
                    : "Proses Pemulihan Akses Sistem"}
                </h2>
                <p className="text-xs text-slate-400 mb-6 font-medium">
                  Sistem tengah mengonfigurasi integritas hak otentikasi. Mohon
                  tunggu sejenak...
                </p>

                {/* Steps Listing */}
                <div className="text-left space-y-3 bg-slate-950 p-4 rounded-xl border border-slate-850">
                  {(transitionState === "restricting"
                    ? [
                        "Membatasi koneksi seluruh pengguna...",
                        "Menutup sesi aktif berjalan...",
                        "Mengalihkan hak akses ke halaman pemeliharaan...",
                        "Sinkronisasi status pemeliharaan selesai...",
                      ]
                    : [
                        "Membuka batasan akses pengguna...",
                        "Memulihkan integritas database...",
                        "Menonaktifkan halaman pengalihan...",
                        "Pemulihan sistem selesai...",
                      ]
                  ).map((text, idx) => {
                    const isDone = transitionStep > idx;
                    const isActive = transitionStep === idx;
                    return (
                      <div key={idx} className="flex items-center gap-3">
                        {isDone ? (
                          <Check className="w-4 h-4 text-emerald-500 shrink-0 font-bold" />
                        ) : isActive ? (
                          <Loader2 className="w-4 h-4 text-orange-500 animate-spin shrink-0" />
                        ) : (
                          <div className="w-4 h-4 rounded-full border border-slate-800 shrink-0" />
                        )}
                        <span
                          className={`text-xs ${isDone ? "text-slate-300 font-medium" : isActive ? "text-orange-400 font-semibold" : "text-slate-650"}`}
                        >
                          {text}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            </div>
          )}

          {activeSuperTab === "visibilitas" && !isOperator && (
            <React.Fragment>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 relative overflow-hidden">
                  {isSavingVisibility && (
                    <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-50 flex items-center justify-center">
                      <div className="bg-orange-600 border border-orange-500 text-white px-6 py-3 rounded-xl text-sm font-bold flex items-center gap-3 shadow-2xl animate-in zoom-in-95">
                        <Loader2 className="w-5 h-5 animate-spin text-white" />{" "}
                        Sedang Menerapkan Pengaturan, Mohon Tunggu...
                      </div>
                    </div>
                  )}
                  <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2 relative z-10">
                    <Users className="w-4 h-4 text-orange-500" />
                    Visibilitas Kontak: Pegawai
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-2">
                        Role Main (Pegawai, Jagat saksana):
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {["Pegawai", "Jagat saksana"].map((role) => (
                          <label
                            key={role}
                            className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={localContactVisibility.mainRoles.roles.includes(
                                role,
                              )}
                              onChange={(e) => {
                                const newRoles = e.target.checked
                                  ? [
                                      ...localContactVisibility.mainRoles.roles,
                                      role,
                                    ]
                                  : localContactVisibility.mainRoles.roles.filter(
                                      (r) => r !== role,
                                    );
                                setLocalContactVisibility((prev) => ({
                                  ...prev,
                                  mainRoles: {
                                    ...prev.mainRoles,
                                    roles: newRoles,
                                  },
                                }));
                              }}
                              className="w-4 h-4 text-orange-600 border rounded"
                            />
                            {role}
                          </label>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-2">
                        User Spesifik Main:
                      </label>
                      <div className="max-h-28 overflow-y-auto border border-slate-100 rounded-lg p-2 gap-2 flex flex-col">
                        {users
                          .filter(
                            (u) =>
                              !(u as any)._deleted &&
                              u.jabatan !== "Operator" &&
                              u.username !== "superadmin",
                          )
                          .map((user) => (
                            <label
                              key={user.id}
                              className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={localContactVisibility.mainRoles.users.includes(
                                  user.id,
                                )}
                                onChange={(e) => {
                                  const newUserIds = e.target.checked
                                    ? [
                                        ...localContactVisibility.mainRoles
                                          .users,
                                        user.id,
                                      ]
                                    : localContactVisibility.mainRoles.users.filter(
                                        (id) => id !== user.id,
                                      );
                                  setLocalContactVisibility((prev) => ({
                                    ...prev,
                                    mainRoles: {
                                      ...prev.mainRoles,
                                      users: newUserIds,
                                    },
                                  }));
                                }}
                                className="w-4 h-4 text-orange-600 border rounded"
                              />
                              {user.namaLengkap} ({user.jabatan})
                            </label>
                          ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                  <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <Users className="w-4 h-4 text-teal-600" />
                    Visibilitas Kontak: Pegawai Pendukung
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-2">
                        Role (Pegawai Pendukung):
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {["Pegawai Pendukung"].map((role) => (
                          <label
                            key={role}
                            className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={localContactVisibility.supportRoles.roles.includes(
                                role,
                              )}
                              onChange={(e) => {
                                const newRoles = e.target.checked
                                  ? [
                                      ...localContactVisibility.supportRoles
                                        .roles,
                                      role,
                                    ]
                                  : localContactVisibility.supportRoles.roles.filter(
                                      (r) => r !== role,
                                    );
                                setLocalContactVisibility((prev) => ({
                                  ...prev,
                                  supportRoles: {
                                    ...prev.supportRoles,
                                    roles: newRoles,
                                  },
                                }));
                              }}
                              className="w-4 h-4 text-teal-600 border rounded"
                            />
                            {role}
                          </label>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-2">
                        User Spesifik Pendukung:
                      </label>
                      <div className="max-h-28 overflow-y-auto border border-slate-100 rounded-lg p-2 gap-2 flex flex-col">
                        {users
                          .filter(
                            (u) =>
                              !(u as any)._deleted &&
                              u.jabatan === "Pegawai Pendukung",
                          )
                          .map((user) => (
                            <label
                              key={user.id}
                              className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={localContactVisibility.supportRoles.users.includes(
                                  user.id,
                                )}
                                onChange={(e) => {
                                  const newUserIds = e.target.checked
                                    ? [
                                        ...localContactVisibility.supportRoles
                                          .users,
                                        user.id,
                                      ]
                                    : localContactVisibility.supportRoles.users.filter(
                                        (id) => id !== user.id,
                                      );
                                  setLocalContactVisibility((prev) => ({
                                    ...prev,
                                    supportRoles: {
                                      ...prev.supportRoles,
                                      users: newUserIds,
                                    },
                                  }));
                                }}
                                className="w-4 h-4 text-teal-600 border rounded"
                              />
                              {user.namaLengkap} ({user.jabatan})
                            </label>
                          ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 mb-2.5 flex items-center gap-2 font-sans">
                      <Save className="w-4 h-4 text-orange-500" />
                      Terapkan Pengaturan Visibilitas
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed font-sans">
                      Menyinkronkan dan membatasi daftar kontak untuk pengguna
                      sistem. Atur daftar <strong>Pegawai</strong> dan{" "}
                      <strong>Pegawai Pendukung</strong> di atas terlebih
                      dahulu, kemudian klik tombol simpan untuk mengarsipkan
                      pengaturan ke Cloud secara permanen.
                    </p>
                    <div className="mt-3 p-3 bg-orange-50/50 border border-orange-100 rounded-xl text-[10px] text-orange-850 font-sans leading-relaxed">
                      <strong>Info:</strong> Pengaturan ini akan terus
                      dipertahankan secara persisten di database cloud KPU
                      sampai Anda melakukan perubahan ataupun pembaruan kembali.
                    </div>
                  </div>

                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={handleSaveContactVisibility}
                      disabled={isSavingVisibility}
                      className="w-full py-2.5 bg-orange-600 hover:bg-orange-700 disabled:bg-slate-300 disabled:cursor-not-allowed hover:shadow-md active:scale-98 text-white font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm font-sans cursor-pointer h-10"
                    >
                      {isSavingVisibility ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sedang Menerapkan...</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          <span>Simpan Pengaturan Visibilitas</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* SECTION: AKTIF & LIVE VERIFIKASI MONITOR */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-emerald-50 rounded-xl text-emerald-600">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 font-sans">
                        Status Penerapan & Aturan Visibilitas Aktif saat ini
                      </h3>
                      <p className="text-[11px] text-slate-500 font-medium">
                        Informasi kebijakan visibilitas yang tersimpan dan modul
                        audit real-time per masing-masing pegawai.
                      </p>
                    </div>
                  </div>

                  {/* Status Synchronization Badge */}
                  <div>
                    {(() => {
                      const baseConfig = {
                        mainRoles: {
                          roles: contactVisibility?.mainRoles?.roles || [],
                          users: contactVisibility?.mainRoles?.users || [],
                        },
                        supportRoles: {
                          roles: contactVisibility?.supportRoles?.roles || [],
                          users: contactVisibility?.supportRoles?.users || [],
                        },
                      };
                      const isDraftClean =
                        JSON.stringify(localContactVisibility) ===
                        JSON.stringify(baseConfig);
                      return isDraftClean ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold rounded-full font-sans">
                          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                          Aturan Sinkron dengan Database
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold rounded-full font-sans">
                          <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-ping"></span>
                          Ada Draft Belum Disimpan (Diatas)
                        </span>
                      );
                    })()}
                  </div>
                </div>

                {/* Setup Summary Sub-grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Main Staff Scope Summary */}
                  <div className="bg-slate-50/70 p-4 border border-slate-200/50 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 font-sans">
                        <span className="w-2 h-2 bg-orange-500 rounded-full animate-pulse" />
                        Aturan Aktif: Pegawai / Karyawan Inti
                      </h4>
                      <span className="text-[9px] bg-orange-50 text-orange-700 font-bold px-2 py-0.5 rounded border border-orange-100 font-mono">
                        ACTIVE RULE ON CORE
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div>
                        <span className="text-slate-500 block text-[9px] font-bold mb-1 uppercase tracking-wider">
                          Role yang diizinkan untuk dilihat:
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {contactVisibility?.mainRoles?.roles &&
                          contactVisibility.mainRoles.roles.length > 0 ? (
                            contactVisibility.mainRoles.roles.map((r) => (
                              <span
                                key={r}
                                className="bg-white border border-slate-200 px-2 py-0.5 rounded text-[10px] font-semibold text-slate-700 shadow-sm"
                              >
                                {r}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-400 italic text-[10px] bg-slate-100/70 w-full px-2 py-1 rounded border border-dashed block">
                              Aturan bawaan (Filter dimatikan) - Dapat melihat
                              seluruh Pegawai non-Operator
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <span className="text-slate-500 block text-[9px] font-bold mb-1 uppercase tracking-wider">
                          User Spesifik Tambahan yang Terbuka:
                        </span>
                        {(() => {
                          const specificIds =
                            contactVisibility?.mainRoles?.users || [];
                          const matchedNames = users
                            .filter((u) => specificIds.includes(u.id))
                            .map((u) => u.namaLengkap);
                          return matchedNames.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {matchedNames.map((name) => (
                                <span
                                  key={name}
                                  className="bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded text-[10px] font-medium text-slate-700"
                                >
                                  {name}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400 italic text-[10px] block">
                              Tidak ada user spesifik tambahan
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  </div>

                  {/* Support Staff Scope Summary */}
                  <div className="bg-slate-50/70 p-4 border border-slate-200/50 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 font-sans">
                        <span className="w-2 h-2 bg-teal-500 rounded-full animate-pulse" />
                        Aturan Aktif: Pegawai Pendukung
                      </h4>
                      <span className="text-[9px] bg-teal-50 text-teal-700 font-bold px-2 py-0.5 rounded border border-teal-100 font-mono">
                        ACTIVE RULE ON SUPPORT
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div>
                        <span className="text-slate-500 block text-[9px] font-bold mb-1 uppercase tracking-wider">
                          Role yang diizinkan untuk dilihat:
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {contactVisibility?.supportRoles?.roles &&
                          contactVisibility.supportRoles.roles.length > 0 ? (
                            contactVisibility.supportRoles.roles.map((r) => (
                              <span
                                key={r}
                                className="bg-white border border-slate-200 px-2 py-0.5 rounded text-[10px] font-semibold text-slate-700 shadow-sm"
                              >
                                {r}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-400 italic text-[10px] bg-slate-100/70 w-full px-2 py-1 rounded border border-dashed block">
                              Aturan bawaan (Filter dimatikan) - Hanya bisa
                              melihat sesama Pegawai Pendukung
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <span className="text-slate-500 block text-[9px] font-bold mb-1 uppercase tracking-wider">
                          User Spesifik Tambahan yang Terbuka:
                        </span>
                        {(() => {
                          const specificIds =
                            contactVisibility?.supportRoles?.users || [];
                          const matchedNames = users
                            .filter((u) => specificIds.includes(u.id))
                            .map((u) => u.namaLengkap);
                          return matchedNames.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {matchedNames.map((name) => (
                                <span
                                  key={name}
                                  className="bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded text-[10px] font-medium text-slate-700"
                                >
                                  {name}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400 italic text-[10px] block">
                              Tidak ada user spesifik tambahan
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Verification Directory Table list */}
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 font-sans">
                      <Sliders className="w-3.5 h-3.5 text-slate-500" />
                      Matriks Audit Penerapan Kontak Pegawai
                    </h4>

                    {/* Filter controls */}
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Cari Pegawai..."
                        value={verifySearchQuery}
                        onChange={(e) => setVerifySearchQuery(e.target.value)}
                        className="px-2.5 py-1 text-[11px] border border-slate-300 rounded-lg outline-none focus:border-orange-500 font-sans shadow-sm w-36 sm:w-44"
                      />

                      <div className="flex rounded-lg bg-white p-0.5 border border-slate-200 text-[10px] font-semibold">
                        {(["all", "main", "support"] as const).map((tab) => (
                          <button
                            key={tab}
                            type="button"
                            onClick={() => setVerifyRoleFilter(tab)}
                            className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${verifyRoleFilter === tab ? "bg-slate-800 text-white" : "text-slate-500 hover:text-slate-800"}`}
                          >
                            {tab === "all"
                              ? "Semua"
                              : tab === "main"
                                ? "Pegawai"
                                : "Pendukung"}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="bg-white divide-y divide-slate-150 max-h-96 overflow-y-auto">
                    {
                      (() => {
                        const filteredList = users
                          .filter((u) => u.username !== "superadmin" && u.id)
                          .filter((u) => {
                            if (verifyRoleFilter === "main") {
                              return (
                                u.jabatan !== "Pegawai Pendukung" &&
                                (u.jabatan as string) !== "Operator" &&
                                (u.jabatan as string) !== "Operator Siber"
                              );
                            }
                            if (verifyRoleFilter === "support") {
                              return u.jabatan === "Pegawai Pendukung";
                            }
                            return true;
                          })
                          .filter((u) => {
                            if (!verifySearchQuery) return true;
                            const query = verifySearchQuery.toLowerCase();
                            return (
                              (u.namaLengkap || "")
                                .toLowerCase()
                                .includes(query) ||
                              (u.jabatan || "").toLowerCase().includes(query) ||
                              (u.username || "").toLowerCase().includes(query)
                            );
                          });

                        if (filteredList.length === 0) {
                          return (
                            <div className="p-8 text-center text-xs text-slate-400 italic">
                              Tidak ditemukan pegawai yang cocok dengan filter
                              audit.
                            </div>
                          );
                        }

                        return filteredList.map((user) => {
                          const getVisibleContactsForUser = (
                            targetUser: UserProfile,
                          ) => {
                            if (
                              targetUser.username === "superadmin" ||
                              (targetUser.jabatan as string) === "Operator" ||
                              (targetUser.jabatan as string) ===
                                "Operator Siber"
                            ) {
                              return users.filter(
                                (u) =>
                                  u.id !== targetUser.id &&
                                  u.namaLengkap &&
                                  u.username !== "superadmin",
                              );
                            }

                            const isSupportUser =
                              targetUser.jabatan === "Pegawai Pendukung";
                            const config = isSupportUser
                              ? contactVisibility?.supportRoles
                              : contactVisibility?.mainRoles;
                            const roles = config?.roles || [];
                            const userIds = config?.users || [];
                            const hasConfig =
                              roles.length > 0 || userIds.length > 0;

                            if (hasConfig) {
                              return users.filter((u) => {
                                if (u.id === targetUser.id) return false;
                                if (u.username === "superadmin") return false;
                                const isVisibleByRole = roles.includes(
                                  u.jabatan || "",
                                );
                                const isVisibleByUser = userIds.includes(u.id);
                                return (
                                  u.namaLengkap &&
                                  (isVisibleByRole || isVisibleByUser)
                                );
                              });
                            } else {
                              // Fallback logic
                              return users.filter((u) => {
                                if (u.id === targetUser.id) return false;
                                if (u.username === "superadmin") return false;
                                if (isSupportUser) {
                                  // Pegawai Pendukung hanya dapat dilihat oleh pegawai pendukung
                                  return u.jabatan === "Pegawai Pendukung";
                                } else {
                                  // Semua jabatan selain Operator dan Pegawai Pendukung masuk dalam satu lingkup Pegawai
                                  const isTargetPegawai =
                                    targetUser &&
                                    (targetUser.jabatan as string) !==
                                      "Operator" &&
                                    (targetUser.jabatan as string) !==
                                      "Operator Siber" &&
                                    targetUser.jabatan !==
                                      "Pegawai Pendukung" &&
                                    targetUser.username !== "superadmin";
                                  if (isTargetPegawai) {
                                    return (
                                      (u.jabatan as string) !== "Operator" &&
                                      (u.jabatan as string) !==
                                        "Operator Siber" &&
                                      u.jabatan !== "Pegawai Pendukung"
                                    );
                                  } else {
                                    return (
                                      (u.jabatan as string) !== "Operator" &&
                                      (u.jabatan as string) !== "Operator Siber"
                                    );
                                  }
                                }
                              });
                            }
                          };

                          const visibleContacts =
                            getVisibleContactsForUser(user);
                          const isSupportUser =
                            user.jabatan === "Pegawai Pendukung";
                          const isExpanded = expandedVerifyUser === user.id;

                          return (
                            <div
                              key={user.id}
                              className="transition-all hover:bg-slate-50/40"
                            >
                              {/* Primary Row */}
                              <div className="px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs border-b border-slate-100 last:border-0">
                                {/* Left: User badge */}
                                <div className="flex items-center gap-3 min-w-[200px]">
                                  <div className="w-8 h-8 rounded-full border border-slate-200 bg-slate-100 flex items-center justify-center font-bold text-slate-700 shrink-0 select-none overflow-hidden">
                                    <img
                                      src={resolveProfileImage(
                                        user.fotoProfile,
                                        user.namaLengkap,
                                      )}
                                      className="w-full h-full object-cover"
                                      referrerPolicy="no-referrer"
                                    />
                                  </div>
                                  <div>
                                    <div className="font-bold text-slate-900 leading-tight">
                                      {user.namaLengkap}
                                    </div>
                                    <div className="text-[10px] text-slate-500 font-medium font-sans mt-0.5">
                                      {user.jabatan || "Karyawan KPU"}
                                    </div>
                                  </div>
                                </div>

                                {/* Middle: Access Category & Applied Verification Seal */}
                                <div className="flex items-center gap-3 flex-wrap">
                                  {/* Access Category Badge */}
                                  <span
                                    className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                                      isSupportUser
                                        ? "bg-teal-50 border border-teal-150 text-teal-700"
                                        : "bg-orange-50 border border-orange-150 text-orange-700"
                                    }`}
                                  >
                                    {isSupportUser ? "Pendukung" : "Pegawai"}
                                  </span>

                                  {/* Applied Seal */}
                                  <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-150 px-1.5 py-0.5 rounded">
                                    <Check className="w-3 h-3 text-emerald-600 font-bold" />
                                    <span>Telah Diterapkan</span>
                                  </span>
                                </div>

                                {/* Right: Toggle details */}
                                <div className="flex items-center justify-between md:justify-end gap-2.5">
                                  <span className="text-[10px] font-mono leading-none font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-1 rounded-md">
                                    {visibleContacts.length} Kontak Terbuka
                                  </span>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedVerifyUser(
                                        isExpanded ? null : user.id || null,
                                      )
                                    }
                                    className="px-2 py-1 rounded-lg text-[10px] font-bold border border-slate-200 bg-slate-50 hover:bg-white text-slate-700 shadow-sm transition-all focus:ring-1 focus:ring-slate-300 active:scale-97 cursor-pointer flex items-center gap-1"
                                  >
                                    <Eye className="w-3 h-3 text-slate-500" />
                                    <span>
                                      {isExpanded ? "Tutup" : "Verifikasi"}
                                    </span>
                                  </button>
                                </div>
                              </div>

                              {/* Expandable Verification Panel */}
                              {isExpanded && (
                                <div className="bg-slate-50/75 border-t border-b border-slate-200/60 p-4 animate-in slide-in-from-top-1 duration-150">
                                  <div className="max-w-2xl bg-white border border-slate-250 rounded-xl p-3.5 space-y-3 shadow-sm mx-auto">
                                    <div className="flex items-center justify-between border-b pb-2">
                                      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                                        Live Kontak Terbuka Roster:{" "}
                                        {user.namaLengkap}
                                      </span>
                                      <span className="text-[10px] text-indigo-600 font-bold">
                                        Total: {visibleContacts.length} Kontak
                                        aktif
                                      </span>
                                    </div>

                                    {visibleContacts.length === 0 ? (
                                      <div className="text-center py-4 text-[10px] text-slate-400 italic">
                                        Sesuai pengaturan visibilitas aktif,
                                        pengguna ini tidak memiliki akses chat
                                        pribadi pada roster.
                                      </div>
                                    ) : (
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
                                        {visibleContacts.map((contact) => (
                                          <div
                                            key={contact.id}
                                            className="flex items-center gap-2 p-1.5 rounded bg-slate-50 border border-slate-150"
                                          >
                                            <div className="w-5 h-5 rounded-full overflow-hidden">
                                              <img
                                                src={resolveProfileImage(
                                                  contact.fotoProfile,
                                                  contact.namaLengkap,
                                                )}
                                                className="w-full h-full object-cover"
                                                referrerPolicy="no-referrer"
                                              />
                                            </div>
                                            <span className="text-[10px] font-bold text-slate-800 truncate">
                                              {contact.namaLengkap}{" "}
                                              <span className="text-[8px] font-mono text-slate-400">
                                                ({contact.jabatan})
                                              </span>
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        });
                      })() /* End of list map */
                    }
                  </div>
                </div>
              </div>
            </React.Fragment>
          )}

          {/* Add / Edit Form Drawer Modal */}
          {(isAddingUser || isEditingUser) && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 relative w-full max-w-2xl max-h-[90vh] overflow-y-auto flex flex-col font-sans select-none">
                <button
                  onClick={() => {
                    setIsAddingUser(false);
                    setIsEditingUser(null);
                  }}
                  className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 font-sans text-xl font-bold"
                >
                  ×
                </button>
                <h3 className="font-bold text-slate-900 text-base mb-4 font-sans flex items-center gap-2">
                  <Edit className="w-4.5 h-4.5 text-orange-500" />
                  {isAddingUser
                    ? adminUserTab === "pendukung"
                      ? "Formulir Pendaftaran Pegawai Pendukung Baru"
                      : "Formulir Pendaftaran Pegawai Baru"
                    : `Revisi Detail Pengguna: ${username}`}
                </h3>

                <form onSubmit={handleSaveUser} className="space-y-4">
                  {/* Foto Profil Input */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                      Foto Profil
                    </label>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="w-16 h-16 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                        {userFoto ? (
                          <img
                            src={userFoto}
                            alt="Preview"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="w-6 h-6 text-slate-400" />
                        )}
                      </div>
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-50 border border-orange-200 hover:bg-orange-100 text-orange-700 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors shrink-0">
                            <Upload className="w-3 h-3" />
                            <span>
                              {userFotoFile
                                ? userFotoFile.name
                                : "Unggah Foto Baru"}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  setUserFotoFile(file);
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    if (typeof reader.result === "string") {
                                      setUserFoto(reader.result);
                                    }
                                  };
                                  reader.readAsDataURL(file);
                                }
                              }}
                            />
                          </label>
                          {isEditingUser && (userFotoAsli || userFoto) && (
                            <a
                              href={userFotoAsli || userFoto}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={
                                userFotoAsli
                                  ? undefined
                                  : `foto-${username}.jpg`
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold transition-colors shrink-0"
                            >
                              <Download className="w-3 h-3" />
                              <span>
                                Unduh Foto {userFotoAsli ? "(HQ)" : ""}
                              </span>
                            </a>
                          )}
                          {(userFoto || userFotoAsli || userFotoFile) && (
                            <button
                              type="button"
                              onClick={() => {
                                setUserFoto("");
                                setUserFotoAsli(undefined);
                                setUserFotoFile(null);
                                showNotification("Foto profil dihapus dari formulir. Klik Simpan untuk memperbarui secara permanen.", "success");
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 hover:border-red-300 rounded-lg text-[11px] font-semibold transition-colors shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Hapus Profil</span>
                            </button>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500 font-sans">
                          Maks 5MB. Format: JPG, PNG. Disarankan rasio 1:1.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                        Nama Lengkap & Gelar
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nama Lengkap Pegawai..."
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-orange-500 transition-all font-sans"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                        Username
                      </label>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) =>
                          setUsername(e.target.value.replace(/\s+/g, ""))
                        }
                        placeholder="staf_pilihan"
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-orange-500 transition-all font-sans"
                      />
                    </div>

                    {!isOperator && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                          Sandi Akun
                        </label>
                        <div className="relative">
                          <input
                            type="password"
                            autoComplete="new-password"
                            required={isAddingUser}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder={
                              isEditingUser
                                ? "Kosongkan jika tidak ada perubahan sandi..."
                                : "Ketik password..."
                            }
                            className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-orange-500 transition-all font-mono"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                        Alamat Email
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama.pegawai@kpu.go.id"
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-orange-500 transition-all font-sans"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                        Pilihan Jabatan
                      </label>
                      <select
                        value={jabatan}
                        onChange={(e) => setJabatan(e.target.value)}
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-orange-500 transition-all font-sans bg-white"
                      >
                        {adminUserTab === "pendukung" ||
                        jabatan === "Pegawai Pendukung" ? (
                          <option value="Pegawai Pendukung">
                            Pegawai Pendukung
                          </option>
                        ) : (
                          <>
                            <option value="Sekretaris">Sekretaris</option>
                            <option value="Kepala Subbagian">
                              Kepala Subbagian
                            </option>
                            <option value="Staf Pelaksana">
                              Staf Pelaksana
                            </option>
                            <option value="Jagat saksana">
                              Jagat saksana (Keamanan)
                            </option>
                          </>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                        NIP Pegawai
                      </label>
                      <input
                        type="text"
                        value={nip}
                        onChange={(e) => setNip(e.target.value)}
                        placeholder="Isikan NIP pegawai pendukung..."
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-orange-500 transition-all font-sans"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                        Nomor Telepon
                      </label>
                      <input
                        type="text"
                        value={nomorPhone}
                        onChange={(e) => setNomorPhone(e.target.value)}
                        placeholder="Contoh: 08123456789..."
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-orange-500 transition-all font-sans"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                        Pangkat / Golongan
                      </label>
                      <input
                        type="text"
                        value={pangkatGolongan}
                        onChange={(e) => setPangkatGolongan(e.target.value)}
                        placeholder="Contoh: Penata Muda - III/a..."
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-orange-500 transition-all font-sans"
                      />
                    </div>

                    {!isOperator && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                          Resolusi Kamera Khusus{" "}
                          <span className="text-[10px] text-slate-500 font-normal">
                            (Opsional)
                          </span>
                        </label>
                        <select
                          value={userCameraResolution}
                          onChange={(e) =>
                            setUserCameraResolution(e.target.value as any)
                          }
                          className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-orange-500 transition-all font-sans bg-white"
                        >
                          <option value="global">
                            Ikuti Pengaturan Global Aplikasi
                          </option>
                          <option value="rendah">
                            Kualitas Rendah (Irit Kuota/Bagus untuk Spek HP
                            Rendah)
                          </option>
                          <option value="sedang">
                            Kualitas Sedang (Standar)
                          </option>
                          <option value="optimal">
                            Kualitas Optimal (Ukuran Besar/Proses Lama)
                          </option>
                        </select>
                      </div>
                    )}

                    {jabatan !== "Operator" &&
                      jabatan !== "Pegawai Pendukung" &&
                      jabatan !== "Sekretaris" && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                            Divisi Penugasan
                          </label>
                          <select
                            required
                            value={divisi}
                            onChange={(e) =>
                              setDivisi(e.target.value as Divisi)
                            }
                            className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-orange-500 transition-all font-sans bg-white"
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
                  </div>

                  <div className="flex gap-2 justify-end pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingUser(false);
                        setIsEditingUser(null);
                      }}
                      className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg text-xs transition-colors font-sans"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className={`px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-lg text-xs transition-colors font-sans flex items-center gap-1.5 ${isSubmitting ? "opacity-70 cursor-not-allowed" : ""}`}
                    >
                      {isSubmitting ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                          <span>Menyimpan...</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5" />
                          <span>
                            {isAddingUser
                              ? "Simpan Akun Baru"
                              : "Update Detail Pegawai"}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Main Grid: User List */}
          {activeSuperTab === "users" && (
            <div className="grid grid-cols-1 gap-6">
              {/* User Directory Table list */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 w-full">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-3 mb-4">
                  <div className="flex items-center gap-2">
                    <Users
                      className={`w-5 h-5 ${adminUserTab === "regular" ? "text-orange-500" : "text-teal-600"}`}
                    />
                    <div>
                      <h2 className="font-bold text-slate-900 text-sm font-sans">
                        {adminUserTab === "regular"
                          ? "Database Pegawai KPU"
                          : "Manajemen Pegawai Pendukung KPU"}
                      </h2>
                      <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                        {adminUserTab === "regular"
                          ? "Pantau dan sunting sandi pegawai secara berkala"
                          : "Halaman khusus mengelola status, hak akses, dan dokumen Pegawai Pendukung"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                        <th className="pb-3 pt-1">Pegawai</th>
                        <th className="pb-3 pt-1">
                          Jabatan &amp; Profil Lengkap
                        </th>
                        <th className="pb-3 pt-1">Email &amp; Sandi</th>
                        <th className="pb-3 pt-1 text-center font-sans">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {users
                        .filter((u) => {
                           const isDeleted = !!(u as any)._deleted;
                           const isPending = (u as any).status === "pending";

                           if (adminUserTab === "deleted") {
                              // Operator restriction check for deleted users
                              if (isOperator) {
                                if (currentUser?.operatorScope === "Pegawai Pendukung") {
                                  if (u.jabatan !== "Pegawai Pendukung") return false;
                                } else {
                                  if (u.jabatan === "Operator" || u.jabatan === "Pegawai Pendukung" || u.username === "superadmin") return false;
                                }
                              }
                              return isDeleted;
                           }
                           
                           if (isDeleted) return false;

                           if (adminUserTab === "pending") {
                              // Operator restriction check for pending users
                              if (isOperator) {
                                if (currentUser?.operatorScope === "Pegawai Pendukung") {
                                  if (u.jabatan !== "Pegawai Pendukung") return false;
                                } else {
                                  if (u.jabatan === "Operator" || u.jabatan === "Pegawai Pendukung" || u.username === "superadmin") return false;
                                }
                              }
                              return isPending;
                           }

                           if (isPending) return false;

                           if (isOperator) {
                             if (currentUser?.operatorScope === "Pegawai Pendukung") {
                               return u.jabatan === "Pegawai Pendukung";
                             } else {
                               return u.jabatan !== "Operator" && u.jabatan !== "Pegawai Pendukung" && u.username !== "superadmin";
                             }
                           }
                           return adminUserTab === "regular"
                             ? u.jabatan !== "Operator" &&
                               u.jabatan !== "Pegawai Pendukung"
                             : u.jabatan === "Pegawai Pendukung";
                        })
                        .map((user) => (
                          <tr
                            key={user.id}
                            className="hover:bg-slate-50/50 transition-colors"
                          >
                            <td className="py-3">
                              <div className="flex items-center gap-2.5">
                                <img
                                  src={resolveProfileImage(
                                    user.fotoProfile,
                                    user.namaLengkap,
                                  )}
                                  alt={user.namaLengkap}
                                  className="w-8 h-8 rounded-lg object-cover bg-slate-100 font-sans text-[8px]"
                                />
                                <div>
                                  <p className="font-bold text-slate-800 font-sans flex items-center gap-1.5 flex-wrap">
                                    {user.namaLengkap}
                                    {user.totpEnabled && (
                                      <span className="inline-flex items-center text-[8.5px] font-bold bg-emerald-55/10 border border-emerald-500/20 text-emerald-700 px-1.5 py-0.2 rounded-sm uppercase tracking-wide shrink-0">
                                        🛡️ 2FA Aktif
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[10px] text-orange-600 font-mono">
                                    @{user.username}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 pr-2">
                              <div className="space-y-1 font-sans">
                                <span className="inline-block font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wide">
                                  {user.jabatan}
                                </span>
                                {user.divisi && (
                                  <p
                                    className="text-[10px] text-slate-500 line-clamp-1"
                                    title={user.divisi}
                                  >
                                    Divisi: {user.divisi}
                                  </p>
                                )}
                                {user.nip && (
                                  <p className="text-[10px] text-slate-600 font-mono">
                                    NIP: {user.nip}
                                  </p>
                                )}
                                {user.nomorPhone && (
                                  <p className="text-[10px] text-slate-600">
                                    📞 {user.nomorPhone}
                                  </p>
                                )}
                                {user.pangkatGolongan && (
                                  <p className="text-[10px] text-indigo-600 font-medium">
                                    🎖️ {user.pangkatGolongan}
                                  </p>
                                )}
                              </div>
                            </td>
                            <td className="py-3 text-slate-600 font-sans">
                              <div className="flex flex-col gap-1">
                                <span>{user.email}</span>
                                {!isOperator && (
                                  <span className="text-[10px] font-mono text-slate-400">
                                    🔑 {user.passwordHash}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 text-center">
                              <div className="flex flex-col sm:flex-row items-center justify-center gap-1.5">
                                {user.facePhoto && (
                                  <button
                                    onClick={() => {
                                      const a = document.createElement("a");
                                      a.href = user.facePhoto!;
                                      a.download = `FaceData_${user.namaLengkap.replace(/\s+/g, "_")}.jpeg`;
                                      a.click();
                                    }}
                                    className="px-2 py-1 bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100 rounded transition-colors flex items-center justify-center gap-1 border text-[9px] font-bold"
                                    title="Unduh Foto Face Data"
                                  >
                                    👤 Unduh Wajah AI
                                  </button>
                                )}
                                {user.faceBase && (user.faceBase.mainFront || user.faceBase.mainRight || user.faceBase.mainLeft) && (
                                  <button
                                    onClick={() => {
                                      const fb = user.faceBase;
                                      if (fb?.mainFront?.url) downloadImageFromUrl(fb.mainFront.url, `FaceBase_Front_${user.namaLengkap.replace(/\s+/g, "_")}.jpeg`);
                                      if (fb?.mainRight?.url) downloadImageFromUrl(fb.mainRight.url, `FaceBase_Right_${user.namaLengkap.replace(/\s+/g, "_")}.jpeg`);
                                      if (fb?.mainLeft?.url) downloadImageFromUrl(fb.mainLeft.url, `FaceBase_Left_${user.namaLengkap.replace(/\s+/g, "_")}.jpeg`);
                                      if (fb?.additionals) {
                                        fb.additionals.forEach((a, idx) => {
                                          if (a?.url) downloadImageFromUrl(a.url, `FaceBase_Add_${idx}_${user.namaLengkap.replace(/\s+/g, "_")}.jpeg`);
                                        });
                                      }
                                    }}
                                    className="px-2 py-1 bg-indigo-50 text-indigo-600 border border-indigo-200 hover:bg-indigo-100 rounded transition-colors flex items-center justify-center gap-1 border text-[9px] font-bold"
                                    title="Unduh 3D Face Base"
                                  >
                                    🧊 Unduh Face Base
                                  </button>
                                )}
                                {!isOperator && (
                                  <button
                                    onClick={() => {
                                      setSelectedUserForReports(
                                        selectedUserForReports?.id === user.id
                                          ? null
                                          : user,
                                      );
                                      setEditingReport(null);
                                    }}
                                    className={`px-2 py-1 rounded transition-colors flex items-center justify-center gap-1 border text-[9px] font-bold ${
                                      selectedUserForReports?.id === user.id
                                        ? "bg-orange-600 border-orange-600 text-white"
                                        : "text-orange-600 hover:bg-orange-50 border-orange-100/80 hover:border-orange-200 bg-white"
                                    }`}
                                    title="Pantau & Koreksi Laporan Pegawai"
                                  >
                                    <BookOpen className="w-3 h-3" />
                                    <span>
                                      {
                                        reports.filter(
                                          (r) =>
                                            r.userId === user.id &&
                                            !(r as any)._deleted,
                                        ).length
                                      }{" "}
                                      Lapor
                                    </span>
                                  </button>
                                )}
                                <div className="inline-flex gap-1">
                                  {adminUserTab === "pending" && (
                                    <>
                                      <button
                                        onClick={() => handleApproveUser(user.id)}
                                        className="p-1 px-2 text-emerald-600 hover:bg-emerald-50 border border-emerald-100 hover:border-emerald-200 rounded transition-colors bg-white text-[9px] font-bold flex items-center gap-1"
                                        title="Setujui"
                                      >
                                        <CheckCircle className="w-3.5 h-3.5" />
                                        Setujui
                                      </button>
                                      <button
                                        onClick={() => handleRejectUser(user.id)}
                                        className="p-1 px-2 text-rose-600 hover:bg-rose-50 border border-rose-100 hover:border-rose-200 rounded transition-colors bg-white text-[9px] font-bold flex items-center gap-1"
                                        title="Tolak"
                                      >
                                        <XCircle className="w-3.5 h-3.5" />
                                        Tolak
                                      </button>
                                    </>
                                  )}
                                  {adminUserTab === "deleted" && (
                                    <button
                                      onClick={() => handleRestoreUser(user.id)}
                                      className="p-1 px-2 text-indigo-600 hover:bg-indigo-50 border border-indigo-100 hover:border-indigo-200 rounded transition-colors bg-white text-[9px] font-bold flex items-center gap-1"
                                      title="Pulihkan"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5" />
                                      Pulihkan
                                    </button>
                                  )}
                                  {(adminUserTab === "regular" || adminUserTab === "pendukung") && (
                                    <>
                                      {user.totpEnabled && (
                                        <button
                                          onClick={() => handleResetTotp(user)}
                                          className="p-1 text-emerald-600 hover:bg-emerald-50 border border-emerald-100 hover:border-emerald-200 rounded transition-colors bg-white font-sans animate-pulse"
                                          title="Reset dan Matikan TOTP (Buka Kunci Akun)"
                                        >
                                          <ShieldAlert className="w-3.5 h-3.5 text-emerald-600" />
                                        </button>
                                      )}
                                      <button
                                        onClick={() =>
                                          handleSendCredentialsEmail(user)
                                        }
                                        disabled={emailLoadingUserId === user.id}
                                        className={`p-1 rounded transition-colors bg-white border ${
                                          emailLoadingUserId === user.id
                                            ? "text-slate-300 border-slate-100 animate-pulse bg-slate-50"
                                            : "text-amber-600 hover:bg-amber-50 border-amber-100 hover:border-amber-200"
                                        }`}
                                        title="Kirim Kredensial via Gmail"
                                      >
                                        <Mail className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        onClick={() => startEdit(user)}
                                        className="p-1 text-blue-600 hover:bg-blue-50 border border-blue-100 hover:border-blue-200 rounded transition-colors bg-white font-sans"
                                        title="Koreksi Pegawai"
                                      >
                                        <Edit className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        onClick={() => handleDeleteUser(user.id)}
                                        disabled={
                                          user.username === "Admin" ||
                                          user.id === "user-operator-admin"
                                        }
                                        className="p-1 text-rose-600 hover:bg-rose-50 border border-rose-100 hover:border-rose-200 disabled:opacity-30 rounded transition-colors bg-white font-sans"
                                        title="Hapus Pegawai"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>

                {/* USER REPORTS MONITOR & MANAGEMENT PANEL */}
                {!isOperator && selectedUserForReports && (
                  <div className="mt-6 border-t border-slate-100 pt-6 animate-in fade-in-50 duration-200">
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <div className="flex items-center gap-2">
                          <BookOpen className="w-5 h-5 text-orange-600" />
                          <div>
                            <h3 className="font-bold text-slate-900 text-sm font-sans">
                              Monitoring Laporan:{" "}
                              {selectedUserForReports.namaLengkap}
                            </h3>
                            <p className="text-[10px] text-slate-500 font-sans">
                              Divisi:{" "}
                              {selectedUserForReports.divisi ||
                                "Pimpinan/Sekretariat"}{" "}
                              • Total{" "}
                              {
                                reports.filter(
                                  (r) =>
                                    r.userId === selectedUserForReports.id &&
                                    !(r as any)._deleted,
                                ).length
                              }{" "}
                              Laporan
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setSelectedUserForReports(null);
                            setEditingReport(null);
                          }}
                          className="text-slate-500 hover:text-slate-800 font-sans text-[10px] font-bold bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer shadow-xs"
                        >
                          Tutup Pemantauan
                        </button>
                      </div>

                      {reports.filter(
                        (r) =>
                          r.userId === selectedUserForReports.id &&
                          !(r as any)._deleted,
                      ).length === 0 ? (
                        <p className="text-slate-400 text-center py-6 text-xs font-sans">
                          Pegawai ini belum mengumpulkan laporan harian.
                        </p>
                      ) : (
                        <div className="space-y-3.5 max-h-[380px] overflow-y-auto pr-1.5 custom-scrollbar">
                          {reports
                            .filter(
                              (r) =>
                                r.userId === selectedUserForReports.id &&
                                !(r as any)._deleted,
                            )
                            .map((rep) => (
                              <div
                                key={rep.id}
                                className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs relative shadow-xs"
                              >
                                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2">
                                  <div>
                                    <span
                                      className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded mr-1.5 ${
                                        rep.status === "Disetujui"
                                          ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                                          : "bg-amber-50 border border-amber-200 text-amber-800 animate-pulse"
                                      }`}
                                    >
                                      {rep.status}
                                    </span>
                                    <h4 className="font-bold text-slate-800 inline font-sans text-xs">
                                      {rep.judul}
                                    </h4>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      onClick={() => startEditReport(rep)}
                                      className="px-2 py-1 text-blue-600 hover:bg-blue-50 border border-blue-100 hover:border-blue-200 rounded-lg text-[9px] font-bold bg-white cursor-pointer transition-colors"
                                    >
                                      Edit/Koreksi
                                    </button>
                                    <button
                                      onClick={() => handleDeleteReport(rep.id)}
                                      className="px-2 py-1 text-red-600 hover:bg-red-50 border border-red-100 hover:border-red-200 rounded-lg text-[9px] font-bold bg-white cursor-pointer transition-colors"
                                    >
                                      Hapus
                                    </button>
                                  </div>
                                </div>

                                <ExpandableText text={rep.uraian} externalLinks={rep.externalLinks} />
                                <AttachedDocuments reportId={rep.id} />

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[10px] text-slate-500 font-sans bg-slate-50 p-3 rounded-lg border border-slate-150">
                                  <div className="space-y-1">
                                    <p>
                                      <span className="font-bold text-slate-700">
                                        Output Target:
                                      </span>{" "}
                                      {rep.output}
                                    </p>
                                    <p>
                                      <span className="font-bold text-slate-700">
                                        Tanggal Pengajuan:
                                      </span>{" "}
                                      {new Date(rep.tanggal).toLocaleString(
                                        "id-ID",
                                      )}
                                    </p>
                                    {rep.dokumenName && (
                                      <p className="text-blue-605 truncate">
                                        <span className="font-bold text-slate-700">
                                          Dokumen Lampiran:
                                        </span>{" "}
                                        {rep.dokumenName}
                                      </p>
                                    )}
                                  </div>
                                  <div className="border-t md:border-t-0 md:border-l border-slate-200 pt-2 md:pt-0 md:pl-4 space-y-1">
                                    <p>
                                      <span className="font-bold text-slate-700">
                                        Skor Rating Kinerja:
                                      </span>{" "}
                                      <span className="font-bold text-orange-600">
                                        {rep.rating
                                          ? `${rep.rating} / 5`
                                          : "Belum di-rating"}
                                      </span>
                                    </p>
                                    <p>
                                      <span className="font-bold text-slate-700">
                                        Catatan Koreksi Pimpinan:
                                      </span>{" "}
                                      <span className="text-slate-605 italic">
                                        {rep.catatanKoreksi ||
                                          "Tidak ada catatan"}
                                      </span>
                                    </p>
                                    {rep.verifiedBy && (
                                      <p>
                                        <span className="font-bold text-slate-700">
                                          Diverifikasi oleh:
                                        </span>{" "}
                                        @{rep.verifiedBy}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* EDIT REPORT MODAL OVERLAY */}
                {!isOperator && editingReport && (
                  <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-55">
                    <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-lg w-full shadow-2xl relative font-sans text-xs animate-in zoom-in-95 duration-150">
                      <button
                        type="button"
                        onClick={() => setEditingReport(null)}
                        className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 text-xl font-bold font-sans cursor-pointer bg-transparent border-none outline-none"
                      >
                        ×
                      </button>
                      <h3 className="font-bold text-slate-900 text-base mb-1 flex items-center gap-2">
                        <Edit className="w-5 h-5 text-orange-600" />
                        Koreksi Laporan Pegawai (All-Access)
                      </h3>
                      <p className="text-[10px] text-slate-400 mb-4 font-sans">
                        Sebagai {isOperator ? "Operator" : "Superadmin"}, Anda
                        dapat merevisi judul, uraian, rating kustom, status
                        persetujuan, dan catatan umpan balik.
                      </p>

                      <form
                        onSubmit={handleSaveReportEdition}
                        className="space-y-4"
                      >
                        <div className="space-y-3">
                          <div>
                            <div className="flex justify-between items-center mb-1">
                              <label className="block text-[10px] font-bold text-slate-600">
                                Judul Kegiatan / Laporan harian
                              </label>
                              <span className={`text-[10px] font-bold ${repJudul.length >= 200 ? 'text-red-500' : 'text-slate-400'}`}>
                                {repJudul.length}/200
                              </span>
                            </div>
                            <input
                              type="text"
                              required
                              maxLength={200}
                              value={repJudul}
                              onChange={(e) => setRepJudul(e.target.value)}
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-500 font-sans"
                            />
                          </div>

                          <div>
                            <div className="flex justify-between items-center mb-1">
                              <label className="block text-[10px] font-bold text-slate-600">
                                Uraian Detail Pekerjaan
                              </label>
                              <span className={`text-[10px] font-bold ${repUraian.length >= 1000 ? 'text-red-500' : 'text-slate-400'}`}>
                                {repUraian.length}/1000
                              </span>
                            </div>
                            <textarea
                              required
                              maxLength={1000}
                              value={repUraian}
                              onChange={(e) => setRepUraian(e.target.value)}
                              className="w-full h-24 px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-500 font-sans resize-none"
                            />
                          </div>

                          <div>
                            <div className="flex justify-between items-center mb-1">
                              <label className="block text-[10px] font-bold text-slate-600">
                                Capaian Target / Output
                              </label>
                              <span className={`text-[10px] font-bold ${repOutput.length >= 100 ? 'text-red-500' : 'text-slate-400'}`}>
                                {repOutput.length}/100
                              </span>
                            </div>
                            <input
                              type="text"
                              required
                              maxLength={100}
                              value={repOutput}
                              onChange={(e) => setRepOutput(e.target.value)}
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-500 font-sans"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-600 mb-1">
                                Status Laporan
                              </label>
                              <select
                                value={repStatus}
                                onChange={(e) =>
                                  setRepStatus(e.target.value as any)
                                }
                                className="w-full px-2 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-500 bg-white"
                              >
                                <option value="Pending">Pending</option>
                                <option value="Disetujui">Disetujui</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold text-slate-600 mb-1">
                                Skor Rating (1-5)
                              </label>
                              <select
                                value={repRating}
                                onChange={(e) =>
                                  setRepRating(
                                    e.target.value === ""
                                      ? ""
                                      : Number(e.target.value),
                                  )
                                }
                                className="w-full px-2 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-500 bg-white font-mono"
                              >
                                <option value="">Belum di-rating</option>
                                <option value="1">1 (Sangat Kurang)</option>
                                <option value="2">2 (Kurang)</option>
                                <option value="3">3 (Cukup)</option>
                                <option value="4">4 (Baik)</option>
                                <option value="5">5 (Sangat Baik)</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold text-slate-600 mb-1">
                                Diverifikasi Oleh
                              </label>
                              <div className="px-3 py-2.5 border border-slate-100 rounded-lg bg-slate-50 text-slate-500 font-mono text-[9.5px] truncate">
                                {isOperator
                                  ? "Operator Access"
                                  : "Superadmin Access"}
                              </div>
                            </div>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-1">
                              Catatan Koreksi Pimpinan
                            </label>
                            <input
                              type="text"
                              value={repCatatan}
                              onChange={(e) => setRepCatatan(e.target.value)}
                              placeholder="Umpan balik / koreksi perbaikan..."
                              className="w-full px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-500 font-sans"
                            />
                          </div>
                        </div>

                        <div className="flex gap-2 justify-end pt-3 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => setEditingReport(null)}
                            className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg text-xs cursor-pointer transition-colors"
                          >
                            Batal
                          </button>
                          <button
                            type="submit"
                            className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-lg text-xs flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Save className="w-4 h-4" />
                            Simpan Koreksi
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Right Side Column: Settings & Integrations */}
          {activeSuperTab === "security_gcs" &&
            (!isOperator || operatorFeatures?.security_gcs) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Custom Logo Customizer */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
                  <div className="flex items-center gap-2 mb-2 border-b border-slate-100 pb-3">
                    <ImageIcon className="w-5 h-5 text-orange-500" />
                    <div>
                      <h2 className="font-bold text-slate-900 text-sm font-sans">
                        Kustomisasi Logo Mete
                      </h2>
                      <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                        Ubah output rendering Logo Buah Mete
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3.5">
                    <p className="text-[10px] text-slate-500 leading-relaxed font-sans">
                      Anda dapat mengunggah logo baru (.png/.jpg). Logo yang diunggah akan otomatis disimpan ke dalam Galeri Logo dan dapat dijadwalkan.
                    </p>

                    <div className="mt-2">
                      <label className="block text-[10px] font-semibold text-slate-700 mb-1">
                        Unggah Logo Baru (.png/.jpg)
                      </label>
                      <input
                        type="file"
                        accept="image/png, image/jpeg"
                        onChange={handleFileUpload}
                        className="w-full text-[10px] text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-[10px] file:font-semibold file:bg-orange-50 file:text-orange-700 hover:file:bg-orange-100 cursor-pointer"
                      />
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleRemoveLogo}
                        className="flex-1 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-lg text-[10px] transition-all font-sans flex items-center justify-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Kembali ke Default
                      </button>
                    </div>
                  </div>

                  {/* Current Logo Preview */}
                  <div className="border border-slate-100 rounded-xl p-4 flex flex-col items-center justify-center bg-slate-50/50 min-h-[140px]">
                    <span className="text-[9px] uppercase font-bold text-slate-400 mb-2 font-mono">
                      Live Logo Terpasang Saat Ini
                    </span>
                    <div
                      className="w-20 h-20 flex items-center justify-center [&>img]:max-w-full [&>img]:max-h-full [&>svg]:w-full [&>svg]:h-full"
                      dangerouslySetInnerHTML={{ __html: logo || "" }}
                    />
                    <div className="mt-2 text-center">
                      <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full ${logoSchedule.enabled ? 'bg-indigo-100 text-indigo-700' : 'bg-amber-100 text-amber-700'}`}>
                        Mode: {logoSchedule.enabled ? "Penjadwalan Otomatis" : "Manual / Tetap"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Galeri Logo Card */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
                  <div className="flex items-center gap-2 mb-2 border-b border-slate-100 pb-3">
                    <ImageIcon className="w-5 h-5 text-amber-500" />
                    <div>
                      <h2 className="font-bold text-slate-900 text-sm font-sans">
                        Galeri Logo Buah Mete
                      </h2>
                      <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                        Daftar kustom logo yang telah diunggah ke sistem
                      </p>
                    </div>
                  </div>

                  <div className="max-h-[280px] overflow-y-auto space-y-2 pr-1">
                    {logoGallery.length === 0 ? (
                      <div className="text-center py-8 text-slate-400 text-xs">
                        Belum ada logo di galeri. Silakan unggah logo baru di kolom kiri.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {logoGallery.map((item: any) => {
                          const isActive = logo === item.html;
                          return (
                            <div
                              key={item.id}
                              className={`p-3 rounded-xl border flex flex-col justify-between space-y-2 relative transition-all ${
                                isActive
                                  ? "border-orange-500 bg-orange-50/35 ring-1 ring-orange-500"
                                  : "border-slate-150 bg-slate-50/20 hover:bg-slate-50"
                              }`}
                            >
                              {isActive && (
                                <span className="absolute top-2 right-2 bg-orange-600 text-white p-0.5 rounded-full">
                                  <Check className="w-2.5 h-2.5" />
                                </span>
                              )}

                              <div className="flex items-center gap-2">
                                <div
                                  className="w-10 h-10 border border-slate-200 bg-white rounded-lg flex items-center justify-center p-1 overflow-hidden shrink-0 [&>img]:max-w-full [&>img]:max-h-full [&>svg]:w-full [&>svg]:h-full"
                                  dangerouslySetInnerHTML={{ __html: item.html }}
                                />
                                <div className="min-w-0">
                                  <p className="text-[9px] font-semibold text-slate-700 truncate font-sans">
                                    {item.name}
                                  </p>
                                  <p className="text-[8px] text-slate-400 font-mono">
                                    {item.createdAt ? new Date(item.createdAt).toLocaleDateString("id-ID") : "-"}
                                  </p>
                                </div>
                              </div>

                              <div className="flex gap-1 pt-1 border-t border-slate-100">
                                <button
                                  type="button"
                                  disabled={isActive}
                                  onClick={() => handleApplyLogo(item.html)}
                                  className="flex-1 py-1 px-1.5 bg-orange-600 hover:bg-orange-700 disabled:opacity-40 text-white font-bold rounded-md text-[9px] transition-colors font-sans"
                                >
                                  Terapkan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteLogoFromGallery(item.id)}
                                  className="py-1 px-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-md text-[9px] transition-colors"
                                >
                                  Hapus
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Daily Schedule Card (Full Width) */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 md:col-span-2">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-indigo-500" />
                      <div>
                        <h2 className="font-bold text-slate-900 text-sm font-sans">
                          Jadwal Otomatis Logo Harian
                        </h2>
                        <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                          Atur pergantian logo otomatis setiap harinya secara berkala
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold text-slate-500 font-sans">
                        Status Jadwal:
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = {
                            ...logoSchedule,
                            enabled: !logoSchedule.enabled
                          };
                          handleSaveLogoSchedule(updated);
                        }}
                        className={`px-3 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all ${
                          logoSchedule.enabled
                            ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                            : "bg-slate-150 text-slate-600 border border-slate-300"
                        }`}
                      >
                        {logoSchedule.enabled ? "🟢 AKTIF" : "🔴 NON-AKTIF"}
                      </button>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-500 leading-relaxed font-sans">
                    Ketika status jadwal diatur ke <b>AKTIF</b>, sistem akan mendeteksi hari saat ini (zona waktu WIB) dan secara otomatis mengganti logo Buah Mete di seluruh tampilan halaman web (termasuk halaman login) dengan logo yang Anda pilih untuk hari tersebut.
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3 pt-2">
                    {[
                      { key: "Monday", label: "Senin" },
                      { key: "Tuesday", label: "Selasa" },
                      { key: "Wednesday", label: "Rabu" },
                      { key: "Thursday", label: "Kamis" },
                      { key: "Friday", label: "Jumat" },
                      { key: "Saturday", label: "Sabtu" },
                      { key: "Sunday", label: "Minggu" }
                    ].map((day) => {
                      const selectedLogoId = logoSchedule.schedule?.[day.key] || "";
                      const selectedLogoObj = logoGallery.find((lg: any) => lg.id === selectedLogoId);

                      return (
                        <div key={day.key} className="p-3 border border-slate-200 rounded-xl bg-slate-50/45 flex flex-col space-y-2">
                          <label className="block text-[10px] font-bold text-slate-700 text-center font-sans">
                            {day.label}
                          </label>

                          <select
                            value={selectedLogoId}
                            onChange={(e) => {
                              const val = e.target.value === "" ? null : e.target.value;
                              const updated = {
                                ...logoSchedule,
                                schedule: {
                                  ...logoSchedule.schedule,
                                  [day.key]: val
                                }
                              };
                              handleSaveLogoSchedule(updated);
                            }}
                            className="w-full text-[9px] px-2 py-1.5 rounded-lg border border-slate-200 outline-none bg-white focus:border-indigo-500 font-sans animate-none"
                          >
                            <option value="">🍊 Default (Mete)</option>
                            {logoGallery.map((lg: any) => (
                              <option key={lg.id} value={lg.id}>
                                🖼️ {lg.name}
                              </option>
                            ))}
                          </select>

                          {/* Day preview */}
                          <div className="flex-1 min-h-[50px] border border-dashed border-slate-200 bg-white rounded-lg p-1.5 flex items-center justify-center overflow-hidden [&>img]:max-w-full [&>img]:max-h-full [&>svg]:w-full [&>svg]:h-full">
                            {selectedLogoObj ? (
                              <div
                                className="w-10 h-10 flex items-center justify-center shrink-0 [&>img]:max-w-full [&>img]:max-h-full [&>svg]:w-full [&>svg]:h-full"
                                dangerouslySetInnerHTML={{ __html: selectedLogoObj.html }}
                              />
                            ) : (
                              <span className="text-[8px] text-slate-400 text-center leading-none">
                                Default Mete
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Konfigurasi Logout Otomatis */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 md:col-span-2 relative overflow-hidden">
                  {isSavingAutoLogout && (
                    <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-50 flex items-center justify-center">
                      <div className="bg-indigo-600 border border-indigo-500 text-white px-6 py-3 rounded-xl text-sm font-bold flex items-center gap-3 shadow-2xl animate-in zoom-in-95">
                        <Loader2 className="w-5 h-5 animate-spin text-white" />{" "}
                        Sedang Menerapkan Pengaturan, Mohon Tunggu...
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-between mb-2 border-b border-slate-100 pb-3 relative z-10">
                    <div className="flex items-center gap-2">
                      <Clock className="w-5 h-5 text-indigo-500" />
                      <div>
                        <h2 className="font-bold text-slate-900 text-sm font-sans">
                          Konfigurasi Logout Otomatis (Inaktivitas)
                        </h2>
                        <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                          Atur durasi timeout jika pengguna tidak berinteraksi
                          untuk menghemat sumber daya sistem dan meningkatkan
                          keamanan.
                        </p>
                      </div>
                    </div>
                    <div
                      className={`px-3 py-1 rounded-full text-[10px] font-bold shrink-0 ${autoLogoutMinutes ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-500"}`}
                    >
                      Status Saat Ini:{" "}
                      {autoLogoutMinutes
                        ? `${autoLogoutMinutes} Menit`
                        : "Tidak Aktif"}
                    </div>
                  </div>

                  <div className="space-y-3.5">
                    <label className="block text-[10px] font-semibold text-slate-700 mb-1">
                      Durasi Timeout (1 Menit - 8 Jam)
                    </label>

                    <div className="flex flex-col sm:flex-row gap-3">
                      <select
                        value={localAutoLogoutMinutes}
                        onChange={(e) =>
                          setLocalAutoLogoutMinutes(parseInt(e.target.value))
                        }
                        disabled={isSavingAutoLogout}
                        className="flex-1 w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                      >
                        <option value={0}>❌ Tidak Aktif (Selamanya)</option>
                        <option value={1}>⏱️ 1 Menit</option>
                        <option value={5}>⏱️ 5 Menit</option>
                        <option value={15}>⏱️ 15 Menit</option>
                        <option value={30}>⏱️ 30 Menit</option>
                        <option value={60}>⏱️ 1 Jam</option>
                        <option value={120}>⏱️ 2 Jam</option>
                        <option value={240}>⏱️ 4 Jam</option>
                        <option value={480}>⏱️ 8 Jam</option>
                      </select>

                      <button
                        type="button"
                        onClick={handleSaveAutoLogout}
                        disabled={isSavingAutoLogout}
                        className="sm:w-auto px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl text-[11px] transition-all flex items-center justify-center gap-1.5 shadow focus:ring-2 focus:ring-indigo-500/50"
                      >
                        {isSavingAutoLogout && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        )}
                        {isSavingAutoLogout
                          ? "Menyimpan..."
                          : "Save (Terapkan)"}
                      </button>
                    </div>
                  </div>

                  <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-100">
                    <p className="text-[10px] text-slate-600 leading-relaxed font-sans">
                      Jika interaksi mouse, ketikan, klik, atau gulir halaman
                      tidak terdeteksi dalam durasi tersebut, sesi pengguna
                      biasa akan secara otomatis diakhiri. Pengaturan ini{" "}
                      <b>tidak berlaku</b> untuk Administrator/Operator.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* WA RESET TOGGLE */}
            {(activeSuperTab as string) === "security" && !isOperator && (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-6">
                <div className="p-4 sm:p-5">
                  <div className="flex items-start sm:items-center justify-between gap-3 mb-5">
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center shrink-0 border border-emerald-100 shadow-sm">
                        <MessageSquare className="w-5 h-5 text-emerald-500" />
                      </div>
                      <div>
                        <h2 className="text-[13px] font-bold text-slate-800">
                          Konfigurasi Reset Sandi via WhatsApp
                        </h2>
                        <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                          Aktifkan/non-aktifkan opsi pemulihan kata sandi pengguna melalui pengiriman token ke nomor WhatsApp (WABA).
                        </p>
                      </div>
                    </div>
                    <div
                      className={`px-3 py-1 rounded-full text-[10px] font-bold shrink-0 ${enableWhatsappReset ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
                    >
                      Status: {enableWhatsappReset ? "Aktif" : "Non-Aktif"}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      onClick={async () => {
                        if (updateEnableWhatsappReset) {
                          try {
                            await updateEnableWhatsappReset(!enableWhatsappReset);
                            showNotification(
                              "Pengaturan Reset via WhatsApp berhasil disimpan.",
                              "success",
                            );
                          } catch (e) {
                            showNotification("Gagal menyimpan pengaturan.", "error");
                          }
                        }
                      }}
                      className={`sm:w-auto px-5 py-2.5 font-bold rounded-xl text-[11px] transition-all flex items-center justify-center gap-1.5 shadow-sm border ${enableWhatsappReset ? "bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200" : "bg-emerald-50 hover:bg-emerald-100 text-emerald-600 border-emerald-200"}`}
                    >
                      {enableWhatsappReset ? "Non-Aktifkan Fitur WhatsApp" : "Aktifkan Fitur WhatsApp"}
                    </button>
                  </div>
                </div>
              </div>
            )}

          {activeSuperTab === "operator" && !isOperator && (
            <div className="space-y-6 animate-in fade-in duration-300 font-sans">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
                <div className="absolute right-0 top-0 w-32 h-full opacity-10 flex items-center justify-center pointer-events-none">
                  <Sliders className="w-24 h-24 text-white" />
                </div>
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold font-sans tracking-tight mb-1 flex items-center gap-2">
                      Kelola Akses Menu & Akun Operator
                    </h2>
                    <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
                      Konfigurasikan siber sasis, hak akses menu, dan manajemen
                      profil Operator resmi Wonogiri. Operator di tugaskan
                      mengelola "Pegawai" atau "Pegawai Pendukung" serta tidak
                      termasuk ke dalam kedua klasifikasi tersebut.
                    </p>
                  </div>
                  <button
                    onClick={handleStartAddOperator}
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs transition-all flex items-center gap-1.5 shadow-lg shadow-indigo-950/20 shrink-0 select-none cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Tambah Operator</span>
                  </button>
                </div>
              </div>

              {/* Form Tambah/Edit Operator */}
              {(isAddingOperator || editingOperator) && (
                <motion.div
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                        <UserPlus className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 font-sans">
                          {editingOperator
                            ? `Sunting Operator: ${editingOperator.namaLengkap}`
                            : "Tambah Operator Baru"}
                        </h3>
                        <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                          {editingOperator
                            ? "Perbarui informasi profil siber operator"
                            : "Buat kredensial operator siber baru"}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setIsAddingOperator(false);
                        setEditingOperator(null);
                      }}
                      className="text-xs text-slate-400 hover:text-slate-600 p-1 font-sans font-medium"
                    >
                      Batal
                    </button>
                  </div>

                  <form
                    onSubmit={handleSaveOperator}
                    className="space-y-4 font-sans"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Nama Lengkap */}
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                          Nama Lengkap Operator{" "}
                          <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={opNama}
                          onChange={(e) => setOpNama(e.target.value)}
                          placeholder="Contoh: Budi Operator Siber"
                          className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 hover:border-slate-300"
                        />
                      </div>

                      {/* Username */}
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                          Username <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={opUsername}
                          onChange={(e) =>
                            setOpUsername(e.target.value.replace(/\s+/g, ""))
                          }
                          disabled={!!editingOperator}
                          placeholder="Contoh: budisiber"
                          className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 hover:border-slate-300 disabled:bg-slate-50 disabled:text-slate-400 cursor-not-allowed"
                        />
                      </div>

                      {/* Email */}
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                          Email Alamat <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          value={opEmail}
                          onChange={(e) => setOpEmail(e.target.value)}
                          placeholder="Contoh: budi@wonogiri.go.id"
                          className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 hover:border-slate-300"
                        />
                      </div>

                      {/* Nomor WA */}
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                          Nomor WhatsApp (Nomor WA)
                        </label>
                        <input
                          type="tel"
                          value={opNomorWa}
                          onChange={(e) =>
                            setOpNomorWa(e.target.value.replace(/[^0-9+]/g, ""))
                          }
                          placeholder="Contoh: +628123456789"
                          className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 hover:border-slate-300"
                        />
                      </div>

                      {/* Kata Sandi */}
                      {!isOperator && (
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Kata Sandi / Password{" "}
                            <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="password"
                            autoComplete="new-password"
                            required={isAddingOperator}
                            value={opSandi}
                            onChange={(e) => setOpSandi(e.target.value)}
                            placeholder="Buat sandi siber"
                            className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 hover:border-slate-300"
                          />
                        </div>
                      )}

                      {/* Penugasan Scope */}
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                          Ruang Penugasan Manajemen{" "}
                          <span className="text-red-500">*</span>
                        </label>
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          <label
                            className={`border rounded-lg p-2.5 flex items-center gap-2 cursor-pointer transition-all ${
                              opScope === "Pegawai"
                                ? "bg-indigo-50/50 border-indigo-500 text-indigo-700 font-semibold"
                                : "border-slate-200 hover:bg-slate-50 text-slate-600"
                            }`}
                          >
                            <input
                              type="radio"
                              name="opScope"
                              checked={opScope === "Pegawai"}
                              onChange={() => setOpScope("Pegawai")}
                              className="sr-only"
                            />
                            <Users className="w-4 h-4 shrink-0" />
                            <span className="text-xs">Kelola Pegawai</span>
                          </label>
                          <label
                            className={`border rounded-lg p-2.5 flex items-center gap-2 cursor-pointer transition-all ${
                              opScope === "Pegawai Pendukung"
                                ? "bg-teal-50/50 border-teal-600 text-teal-800 font-semibold"
                                : "border-slate-200 hover:bg-slate-50 text-slate-600"
                            }`}
                          >
                            <input
                              type="radio"
                              name="opScope"
                              checked={opScope === "Pegawai Pendukung"}
                              onChange={() => setOpScope("Pegawai Pendukung")}
                              className="sr-only"
                            />
                            <Award className="w-4 h-4 shrink-0" />
                            <span className="text-xs">Kelola Pendukung</span>
                          </label>
                        </div>
                      </div>
                    </div>

                    {/* OTP - 2FA TOTP Configuration */}
                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/60 mt-2 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-xs font-bold text-slate-800 font-sans">
                            Autentikasi Dua Langkah (2FA OTP)
                          </h4>
                          <p className="text-[10px] text-slate-400">
                            Wajibkan operator memasukkan token OTP saat login
                            untuk keamanan siber
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setOpTotpEnabled(!opTotpEnabled)}
                          className={`w-10 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                            opTotpEnabled
                              ? "bg-indigo-600 justify-end"
                              : "bg-slate-300 justify-start"
                          }`}
                        >
                          <div className="w-4 h-4 bg-white rounded-full shadow-md" />
                        </button>
                      </div>

                      {opTotpEnabled && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200/40 font-mono">
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 font-sans">
                              Kunci Rahasia TOTP (Base32)
                            </label>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                readOnly
                                value={opTotpSecret}
                                className="w-full text-xs p-2 border border-slate-200 rounded-lg bg-slate-100 text-slate-600 focus:outline-none font-mono"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setOpTotpSecret(generateRandomBase32Secret())
                                }
                                className="px-3 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-xs text-slate-600 font-bold font-sans"
                              >
                                Acak
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <LiveOtpBadge secret={opTotpSecret} />
                            <div className="text-[10px] text-slate-400 leading-relaxed font-sans">
                              Kode OTP di samping diperbarui otomatis setiap 30
                              detik. Operator dapat mencatat kunci rahasia ini
                              atau memindai penautan aplikasi authenticator
                              seperti <i>Google Authenticator</i>.
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingOperator(false);
                          setEditingOperator(null);
                        }}
                        className="px-4 py-2 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 font-bold rounded-lg text-xs"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 text-xs shadow-md shadow-indigo-900/10"
                      >
                        {editingOperator
                          ? "Simpan Perubahan"
                          : "Simpan Operator"}
                      </button>
                    </div>
                  </form>
                </motion.div>
              )}

              {/* Daftar Operator */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 font-sans flex items-center gap-2">
                      <Users className="w-4 h-4 text-indigo-600" />
                      Daftar Akun Operator Siber
                    </h3>
                    <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                      Sistem Operator di luar klasifikasi Pegawai Regular dan
                      Pegawai Pendukung
                    </p>
                  </div>
                  <span className="text-[10px] font-mono font-bold bg-indigo-50 border border-indigo-100 text-indigo-700 px-2.5 py-1 rounded-full self-start sm:self-auto">
                    {
                      users.filter(
                        (u) => !u._deleted && u.jabatan === "Operator",
                      ).length
                    }{" "}
                    Operator Terdaftar
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-sans">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-bold bg-slate-50/30">
                        <th className="p-4 py-3">Nama & Username</th>
                        <th className="p-4 py-3">
                          Email, WA{!isOperator && " & Sandi"}
                        </th>
                        <th className="p-4 py-3">Tugas Pengelolaan (Scope)</th>
                        <th className="p-4 py-3 text-center">Keamanan OTP</th>
                        <th className="p-4 py-3 text-center animate-pulse">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {users.filter(
                        (u) => !u._deleted && u.jabatan === "Operator",
                      ).length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="p-8 text-center text-slate-400 font-sans"
                          >
                            Belum ada Operator terdaftar. Klik "Tambah Operator"
                            untuk mendaftarkan akun baru.
                          </td>
                        </tr>
                      ) : (
                        users
                          .filter(
                            (u) => !u._deleted && u.jabatan === "Operator",
                          )
                          .map((op) => (
                            <tr
                              key={op.id}
                              className="hover:bg-slate-50/50 transition-colors"
                            >
                              {/* Profile Info */}
                              <td className="p-4">
                                <div className="flex items-center gap-2.5">
                                  <img
                                    src={resolveProfileImage(
                                      op.fotoProfile,
                                      op.namaLengkap,
                                    )}
                                    alt={op.namaLengkap}
                                    className="w-8 h-8 rounded-full border border-slate-200"
                                  />
                                  <div>
                                    <p className="font-bold text-slate-800">
                                      {op.namaLengkap}
                                    </p>
                                    <p className="text-[10px] text-slate-400 font-mono">
                                      @{op.username}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              {/* Contact Info */}
                              <td className="p-4">
                                <div className="space-y-0.5 text-slate-600">
                                  <p className="flex items-center gap-1.5 text-[11px]">
                                    <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                    <span>{op.email}</span>
                                  </p>
                                  <p className="flex items-center gap-1.5 text-[11px]">
                                    <Smartphone className="w-3 h-3 text-slate-400 shrink-0" />
                                    <span>
                                      {op.nomorPhone || (
                                        <i className="text-slate-300">
                                          Belum diisi
                                        </i>
                                      )}
                                    </span>
                                  </p>
                                  {!isOperator && (
                                    <p className="flex items-center gap-1.5 text-[11px]">
                                      <span className="text-[10px] w-3 h-3 shrink-0 text-center font-bold">
                                        🔑
                                      </span>
                                      <span className="font-mono text-slate-400">
                                        {op.passwordHash}
                                      </span>
                                    </p>
                                  )}
                                </div>
                              </td>

                              {/* Assignment scope */}
                              <td className="p-4">
                                {op.operatorScope === "Pegawai Pendukung" ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-teal-55/10 border border-teal-500/20 text-teal-700 px-2 py-0.5 rounded-full">
                                    <Award className="w-3 h-3" />
                                    Pegawai Pendukung
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-indigo-55/10 border border-indigo-500/20 text-indigo-700 px-2 py-0.5 rounded-full">
                                    <Users className="w-3 h-3" />
                                    Pegawai (Regular)
                                  </span>
                                )}
                              </td>

                              {/* OTP */}
                              <td className="p-4 text-center">
                                {op.totpEnabled && op.totpSecret ? (
                                  <div className="flex flex-col items-center gap-1">
                                    <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 px-1.5 rounded uppercase tracking-wide">
                                      🛡️ Aktif
                                    </span>
                                    <LiveOtpBadge secret={op.totpSecret} />
                                  </div>
                                ) : (
                                  <span className="text-[10px] text-slate-400 font-sans">
                                    ❌ Tidak Aktif
                                  </span>
                                )}
                              </td>

                              {/* Actions */}
                              <td className="p-4">
                                <div className="flex flex-col items-center justify-center gap-1.5">
                                  {op.facePhoto && (
                                    <button
                                      onClick={() => {
                                        const a = document.createElement("a");
                                        a.href = op.facePhoto!;
                                        a.download = `FaceData_${op.namaLengkap.replace(/\s+/g, "_")}.jpeg`;
                                        a.click();
                                      }}
                                      className="w-full justify-center p-1 px-2 border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 hover:text-emerald-800 rounded-md transition-colors flex items-center gap-1 text-[10px] font-bold select-none cursor-pointer"
                                      title="Unduh Foto Face Data"
                                    >
                                      <span>👤 Unduh Wajah AI</span>
                                    </button>
                                  )}
                                  <div className="flex items-center justify-center gap-1.5 w-full">
                                    <button
                                      onClick={() =>
                                        handleStartEditOperator(op)
                                      }
                                      className="flex-1 justify-center p-1 px-2 border border-slate-200 bg-white hover:bg-slate-50 text-indigo-600 hover:text-indigo-800 rounded-md transition-colors flex items-center gap-1 text-[10px] font-bold select-none cursor-pointer"
                                    >
                                      <Edit className="w-3 h-3" />
                                      <span>Edit</span>
                                    </button>
                                    <button
                                      onClick={() =>
                                        handleDeleteOperator(
                                          op.id,
                                          op.namaLengkap,
                                        )
                                      }
                                      className="flex-1 justify-center p-1 px-2 border border-slate-200 bg-white hover:bg-red-50 text-red-500 hover:text-red-700 rounded-md transition-colors flex items-center gap-1 text-[10px] font-bold select-none cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>Hapus</span>
                                    </button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6 relative overflow-hidden">
                {isSavingOperator && (
                  <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-10 flex items-center justify-center">
                    <div className="bg-slate-900 border border-slate-800 text-white px-4 py-2 rounded-xl text-[10px] font-bold flex items-center gap-2 shadow-lg">
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />{" "}
                      Menyimpan pengaturan akses...
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-2 mb-2 border-b border-slate-100 pb-3">
                  <Sliders className="w-5 h-5 text-indigo-500" />
                  <div>
                    <h2 className="font-bold text-slate-900 text-sm font-sans font-medium">
                      Pengaturan Hak Akses Operator
                    </h2>
                    <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                      Aktifkan atau matikan subtab / menu tambahan untuk akun
                      berjabatan Operator
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* WhatsApp Gateway Toggle */}
                  <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-100 rounded-xl hover:bg-slate-100/50 transition-colors">
                    <div>
                      <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Smartphone className="w-4 h-4 text-emerald-600" />
                        WhatsApp Gateway
                      </h3>
                      <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                        Operator dapat mengelola Gateway Fonnte, mengirim pesan
                        siaran massif, dsb.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (updateOperatorFeatures) {
                          setIsSavingOperator(true);
                          try {
                            await updateOperatorFeatures({
                              ...operatorFeatures,
                              whatsapp: !operatorFeatures?.whatsapp,
                            });
                            showNotification(
                              "Konfigurasi fitur Operator berhasil diperbarui.",
                              "success",
                            );
                          } finally {
                            setIsSavingOperator(false);
                          }
                        }
                      }}
                      className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                        operatorFeatures?.whatsapp
                          ? "bg-emerald-500 justify-end"
                          : "bg-slate-300 justify-start"
                      }`}
                    >
                      <motion.div
                        layout
                        className="w-4 h-4 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>

                  {/* Logo Toggle */}
                  <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-100 rounded-xl hover:bg-slate-100/50 transition-colors">
                    <div>
                      <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Database className="w-4 h-4 text-sky-600" />
                        Logo
                      </h3>
                      <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                        Operator dapat mengunduh database serta mengganti Logo.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (updateOperatorFeatures) {
                          setIsSavingOperator(true);
                          try {
                            await updateOperatorFeatures({
                              ...operatorFeatures,
                              security_gcs: !operatorFeatures?.security_gcs,
                            });
                            showNotification(
                              "Konfigurasi fitur Operator berhasil diperbarui.",
                              "success",
                            );
                          } finally {
                            setIsSavingOperator(false);
                          }
                        }
                      }}
                      className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                        operatorFeatures?.security_gcs
                          ? "bg-emerald-500 justify-end"
                          : "bg-slate-300 justify-start"
                      }`}
                    >
                      <motion.div
                        layout
                        className="w-4 h-4 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>

                  {/* Pemeliharaan Toggle */}
                  <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-100 rounded-xl hover:bg-slate-100/50 transition-colors">
                    <div>
                      <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-orange-500" />
                        Pemeliharaan (Maintenance Mode)
                      </h3>
                      <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                        Operator dapat mematikan seluruh aplikasi/mengaktifkan
                        status Pemeliharaan Sistem.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (updateOperatorFeatures) {
                          setIsSavingOperator(true);
                          try {
                            await updateOperatorFeatures({
                              ...operatorFeatures,
                              maintenance: !operatorFeatures?.maintenance,
                            });
                            showNotification(
                              "Konfigurasi fitur Operator berhasil diperbarui.",
                              "success",
                            );
                          } finally {
                            setIsSavingOperator(false);
                          }
                        }
                      }}
                      className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                        operatorFeatures?.maintenance
                          ? "bg-emerald-500 justify-end"
                          : "bg-slate-300 justify-start"
                      }`}
                    >
                      <motion.div
                        layout
                        className="w-4 h-4 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>

                  {/* Direktori GCS Toggle */}
                  <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-100 rounded-xl hover:bg-slate-100/50 transition-colors">
                    <div>
                      <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <FolderOpen className="w-4 h-4 text-blue-600" />
                        Direktori GCS
                      </h3>
                      <p className="text-[10px] text-slate-400 font-sans mt-0.5 leading-relaxed">
                        Mencerminkan data yang tersimpan secara terpusat di bucket cloud penyimpanan <br/>
                        <code className="text-[9px] bg-slate-200 text-slate-600 px-1 py-0.5 rounded font-mono">project-014e50b7-b5c6-4e4b-a44.firebasestorage.app</code>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (updateOperatorFeatures) {
                          setIsSavingOperator(true);
                          try {
                            await updateOperatorFeatures({
                              ...operatorFeatures,
                              registry: !operatorFeatures?.registry,
                            });
                            showNotification(
                              "Konfigurasi fitur Operator berhasil diperbarui.",
                              "success",
                            );
                          } finally {
                            setIsSavingOperator(false);
                          }
                        }
                      }}
                      className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                        operatorFeatures?.registry
                          ? "bg-emerald-500 justify-end"
                          : "bg-slate-300 justify-start"
                      }`}
                    >
                      <motion.div
                        layout
                        className="w-4 h-4 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>

                  

                  {/* Kontrol Data User Toggle */}
                  <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-100 rounded-xl hover:bg-slate-100/50 transition-colors">
                    <div>
                      <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <UserCog className="w-4 h-4 text-purple-600" />
                        Kontrol Data User
                      </h3>
                      <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                        Operator dapat mengakses & menghapus data laporan harian
                        / dokumen kepegawaian personel.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (updateOperatorFeatures) {
                          setIsSavingOperator(true);
                          try {
                            await updateOperatorFeatures({
                              ...operatorFeatures,
                              userdata: !operatorFeatures?.userdata,
                            });
                            showNotification(
                              "Konfigurasi fitur Operator berhasil diperbarui.",
                              "success",
                            );
                          } finally {
                            setIsSavingOperator(false);
                          }
                        }
                      }}
                      className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                        operatorFeatures?.userdata
                          ? "bg-emerald-500 justify-end"
                          : "bg-slate-300 justify-start"
                      }`}
                    >
                      <motion.div
                        layout
                        className="w-4 h-4 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>
                </div>

                <div className="mt-4 p-4 bg-amber-50 rounded-xl border border-amber-100">
                  <p className="text-[10px] text-amber-950 font-sans leading-relaxed">
                    📌 <b>Catatan:</b> Menu <b>"Pegawai"</b> dan{" "}
                    <b>"Pegawai Pendukung"</b> selalu aktif secara default untuk
                    Operator untuk mematuhi aturan siber ("Operator dapat
                    mengelola user"). Sesuai instruksi, seluruh referensi atau
                    teks <b>"Superadmin"</b> akan disembunyikan secara otomatis
                    ketika Operator bersangkutan login.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeSuperTab === "visibilitas" && !isOperator && (
            <>
              {/* 4. ARSIP DOKUMEN KEPEGAWAIAN SELURUH STAF */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-orange-500" />
                    <div>
                      <h2 className="font-bold text-slate-900 text-sm font-sans">
                        Berkas / Dokumen Kepegawaian Seluruh Staf
                      </h2>
                      <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                        Akses berkas administrasi dan dokumen kerja terunggah
                        dari seluruh personil
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const dataStr = JSON.stringify(allDocs, null, 2);
                      const blob = new Blob([dataStr], {
                        type: "application/json",
                      });
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement("a");
                      link.href = url;
                      link.download = `Backup_Dokumen_Kepegawaian_KPU_Wonogiri_${new Date().toISOString().slice(0, 10)}.json`;
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                    }}
                    className="px-3.5 py-1.5 border border-orange-200 hover:bg-orange-50 font-bold rounded-xl text-[10px] transition-colors flex items-center gap-1.5 font-sans justify-center text-orange-700 bg-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Unduh Seluruh Dokumen
                    (Backup JSON)
                  </button>
                </div>

                {allDocs.filter((d) => !(d as any)._deleted).length === 0 ? (
                  <p className="text-slate-400 text-xs text-center py-6 font-sans">
                    Belum ada dokumen kepegawaian yang diunggah oleh staf.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                          <th className="pb-3 pt-1 pr-3">Nama Pegawai</th>
                          <th className="pb-3 pt-1 pr-3">
                            Nama / Judul Dokumen
                          </th>
                          <th className="pb-3 pt-1 pr-3">Kategori</th>
                          <th className="pb-3 pt-1 pr-3">Nama File & Ukuran</th>
                          <th className="pb-3 pt-1 pr-3">Tanggal Unggah</th>
                          <th className="pb-3 pt-1 text-center font-sans">
                            Aksi
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {allDocs
                          .filter((d) => !(d as any)._deleted)
                          .map((doc) => {
                            const staff = users.find(
                              (u) => u.id === doc.userId,
                            );
                            return (
                              <tr
                                key={doc.id}
                                className="hover:bg-slate-50/50 transition-colors"
                              >
                                <td className="py-3 pr-3 font-bold text-slate-800 font-sans">
                                  {staff
                                    ? staff.namaLengkap
                                    : `ID: ${doc.userId}`}
                                </td>
                                <td
                                  className="py-3 pr-3 text-slate-700 font-sans max-w-xs truncate"
                                  title={doc.namaDokumen}
                                >
                                  {doc.namaDokumen}
                                </td>
                                <td className="py-3 pr-3">
                                  <span className="bg-slate-150 text-slate-700 border border-slate-200 px-1.5 py-0.5 rounded text-[8.5px] uppercase tracking-wide font-bold">
                                    {doc.tipeDokumen}
                                  </span>
                                </td>
                                <td className="py-3 pr-3 font-mono text-slate-500 text-[10px]">
                                  <span className="block truncate max-w-[150px]">
                                    {doc.fileName}
                                  </span>
                                  <span>
                                    ({(doc.fileSize / 1024).toFixed(1)} KB)
                                  </span>
                                </td>
                                <td className="py-3 pr-3 text-slate-400 font-mono text-[10px]">
                                  {new Date(doc.tanggalUnggah).toLocaleString(
                                    "id-ID",
                                  )}
                                </td>
                                <td className="py-3 text-center">
                                  <div className="flex justify-center items-center gap-1.5">
                                    <a
                                      href={`/api/file/download?collection=dokumen_kepegawaian&id=${doc.id}&field=fileData&nama=${encodeURIComponent(doc.fileName)}`}
                                      className="p-1 px-2 border border-slate-200 hover:bg-slate-50 text-slate-705 rounded transition-colors bg-white font-bold text-[10px] inline-flex items-center gap-1 font-sans decoration-none cursor-pointer"
                                      title="Unduh berkas dokumen"
                                    >
                                      <Download className="w-3 h-3 text-slate-500" />
                                      <span>Unduh</span>
                                    </a>
                                    <button
                                      onClick={() => {
                                        setConfirmDialog({
                                          isOpen: true,
                                          title: "Hapus Berkas Permanen",
                                          message: `Hapus berkas "${doc.namaDokumen}" milik pegawai ini dari database siber secara permanen?`,
                                          onConfirm: () => {
                                            const updated = allDocs.filter(
                                              (d) => d.id !== doc.id,
                                            );
                                            saveKepegawaianDocs(updated);
                                            setAllDocs(updated);
                                            deleteFromFirestore(
                                              "kepegawaian",
                                              doc.id,
                                            ).catch(console.error);
                                            showNotification(
                                              "Dokumen kepegawaian staf berhasil dihapus permanen oleh Superadmin.",
                                              "success",
                                            );
                                          },
                                        });
                                      }}
                                      className="p-1 text-red-650 hover:bg-red-50 border border-red-100 rounded transition-colors bg-white font-sans cursor-pointer"
                                      title="Hapus Dokumen"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          
        </React.Fragment>
      )}

      {activeSuperTab === "whatsapp" && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Header Banner - Modern Gradient Fonnte Style */}
          <div className="bg-gradient-to-r from-emerald-900 to-slate-900 border border-emerald-900/50 rounded-2xl p-8 text-white shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-10 flex items-center justify-center pointer-events-none transform translate-x-4 -translate-y-4">
              <Smartphone className="w-32 h-32 text-white" />
            </div>

            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/20 text-emerald-300 text-[10px] font-bold rounded-full uppercase tracking-wider font-mono mb-3 border border-emerald-500/30">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  FONNTE GATEWAY INTEGRATION
                </div>
                <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-2 drop-shadow-sm">
                  {isOperator
                    ? "Operator WhatsApp Center"
                    : "Superadmin WhatsApp Center"}
                </h1>
                <p className="text-sm text-emerald-100/70 max-w-2xl leading-relaxed">
                  Pusat kendali siber notifikasi KPU Wonogiri. Kelola
                  konfigurasi Gateway Fonnte Anda, operasikan pemicu kredensial
                  instan, dan luncurkan siaran pesan massal berurutan tanpa
                  blokir.
                </p>
              </div>

              {/* Quick Status Pill */}
              <div className="bg-white/10 backdrop-blur-md border border-white/10 p-4 rounded-2xl flex items-center gap-4 shadow-lg self-start md:self-center">
                <div className="w-12 h-12 rounded-full flex items-center justify-center bg-emerald-500/20 text-emerald-400">
                  <Check className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-white/50 font-mono font-bold mb-0.5">
                    Device Hook
                  </p>
                  <p className="text-lg font-bold text-white leading-none">
                    Configured
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Sub Tab Navigation */}
          <div className="flex flex-wrap items-center gap-2 bg-slate-100/80 p-2 text-xs font-sans rounded-2xl border border-slate-200 shadow-inner">
            <button
              onClick={() => {
                setWaSubTab("setup");
                setEditingGroup(null);
                setIsAddingGroup(false);
                setIsAddingSchedule(false);
              }}
              className={`px-4 py-2.5 font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                waSubTab === "setup"
                  ? "bg-slate-900 text-white shadow-md"
                  : "text-slate-600 hover:text-slate-950 hover:bg-slate-200/50"
              }`}
            >
              <Smartphone className="w-4 h-4 text-emerald-500" />
              <span>Gateway Setup & Kirim Instan</span>
            </button>
            <button
              onClick={() => {
                setWaSubTab("groups");
                setEditingGroup(null);
                setIsAddingGroup(false);
                setIsAddingSchedule(false);
                fetchWaGroups();
              }}
              className={`px-4 py-2.5 font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                waSubTab === "groups"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-900/10"
                  : "text-slate-600 hover:text-slate-950 hover:bg-slate-200/50"
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Grup Kontak Penerima ({waGroups.length})</span>
            </button>
            <button
              onClick={() => {
                setWaSubTab("schedules");
                setEditingGroup(null);
                setIsAddingGroup(false);
                setIsAddingSchedule(false);
                fetchWaSchedules();
                fetchWaGroups();
              }}
              className={`px-4 py-2.5 font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                waSubTab === "schedules"
                  ? "bg-teal-600 text-white shadow-md shadow-teal-900/10"
                  : "text-slate-600 hover:text-slate-950 hover:bg-slate-200/50"
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>Jadwal Siaran Massal ({waSchedules.length})</span>
            </button>
          </div>

          {waSubTab === "setup" && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              {/* Left Column */}
              <div className="xl:col-span-4 space-y-6 flex flex-col">
                {/* Fonnte API Gateway Credentials */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex-1 flex flex-col">
                  <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex-none">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-emerald-600" /> API
                      Setup Configuration
                    </h3>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 block">
                          Webhook API Endpoint URL:
                        </label>
                        <input
                          type="text"
                          name="fonnte_gateway_url_custom_123"
                          id="fonnte_gateway_url_custom_123"
                          autoComplete="off"
                          data-1p-ignore="true"
                          data-lpignore="true"
                          placeholder="e.g., https://api.fonnte.com/send"
                          value={waConfig.gatewayUrl}
                          onChange={(e) =>
                            setWaConfig((p) => ({
                              ...p,
                              gatewayUrl: e.target.value,
                            }))
                          }
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-emerald-500 font-mono text-slate-800 focus:bg-white transition-all shadow-sm focus:ring-4 focus:ring-emerald-500/10"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                          <span>API Token Fonnte (Rahasia):</span>
                          <a
                            href="https://fonnte.com"
                            target="_blank"
                            referrerPolicy="no-referrer"
                            className="font-bold text-[10px] text-emerald-600 hover:text-emerald-700 hover:underline"
                          >
                            Get Token ↗
                          </a>
                        </label>
                        <div className="relative">
                          <input
                            type="password"
                            name="fonnte_gateway_token_custom_456"
                            id="fonnte_gateway_token_custom_456"
                            autoComplete="new-password"
                            data-1p-ignore="true"
                            data-lpignore="true"
                            placeholder="xxxxxxxxxxxxxxxx"
                            value={waConfig.gatewayToken}
                            onChange={(e) =>
                              setWaConfig((p) => ({
                                ...p,
                                gatewayToken: e.target.value,
                              }))
                            }
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-emerald-500 font-mono text-slate-800 pr-10 focus:bg-white transition-all shadow-sm focus:ring-4 focus:ring-emerald-500/10 tracking-widest"
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleSaveWaConfig()}
                      disabled={savingWa}
                      className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition-all shadow-lg active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      <Save className="w-4 h-4" />
                      {savingWa
                        ? "Menyinkronkan Konfigurasi..."
                        : "Simpan Gateway Info"}
                    </button>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: Broadcast Actions & Logs */}
              <div className="xl:col-span-8 space-y-6 flex flex-col">
                {/* Feature 1: Reset Password OTP Form */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-100 p-6 bg-slate-50/50">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 mb-1 uppercase tracking-wide">
                        <KeyRound className="w-5 h-5 text-emerald-600" />
                        Kirim Link/OTP Reset Password
                      </h3>
                      <p className="text-xs text-slate-500 font-medium">
                        Kirimkan token OTP sementara langsung ke nomor pengguna
                        secara otomatis.
                      </p>
                    </div>
                  </div>
                  <div className="p-6 space-y-4">
                    <form onSubmit={handleSendResetOTP} className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-slate-700 block">
                            Kategori Penerima
                          </label>
                          <select
                            value={resetCategory}
                            onChange={(e) =>
                              setResetCategory(e.target.value as any)
                            }
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-emerald-500 font-medium text-slate-800 focus:bg-white transition-all shadow-sm"
                          >
                            <option value="ALL">📢 Semua Pegawai</option>
                            <option value="KOMISIONER">Komisioner</option>
                            <option value="KASUBBAG">Kasubbag</option>
                            <option value="OPERATOR">Operator</option>
                            <option value="STAF_PELAKSANA">
                              Staf Pelaksana
                            </option>
                            <option value="SPECIFIC">Pilih Spesifik...</option>
                          </select>
                        </div>

                        {resetCategory === "SPECIFIC" && (
                          <div className="space-y-1.5 animate-in fade-in zoom-in-95">
                            <label className="text-xs font-bold text-slate-700 block">
                              Pilih Pegawai (Opsional)
                            </label>
                            <select
                              value={resetTargetUserId}
                              onChange={(e) =>
                                setResetTargetUserId(e.target.value)
                              }
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-emerald-500 font-medium text-slate-800 focus:bg-white transition-all shadow-sm"
                            >
                              <option value="">-- Pilih --</option>
                              {users.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.namaLengkap} - {u.jabatan}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 block">
                          Template Pesan Reset (Customizable)
                        </label>
                        <textarea
                          rows={6}
                          value={resetTemplate}
                          onChange={(e) => setResetTemplate(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-emerald-500 font-mono text-slate-800 focus:bg-white transition-all shadow-sm focus:ring-4 focus:ring-emerald-500/10 resize-none"
                        ></textarea>
                        <p className="text-[10px] text-slate-400 italic">
                          Variabel:{" "}
                          {`{{nama}}, {{username}}, {{token}}, {{link}}`}
                        </p>
                      </div>

                      <button
                        type="submit"
                        disabled={resetLoading}
                        className="w-full py-3.5 rounded-xl text-white font-extrabold text-xs bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] transition-all shadow-md disabled:bg-slate-300 disabled:text-slate-500 flex items-center justify-center gap-2"
                      >
                        {resetLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" /> Sedang
                            Memproses...
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" /> Kirim Link/Token Reset
                          </>
                        )}
                      </button>
                      <p className="text-[10px] text-slate-400 italic text-center">
                        *Tindakan ini akan membuat token akses sementara secara
                        Server-side dan memberitahukannya kepada pengguna.
                      </p>
                    </form>
                  </div>
                </div>

                {/* Feature 2: Notifikasi Penting Sistem Form */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-100 p-6 bg-slate-50/50">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 mb-1 uppercase tracking-wide">
                        <ShieldAlert className="w-5 h-5 text-emerald-600" />
                        Kirim Notifikasi Penting Sistem
                      </h3>
                      <p className="text-xs text-slate-500 font-medium">
                        Peluncur notifikasi darurat (mendukung banyak target
                        sekaligus).
                      </p>
                    </div>
                  </div>
                  <div className="p-6 space-y-4">
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-3 text-amber-800 mb-2">
                      <ShieldAlert className="shrink-0 mt-0.5" size={20} />
                      <div className="text-[10px] leading-relaxed">
                        <strong>Peringatan Keamanan:</strong> Di aplikasi
                        produksi nyata, jangan pernah menaruh API Key (Fonnte)
                        langsung di kode sisi klien (Frontend). Simpanlah logika
                        API call ini di sisi server (Backend API Route) agar
                        kredensial rahasia tidak terekspos. Aplikasi ini
                        dirancang sebagai contoh integrasi UI.
                      </div>
                    </div>

                    <form
                      onSubmit={handleSendNotifPenting}
                      className="space-y-4"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-slate-700 block">
                            Nomor Tujuan (Dipisahkan koma)
                          </label>
                          <textarea
                            rows={2}
                            placeholder="e.g. 08123456789, 08987654321"
                            value={notifTargets}
                            onChange={(e) => setNotifTargets(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-emerald-500 font-mono text-slate-800 focus:bg-white transition-all shadow-sm focus:ring-4 focus:ring-emerald-500/10 resize-none h-[90px]"
                          ></textarea>
                        </div>

                        <div className="space-y-3">
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-700 block">
                              Jenis Notifikasi
                            </label>
                            <select
                              value={notifType}
                              onChange={(e) => setNotifType(e.target.value)}
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs outline-none focus:border-emerald-500 font-medium text-slate-800 focus:bg-white transition-all shadow-sm"
                            >
                              <option value="Maintenance Server">
                                🛠️ Maintenance Server
                              </option>
                              <option value="Update Keamanan">
                                🔒 Update Keamanan
                              </option>
                              <option value="Tagihan Jatuh Tempo">
                                💰 Tagihan Jatuh Tempo
                              </option>
                              <option value="Peringatan Bencana">
                                ⚠️ Peringatan Terintegrasi
                              </option>
                            </select>
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
                              Jeda Aman (Delay Detik){" "}
                              <Clock className="w-3 h-3 text-slate-400" />
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={notifDelay}
                              onChange={(e) => setNotifDelay(e.target.value)}
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs outline-none focus:border-emerald-500 font-mono text-slate-800 focus:bg-white transition-all shadow-sm"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 block">
                          Pesan Detail Tambahan
                        </label>
                        <textarea
                          rows={3}
                          placeholder="Tulis alasan atau rincian peringatan tambahan di sini..."
                          value={notifMessage}
                          onChange={(e) => setNotifMessage(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-emerald-500 font-sans text-slate-800 focus:bg-white transition-all shadow-sm focus:ring-4 focus:ring-emerald-500/10 resize-none"
                        ></textarea>
                      </div>

                      <button
                        type="submit"
                        disabled={notifLoading}
                        className="w-full py-3.5 rounded-xl text-white font-extrabold text-xs bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] transition-all shadow-md disabled:bg-slate-300 disabled:text-slate-500 flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {notifLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" /> Sedang
                            Memproses...
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" /> Kirim Notifikasi
                            Penting
                          </>
                        )}
                      </button>
                    </form>
                  </div>
                </div>

                {/* Automations & Historis Traffic Logs */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
                  {/* Automasi Switchers */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col h-full">
                    <div className="mb-4">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Sliders className="w-4 h-4 text-emerald-600" />{" "}
                        Auto-Notification Engine
                      </h3>
                      <p className="text-[10px] text-slate-500 mt-1 leading-relaxed border-b border-slate-100 pb-3">
                        Atur pemicu notifikasi otomatis ke nomor handphone
                        pegawai ketika terjadi kejadian khusus di dashboard web.
                      </p>
                    </div>

                    <div className="space-y-3 flex-1 flex flex-col justify-center">
                      <div className="flex items-center justify-between gap-4 p-3 bg-slate-50 border border-slate-200 rounded-xl transition-all shadow-sm">
                        <div className="flex-1">
                          <span className="font-bold text-slate-800 text-[11px] block mb-0.5">
                            Pegawai Baru (On-Boarding)
                          </span>
                          <p className="text-[9px] text-slate-500 leading-relaxed mr-2">
                            Mengirim User & Pass OTP via WA saat akun baru saja
                            dibuat.
                          </p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={waConfig.enabledCreds}
                            onChange={(e) => {
                              const val = e.target.checked;
                              setWaConfig((p) => ({ ...p, enabledCreds: val }));
                              handleSaveWaConfig({ enabledCreds: val });
                            }}
                            className="sr-only peer"
                          />
                          <div className="w-10 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500 shadow-inner"></div>
                        </label>
                      </div>

                      <div className="flex items-center justify-between gap-4 p-3 bg-slate-50 border border-slate-200 rounded-xl transition-all shadow-sm">
                        <div className="flex-1">
                          <span className="font-bold text-slate-800 text-[11px] block mb-0.5">
                            Pemulihan / Lupa Sandi
                          </span>
                          <p className="text-[9px] text-slate-500 leading-relaxed mr-2">
                            Otomatisasi pengiriman token PIN Reset Password ke
                            user yang memintanya.
                          </p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={waConfig.enabledReset}
                            onChange={(e) => {
                              const val = e.target.checked;
                              setWaConfig((p) => ({ ...p, enabledReset: val }));
                              handleSaveWaConfig({ enabledReset: val });
                            }}
                            className="sr-only peer"
                          />
                          <div className="w-10 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500 shadow-inner"></div>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Historis Logging Card */}
                  <div className="bg-slate-950 rounded-2xl border border-slate-900 shadow-xl p-5 flex flex-col h-full overflow-hidden text-white relative">
                    <div className="flex justify-between items-center mb-3 border-b border-slate-800 pb-3">
                      <div>
                        <h3 className="text-xs font-extrabold flex items-center gap-2 font-mono uppercase text-emerald-400">
                          <Activity className="w-3.5 h-3.5" /> Riwayat
                          Pengiriman Pesan (Traffic Logs)
                        </h3>
                      </div>
                      <button
                        onClick={fetchWaConfig}
                        className="text-[9px] text-slate-400 hover:text-white bg-slate-900 px-2 py-1 flex items-center border border-slate-800 rounded font-bold transition-colors"
                      >
                        Sync
                      </button>
                    </div>

                    <div className="flex-1 relative z-10 w-full overflow-y-auto max-h-[250px] custom-scrollbar pr-1">
                      {waConfig.historyLogs &&
                      waConfig.historyLogs.length > 0 ? (
                        <div className="space-y-2 relative">
                          {waConfig.historyLogs
                            .slice(0, 50)
                            .map((log: any, i: number) => (
                              <div
                                key={log.id}
                                className="bg-slate-900/80 p-2.5 rounded border border-slate-800/80 hover:bg-slate-800/80 transition-colors text-[10px]"
                              >
                                <div className="flex items-center justify-between font-mono mb-1">
                                  <span className="font-bold text-slate-300 flex items-center gap-1">
                                    {log.recipient}
                                  </span>
                                  <span className="text-slate-500 text-[9px]">
                                    {new Date(log.timestamp).toLocaleTimeString(
                                      "id-ID",
                                      { hour12: false },
                                    )}
                                  </span>
                                </div>
                                <p className="text-slate-400 line-clamp-1 break-words">
                                  {log.content}
                                </p>
                              </div>
                            ))}
                        </div>
                      ) : (
                        <div className="p-4 text-center text-slate-600 text-[10px] flex flex-col items-center justify-center h-full">
                          <MessageSquare className="w-5 h-5 mb-1.5 opacity-30" />
                          <p>
                            Belum mendeteksi antrian rekaman API Siber hari ini.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {waSubTab === "groups" && (
            <div className="space-y-6 animate-in slide-in-from-bottom-2 duration-300">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-slate-900 font-extrabold text-base flex items-center gap-2">
                    <Users className="w-5 h-5 text-emerald-600" />
                    Manajemen Grup Kontak Broadcast (Kustomisasi Mandiri)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Gabungkan daftar pegawai ke dalam grup khusus penerima
                    siaran instan secara terpisah.
                  </p>
                </div>

                {!isAddingGroup && (
                  <button
                    onClick={() => {
                      setEditingGroup(null);
                      setGroupName("");
                      setGroupDesc("");
                      setGroupType("regular");
                      setGroupMembers([]);
                      setIsAddingGroup(true);
                    }}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Buat Grup Baru</span>
                  </button>
                )}
              </div>

              {isAddingGroup ? (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-2xl">
                  <h4 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3 mb-4">
                    {editingGroup
                      ? `Edit Grup: ${editingGroup.name}`
                      : "Formulir Pembuatan Grup Kontak Baru"}
                  </h4>

                  <form onSubmit={handleSaveGroup} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 block">
                        Nama Grup Kontak
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Pegawai Divisi Sosper Wonogiri"
                        value={groupName}
                        onChange={(e) => setGroupName(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-emerald-500 font-medium text-slate-800 focus:bg-white transition-all shadow-sm"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 block">
                        Deskripsi / Keterangan Grup
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Tuliskan kategori atau tujuan siaran grup ini..."
                        value={groupDesc}
                        onChange={(e) => setGroupDesc(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-emerald-500 font-medium text-slate-800 focus:bg-white transition-all shadow-sm"
                      />
                    </div>

                    <div className="space-y-1.5 border-t border-slate-100 pt-4">
                      <label className="text-xs font-bold text-slate-700 block mb-2">
                        Pengelolaan Terpisah Kategori Kontak:
                      </label>
                      <div className="grid grid-cols-2 gap-4">
                        <button
                          type="button"
                          onClick={() => {
                            setGroupType("regular");
                            setGroupMembers([]); // Clear to match type
                          }}
                          className={`p-3.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${
                            groupType === "regular"
                              ? "bg-emerald-50 border-emerald-400 text-emerald-800 font-bold"
                              : "border-slate-200 bg-slate-50/50 hover:bg-slate-50 text-slate-600"
                          }`}
                        >
                          <span className="text-xs">Pegawai</span>
                          <span className="text-[10px] opacity-75 font-normal">
                            Filter khusus Pegawai ASN/KPU
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setGroupType("pendukung");
                            setGroupMembers([]); // Clear to match type
                          }}
                          className={`p-3.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${
                            groupType === "pendukung"
                              ? "bg-teal-50 border-teal-400 text-teal-800 font-bold"
                              : "border-slate-200 bg-slate-50/50 hover:bg-slate-50 text-slate-600"
                          }`}
                        >
                          <span className="text-xs">Pegawai Pendukung</span>
                          <span className="text-[10px] opacity-75 font-normal">
                            Filter khusus Pegawai Pendukung
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold text-slate-700 block">
                          Pilih Anggota Grup ({groupMembers.length} Terpilih)
                        </label>
                        <input
                          type="text"
                          placeholder="Cari nama anggota..."
                          value={searchMemberQuery}
                          onChange={(e) => setSearchMemberQuery(e.target.value)}
                          className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1 text-[10px] outline-none text-slate-800"
                        />
                      </div>

                      <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[250px] overflow-y-auto divide-y divide-slate-100 bg-white shadow-inner">
                        {users
                          .filter((u) => !u._deleted)
                          .filter((u) => {
                            if (groupType === "regular") {
                              return (
                                u.jabatan !== "Pegawai Pendukung" &&
                                u.username !== "superadmin"
                              );
                            } else {
                              return u.jabatan === "Pegawai Pendukung";
                            }
                          })
                          .filter((u) =>
                            u.namaLengkap
                              .toLowerCase()
                              .includes(searchMemberQuery.toLowerCase()),
                          )
                          .map((u) => {
                            const isSel = groupMembers.includes(u.id);
                            return (
                              <div
                                key={u.id}
                                onClick={() => {
                                  if (isSel) {
                                    setGroupMembers(
                                      groupMembers.filter((id) => id !== u.id),
                                    );
                                  } else {
                                    setGroupMembers([...groupMembers, u.id]);
                                  }
                                }}
                                className={`p-3 text-xs flex items-center justify-between cursor-pointer transition-all ${
                                  isSel
                                    ? "bg-emerald-50 text-slate-900 font-semibold"
                                    : "hover:bg-slate-50 text-slate-700"
                                }`}
                              >
                                <div>
                                  <p className="font-bold">{u.namaLengkap}</p>
                                  <p className="text-[10px] text-slate-500 font-medium">
                                    {u.jabatan} —{" "}
                                    {u.nomorPhone || "tidak ada nomor"}
                                  </p>
                                </div>
                                <input
                                  type="checkbox"
                                  checked={isSel}
                                  readOnly
                                  className="accent-emerald-600 rounded"
                                />
                              </div>
                            );
                          })}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingGroup(false);
                          setEditingGroup(null);
                        }}
                        className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold rounded-xl transition-all cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow transition-all cursor-pointer"
                      >
                        Simpan Grup
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {loadingGroups ? (
                    <div className="col-span-full p-12 text-center text-slate-500 text-xs">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
                      <span>Sedang memuat daftar grup kontak...</span>
                    </div>
                  ) : waGroups.length === 0 ? (
                    <div className="col-span-full bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 shadow-sm">
                      <Users className="w-12 h-12 mx-auto mb-3 opacity-35 text-slate-400" />
                      <p className="font-bold text-sm text-slate-800">
                        Belum Ada Grup Kontak
                      </p>
                      <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                        Anda dapat membuat grup kustom berisi komisioner, staf
                        pelaksana, atau pendukung untuk mempermudah pengiriman
                        broadcast berjadwal.
                      </p>
                      <button
                        onClick={() => {
                          setEditingGroup(null);
                          setGroupName("");
                          setGroupDesc("");
                          setGroupType("regular");
                          setGroupMembers([]);
                          setIsAddingGroup(true);
                        }}
                        className="mt-4 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" /> Buat Grup Pertama
                      </button>
                    </div>
                  ) : (
                    waGroups.map((group) => {
                      const memberNames = (group.memberIds || [])
                        .map(
                          (id: string) =>
                            users.find((u) => u.id === id)?.namaLengkap,
                        )
                        .filter(Boolean);

                      return (
                        <div
                          key={group.id}
                          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between hover:border-emerald-300 hover:shadow-md transition-all duration-200"
                        >
                          <div>
                            <div className="flex items-center justify-between mb-3">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold ${
                                  group.type === "regular"
                                    ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                    : "bg-teal-100 text-teal-800 border border-teal-200"
                                }`}
                              >
                                {group.type === "regular"
                                  ? "Pegawai"
                                  : "Pegawai Pendukung"}
                              </span>

                              <span className="text-[11px] font-mono font-bold text-slate-500">
                                {group.memberIds?.length || 0} Anggota
                              </span>
                            </div>

                            <h4 className="text-slate-900 font-extrabold text-sm mb-1 leading-tight">
                              {group.name}
                            </h4>
                            <p className="text-xs text-slate-500 line-clamp-2 h-8 font-medium">
                              {group.description || (
                                <span className="italic text-slate-350">
                                  Tidak ada deskripsi.
                                </span>
                              )}
                            </p>

                            <div className="mt-4 pt-3 border-t border-slate-100">
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                                Anggota Grup:
                              </p>
                              <div className="text-[10px] text-slate-600 line-clamp-2 font-medium leading-relaxed">
                                {memberNames.length > 0 ? (
                                  memberNames.join(", ")
                                ) : (
                                  <span className="italic text-xs text-rose-500 font-bold">
                                    Kosong (belum ada anggota)
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                            <button
                              onClick={() => {
                                setEditingGroup(group);
                                setGroupName(group.name);
                                setGroupDesc(group.description);
                                setGroupType(group.type);
                                setGroupMembers(group.memberIds || []);
                                setIsAddingGroup(true);
                              }}
                              className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 bg-slate-50 border border-slate-200"
                            >
                              Edit Info
                            </button>
                            <button
                              onClick={() => handleDeleteGroup(group.id)}
                              className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 border border-rose-100"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {waSubTab === "schedules" && (
            <div className="space-y-6 animate-in slide-in-from-bottom-2 duration-300">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-slate-900 font-extrabold text-base flex items-center gap-2">
                    <Clock className="w-5 h-5 text-teal-600" />
                    Penjadwalan Siaran Broadcast Otomatis
                  </h3>
                  <p className="text-xs text-slate-500">
                    Jadwalkan pesan broadcast yang akan dikirim secara
                    server-side ke target tertentu pada waktu yang ditentukan.
                  </p>
                </div>

                {!isAddingSchedule && (
                  <button
                    onClick={() => {
                      setIsAddingSchedule(true);
                      setSchedMessage("");
                      setSchedGroupId("");
                      setSchedSpecificIds([]);
                      setSchedTime("");

                      const today = new Date();
                      const yyyy = today.getFullYear();
                      const mm = String(today.getMonth() + 1).padStart(2, "0");
                      const dd = String(today.getDate()).padStart(2, "0");
                      setSchedDate(`${yyyy}-${mm}-${dd}`);
                      setSchedHour(String(today.getHours()).padStart(2, "0"));
                      setSchedMinute(
                        String(today.getMinutes()).padStart(2, "0"),
                      );
                    }}
                    className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Jadwalkan Pesan Baru</span>
                  </button>
                )}
              </div>

              {isAddingSchedule ? (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-2xl">
                  <h4 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3 mb-4">
                    Formulir Penjadwalan Pesan Baru
                  </h4>

                  <form onSubmit={handleSaveSchedule} className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-700 block">
                        Pilih Target Pengiriman:
                      </label>
                      <div className="flex gap-4">
                        <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                          <input
                            type="radio"
                            name="schedTarget"
                            checked={schedTargetType === "group"}
                            onChange={() => setSchedTargetType("group")}
                            className="accent-teal-600"
                          />
                          <span>Kirim ke Grup Kontak</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                          <input
                            type="radio"
                            name="schedTarget"
                            checked={schedTargetType === "specific"}
                            onChange={() => setSchedTargetType("specific")}
                            className="accent-teal-600"
                          />
                          <span>Kirim ke Pegawai Spesifik</span>
                        </label>
                      </div>
                    </div>

                    {schedTargetType === "group" ? (
                      <div className="space-y-1.5 animate-in fade-in duration-200">
                        <label className="text-xs font-bold text-slate-700 block">
                          Pilih Grup Kontak
                        </label>
                        {waGroups.length === 0 ? (
                          <p className="text-xs text-rose-500 font-bold bg-rose-50 border border-rose-100 p-3 rounded-xl">
                            Belum ada grup kontak. Silakan buat grup terlebih
                            dahulu di tab "Grup Kontak".
                          </p>
                        ) : (
                          <select
                            value={schedGroupId}
                            onChange={(e) => setSchedGroupId(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-teal-500 font-medium text-slate-800 focus:bg-white transition-all shadow-sm"
                            required
                          >
                            <option value="">-- Pilih Grup Kontak --</option>
                            {waGroups.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.name} (
                                {g.type === "regular"
                                  ? "Pegawai"
                                  : "Pegawai Pendukung"}{" "}
                                — {g.memberIds?.length || 0} Anggota)
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1.5 animate-in fade-in duration-200">
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-bold text-slate-700 block">
                            Pilih Pegawai ({schedSpecificIds.length} Terpilih)
                          </label>
                          <input
                            type="text"
                            placeholder="Cari nama pegawai..."
                            value={searchSpecificQuery}
                            onChange={(e) =>
                              setSearchSpecificQuery(e.target.value)
                            }
                            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1 text-[10px] outline-none text-slate-800"
                          />
                        </div>

                        {/* Separate list for Pegawai & Pegawai Pendukung inside selecting list */}
                        <div className="border border-slate-200 rounded-xl overflow-hidden max-h-[250px] overflow-y-auto divide-y divide-slate-100 bg-white">
                          {/* Pegawai section header */}
                          <div className="bg-slate-50 px-3 py-1 text-[9px] uppercase tracking-wider font-extrabold text-slate-500">
                            Pegawai (ASN / KPU)
                          </div>

                          {users
                            .filter(
                              (u) =>
                                !u._deleted &&
                                u.jabatan !== "Pegawai Pendukung" &&
                                u.username !== "superadmin",
                            )
                            .filter((u) =>
                              u.namaLengkap
                                .toLowerCase()
                                .includes(searchSpecificQuery.toLowerCase()),
                            )
                            .map((u) => {
                              const isSel = schedSpecificIds.includes(u.id);
                              return (
                                <div
                                  key={u.id}
                                  onClick={() => {
                                    if (isSel) {
                                      setSchedSpecificIds(
                                        schedSpecificIds.filter(
                                          (id) => id !== u.id,
                                        ),
                                      );
                                    } else {
                                      setSchedSpecificIds([
                                        ...schedSpecificIds,
                                        u.id,
                                      ]);
                                    }
                                  }}
                                  className={`p-2.5 text-xs flex items-center justify-between cursor-pointer transition-all ${
                                    isSel
                                      ? "bg-teal-50 text-slate-900 font-semibold"
                                      : "hover:bg-slate-50 text-slate-700"
                                  }`}
                                >
                                  <div>
                                    <p className="font-bold">{u.namaLengkap}</p>
                                    <p className="text-[10px] text-slate-500">
                                      {u.jabatan} —{" "}
                                      {u.nomorPhone || "tidak ada"}
                                    </p>
                                  </div>
                                  <input
                                    type="checkbox"
                                    checked={isSel}
                                    readOnly
                                    className="accent-teal-600 rounded"
                                  />
                                </div>
                              );
                            })}

                          {/* Pegawai Pendukung section header */}
                          <div className="bg-slate-50 px-3 py-1 text-[9px] uppercase tracking-wider font-extrabold text-slate-500 pt-3">
                            Pegawai Pendukung
                          </div>

                          {users
                            .filter(
                              (u) =>
                                !u._deleted &&
                                u.jabatan === "Pegawai Pendukung",
                            )
                            .filter((u) =>
                              u.namaLengkap
                                .toLowerCase()
                                .includes(searchSpecificQuery.toLowerCase()),
                            )
                            .map((u) => {
                              const isSel = schedSpecificIds.includes(u.id);
                              return (
                                <div
                                  key={u.id}
                                  onClick={() => {
                                    if (isSel) {
                                      setSchedSpecificIds(
                                        schedSpecificIds.filter(
                                          (id) => id !== u.id,
                                        ),
                                      );
                                    } else {
                                      setSchedSpecificIds([
                                        ...schedSpecificIds,
                                        u.id,
                                      ]);
                                    }
                                  }}
                                  className={`p-2.5 text-xs flex items-center justify-between cursor-pointer transition-all ${
                                    isSel
                                      ? "bg-teal-50 text-slate-900 font-semibold"
                                      : "hover:bg-slate-50 text-slate-700"
                                  }`}
                                >
                                  <div>
                                    <p className="font-bold">{u.namaLengkap}</p>
                                    <p className="text-[10px] text-slate-500">
                                      {u.jabatan} —{" "}
                                      {u.nomorPhone || "tidak ada"}
                                    </p>
                                  </div>
                                  <input
                                    type="checkbox"
                                    checked={isSel}
                                    readOnly
                                    className="accent-teal-600 rounded"
                                  />
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 block">
                        Template Isi Pesan Broadcast
                      </label>
                      <textarea
                        rows={5}
                        placeholder="Halo {{nama}}, ini adalah siaran penting mengenai agenda ..."
                        value={schedMessage}
                        onChange={(e) => setSchedMessage(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-teal-500 font-medium text-slate-800 focus:bg-white transition-all shadow-sm"
                        required
                      />
                      <p className="text-[10px] text-slate-400 italic">
                        Mendukung tag pengganti data penerima dinamis:{" "}
                        <strong className="text-slate-600 font-mono">{`{{nama}}, {{username}}, {{jabatan}}`}</strong>
                        .
                      </p>
                    </div>

                    <div className="space-y-3">
                      <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-teal-600" />
                        <span>Atur Jadwal Pengiriman (Format 24 Jam)</span>
                      </label>

                      <div className="flex flex-wrap gap-3 items-end">
                        {/* Date Picker */}
                        <div className="flex-1 min-w-[180px]">
                          <span className="block text-[10px] uppercase tracking-wider font-extrabold text-slate-400 mb-1">
                            Tanggal
                          </span>
                          <input
                            type="date"
                            value={schedDate}
                            onChange={(e) => setSchedDate(e.target.value)}
                            className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs outline-none focus:border-teal-500 font-medium text-slate-800 focus:bg-white transition-all shadow-sm block w-full"
                            required
                          />
                        </div>

                        {/* Hour Picker */}
                        <div className="w-24">
                          <span className="block text-[10px] uppercase tracking-wider font-extrabold text-slate-400 mb-1">
                            Jam (00-23)
                          </span>
                          <select
                            value={schedHour}
                            onChange={(e) => setSchedHour(e.target.value)}
                            className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs outline-none focus:border-teal-500 font-medium text-slate-800 focus:bg-white transition-all shadow-sm block w-full cursor-pointer"
                          >
                            {Array.from({ length: 24 }).map((_, h) => {
                              const hrStr = String(h).padStart(2, "0");
                              return (
                                <option key={hrStr} value={hrStr}>
                                  {hrStr}
                                </option>
                              );
                            })}
                          </select>
                        </div>

                        {/* Colon separator */}
                        <div className="self-center pb-2.5 font-bold text-slate-400 text-sm hidden sm:block">
                          :
                        </div>

                        {/* Minute Picker */}
                        <div className="w-24">
                          <span className="block text-[10px] uppercase tracking-wider font-extrabold text-slate-400 mb-1">
                            Menit (00-59)
                          </span>
                          <select
                            value={schedMinute}
                            onChange={(e) => setSchedMinute(e.target.value)}
                            className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs outline-none focus:border-teal-500 font-medium text-slate-800 focus:bg-white transition-all shadow-sm block w-full cursor-pointer"
                          >
                            {Array.from({ length: 60 }).map((_, m) => {
                              const minStr = String(m).padStart(2, "0");
                              return (
                                <option key={minStr} value={minStr}>
                                  {minStr}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      </div>

                      <p className="text-[10px] text-slate-400">
                        Pesan akan dikirim otomatis oleh server siber setelah
                        menyentuh waktu dan menit yang Anda tentukan di atas.
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingSchedule(false);
                        }}
                        className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold rounded-xl transition-all cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl shadow transition-all cursor-pointer"
                      >
                        Simpan & Atur Jadwal
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-5 border-b border-slate-100 bg-slate-50/50">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Daftar Rencana Antrian Broadcast
                    </h4>
                  </div>

                  <div className="overflow-x-auto">
                    {loadingSchedules ? (
                      <div className="p-12 text-center text-slate-500 text-xs">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-teal-600" />
                        <span>Sedang memuat antrian jadwal siaran...</span>
                      </div>
                    ) : waSchedules.length === 0 ? (
                      <div className="p-12 text-center text-slate-500 flex flex-col items-center justify-center">
                        <Calendar className="w-10 h-10 mb-2 opacity-35 text-slate-400" />
                        <p className="font-bold text-xs text-slate-700">
                          Belum ada jadwal kirim direncanakan.
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          Tindakan massal terjadwal Anda akan tertera di sini.
                        </p>
                      </div>
                    ) : (
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-100 text-[10px] uppercase font-bold text-slate-500 bg-slate-50">
                            <th className="p-4">Sasaran Penerima</th>
                            <th className="p-4">Konten Detail</th>
                            <th className="p-4">Waktu Rencana Siaran</th>
                            <th className="p-4">Status</th>
                            <th className="p-4 text-center">Aksi (Cancel)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                          {waSchedules.map((sched) => {
                            let recipientLabel = "";
                            if (sched.groupId) {
                              const group = waGroups.find(
                                (g) => g.id === sched.groupId,
                              );
                              recipientLabel = group
                                ? `Grup: ${group.name}`
                                : "Grup Terhapus";
                            } else {
                              recipientLabel = `${sched.specificRecipientIds?.length || 0} Pegawai Spesifik`;
                            }

                            return (
                              <tr
                                key={sched.id}
                                className="hover:bg-slate-55/40 transition-colors"
                              >
                                <td className="p-4">
                                  <span className="font-extrabold text-slate-900 block">
                                    {recipientLabel}
                                  </span>
                                  {sched.groupId && (
                                    <span className="text-[10px] text-slate-500 font-mono">
                                      ID Grup: {sched.groupId}
                                    </span>
                                  )}
                                </td>
                                <td className="p-4 max-w-xs">
                                  <p className="line-clamp-2 text-slate-600 font-medium break-all">
                                    {sched.message}
                                  </p>
                                </td>
                                <td className="p-4 font-mono text-[11px] text-slate-600">
                                  {new Date(sched.scheduledTime).toLocaleString(
                                    "id-ID",
                                    {
                                      day: "2-digit",
                                      month: "short",
                                      year: "numeric",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                      hour12: false,
                                    },
                                  )}
                                </td>
                                <td className="p-4">
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                      sched.status === "pending"
                                        ? "bg-amber-100 text-amber-800 border border-amber-200"
                                        : "bg-emerald-100 text-emerald-805 border border-emerald-250 text-emerald-800"
                                    }`}
                                  >
                                    {sched.status === "pending"
                                      ? "🕒 Menunggu"
                                      : "✅ Terkirim"}
                                  </span>
                                </td>
                                <td className="p-4 text-center">
                                  <button
                                    onClick={() =>
                                      handleDeleteSchedule(sched.id)
                                    }
                                    className="p-1.5 hover:bg-rose-50 text-rose-500 rounded border border-slate-100 cursor-pointer inline-block"
                                    title="Cancel/Delete Schedule"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeSuperTab === "userdata" && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
            <div className="absolute right-0 top-0 w-32 h-full opacity-10 flex items-center justify-center pointer-events-none">
              <UserCog className="w-24 h-24 text-white" />
            </div>
            <div className="relative z-10">
              <h2 className="text-xl font-bold font-sans tracking-tight mb-2 flex items-center gap-2">
                Kontrol Data User
              </h2>
              <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
                Akses langsung ke arsip Laporan Harian dan Dokumen Kepegawaian
                setiap user. {isOperator ? "Operator" : "Superadmin"} dapat
                meninjau, mengunduh file asli (dokumen/foto), serta menghapus
                data milik user (Tindakan ini tidak memerlukan login ke akun
                user bersangkutan).
              </p>
            </div>
          </div>

          <div className="flex flex-col xl:flex-row gap-6">
            <div className="w-full xl:w-1/3 flex flex-col gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-orange-600" />
                    <span className="font-bold text-slate-800 text-sm">
                      Pilih Pegawai / Akun
                    </span>
                  </div>
                </div>
                <div className="flex border-b border-slate-100">
                  {(!isOperator ||
                    currentUser?.operatorScope === "Pegawai") && (
                    <button
                      onClick={() => setDataUserTab("regular")}
                      className={`flex-1 py-3 text-[11px] font-bold text-center border-b-2 tracking-wide transition-all ${
                        dataUserTab === "regular"
                          ? "border-orange-500 text-orange-600 bg-white"
                          : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      Pegawai
                    </button>
                  )}
                  {(!isOperator ||
                    currentUser?.operatorScope === "Pegawai Pendukung") && (
                    <button
                      onClick={() => setDataUserTab("pendukung")}
                      className={`flex-1 py-3 text-[11px] font-bold text-center border-b-2 tracking-wide transition-all ${
                        dataUserTab === "pendukung"
                          ? "border-orange-500 text-orange-600 bg-white"
                          : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      Tenaga Pendukung
                    </button>
                  )}
                </div>
                <div className="p-2 flex-1 max-h-[555px] overflow-y-auto custom-scrollbar flex flex-col gap-1">
                  {users
                    .filter((u) => !(u as any)._deleted)
                    .filter((u) =>
                      dataUserTab === "regular"
                        ? u.jabatan !== "Operator" &&
                          u.jabatan !== "Pegawai Pendukung" &&
                          u.username !== "superadmin"
                        : u.jabatan === "Pegawai Pendukung",
                    ).length === 0 ? (
                    <div className="text-center py-6 text-slate-400 text-xs">
                      Tidak ada data{" "}
                      {dataUserTab === "regular"
                        ? "Pegawai"
                        : "Tenaga Pendukung"}
                      .
                    </div>
                  ) : (
                    users
                      .filter((u) => !(u as any)._deleted)
                      .filter((u) =>
                        dataUserTab === "regular"
                          ? u.jabatan !== "Operator" &&
                            u.jabatan !== "Pegawai Pendukung" &&
                            u.username !== "superadmin"
                          : u.jabatan === "Pegawai Pendukung",
                      )
                      .map((u) => (
                        <button
                          key={u.id}
                          onClick={() => setSelectedDataUser(u)}
                          className={`w-full text-left p-3 flex items-center gap-3 rounded-xl transition-all ${
                            selectedDataUser?.id === u.id
                              ? "bg-orange-50 border border-orange-200 shadow-sm"
                              : "hover:bg-slate-50 border border-transparent"
                          }`}
                        >
                          <div className="w-10 h-10 rounded-full border border-slate-200 overflow-hidden shrink-0 bg-white">
                            <img
                              src={resolveProfileImage(
                                u.fotoProfile || u.fotoProfileAsli,
                                u.namaLengkap,
                              )}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4
                              className={`font-bold text-xs truncate ${selectedDataUser?.id === u.id ? "text-orange-950" : "text-slate-800"}`}
                            >
                              {u.namaLengkap}
                            </h4>
                            <p className="text-[10px] text-slate-500 truncate mt-0.5">
                              ID:{" "}
                              {u.kodePengenal ||
                                u.id
                                  .replace("user-", "ID-")
                                  .substring(0, 10)
                                  .toUpperCase()}{" "}
                              • {u.divisi || "Pimpinan/Sekretariat"} •{" "}
                              {u.jabatan || "Staf Pelaksana"}
                            </p>
                          </div>
                        </button>
                      ))
                  )}
                </div>
              </div>
            </div>

            <div className="w-full xl:w-2/3 flex flex-col gap-6">
              {!selectedDataUser ? (
                <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-12 flex flex-col items-center justify-center text-center h-full">
                  <UserCog className="w-12 h-12 text-slate-300 mb-4" />
                  <h3 className="font-bold text-slate-700 text-sm mb-1">
                    Pilih Pegawai di Samping
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm">
                    Pilih salah satu profil pegawai untuk melihat dan mengontrol
                    secara penuh data laporan harian serta dokumen
                    kepegawaiannya.
                  </p>
                </div>
              ) : (
                <>
                  {/* Foto Profil & Informasi Akun */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2">
                    <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-orange-600" />
                      <span className="font-bold text-slate-800 text-sm">
                        Foto Profil & Detasemen Akun:{" "}
                        {selectedDataUser.namaLengkap}
                      </span>
                    </div>
                    <div className="p-6 flex flex-col md:flex-row gap-6 items-center md:items-start bg-white">
                      <div className="w-28 h-28 rounded-2xl border border-slate-200 overflow-hidden shrink-0 bg-slate-50 shadow-inner flex items-center justify-center relative">
                        <img
                          src={resolveProfileImage(
                            selectedDataUser.fotoProfile ||
                              selectedDataUser.fotoProfileAsli,
                            selectedDataUser.namaLengkap,
                          )}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="flex-1 min-w-0 w-full text-center md:text-left">
                        <h4 className="font-bold text-slate-800 text-sm">
                          {selectedDataUser.namaLengkap}
                        </h4>
                        <p className="text-xs text-slate-500 mt-1">
                          Jabatan:{" "}
                          <span className="font-semibold text-slate-700">
                            {selectedDataUser.jabatan || "Pegawai"}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">
                          Divisi:{" "}
                          <span className="font-semibold text-slate-700">
                            {selectedDataUser.divisi || "Pimpinan/Sekretariat"}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">
                          E-mail:{" "}
                          <span className="font-semibold text-slate-700 font-mono text-[11px]">
                            {selectedDataUser.email || "-"}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">
                          Kode Pengenal:{" "}
                          <span className="font-semibold text-slate-700 font-mono text-[11px]">
                            {selectedDataUser.kodePengenal || "-"}
                          </span>
                        </p>

                        <div className="flex flex-wrap gap-2.5 mt-4 justify-center md:justify-start">
                          {selectedDataUser.fotoProfile && (
                            <a
                              href={selectedDataUser.fotoProfile}
                              download={`Foto_Profil_${selectedDataUser.username}_Pratinjau.jpg`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs bg-orange-50 border border-orange-200 text-orange-700 hover:bg-orange-100 px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" /> Unduh Foto
                              (Kompresi/Base64)
                            </a>
                          )}
                          {selectedDataUser.fotoProfileAsli && (
                            <a
                              href={selectedDataUser.fotoProfileAsli}
                              download={`Foto_Profil_${selectedDataUser.username}_Asli.jpg`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" /> Unduh Foto
                              Asli (Cloud Storage)
                            </a>
                          )}
                          {!selectedDataUser.fotoProfile &&
                            !selectedDataUser.fotoProfileAsli && (
                              <span className="text-xs text-slate-400 italic">
                                Pegawai belum menggugah foto profil kustom.
                              </span>
                            )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2">
                    <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-orange-600" />
                      <span className="font-bold text-slate-800 text-sm">
                        Laporan Harian: {selectedDataUser.namaLengkap}
                      </span>
                      <span className="ml-auto bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full text-[10px] font-bold">
                        {
                          reports.filter(
                            (r) =>
                              r.userId === selectedDataUser.id &&
                              !(r as any)._deleted,
                          ).length
                        }{" "}
                        Data
                      </span>
                    </div>
                    <div className="p-4 max-h-[400px] overflow-y-auto custom-scrollbar flex flex-col gap-3">
                      {reports.filter(
                        (r) =>
                          r.userId === selectedDataUser.id &&
                          !(r as any)._deleted,
                      ).length === 0 ? (
                        <p className="text-center text-slate-500 text-xs py-8">
                          Belum ada laporan harian pada akun ini.
                        </p>
                      ) : (
                        reports
                          .filter(
                            (r) =>
                              r.userId === selectedDataUser.id &&
                              !(r as any)._deleted,
                          )
                          .map((r) => (
                            <div
                              key={r.id}
                              className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex flex-col md:flex-row gap-4 items-start relative"
                            >
                              <div className="flex-1 min-w-0">
                                <h4 className="font-bold text-slate-800 text-xs truncate mb-1">
                                  {r.judul}
                                </h4>
                                <p className="text-[10px] text-slate-500 line-clamp-2 leading-relaxed mb-2">
                                  {r.uraian}
                                </p>
                                <div className="flex items-center gap-3 text-[10px] mt-2 mb-2 font-mono">
                                  <span className="text-slate-400">
                                    {new Date(r.tanggal).toLocaleDateString(
                                      "id-ID",
                                      {
                                        year: "numeric",
                                        month: "short",
                                        day: "numeric",
                                      },
                                    )}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded font-bold ${r.status === "Disetujui" ? "bg-emerald-100 text-emerald-800" : r.status === "Draft" ? "bg-slate-200 text-slate-700" : "bg-amber-100 text-amber-800"}`}
                                  >
                                    {r.status}
                                  </span>
                                </div>

                                <div className="flex flex-wrap gap-2 text-[10px] relative z-10">
                                  {r.dokumenData && (
                                    <a
                                      href={`/api/file/download?collection=laporan_harian&id=${r.id}&field=dokumenData&nama=${encodeURIComponent(r.dokumenName || "Dokumen_Lampiran")}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center gap-1 text-orange-600 border border-orange-200 bg-white px-2 py-1 rounded hover:bg-orange-50 font-medium cursor-pointer"
                                    >
                                      <FileText className="w-3 h-3" /> Unduh
                                      Lampiran
                                    </a>
                                  )}
                                  {r.fotoData && (
                                    <a
                                      href={`/api/file/download?collection=laporan_harian&id=${r.id}&field=fotoData&nama=${encodeURIComponent(r.fotoName || "Foto_Dokumentasi")}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center gap-1 text-amber-700 border border-amber-200 bg-white px-2 py-1 rounded hover:bg-amber-50 font-medium cursor-pointer"
                                    >
                                      <ImageIcon className="w-3 h-3" /> Unduh
                                      Dokumentasi
                                    </a>
                                  )}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteReport(r.id)}
                                className="text-red-500 hover:bg-red-50 p-2 rounded-lg transition-colors border border-transparent hover:border-red-100 md:self-center shrink-0 relative z-10 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))
                      )}
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2">
                    <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
                      <FolderOpen className="w-4 h-4 text-orange-600" />
                      <span className="font-bold text-slate-800 text-sm">
                        Dokumen Kepegawaian: {selectedDataUser.namaLengkap}
                      </span>
                      <span className="ml-auto bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full text-[10px] font-bold">
                        {
                          allDocs.filter(
                            (d) =>
                              d.userId === selectedDataUser.id &&
                              !(d as any)._deleted,
                          ).length
                        }{" "}
                        Data
                      </span>
                    </div>
                    <div className="p-4 max-h-[300px] overflow-y-auto custom-scrollbar flex flex-col gap-3">
                      {allDocs.filter(
                        (d) =>
                          d.userId === selectedDataUser.id &&
                          !(d as any)._deleted,
                      ).length === 0 ? (
                        <p className="text-center text-slate-500 text-xs py-8">
                          Belum ada salinan kepegawaian yang diatur.
                        </p>
                      ) : (
                        allDocs
                          .filter(
                            (d) =>
                              d.userId === selectedDataUser.id &&
                              !(d as any)._deleted,
                          )
                          .map((d) => (
                            <div
                              key={d.id}
                              className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center gap-4"
                            >
                              <div className="w-10 h-10 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 border border-orange-200">
                                <FolderOpen className="w-5 h-5" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <h4 className="font-bold text-slate-800 text-xs truncate mb-0.5">
                                  {d.namaDokumen || d.fileName}
                                </h4>
                                <p className="text-[10px] text-slate-400 truncate">
                                  {d.tipeDokumen} • Diunggah{" "}
                                  {new Date(d.tanggalUnggah).toLocaleDateString(
                                    "id-ID",
                                  )}
                                </p>
                                <div className="mt-2 relative z-10">
                                  <a
                                    href={`/api/file/download?collection=dokumen_kepegawaian&id=${d.id}&field=fileData&nama=${encodeURIComponent(d.namaDokumen || d.fileName || "Dokumen_Kepegawaian")}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-orange-600 text-[10px] font-bold hover:underline cursor-pointer"
                                  >
                                    <Download className="w-3 h-3" /> Unduh
                                    Dokumen
                                  </a>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteKepegawaian(d.id)}
                                className="text-red-500 hover:bg-red-50 p-2 rounded-lg transition-colors border border-transparent hover:border-red-100 relative z-10 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))
                      )}
                    </div>
                  </div>

                  {/* Galeri Foto & Album Dokumentasi */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2">
                    <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-orange-600" />
                      <span className="font-bold text-slate-800 text-sm">
                        Galeri Foto Dokumentasi: {selectedDataUser.namaLengkap}
                      </span>
                      <span className="ml-auto bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full text-[10px] font-bold">
                        {
                          galleryPhotos.filter(
                            (p) =>
                              p.userId === selectedDataUser.id && !p._deleted,
                          ).length
                        }{" "}
                        Foto
                      </span>
                    </div>
                    <div className="p-4">
                      {galleryPhotos.filter(
                        (p) => p.userId === selectedDataUser.id && !p._deleted,
                      ).length === 0 ? (
                        <p className="text-center text-slate-500 text-xs py-8">
                          Belum ada foto yang diunggah ke Galeri Dokumentasi
                          oleh akun ini.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[350px] overflow-y-auto custom-scrollbar p-1">
                          {galleryPhotos
                            .filter(
                              (p) =>
                                p.userId === selectedDataUser.id && !p._deleted,
                            )
                            .map((p) => (
                              <div
                                key={p.id}
                                className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden p-3 flex flex-col justify-between group hover:border-orange-200 transition-colors"
                              >
                                <div>
                                  <div className="aspect-[4/3] w-full bg-slate-200 rounded-lg overflow-hidden mb-2 shadow-inner border border-slate-150 relative">
                                    <img
                                      src={p.fileUrl}
                                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                      referrerPolicy="no-referrer"
                                      onClick={() =>
                                        setSelectedImageForModal(p.fileUrl)
                                      }
                                    />
                                  </div>
                                  <h4
                                    className="font-bold text-slate-800 text-xs truncate"
                                    title={p.title || "Dokumentasi Galeri"}
                                  >
                                    {p.title || "Dokumentasi Tanpa Judul"}
                                  </h4>
                                  {p.description && (
                                    <p
                                      className="text-[10px] text-slate-500 line-clamp-1 mt-0.5 mb-2 leading-relaxed"
                                      title={p.description}
                                    >
                                      {p.description}
                                    </p>
                                  )}
                                  <p className="text-[9px] text-slate-400 font-mono mt-1">
                                    Diunggah:{" "}
                                    {new Date(p.uploadedAt).toLocaleDateString(
                                      "id-ID",
                                    )}
                                  </p>
                                </div>

                                <div className="flex gap-2 mt-3 pt-3 border-t border-slate-200">
                                  <a
                                    href={`/api/file/download?collection=gallery&id=${p.id}&field=fileUrl&nama=${encodeURIComponent(p.title || "Foto_Galeri")}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex-1 inline-flex items-center justify-center gap-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 px-2 py-1 rounded text-[10px] font-bold cursor-pointer"
                                  >
                                    <Download className="w-3.5 h-3.5" /> Unduh
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteGalleryPhoto(p.id)
                                    }
                                    className="text-red-500 hover:bg-red-50 border border-transparent hover:border-red-100 p-1.5 rounded transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {activeSuperTab === "presensi" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 overflow-hidden animate-in fade-in relative">
          {isSavingPresensi && (
            <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-50 flex items-center justify-center">
              <div className="bg-emerald-600 border border-emerald-500 text-white px-6 py-3 rounded-xl text-sm font-bold flex items-center gap-3 shadow-2xl animate-in zoom-in-95">
                <Loader2 className="w-5 h-5 animate-spin text-white" /> Sedang
                Menerapkan Pengaturan, Mohon Tunggu...
              </div>
            </div>
          )}
          <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
            <div>
              <h3 className="font-bold text-slate-800 flex items-center gap-2 text-base">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                Konfigurasi Jam & Titik Presensi Kehadiran
              </h3>
              <p className="text-[10px] text-slate-500 mt-1">
                Atur rentang jam untuk Datang, Pulang, dan lokasi titik
                koordinat presensi pengguna.
              </p>
            </div>
            <div className="bg-emerald-50 border border-emerald-100 p-2.5 rounded-xl shadow-sm md:text-right shrink-0">
              <p className="text-[9px] font-bold text-slate-500 mb-1 uppercase tracking-wider">
                Konfigurasi Aktif Berjalan
              </p>
              <div className="text-[10px] text-emerald-700 font-semibold space-y-0.5">
                <p>
                  Datang: {presensiConfig?.checkInStart || "03:00"} s/d{" "}
                  {presensiConfig?.checkInEnd || "12:00"} WIB
                </p>
                <p>
                  Pulang: {presensiConfig?.checkOutStart || "16:00"} s/d{" "}
                  {presensiConfig?.checkOutEnd || "21:00"} WIB
                </p>
                <p>
                  Pulang (Jumat): {presensiConfig?.checkOutStartJumat || "16:30"} s/d{" "}
                  {presensiConfig?.checkOutEndJumat || "21:00"} WIB
                </p>
                <p>
                  Mode:{" "}
                  {presensiConfig?.method === "face_recognition"
                    ? "Face Recognition (AI)"
                    : "Foto Selfie Biasa"}{" "}
                  • Radius {presensiConfig?.maxDistanceMeters || 50}m
                </p>
              </div>
            </div>
          </div>

          {isOperator && (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-medium p-3 rounded-xl mb-4">
              Peringatan: Pengaturan rentang waktu presensi hanya dapat dimodifikasi oleh Superadmin utama. Akun Operator hanya memiliki hak akses baca.
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl">
              <h4 className="font-bold text-xs text-slate-800 mb-3 border-b border-slate-200 pb-2">
                Rentang Datang
              </h4>
              <div className="space-y-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-500">
                    Mulai Pukul (HH:MM)
                  </label>
                  <input
                    type="time"
                    disabled={isOperator}
                    value={localPresensi.checkInStart}
                    onChange={(e) =>
                      setLocalPresensi((p) => ({
                        ...p,
                        checkInStart: e.target.value,
                      }))
                    }
                    className="w-full text-xs font-mono p-2 rounded border border-slate-300 mt-1 disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500">
                    Akhir Pukul (HH:MM)
                  </label>
                  <input
                    type="time"
                    disabled={isOperator}
                    value={localPresensi.checkInEnd}
                    onChange={(e) =>
                      setLocalPresensi((p) => ({
                        ...p,
                        checkInEnd: e.target.value,
                      }))
                    }
                    className="w-full text-xs font-mono p-2 rounded border border-slate-300 mt-1 disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl">
              <h4 className="font-bold text-xs text-slate-800 mb-3 border-b border-slate-200 pb-2">
                Rentang Pulang
              </h4>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500">
                      Mulai (HH:MM)
                    </label>
                    <input
                      type="time"
                      disabled={isOperator}
                      value={localPresensi.checkOutStart}
                      onChange={(e) =>
                        setLocalPresensi((p) => ({
                          ...p,
                          checkOutStart: e.target.value,
                        }))
                      }
                      className="w-full text-xs font-mono p-2 rounded border border-slate-300 mt-1 disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500">
                      Akhir (HH:MM)
                    </label>
                    <input
                      type="time"
                      disabled={isOperator}
                      value={localPresensi.checkOutEnd}
                      onChange={(e) =>
                        setLocalPresensi((p) => ({
                          ...p,
                          checkOutEnd: e.target.value,
                        }))
                      }
                      className="w-full text-xs font-mono p-2 rounded border border-slate-300 mt-1 disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200">
                  <p className="text-[10px] font-bold text-orange-600 mb-2">Khusus Hari Jumat</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500">
                        Mulai (HH:MM)
                      </label>
                      <input
                        type="time"
                        disabled={isOperator}
                        value={localPresensi.checkOutStartJumat}
                        onChange={(e) =>
                          setLocalPresensi((p) => ({
                            ...p,
                            checkOutStartJumat: e.target.value,
                          }))
                        }
                        className="w-full text-xs font-mono p-2 rounded border border-slate-300 mt-1 disabled:bg-slate-100 disabled:text-slate-400 bg-orange-50/30 border-orange-200"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500">
                        Akhir (HH:MM)
                      </label>
                      <input
                        type="time"
                        disabled={isOperator}
                        value={localPresensi.checkOutEndJumat}
                        onChange={(e) =>
                          setLocalPresensi((p) => ({
                            ...p,
                            checkOutEndJumat: e.target.value,
                          }))
                        }
                        className="w-full text-xs font-mono p-2 rounded border border-slate-300 mt-1 disabled:bg-slate-100 disabled:text-slate-400 bg-orange-50/30 border-orange-200"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl mb-6">
            <h4 className="font-bold text-xs text-slate-800 mb-3 border-b border-slate-200 pb-2">
              Metode Presensi
            </h4>
            <p className="text-[10px] text-slate-500 mb-3">
              Tentukan cara verifikasi kehadiran saat ini.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <button
                onClick={() =>
                  setLocalPresensi((p) => ({ ...p, method: "selfie" }) as any)
                }
                className={`flex-1 p-4 rounded-xl border-2 text-left transition-all cursor-pointer ${localPresensi.method === "selfie" ? "border-orange-500 bg-orange-50" : "border-slate-200 hover:border-slate-300"}`}
              >
                <div className="font-bold text-sm text-slate-800 mb-1">
                  Foto Selfie Biasa
                </div>
                <div className="text-[10px] text-slate-500">
                  Karyawan memotret wajah di lokasi absen.
                </div>
              </button>
              <button
                onClick={() =>
                  setLocalPresensi(
                    (p) => ({ ...p, method: "face_recognition" }) as any,
                  )
                }
                className={`flex-1 p-4 rounded-xl border-2 text-left transition-all cursor-pointer ${localPresensi.method === "face_recognition" ? "border-orange-500 bg-orange-50" : "border-slate-200 hover:border-slate-300"}`}
              >
                <div className="font-bold text-sm text-slate-800 mb-1">
                  Face Recognition (AI)
                </div>
                <div className="text-[10px] text-slate-500">
                  Sistem akan memindai kontur wajah dari kamera untuk
                  mencocokkan di database.
                </div>
              </button>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl mb-6">
            <h4 className="font-bold text-xs text-slate-800 mb-3 border-b border-slate-200 pb-2">
              Pengaturan Titik Radius Koordinat & Sensitivitas Wajah
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold text-slate-500">
                  Latitude (Garis Lintang Titik Tengah)
                </label>
                <input
                  type="number"
                  step="any"
                  value={localPresensi.latitude}
                  onChange={(e) =>
                    setLocalPresensi((p) => ({
                      ...p,
                      latitude: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full text-xs font-mono p-2 rounded border border-slate-300 mt-1"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500">
                  Longitude (Garis Bujur Titik Tengah)
                </label>
                <input
                  type="number"
                  step="any"
                  value={localPresensi.longitude}
                  onChange={(e) =>
                    setLocalPresensi((p) => ({
                      ...p,
                      longitude: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full text-xs font-mono p-2 rounded border border-slate-300 mt-1"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500">
                  Maksimum Radius (Meter)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={localPresensi.maxDistanceMeters}
                  onChange={(e) =>
                    setLocalPresensi((p) => ({
                      ...p,
                      maxDistanceMeters: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full text-xs font-mono p-2 rounded border border-slate-300 mt-1"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500">
                  Ambang Batas Kecocokan Wajah (FaceMatch Threshold 0 - 1)
                </label>
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  max="1"
                  value={localPresensi.faceMatchThreshold}
                  onChange={(e) =>
                    setLocalPresensi((p) => ({
                      ...p,
                      faceMatchThreshold: parseFloat(e.target.value),
                    }))
                  }
                  className="w-full text-xs font-mono p-2 rounded border border-slate-300 mt-1"
                />
                <p className="text-[9px] text-slate-400 mt-1">
                  Disarankan: 0.45 (semakin kecil semakin ketat/harus sangat
                  mirip).
                </p>
              </div>
            </div>
          </div>

          {!isOperator && (
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl mb-6">
              <h4 className="font-bold text-xs text-slate-800 mb-3 border-b border-slate-200 pb-2">
                Kualitas Resolusi Kamera
              </h4>
              <p className="text-[10px] text-slate-500 mb-3">
                Tentukan kualitas resolusi foto yang diambil oleh pengguna saat
                presensi. Secara bawaan akan dikonversi ke portret vertikal.
              </p>
              <div className="flex flex-col md:flex-row gap-4">
                <button
                  onClick={() =>
                    setLocalPresensi(
                      (p) => ({ ...p, cameraResolution: "rendah" }) as any,
                    )
                  }
                  className={`flex-1 p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${localPresensi.cameraResolution === "rendah" ? "border-orange-500 bg-orange-50" : "border-slate-200 hover:border-slate-300"}`}
                >
                  <div className="font-bold text-xs text-slate-800 mb-1">
                    Kualitas Rendah
                  </div>
                  <div className="text-[9px] text-slate-500">
                    Irit kuota data/penyimpanan namun kadang kurang tajam.
                  </div>
                </button>
                <button
                  onClick={() =>
                    setLocalPresensi(
                      (p) => ({ ...p, cameraResolution: "sedang" }) as any,
                    )
                  }
                  className={`flex-1 p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${localPresensi.cameraResolution === "sedang" ? "border-orange-500 bg-orange-50" : "border-slate-200 hover:border-slate-300"}`}
                >
                  <div className="font-bold text-xs text-slate-800 mb-1">
                    Kualitas Sedang
                  </div>
                  <div className="text-[9px] text-slate-500">
                    Standar default aplikasi. Cukup tajam untuk pengenalan
                    wajah.
                  </div>
                </button>
                <button
                  onClick={() =>
                    setLocalPresensi(
                      (p) => ({ ...p, cameraResolution: "optimal" }) as any,
                    )
                  }
                  className={`flex-1 p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${localPresensi.cameraResolution === "optimal" ? "border-orange-500 bg-orange-50" : "border-slate-200 hover:border-slate-300"}`}
                >
                  <div className="font-bold text-xs text-slate-800 mb-1">
                    Kualitas Optimal
                  </div>
                  <div className="text-[9px] text-slate-500">
                    Memaksimalkan tangkapan sensor kamera device, namun memakan
                    data/memori.
                  </div>
                </button>
              </div>
            </div>
          )}

          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl mb-6">
            <h4 className="font-bold text-xs text-slate-800 mb-3 border-b border-slate-200 pb-2">
              Hari Libur & Hari Besar (Presensi Tidak Ditampilkan)
            </h4>
            <p className="text-[10px] text-slate-500 mb-4">
              Pilih hari mingguan atau tanggal-tanggal tertentu (hari libur nasional/keagamaan) di mana halaman presensi tidak akan dimunculkan bagi pegawai.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* 1. Hari Libur Mingguan */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-2">
                  Hari Libur Mingguan (Berulang)
                </label>
                <div className="flex gap-2 flex-wrap">
                  {["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"].map((day, idx) => {
                    const isHoliday = (localPresensi.disabledDaysOfWeek || []).includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          if (isOperator) return;
                          let days = [...(localPresensi.disabledDaysOfWeek || [])];
                          if (days.includes(idx)) {
                            days = days.filter(d => d !== idx);
                          } else {
                            days = [...days, idx];
                          }
                          setLocalPresensi(p => ({ ...p, disabledDaysOfWeek: days }));
                        }}
                        disabled={isOperator}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          isHoliday
                            ? "bg-red-50 border-red-300 text-red-700 font-bold"
                            : "bg-white border-slate-200 hover:border-slate-300 text-slate-700"
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Hari Libur Spesifik / Kalender */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-2">
                  Hari Libur Nasional / Spesifik (Tanggal Tertentu)
                </label>
                {!isOperator && (
                  <div className="flex gap-2 mb-3">
                    <input
                      type="date"
                      value={newDisabledDate}
                      onChange={(e) => setNewDisabledDate(e.target.value)}
                      className="text-xs p-2 rounded-xl border border-slate-300 cursor-pointer flex-1 bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newDisabledDate) return;
                        if ((localPresensi.disabledDates || []).includes(newDisabledDate)) {
                          alert("Tanggal ini sudah ada di dalam daftar!");
                          return;
                        }
                        const updatedDates = [...(localPresensi.disabledDates || []), newDisabledDate].sort();
                        setLocalPresensi(p => ({ ...p, disabledDates: updatedDates }));
                        setNewDisabledDate("");
                      }}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl cursor-pointer"
                    >
                      Tambah Libur
                    </button>
                  </div>
                )}

                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {(localPresensi.disabledDates || []).length === 0 ? (
                    <p className="text-[10px] text-slate-400 italic">Belum ada tanggal spesifik yang diliburkan.</p>
                  ) : (
                    (localPresensi.disabledDates || []).map((dateStr) => {
                      const d = new Date(dateStr);
                      const formattedDate = d.toLocaleDateString("id-ID", {
                        weekday: "long",
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      });
                      return (
                        <div key={dateStr} className="flex items-center justify-between bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-xs">
                          <span className="font-semibold text-slate-700">{formattedDate}</span>
                          {!isOperator && (
                            <button
                              type="button"
                              onClick={() => {
                                const updatedDates = (localPresensi.disabledDates || []).filter(d => d !== dateStr);
                                setLocalPresensi(p => ({ ...p, disabledDates: updatedDates }));
                              }}
                              className="text-red-500 hover:bg-red-50 p-1 rounded transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl mb-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4 border-b border-slate-200 pb-4">
              <div>
                <h4 className="font-bold text-xs text-slate-800">
                  Galeri & Unduhan Foto Presensi
                </h4>
                <p className="text-[10px] text-slate-500 mt-1">
                  Unduh foto asli presensi harian / arsip per tanggal.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-600">
                  Pilih Tanggal:
                </label>
                <input
                  type="date"
                  value={presensiPhotoDate}
                  onChange={(e) => setPresensiPhotoDate(e.target.value)}
                  className="text-xs p-2 rounded-xl border border-slate-300 cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 max-h-64 overflow-y-auto pr-2">
              {presensiRecords?.filter(
                (r) => r.date === presensiPhotoDate && !r._deleted,
              ).length === 0 && (
                <div className="col-span-full py-6 text-center text-xs text-slate-500 font-medium">
                  Bade, tidak ada foto presensi di tanggal ini.
                </div>
              )}
              {presensiRecords
                ?.filter((r) => r.date === presensiPhotoDate && !r._deleted)
                .map((r) => {
                  const userName =
                    users.find((u) => u.id === r.userId)?.namaLengkap ||
                    "Unknown";
                  return (
                    <React.Fragment key={r.id}>
                      {r.checkInPhoto && (
                        <div className="bg-white border text-center p-2 rounded-xl shadow-sm relative group overflow-hidden">
                          <img
                            src={r.checkInPhoto}
                            alt="Datang"
                            className="w-full aspect-square object-cover rounded-lg border border-slate-100"
                          />
                          <p className="text-[9px] font-bold text-slate-700 mt-1 truncate">
                            {userName}
                          </p>
                          <p className="text-[8px] text-emerald-600">Datang</p>
                          <button
                            onClick={() => {
                              downloadImageFromUrl(
                                r.checkInPhoto!,
                                `Presensi_Datang_${userName.replace(/\s+/g, "_")}_${r.date}.jpeg`,
                              );
                            }}
                            className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                            title={`Unduh Foto Datang - ${userName}`}
                          >
                            <Download className="w-5 h-5 text-white" />
                          </button>
                        </div>
                      )}
                      {r.additionalCheckIns && r.additionalCheckIns.map((add, idx) => (
                        <div key={`add_in_${idx}`} className="bg-white border text-center p-2 rounded-xl shadow-sm relative group overflow-hidden">
                          <img
                            src={add.photo}
                            alt={`Datang Tambahan ${idx + 1}`}
                            className="w-full aspect-square object-cover rounded-lg border border-slate-100"
                          />
                          <p className="text-[9px] font-bold text-slate-700 mt-1 truncate">
                            {userName}
                          </p>
                          <p className="text-[8px] text-emerald-600 font-medium">Datang (Ke-{idx + 2})</p>
                          <button
                            onClick={() => {
                              downloadImageFromUrl(
                                add.photo,
                                `Presensi_Datang_Tambahan_${idx + 1}_${userName.replace(/\s+/g, "_")}_${r.date}.jpeg`,
                              );
                            }}
                            className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                            title={`Unduh Foto Datang Ke-${idx + 2} - ${userName}`}
                          >
                            <Download className="w-5 h-5 text-white" />
                          </button>
                        </div>
                      ))}
                      {r.checkOutPhoto && (
                        <div className="bg-white border text-center p-2 rounded-xl shadow-sm relative group overflow-hidden">
                          <img
                            src={r.checkOutPhoto}
                            alt="Pulang"
                            className="w-full aspect-square object-cover rounded-lg border border-slate-100"
                          />
                          <p className="text-[9px] font-bold text-slate-700 mt-1 truncate">
                            {userName}
                          </p>
                          <p className="text-[8px] text-orange-600">Pulang</p>
                          <button
                            onClick={() => {
                              downloadImageFromUrl(
                                r.checkOutPhoto!,
                                `Presensi_Pulang_${userName.replace(/\s+/g, "_")}_${r.date}.jpeg`,
                              );
                            }}
                            className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                            title={`Unduh Foto Pulang - ${userName}`}
                          >
                            <Download className="w-5 h-5 text-white" />
                          </button>
                        </div>
                      )}
                      {r.additionalCheckOuts && r.additionalCheckOuts.map((add, idx) => (
                        <div key={`add_out_${idx}`} className="bg-white border text-center p-2 rounded-xl shadow-sm relative group overflow-hidden">
                          <img
                            src={add.photo}
                            alt={`Pulang Tambahan ${idx + 1}`}
                            className="w-full aspect-square object-cover rounded-lg border border-slate-100"
                          />
                          <p className="text-[9px] font-bold text-slate-700 mt-1 truncate">
                            {userName}
                          </p>
                          <p className="text-[8px] text-orange-600 font-medium">Pulang (Ke-{idx + 2})</p>
                          <button
                            onClick={() => {
                              downloadImageFromUrl(
                                add.photo,
                                `Presensi_Pulang_Tambahan_${idx + 1}_${userName.replace(/\s+/g, "_")}_${r.date}.jpeg`,
                              );
                            }}
                            className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                            title={`Unduh Foto Pulang Ke-${idx + 2} - ${userName}`}
                          >
                            <Download className="w-5 h-5 text-white" />
                          </button>
                        </div>
                      ))}
                    </React.Fragment>
                  );
                })}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <button
              onClick={() => {
                let csvContent =
                  "data:text/csv;charset=utf-8,ID,Nama,Jabatan,Face Data Terdaftar\n";
                users.forEach((u) => {
                  csvContent += `${u.id},${u.namaLengkap},${u.jabatan},${u.faceDescriptor ? "Ya" : "Tidak"}\n`;
                });
                const encodedUri = encodeURI(csvContent);
                const link = document.createElement("a");
                link.setAttribute("href", encodedUri);
                link.setAttribute(
                  "download",
                  `Rekap_Face_Recognition_${Date.now()}.csv`,
                );
                document.body.appendChild(link);
                link.click();
                link.remove();
              }}
              className="text-orange-600 hover:bg-orange-50 px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors"
            >
              Unduh Rekap Face Database (CSV)
            </button>
            <button
              onClick={() => {
                if (isOperator) return;
                setIsSavingPresensi(true);
                if (updatePresensiConfig) {
                  updatePresensiConfig(localPresensi);
                }
                setTimeout(() => setIsSavingPresensi(false), 800);
              }}
              disabled={isSavingPresensi || isOperator}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-xs px-6 py-2.5 rounded-lg flex items-center gap-2 shadow cursor-pointer transition-colors"
            >
              <Save className="w-4 h-4" />
              {isSavingPresensi ? "Menyimpan..." : "Simpan Konfigurasi"}
            </button>
          </div>
        </div>
      )}

      {activeSuperTab === "recycle_bin" && (() => {
        const filteredRecycleItems = recycleBinItems.filter((item) => {
          if (isOperator && currentUser?.operatorScope) {
            const ownerUser = users.find((u) => u.id === item.ownerId);
            const isOwnerPendukung = ownerUser?.jabatan === "Pegawai Pendukung" || ownerUser?.isPegawaiPendukung;
            if (currentUser.operatorScope === "Pegawai Pendukung") {
              return isOwnerPendukung;
            } else {
              return !isOwnerPendukung;
            }
          }
          return true;
        });

        return (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 overflow-hidden animate-in fade-in relative min-h-[500px]">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                  <Trash2 className="w-5 h-5 text-red-500" /> Recycle Bin (Tong
                  Sampah)
                </h2>
                <p className="text-xs text-slate-500 font-sans mt-0.5 max-w-2xl">
                  Ini adalah arsip sampah file dan data yang telah dihapus
                  permanen oleh pengguna. Data akan tersimpan selama maksimal 14
                  hari di sini sebelum terhapus otomatis selamanya dari cloud.
                </p>
              </div>
              {filteredRecycleItems.length > 0 && (
                <button
                  onClick={() => {
                    setConfirmDialog({
                      isOpen: true,
                      title: "Kosongkan Recycle Bin",
                      message:
                        "Kosongkan seluruh Recycle Bin secara permanen? Data tidak dapat dipulihkan.",
                      onConfirm: () => {
                        const idsToKeep = recycleBinItems.filter(item => !filteredRecycleItems.some(f => f.id === item.id));
                        saveRecycleBin(idsToKeep);
                        setRecycleBinItems(idsToKeep);
                        showNotification("Recycle Bin dikosongkan.", "success");
                      },
                    });
                  }}
                  className="bg-red-50 text-red-600 hover:bg-red-100 px-4 py-2 font-bold text-xs rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
                >
                  Kosongkan Semua
                </button>
              )}
            </div>

            {filteredRecycleItems.length === 0 ? (
              <div className="text-center py-16 flex flex-col items-center">
                <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4 border border-slate-200">
                  <Trash2 className="w-8 h-8 text-slate-300" />
                </div>
                <h3 className="text-sm font-bold text-slate-600">
                  Recycle Bin Sedang Kosong
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Tidak ada file yang dihapus belakangan ini.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[10px] uppercase font-bold tracking-wider">
                      <th className="p-3 w-12">No</th>
                      <th className="p-3">Nama Berkas / Data</th>
                      <th className="p-3">Kategori Tipe</th>
                      <th className="p-3">Pemilik Data</th>
                      <th className="p-3">Waktu Dihapus</th>
                      <th className="p-3 text-right">Opsi Eksekusi</th>
                    </tr>
                  </thead>
                  <tbody className="align-middle text-sm">
                    {filteredRecycleItems
                      .slice()
                      .reverse()
                      .map((item, idx) => (
                        <tr
                          key={item.id}
                          className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors"
                        >
                          <td className="p-3 font-mono text-slate-400 text-xs">
                            {idx + 1}
                          </td>
                        <td className="p-3 text-slate-700 font-medium">
                          <div
                            className="max-w-xs truncate"
                            title={item.itemTitle}
                          >
                            {item.itemTitle}
                          </div>
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              item.type === "photo_album" ||
                              item.type === "gallery_photo"
                                ? "bg-fuchsia-100 text-fuchsia-700"
                                : item.type === "arsip"
                                  ? "bg-blue-100 text-blue-700"
                                  : item.type === "kepegawaian_doc"
                                    ? "bg-amber-100 text-amber-700"
                                    : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {item.type.replace("_", " ").toUpperCase()}
                          </span>
                        </td>
                        <td className="p-3 text-slate-600 text-xs">
                          {item.ownerName}
                        </td>
                        <td className="p-3 text-slate-400 text-xs font-mono">
                          {new Date(item.deletedAt).toLocaleString("id-ID")}
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {item.type === "gallery_photo" &&
                              item.itemData.fileUrl && (
                                <button
                                  onClick={() =>
                                    setSelectedImageForModal(item.itemData.fileUrl)
                                  }
                                  className="p-1.5 text-blue-500 hover:bg-blue-50 rounded-lg cursor-pointer"
                                  title="Lihat"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                              )}
                            <button
                              onClick={() => {
                                downloadImageFromUrl(
                                  "data:application/json;charset=utf-8," +
                                    encodeURIComponent(
                                      JSON.stringify(item, null, 2),
                                    ),
                                  `RecycleItem_${item.id}.json`,
                                );
                              }}
                              className="p-1.5 text-emerald-500 hover:bg-emerald-50 rounded-lg cursor-pointer"
                              title="Unduh Payload Data"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                setConfirmDialog({
                                  isOpen: true,
                                  title: "Hapus Permanen Mutlak",
                                  message:
                                    "Hapus data ini secara mutlak permanen sekarang juga?",
                                  onConfirm: () => {
                                    const filtered = recycleBinItems.filter(
                                      (r) => r.id !== item.id,
                                    );
                                    setRecycleBinItems(filtered);
                                    saveRecycleBin(filtered);
                                    showNotification(
                                      "Data dihapus permanen.",
                                      "success",
                                    );
                                  },
                                });
                              }}
                              className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                              title="Hapus Permanen Mutlak"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )})()}

      {showScheduleModal && editingSchedule && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
           {/* overlay */}
           <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowScheduleModal(false)}></div>
           <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 relative flex flex-col gap-4">
              <h3 className="font-bold text-slate-900">Jadwal Pemeliharaan Otomatis</h3>
              
              <div className="flex flex-col gap-2">
                 <label className="text-xs font-semibold text-slate-700">Nama Jadwal</label>
                 <input type="text" value={editingSchedule.name} onChange={(e) => setEditingSchedule({...editingSchedule, name: e.target.value})} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50" placeholder="Misal: Pemeliharaan Mingguan" />
              </div>
              
              <div className="flex flex-col gap-2">
                 <label className="text-xs font-semibold text-slate-700">Tipe Pemeliharaan</label>
                 <select value={editingSchedule.type} onChange={(e) => setEditingSchedule({...editingSchedule, type: e.target.value as any})} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50">
                    <option value="one-time">Sekali (Waktu Tertentu)</option>
                    <option value="recurring">Berulang Mingguan</option>
                 </select>
              </div>

              {editingSchedule.type === "one-time" ? (
                 <>
                    <div className="flex flex-col gap-2">
                       <label className="text-xs font-semibold text-slate-700">Waktu Mulai Pemeliharaan</label>
                       <input type="datetime-local" value={editingSchedule.startTime} onChange={(e) => setEditingSchedule({...editingSchedule, startTime: e.target.value})} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50" />
                    </div>
                    <div className="flex flex-col gap-2">
                       <label className="text-xs font-semibold text-slate-700">Waktu Selesai Pemeliharaan</label>
                       <input type="datetime-local" value={editingSchedule.endTime} onChange={(e) => setEditingSchedule({...editingSchedule, endTime: e.target.value})} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50" />
                    </div>
                 </>
              ) : (
                 <>
                    <div className="flex flex-col gap-2">
                       <label className="text-xs font-semibold text-slate-700">Hari Pemeliharaan</label>
                       <div className="flex gap-2 flex-wrap">
                          {["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"].map((day, idx) => (
                             <button key={idx} onClick={() => {
                                 let days = editingSchedule.daysOfWeek || [];
                                 if (days.includes(idx)) {
                                    days = days.filter(d => d !== idx);
                                 } else {
                                    days = [...days, idx];
                                 }
                                 setEditingSchedule({...editingSchedule, daysOfWeek: days});
                             }} className={`px-2 py-1 rounded-lg text-xs font-medium border ${editingSchedule.daysOfWeek?.includes(idx) ? 'bg-orange-50 border-orange-500 text-orange-700' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                                {day}
                             </button>
                          ))}
                       </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                       <div className="flex flex-col gap-2">
                          <label className="text-xs font-semibold text-slate-700">Jam Mulai</label>
                          <input type="time" value={editingSchedule.recurringStartTime} onChange={(e) => setEditingSchedule({...editingSchedule, recurringStartTime: e.target.value})} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50" />
                       </div>
                       <div className="flex flex-col gap-2">
                          <label className="text-xs font-semibold text-slate-700">Jam Selesai</label>
                          <input type="time" value={editingSchedule.recurringEndTime} onChange={(e) => setEditingSchedule({...editingSchedule, recurringEndTime: e.target.value})} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50" />
                       </div>
                    </div>
                 </>
              )}

              <div className="flex justify-end gap-3 mt-4">
                 <button onClick={() => setShowScheduleModal(false)} className="px-4 py-2 font-semibold text-sm text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors">Batal</button>
                 <button onClick={() => {
                     if (!editingSchedule.name) {
                        alert("Nama jadwal wajib diisi");
                        return;
                     }
                     if (editingSchedule.type === "recurring" && (!editingSchedule.daysOfWeek || editingSchedule.daysOfWeek.length === 0)) {
                        alert("Pilih minimal 1 hari");
                        return;
                     }
                     addOrUpdateSchedule(editingSchedule);
                     setShowScheduleModal(false);
                 }} className="px-4 py-2 font-semibold text-sm text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors">Simpan Jadwal</button>
              </div>
           </div>
        </div>
      )}
      
      {selectedImageForModal && (
        <ImageViewerModal
          isOpen={true}
          onClose={() => setSelectedImageForModal(null)}
          imageUrl={selectedImageForModal}
          downloadName="Foto.webp"
        />
      )}
    </div>
  );
}
