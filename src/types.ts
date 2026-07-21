export type UserRole =
  | "Sekretaris"
  | "Kepala Subbagian"
  | "Staf Pelaksana"
  | "Jagat saksana"
  | "Pegawai Pendukung"
  | "Operator"
  | "Operator Siber"
  | "Pegawai";

export type Divisi =
  | "Teknis Penyelenggaraan Pemilu, Partisipasi & Hubmas"
  | "Perencanaan, Data dan Informasi"
  | "Hukum dan SDM"
  | "Keuangan, Umum, dan Logistik";

export interface RecycleBinItem {
  id: string;
  originalId: string;
  type:
    | "photo_album"
    | "gallery_photo"
    | "arsip"
    | "kepegawaian_doc"
    | "report";
  itemTitle: string;
  itemData: any; // The original full object serialized, so Superadmin can inspect or restore it
  ownerId: string;
  ownerName: string;
  deletedAt: string; // ISO string
}

export interface FacePoseReference {
  url: string;
  descriptor?: number[];
}

export interface FaceBaseData {
  mainFront?: FacePoseReference;
  mainRight?: FacePoseReference;
  mainLeft?: FacePoseReference;
  additionals?: FacePoseReference[];
}

export interface UserProfile {
  id: string;
  username: string;
  passwordHash: string; // Plain password storing for superadmin visibility as requested "melihat sandi dll"
  namaLengkap: string;
  jabatan:
    | "Sekretaris"
    | "Kepala Subbagian"
    | "Staf Pelaksana"
    | "Jagat saksana"
    | "Pegawai Pendukung"
    | "Operator"
    | "Pegawai";
  divisi: Divisi | "" | null;
  email: string;
  fotoProfile: string; // Base64 data URL or placeholder link (compressed)
  fotoProfileAsli?: string; // Original full-sized image cloud URL
  kodePengenal?: string; // Unique identification code
  registeredAt: string;
  totpEnabled?: boolean;
  totpSecret?: string;
  nip?: string;
  nomorPhone?: string;
  pangkatGolongan?: string;
  isPegawaiPendukung?: boolean;
  lastActive?: string;
  operatorScope?: "Pegawai" | "Pegawai Pendukung";
  faceDescriptor?: number[];
  facePhoto?: string; // Captured photo during registration
  cameraResolutionOverride?: "rendah" | "sedang" | "optimal" | "global";
  _deleted?: boolean;
  deletedAt?: string;
  status?: "pending" | "approved" | "rejected";
  faceBase?: FaceBaseData;
}

export type LaporanTipe =
  | "Laporan Harian"
  | "Laporan Pengamanan"
  | "Laporan Siap Jaga"
  | "Laporan Lepas Jaga";

export interface LaporanHarian {
  id: string;
  userId: string;
  authorName: string;
  authorRole: UserRole;
  authorDivisi: Divisi | "" | null;
  tanggal: string;

  // 3-Stage Report Components
  judul: string;
  uraian: string;
  output: string;
  externalLinks?: { title: string; url: string }[];

  // Document Support
  dokumenName: string | null;
  dokumenData: string | null; // DataURL
  dokumenSize: number | null; // In bytes

  // Photo Documentation
  fotoName: string | null;
  fotoData: string | null; // DataURL/Base64
  fotoThumbUrl?: string | null; // Small thumbnail URL for efficient loading
  fotoSize: number | null; // In bytes

  // Jagat Saksana security-specific notes
  jenisLaporan?: LaporanTipe;
  catatanPenahbisan?: string; // Bukti penyerahan tugas / detail jaga

  // Rekap Data for Kasubbag
  isRekap?: boolean;
  rekapData?: {
    id?: string;
    no: number;
    namaPegawai: string;
    judulCapaian: string;
    uraianDetail: string;
    dataDukung: string | null;
    dokumentasi: string | null;
    isCustom?: boolean;
    originalReportId?: string;
  }[];

  digunakanSebagaiBahanLaporan?: boolean;

  // Verification & Rating Status
  status: "Draft" | "Pending" | "Disetujui" | "Direvisi";
  catatanKoreksi: string | null;
  rating: number | null; // Star assessment 1-5
  verifiedBy: string | null; // Username of verifier
  verifiedAt: string | null;
  updatedAt?: string | null;
  isReadByUser?: boolean;
  _deleted?: boolean;
}

export interface DevDriveLog {
  id: string;
  tanggal: string;
  fileName: string;
  fileType: "document" | "photo" | "profile_image" | "data_backup";
  fileSize: number;
  status: "Synced" | "In_Progress" | "Completed";
  driveFolderId: string;
}

export interface PhotoAlbum {
  id: string;
  userId: string;
  title: string;
  description: string;
  customDate: string; // Used to backdate if necessary
  targetRole: "pegawai" | "pendukung"; // Restrict to either pegawai or pendukung
  privacy: "public" | "private"; // public meaning everyone in the targetRole can see, private meaning only owner
  coverUrl?: string; // Optional cover image URL
  createdAt: string;
  _deleted?: boolean;
}

export interface GalleryPhoto {
  id: string;
  albumId: string;
  userId: string;
  title: string;
  description: string;
  fileUrl: string; // Direct URL or Google Drive WebContentLink
  thumbnailUrl: string; // Generated thumbnail
  targetRole: "pegawai" | "pendukung";
  uploadedAt: string;
  _deleted?: boolean;
}

export interface DokumenKepegawaian {
  id: string;
  userId: string;
  namaDokumen: string;
  tipeDokumen: string;
  tanggalUnggah: string;
  fileSize: number;
  fileName: string;
  fileData: string;
}

export interface ChatMessage {
  id: string;
  userId: string;
  recipientId?: string; // "group" or specific userId
  userName: string;
  userRole: string;
  userAvatar: string;
  message: string;
  tanggal: string;
  readBy?: string[];
  status?: "sending" | "sent" | "delivered" | "read" | "failed";
  fileAttachment?: {
    name: string;
    type: "photo" | "video" | "file";
    url?: string; // URL instead of Base64 DataURL
    data?: string; // Legacy Base64 DataURL
    size: number;
  };
  _deleted?: boolean;
  isForPegawaiPendukungOnly?: boolean;
}

export interface MaintenanceSchedule {
  id: string;
  name: string;
  enabled: boolean;
  type: "one-time" | "recurring";
  startTime?: string;
  endTime?: string;
  daysOfWeek?: number[];
  recurringStartTime?: string; // "HH:mm"
  recurringEndTime?: string; // "HH:mm"
}

export interface SuperadminConfig {
  passwordHash: string;
  needsChangePassword: boolean;
  maintenanceMode: {
    enabled: boolean;
    endTime: string; // ISO string
    type?: "indefinite" | "duration" | "calendar";
    startTime?: string;
    durationHours?: number;
    durationMinutes?: number;
    schedules?: MaintenanceSchedule[];
    allowedUsers?: string[];
  };
  contactVisibility: {
    mainRoles: { roles: string[]; users: string[] };
    supportRoles: { roles: string[]; users: string[] };
  };
  chatPollingInterval?: number; // In milliseconds
  globalNotification?: {
    enabled: boolean;
    message: string;
    type: "info" | "warning" | "success" | "orange";
  };
  enableWhatsappReset?: boolean;
  autoLogoutMinutes?: number; // Added to configure auto logout timeout
  operatorFeatures?: {
    whatsapp?: boolean;
    security_gcs?: boolean;
    maintenance?: boolean;
    registry?: boolean;
    userdata?: boolean;
    presensiConfig?: boolean;
  };
  presensiConfig?: {
    checkInStart: string;
    checkInEnd: string;
    checkOutStart: string;
    checkOutEnd: string;
    checkOutStartJumat?: string;
    checkOutEndJumat?: string;
    method?: "selfie" | "face_recognition";
    faceMatchThreshold?: number;
    maxDistanceMeters?: number;
    latitude?: number;
    longitude?: number;
    cameraResolution?: "rendah" | "sedang" | "optimal";
    disabledDaysOfWeek?: number[]; // 0 = Minggu, 1 = Senin, dll
    disabledDates?: string[]; // YYYY-MM-DD format
  };
}

export interface JadwalSeragamRules {
  mode: "default" | "tunggal" | "kustom";
  seragamTunggal?: string;
  daily?: {
    Senin: string;
    Selasa: string;
    Rabu: string;
    Kamis: string;
    Jumat: string;
    Sabtu: string;
    Minggu: string;
  };
  weeklyDays?: Record<string, string>; // Format: "Senin_1": "Baju A"
  specialDates?: Record<string, string>;
}

export interface SuratTugasDocument {
  id: string; // unique ID
  judul: string;
  nomor: string;
  tanggal: string; // YYYY-MM-DD
  fileName?: string;
  fileData?: string; // Content of the PDF
  jadwalIds?: string[]; // IDs of generated JadwalDocuments from this ST
  createdAt: number;
  isActive: boolean;
}

export interface JadwalDocument {
  id: string; // unique ID
  judul: string;
  uraianTugas?: string;
  bulan: number; // 0-11
  tahun: number;
  createdAt: number;
  seragamRules?: JadwalSeragamRules;
  suratTugasId?: string; // Link to the Surat Tugas
  isActive?: boolean;
  externalLinks?: { label: string; url: string }[];
}

export interface JadwalAssignment {
  id: string; // e.g., userId_YYYY-MM-DD
  userId: string;
  jadwalId?: string;
  date: string; // YYYY-MM-DD format
  tipe: string; // "Piket", "WFH", "WFO", "Libur", dll
  uraianTugas?: string;
  seragam?: string;
  isReminderEnabled: boolean;
  isActive?: boolean;
}

export interface KategoriArsip {
  id: string;
  nama: string;
}

export interface ArsipData {
  id: string;
  nomor: string;
  nama: string;
  kategoriIds: string[]; // Support multi classifications
  subbagian: string;
  tanggalDibuat: string;
  retensiAktifTahun?: number;
  retensiInaktifTahun?: number;
  keteranganAkhir?: "Musnah" | "Permanen" | "Dinilai Kembali" | "";
  fileData?: string; // base64 or url
  fileName?: string;
  originalFileName?: string;
  statusPenyerahan?: boolean; // True jika sudah dipusnahkan / diserahkan
  userId?: string;
  targetRole?: "pegawai" | "pendukung";
  _deleted?: boolean;
  deskripsi?: string;
  fileUrl?: string;
  // New flexible fields for the updated specifications
  files?: Array<{ name: string; url: string }>;
  externalLinks?: Array<{ nama: string; url: string }>;
  statusAktifKet?: string;
  statusInaktifKet?: string;
  nasibAkhir?: string;
}

export interface PresensiRecord {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  checkInTime?: string; // ISO String
  checkInPhoto?: string; // Data URL
  checkInLocation?: { lat: number; lng: number };
  checkInMethod?: "selfie" | "face_recognition" | "system";
  checkOutTime?: string; // ISO String
  checkOutPhoto?: string; // Data URL
  checkOutLocation?: { lat: number; lng: number };
  checkOutMethod?: "selfie" | "face_recognition" | "system";
  status?: string;
  _deleted?: boolean;
  additionalCheckIns?: Array<{
    time: string;
    photo: string;
    location?: { lat: number; lng: number };
    method?: "selfie" | "face_recognition" | "system";
  }>;
  additionalCheckOuts?: Array<{
    time: string;
    photo: string;
    location?: { lat: number; lng: number };
    method?: "selfie" | "face_recognition" | "system";
  }>;
  analysis?: {
    checkInFaceMatch?: "Sesuai" | "Tidak Sesuai" | "Error";
    checkOutFaceMatch?: "Sesuai" | "Tidak Sesuai" | "Error";
    checkInDistanceText?: string;
    checkOutDistanceText?: string;
    checkInFaceprintUrl?: string;
    checkOutFaceprintUrl?: string;
  };
}

export interface TugasKhususLaporan {
  id: string;
  assignmentId: string;
  judul: string;
  keterangan: string;
  dokumentasi?: string; // photo base64 or url
  dokumentasiAsli?: string; // original uncompressed photo url in GCS
  tanggalSelesai: string; // YYYY-MM-DD
  userId: string;
  createdAt: string;
  status?: "Sudah Dilaporkan" | "Menunggu Penilaian" | "Dinilai" | "Berhalangan" | "Dibatalkan";
  rating?: number; // 1-5 stars
  ratingNotes?: string;
  ratingBy?: string;
  _deleted?: boolean;
}

export interface JagatSaksanaShift {
  id: string;
  userId: string;
  delegatedBy?: string;
  startTime: string;
  shiftType: 12 | 24;
  status: "menunggu_konfirmasi" | "aktif" | "selesai";
  endTime?: string;
  _deleted?: boolean;
}

export interface HistoryKompetensi {
  id: string;
  userId: string;
  userName: string;
  userNip?: string;
  userJabatan: string;
  namaPelatihan: string;
  jumlahJp: number;
  status: "Lulus" | "Tidak Lulus";
  sertifikatFileName?: string;
  sertifikatData?: string; // Base64 dataURL
  keterangan?: string; // Only if status is "Tidak Lulus"
  createdAt: string; // ISO String
  _deleted?: boolean;
}

export interface DokumenLaporan {
  id: string;
  userId: string;
  title: string;
  content: string; // HTML for Word, JSON/CSV string for Excel
  type: "docx" | "xlsx";
  createdAt: string;
  updatedAt: string;
  attachedToReportId: string | null;
  fileUrl?: string; // Optional if you also store a generated file
  _deleted?: boolean;
}

export interface LinkArsip {
  id: string;
  judul: string;
  keterangan?: string;
  links: { nama: string; url: string }[];
  userId?: string;
  tanggalDibuat: string;
  // Legacy support
  url?: string;
}

export interface TugasKhususPerubahan {
  id: string;
  type: "pertukaran" | "berhalangan" | "dibatalkan";
  userId: string;
  userName: string;
  date: string;
  assignmentId: string;
  tipeTugas: string;
  
  // For 'pertukaran'
  swapAssignmentId?: string;
  swapUserId?: string;
  swapUserName?: string;
  swapDate?: string;
  swapTipeTugas?: string;

  // For 'berhalangan' or 'dibatalkan'
  keterangan?: string;
  
  createdAt: string;
}

