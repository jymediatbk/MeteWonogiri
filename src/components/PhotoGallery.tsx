import React, { useState, useEffect, useRef } from "react";
import {
  UserProfile,
  PhotoAlbum,
  GalleryPhoto,
  RecycleBinItem,
} from "../types";
import {
  loadPhotoAlbums,
  savePhotoAlbums,
  loadGalleryPhotos,
  saveGalleryPhotos,
  compressToWebP,
  appendToRecycleBin,
} from "../utils/storage";
import { uploadFileToCloud } from "../utils/storageClient";
import {
  Plus,
  Trash2,
  Edit3,
  Image as ImageIcon,
  Camera,
  Lock,
  Webhook,
  FileImage,
  DownloadCloud,
  Expand,
  X,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface PhotoGalleryProps {
  currentUser: UserProfile | null;
  isSuperadmin: boolean;
  showNotification: (msg: string, type?: "success" | "error") => void;
}

export default function PhotoGallery({
  currentUser,
  isSuperadmin,
  showNotification,
}: PhotoGalleryProps) {
  const [activeTab, setActiveTab] = useState<"my_albums" | "public_role">(
    "public_role",
  );
  const [myAlbumsFilter, setMyAlbumsFilter] = useState<
    "all" | "public" | "private"
  >("all");
  const [albums, setAlbums] = useState<PhotoAlbum[]>([]);
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [selectedAlbum, setSelectedAlbum] = useState<PhotoAlbum | null>(null);

  // Create / Edit Album State
  const [isAlbumModalOpen, setIsAlbumModalOpen] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<PhotoAlbum | null>(null);
  const [albumFormData, setAlbumFormData] = useState({
    title: "",
    description: "",
    customDate: new Date().toISOString().split("T")[0],
    privacy: "public" as "public" | "private",
  });

  // Batch Upload State
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0); // overall
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Photo Edit State
  const [editingPhoto, setEditingPhoto] = useState<GalleryPhoto | null>(null);
  const [photoFormData, setPhotoFormData] = useState({
    title: "",
    description: "",
  });

  // Lightbox View
  const [lightboxPhoto, setLightboxPhoto] = useState<GalleryPhoto | null>(null);

  // Custom Confirm State
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({ isOpen: false, title: "", message: "", onConfirm: () => {} });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setAlbums(loadPhotoAlbums());
    setPhotos(loadGalleryPhotos());
  };

  const userRole =
    currentUser?.isPegawaiPendukung ||
    currentUser?.jabatan === "Pegawai Pendukung"
      ? "pendukung"
      : "pegawai";

  // RBAC Access logic
  const accessibleAlbums = albums.filter((a) => {
    if (a._deleted) return false;
    if (isSuperadmin) return true; // Superadmin has god view
    // Cross-role block
    if (a.targetRole !== userRole) return false;
    // Privacy block
    if (a.privacy === "private" && a.userId !== currentUser?.id) return false;
    return true;
  });

  const myAlbums = accessibleAlbums.filter((a) => a.userId === currentUser?.id);
  const filteredMyAlbums = myAlbums.filter((a) => {
    if (myAlbumsFilter === "public") return a.privacy === "public";
    if (myAlbumsFilter === "private") return a.privacy === "private";
    return true;
  });
  const roleAlbums = accessibleAlbums.filter((a) => a.privacy === "public");

  const displayAlbums =
    activeTab === "my_albums" ? filteredMyAlbums : roleAlbums;

  const currentAlbumPhotos = selectedAlbum
    ? photos.filter(
        (p) =>
          !p._deleted &&
          p.albumId === selectedAlbum.id &&
          (isSuperadmin || p.targetRole === userRole),
      )
    : [];

  const handleSaveAlbum = async () => {
    if (!albumFormData.title.trim()) {
      showNotification("Judul album wajib diisi", "error");
      return;
    }

    let newAlbums = [...albums];
    if (editingAlbum) {
      newAlbums = newAlbums.map((a) =>
        a.id === editingAlbum.id
          ? {
              ...a,
              title: albumFormData.title,
              description: albumFormData.description,
              customDate: albumFormData.customDate,
              privacy: albumFormData.privacy,
            }
          : a,
      );
    } else {
      const newAlbum: PhotoAlbum = {
        id: "alb_" + Date.now().toString(),
        userId: currentUser?.id || "unknown",
        title: albumFormData.title,
        description: albumFormData.description,
        customDate: albumFormData.customDate,
        targetRole: userRole,
        privacy: albumFormData.privacy,
        createdAt: new Date().toISOString(),
      };
      newAlbums.push(newAlbum);
    }

    setAlbums(newAlbums);
    await savePhotoAlbums(newAlbums);
    setIsAlbumModalOpen(false);
    showNotification(
      editingAlbum ? "Album diperbarui" : "Album dibuat",
      "success",
    );
  };

  const handleDeleteAlbum = async (id: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Hapus Album",
      message:
        "Hapus album ini beserta seluruh fotonya? Terdapat proses yang tidak dapat diubah kembali.",
      onConfirm: async () => {
        const isExempt =
          isSuperadmin ||
          (currentUser?.jabatan as string) === "Operator" ||
          (currentUser?.jabatan as string) === "Operator Siber";
        const albumToDelete = albums.find((a) => a.id === id);
        const photosToDelete = photos.filter((p) => p.albumId === id);

        if (!isExempt && albumToDelete) {
          const nowStr = new Date().toISOString();
          const recycleItems: RecycleBinItem[] = [];
          recycleItems.push({
            id: "bin_album_" + Date.now() + "_" + id,
            originalId: albumToDelete.id,
            type: "photo_album",
            itemTitle: albumToDelete.title,
            itemData: albumToDelete,
            ownerId: currentUser?.id || "",
            ownerName:
              currentUser?.namaLengkap || currentUser?.username || "Unknown",
            deletedAt: nowStr,
          });
          photosToDelete.forEach((p, idx) => {
            recycleItems.push({
              id: "bin_photo_" + Date.now() + "_" + idx + "_" + p.id,
              originalId: p.id,
              type: "gallery_photo",
              itemTitle: p.title || "Tanpa Judul",
              itemData: p,
              ownerId: currentUser?.id || "",
              ownerName:
                currentUser?.namaLengkap || currentUser?.username || "Unknown",
              deletedAt: nowStr,
            });
          });
          await appendToRecycleBin(recycleItems);
        }

        const newAlbums = albums.filter((a) => a.id !== id);
        const newPhotos = photos.filter((p) => p.albumId !== id);
        setAlbums(newAlbums);
        setPhotos(newPhotos);
        await savePhotoAlbums(newAlbums);
        await saveGalleryPhotos(newPhotos);
        if (selectedAlbum?.id === id) setSelectedAlbum(null);
        showNotification("Album dihapus", "success");
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const handleBatchUpload = async () => {
    if (!selectedAlbum) return;
    if (uploadFiles.length === 0) return;

    setIsUploading(true);
    setUploadProgress(0);

    const newPhotos = [...photos];
    const totalFiles = uploadFiles.length;
    let successCount = 0;

    for (let i = 0; i < totalFiles; i++) {
      const file = uploadFiles[i];
      try {
        // Provide a high-res thumbnail for better quality (1280x1280)
        const thumbWebpBase64 = await compressToWebP(file, 1280, 1280, 0.85);

        // Original High-Res Upload
        const thumbBlob = await (await fetch(thumbWebpBase64)).blob();
        const thumbFile = new File(
          [thumbBlob],
          file.name.split(".")[0] + "_thumb.webp",
          { type: "image/webp" },
        );

        // Using the current standard uploadFileToCloud which uploads to Firebase GCS
        const [uploadRes, thumbRes] = await Promise.all([
          uploadFileToCloud(file.name, file),
          uploadFileToCloud(thumbFile.name, thumbFile),
        ]);

        const newPhoto: GalleryPhoto = {
          id: "photo_" + Date.now() + "_" + i,
          albumId: selectedAlbum.id,
          userId: currentUser?.id || "unknown",
          title: file.name,
          description: "",
          fileUrl: uploadRes.webViewLink || uploadRes.directUrl,
          thumbnailUrl: thumbRes.webViewLink || thumbRes.directUrl,
          targetRole: userRole,
          uploadedAt: new Date().toISOString(),
        };

        newPhotos.push(newPhoto);
        successCount++;

        if (!selectedAlbum.coverUrl && i === 0) {
          // Update cover url
          const updatedAlbums = albums.map((a) =>
            a.id === selectedAlbum.id
              ? { ...a, coverUrl: thumbRes.webViewLink || thumbRes.directUrl }
              : a,
          );
          setAlbums(updatedAlbums);
          await savePhotoAlbums(updatedAlbums);
        }
      } catch (e) {
        console.error("Gagal upload foto:", file.name, e);
      }
      setUploadProgress(Math.round(((i + 1) / totalFiles) * 100));
    }

    setPhotos(newPhotos);
    await saveGalleryPhotos(newPhotos);
    setIsUploadModalOpen(false);
    setUploadFiles([]);
    setIsUploading(false);

    showNotification(
      `Berhasil mengunggah ${successCount} dari ${totalFiles} foto`,
      successCount > 0 ? "success" : "error",
    );
  };

  const handleUpdatePhotoMeta = async () => {
    if (!editingPhoto) return;
    const newPhotos = photos.map((p) =>
      p.id === editingPhoto.id
        ? {
            ...p,
            title: photoFormData.title,
            description: photoFormData.description,
          }
        : p,
    );
    setPhotos(newPhotos);
    await saveGalleryPhotos(newPhotos);
    setEditingPhoto(null);
    showNotification("Informasi foto diperbarui", "success");
  };

  const handleDeletePhoto = async (id: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Hapus Foto",
      message: "Apakah Anda yakin ingin menghapus foto ini?",
      onConfirm: async () => {
        const isExempt =
          isSuperadmin ||
          (currentUser?.jabatan as string) === "Operator" ||
          (currentUser?.jabatan as string) === "Operator Siber";
        const photoToDelete = photos.find((p) => p.id === id);

        if (!isExempt && photoToDelete) {
          const nowStr = new Date().toISOString();
          const binItem: RecycleBinItem = {
            id: "bin_photo_" + Date.now() + "_" + id,
            originalId: photoToDelete.id,
            type: "gallery_photo",
            itemTitle: photoToDelete.title || "Tanpa Judul",
            itemData: photoToDelete,
            ownerId: currentUser?.id || "",
            ownerName:
              currentUser?.namaLengkap || currentUser?.username || "Unknown",
            deletedAt: nowStr,
          };
          await appendToRecycleBin([binItem]);
        }

        const newPhotos = photos.filter((p) => p.id !== id);
        setPhotos(newPhotos);
        await saveGalleryPhotos(newPhotos);
        if (lightboxPhoto?.id === id) setLightboxPhoto(null);
        showNotification("Foto dihapus", "success");
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  const handleSetCover = async (photo: GalleryPhoto) => {
    const updatedAlbums = albums.map((a) =>
      a.id === photo.albumId
        ? { ...a, coverUrl: photo.thumbnailUrl || photo.fileUrl }
        : a,
    );
    setAlbums(updatedAlbums);
    await savePhotoAlbums(updatedAlbums);
    showNotification("Sampul album diperbarui", "success");

    if (selectedAlbum && selectedAlbum.id === photo.albumId) {
      setSelectedAlbum({
        ...selectedAlbum,
        coverUrl: photo.thumbnailUrl || photo.fileUrl,
      });
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 min-h-screen pb-20">
      {/* Header Container */}
      <div className="bg-slate-900 text-white px-5 py-8 sm:px-10 rounded-b-3xl shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 opacity-10 pointer-events-none scale-150 transform translate-x-1/4 -translate-y-1/4">
          <svg
            viewBox="0 0 200 200"
            xmlns="http://www.w3.org/2000/svg"
            className="w-96 h-96"
          >
            <path
              fill="#FFFFFF"
              d="M44.7,-76.4C58.8,-69.2,71.8,-59.1,81.4,-46.4C91.1,-33.7,97.3,-18.2,96.5,-3C95.7,12.2,87.8,27.1,77.5,39.7C67.2,52.3,54.5,62.7,40.8,70.5C27,78.3,12.3,83.5,-2.2,87.2C-16.6,90.9,-33.1,93.1,-46.4,85.6C-59.7,78.2,-69.6,61.1,-77,44.9C-84.3,28.6,-89.1,13.2,-87.3,-1.4C-85.5,-16,-77,-29.8,-68.1,-42.6C-59.2,-55.4,-49.9,-67.2,-37.6,-75.6C-25.2,-84,-9.9,-89.1,3.4,-93.8C16.8,-98.5,30.6,-83.6,44.7,-76.4Z"
              transform="translate(100 100)"
            />
          </svg>
        </div>
        <h1 className="text-3xl font-black font-display tracking-tight mb-2 relative z-10 flex items-center gap-3">
          <ImageIcon className="w-8 h-8 text-emerald-400" />
          Galeri Dokumentasi
        </h1>
        <p className="text-sm font-medium text-slate-300 max-w-2xl relative z-10">
          Penyimpanan visual terstruktur dan aman. Data diisolasi secara
          otomatis sesuai dengan Role otorisasi pengguna.
        </p>
      </div>

      {!selectedAlbum ? (
        <div className="p-5 sm:p-8 space-y-6 w-full">
          {/* Tabs */}
          <div className="flex bg-white rounded-xl p-1 shadow-sm border border-slate-200">
            <button
              onClick={() => setActiveTab("public_role")}
              className={`flex-1 py-3 text-sm font-bold rounded-lg transition-all ${
                activeTab === "public_role"
                  ? "bg-slate-900 text-white shadow"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Galeri{" "}
              {isSuperadmin
                ? "Utama"
                : userRole === "pendukung"
                  ? "Pegawai Pendukung"
                  : "Pegawai"}{" "}
              (Publik)
            </button>
            <button
              onClick={() => setActiveTab("my_albums")}
              className={`flex-1 py-3 text-sm font-bold rounded-lg transition-all ${
                activeTab === "my_albums"
                  ? "bg-slate-900 text-white shadow"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Album Milikku
            </button>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <h2 className="text-xl font-bold text-slate-800">
              {activeTab === "my_albums"
                ? "Album Milikku"
                : "Koleksi Role Akses"}
            </h2>
            <button
              onClick={() => {
                setEditingAlbum(null);
                setAlbumFormData({
                  title: "",
                  description: "",
                  customDate: new Date().toISOString().split("T")[0],
                  privacy: "public",
                });
                setIsAlbumModalOpen(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-md shadow-emerald-900/10 flex items-center gap-2 transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" /> Buat Album Baru
            </button>
          </div>

          {activeTab === "my_albums" && (
            <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-2 rounded-2xl border border-slate-200">
              <span className="text-xs font-bold text-slate-500 ml-2 mr-1">
                Status Album:
              </span>
              <button
                onClick={() => setMyAlbumsFilter("all")}
                className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  myAlbumsFilter === "all"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                Semua Album
              </button>
              <button
                onClick={() => setMyAlbumsFilter("public")}
                className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  myAlbumsFilter === "public"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                Album Publik
              </button>
              <button
                onClick={() => setMyAlbumsFilter("private")}
                className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  myAlbumsFilter === "private"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                Album Private
              </button>
            </div>
          )}

          {/* Grid Albums */}
          {displayAlbums.length === 0 ? (
            <div className="text-center py-20 bg-white rounded-2xl border border-slate-200 shadow-sm">
              <FileImage className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="font-bold text-lg text-slate-800">
                Tidak Ada Album
              </h3>
              <p className="text-slate-500 text-sm mt-1">
                Gunakan tombol "Buat Album Baru" untuk menyusun dokumentasi.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {displayAlbums.map((album) => {
                const albumPhotos = photos.filter(
                  (p) => !p._deleted && p.albumId === album.id,
                );
                const albPhotos = albumPhotos.length;
                const displayCover =
                  album.coverUrl ||
                  (albumPhotos.length > 0
                    ? albumPhotos[0].thumbnailUrl || albumPhotos[0].fileUrl
                    : null);
                return (
                  <div
                    key={album.id}
                    className="bg-white group rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-xl transition-all hover:-translate-y-1 cursor-pointer"
                  >
                    <div
                      className="h-44 bg-slate-100 relative overflow-hidden"
                      onClick={() => setSelectedAlbum(album)}
                    >
                      {displayCover ? (
                        <img
                          src={displayCover}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="flex items-center justify-center h-full">
                          <ImageIcon className="w-10 h-10 text-slate-300" />
                        </div>
                      )}
                      {album.privacy === "private" && (
                        <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur text-white text-[10px] font-bold px-2 py-1 rounded-md flex items-center gap-1">
                          <Lock className="w-3 h-3" /> PRIVATE
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <h3
                        className="font-bold text-slate-900 truncate"
                        onClick={() => setSelectedAlbum(album)}
                      >
                        {album.title}
                      </h3>
                      <p
                        className="text-xs text-slate-500 mt-1 line-clamp-2"
                        onClick={() => setSelectedAlbum(album)}
                      >
                        {album.description || "Tanpa deskripsi"}
                      </p>
                      <div className="flex items-center justify-between mt-4">
                        <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md">
                          {albPhotos} Foto
                        </span>
                        {(isSuperadmin || album.userId === currentUser?.id) && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingAlbum(album);
                                setAlbumFormData({
                                  title: album.title,
                                  description: album.description,
                                  customDate: album.customDate,
                                  privacy: album.privacy,
                                });
                                setIsAlbumModalOpen(true);
                              }}
                              className="p-1.5 text-slate-400 hover:text-blue-600 bg-slate-50 hover:bg-blue-50 rounded-lg transition-colors"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteAlbum(album.id);
                              }}
                              className="p-1.5 text-slate-400 hover:text-red-600 bg-slate-50 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="p-5 sm:p-8 space-y-6 w-full">
          <button
            onClick={() => setSelectedAlbum(null)}
            className="text-sm font-bold text-slate-500 hover:text-slate-900 mb-2 flex items-center gap-2"
          >
            &larr; Kembali ke Daftar Album
          </button>

          {/* Focus Album Header */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h2 className="text-2xl font-black text-slate-900">
                  {selectedAlbum.title}
                </h2>
                {selectedAlbum.privacy === "private" && (
                  <span className="bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-1 rounded flex items-center gap-1 border border-slate-200">
                    <Lock className="w-3 h-3" /> PRIVATE
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-600 font-medium whitespace-pre-wrap">
                {selectedAlbum.description}
              </p>
              <p className="text-xs font-mono text-slate-400 mt-3 flex items-center gap-2">
                <Webhook className="w-3.5 h-3.5" /> ID: {selectedAlbum.id}{" "}
                &bull; Momen: {selectedAlbum.customDate}
              </p>
            </div>

            {(isSuperadmin || selectedAlbum.userId === currentUser?.id) && (
              <button
                onClick={() => setIsUploadModalOpen(true)}
                className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-3 rounded-xl text-sm font-bold shadow-lg shadow-slate-900/20 flex items-center justify-center gap-2 transition-all w-full md:w-auto"
              >
                <DownloadCloud className="w-5 h-5" /> Import Batch Foto WebP
              </button>
            )}
          </div>

          {/* Photos Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5">
            {currentAlbumPhotos.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                <p className="text-slate-500 font-semibold mb-2">
                  Belum ada foto dalam album ini.
                </p>
              </div>
            ) : (
              currentAlbumPhotos.map((photo) => (
                <div
                  key={photo.id}
                  className="group relative aspect-square bg-slate-200 rounded-xl overflow-hidden cursor-pointer"
                  onClick={() => setLightboxPhoto(photo)}
                >
                  <img
                    src={photo.thumbnailUrl}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                    loading="lazy"
                  />

                  {/* Hover Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3">
                    <h4 className="text-white text-xs font-bold line-clamp-1">
                      {photo.title}
                    </h4>
                    {photo.description && (
                      <p className="text-white/70 text-[10px] line-clamp-1 mt-0.5">
                        {photo.description}
                      </p>
                    )}
                  </div>

                  {/* Meta Edit Trigger */}
                  {(isSuperadmin || photo.userId === currentUser?.id) && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingPhoto(photo);
                        setPhotoFormData({
                          title: photo.title,
                          description: photo.description,
                        });
                      }}
                      className="absolute top-2 right-2 p-1.5 bg-white/90 hover:bg-white text-slate-700 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity shadow"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Album Creation/Edit Modal */}
      {isAlbumModalOpen && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-lg text-slate-900">
                {editingAlbum ? "Edit Konfigurasi Album" : "Buat Album Baru"}
              </h3>
              <button
                onClick={() => setIsAlbumModalOpen(false)}
                className="p-2 text-slate-400 hover:bg-slate-100 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 text-left">
                  Judul Album
                </label>
                <input
                  type="text"
                  value={albumFormData.title}
                  onChange={(e) =>
                    setAlbumFormData({
                      ...albumFormData,
                      title: e.target.value,
                    })
                  }
                  className="w-full text-sm p-3 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 outline-none"
                  placeholder="Misal: Rapat Pleno Terbuka 2026"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 text-left">
                  Deskripsi Singkat
                </label>
                <textarea
                  value={albumFormData.description}
                  onChange={(e) =>
                    setAlbumFormData({
                      ...albumFormData,
                      description: e.target.value,
                    })
                  }
                  className="w-full text-sm p-3 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 outline-none min-h-[80px]"
                  placeholder="Penjelasan kegiatan..."
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 text-left">
                    Tanggal Aktif (Backdate Info)
                  </label>
                  <input
                    type="date"
                    value={albumFormData.customDate}
                    onChange={(e) =>
                      setAlbumFormData({
                        ...albumFormData,
                        customDate: e.target.value,
                      })
                    }
                    className="w-full text-sm p-3 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 outline-none"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 text-left">
                    Akses / Privasi
                  </label>
                  <select
                    value={albumFormData.privacy}
                    onChange={(e) =>
                      setAlbumFormData({
                        ...albumFormData,
                        privacy: e.target.value as any,
                      })
                    }
                    className="w-full text-sm p-3 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 outline-none"
                  >
                    <option value="public">Role Publik</option>
                    <option value="private">Private (Pribadi)</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 flex items-center justify-end gap-3 rounded-b-3xl">
              <button
                onClick={() => setIsAlbumModalOpen(false)}
                className="px-5 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-200 rounded-xl"
              >
                Batal
              </button>
              <button
                onClick={handleSaveAlbum}
                className="px-6 py-2.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl"
              >
                Simpan Album
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Upload Modal */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-lg text-slate-900">
                  Upload Batch WebP
                </h3>
                <p className="text-xs text-slate-500">
                  Mendukung unggah puluhan foto sekaligus. Otomatis dikompresi
                  ke format WebP.
                </p>
              </div>
              {!isUploading && (
                <button
                  onClick={() => setIsUploadModalOpen(false)}
                  className="p-2 text-slate-400 hover:bg-slate-100 rounded-full"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>

            <div className="p-6">
              {!isUploading ? (
                <>
                  <input
                    type="file"
                    ref={fileInputRef}
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files)
                        setUploadFiles(Array.from(e.target.files));
                    }}
                  />

                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-emerald-200 bg-emerald-50 hover:bg-emerald-100 transition-colors p-10 rounded-2xl flex flex-col items-center justify-center cursor-pointer text-center"
                  >
                    <Camera className="w-12 h-12 text-emerald-500 mb-3" />
                    <span className="font-bold text-emerald-900 mb-1">
                      Pilih Foto (Bisa lebih dari 1)
                    </span>
                    <span className="text-xs text-emerald-600 font-medium">
                      Klik untuk browser direktori lokal. Semua gambar akan
                      dinomalisasi ke WebP.
                    </span>
                  </div>

                  {uploadFiles.length > 0 && (
                    <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                      <p className="text-xs font-bold text-slate-700 mb-2">
                        Terpilih {uploadFiles.length} File. Siap diunggah.
                      </p>
                      <div className="flex items-center gap-2 flex-wrap">
                        {uploadFiles.slice(0, 5).map((f, i) => (
                          <span
                            key={i}
                            className="text-[10px] bg-white border border-slate-200 px-2 py-1 rounded truncate max-w-[120px]"
                          >
                            {f.name}
                          </span>
                        ))}
                        {uploadFiles.length > 5 && (
                          <span className="text-[10px] text-slate-500 font-bold px-1">
                            +{uploadFiles.length - 5} lainnya
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-10 text-center">
                  <div className="inline-block relative">
                    <div className="w-16 h-16 border-4 border-slate-100 border-t-emerald-500 rounded-full animate-spin mx-auto mb-4"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-xs font-bold text-slate-700">
                        {uploadProgress}%
                      </span>
                    </div>
                  </div>
                  <h4 className="font-bold text-slate-800">
                    Sedang memproses...
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Kompresi Canvas & Pengiriman S3 Object Storage berjalan
                    aman.
                  </p>
                </div>
              )}
            </div>

            {!isUploading && (
              <div className="px-6 py-4 bg-slate-50 flex items-center justify-end gap-3 rounded-b-3xl">
                <button
                  onClick={() => setIsUploadModalOpen(false)}
                  className="px-5 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-200 rounded-xl"
                >
                  Batal
                </button>
                <button
                  onClick={handleBatchUpload}
                  disabled={uploadFiles.length === 0}
                  className="px-6 py-2.5 text-sm font-bold text-white bg-slate-900 hover:bg-black disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl flex items-center gap-2"
                >
                  Mulai Upload Batch
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Single Photo Edit Meta Data */}
      {editingPhoto && (
        <div className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="aspect-video bg-slate-100 flex items-center justify-center overflow-hidden relative">
              <img
                src={editingPhoto.thumbnailUrl}
                className="w-full h-full object-cover blur-sm absolute inset-0 opacity-50"
              />
              <img
                src={editingPhoto.thumbnailUrl}
                className="max-h-full relative z-10"
              />
              <button
                onClick={() => setEditingPhoto(null)}
                className="absolute top-2 right-2 bg-slate-900/50 hover:bg-slate-900 text-white p-1.5 rounded-full z-20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ubah Nama / Judul Gambar
                </label>
                <input
                  type="text"
                  value={photoFormData.title}
                  onChange={(e) =>
                    setPhotoFormData({
                      ...photoFormData,
                      title: e.target.value,
                    })
                  }
                  className="w-full text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:border-emerald-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Keterangan Informasi
                </label>
                <textarea
                  value={photoFormData.description}
                  onChange={(e) =>
                    setPhotoFormData({
                      ...photoFormData,
                      description: e.target.value,
                    })
                  }
                  className="w-full text-sm p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:border-emerald-500 outline-none min-h-[80px]"
                  placeholder="Lokasi, nama orang, atau agenda..."
                />
              </div>
            </div>
            <div className="flex items-center p-2 bg-slate-50 justify-between">
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setEditingPhoto(null);
                    handleDeletePhoto(editingPhoto.id);
                  }}
                  className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors flex items-center gap-1 text-xs font-bold"
                >
                  <Trash2 className="w-4 h-4" /> Hapus
                </button>
                <button
                  onClick={() => {
                    handleSetCover(editingPhoto);
                    setEditingPhoto(null);
                  }}
                  className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors flex items-center gap-1 text-xs font-bold"
                >
                  <ImageIcon className="w-4 h-4" /> Jadikan Sampul
                </button>
              </div>
              <div className="flex gap-2 p-2">
                <button
                  onClick={() => setEditingPhoto(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  onClick={handleUpdatePhotoMeta}
                  className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                >
                  Simpan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Viewer */}
      {lightboxPhoto &&
        (() => {
          const albumPhotos = photos.filter(
            (p) => !p._deleted && p.albumId === lightboxPhoto.albumId,
          );
          const currentIndex = albumPhotos.findIndex(
            (p) => p.id === lightboxPhoto.id,
          );
          const handlePrev = (e) => {
            e.stopPropagation();
            if (currentIndex > 0)
              setLightboxPhoto(albumPhotos[currentIndex - 1]);
            else setLightboxPhoto(albumPhotos[albumPhotos.length - 1]);
          };
          const handleNext = (e) => {
            e.stopPropagation();
            if (currentIndex < albumPhotos.length - 1)
              setLightboxPhoto(albumPhotos[currentIndex + 1]);
            else setLightboxPhoto(albumPhotos[0]);
          };
          return (
            <div className="fixed inset-0 z-[100] bg-black/95 backdrop-blur flex items-center justify-center p-2 sm:p-6 animate-in fade-in duration-200">
              <button
                onClick={() => setLightboxPhoto(null)}
                className="absolute top-4 right-4 text-white/50 hover:text-white p-2 z-10 transition-colors"
              >
                <X className="w-8 h-8" />
              </button>
              {albumPhotos.length > 1 && (
                <button
                  onClick={handlePrev}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-white/50 hover:text-white p-4 z-10 transition-colors"
                >
                  <ChevronLeft className="w-10 h-10" />
                </button>
              )}

              <div className="relative max-w-5xl w-full h-full flex flex-col items-center justify-center">
                <img
                  src={lightboxPhoto.fileUrl}
                  className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl"
                />
                <div className="mt-6 text-center max-w-xl">
                  <div className="mt-4 flex items-center justify-center gap-3">
                    <a
                      href={`/api/file/download?collection=gallery&id=${lightboxPhoto.id}&field=fileUrl&nama=${encodeURIComponent(lightboxPhoto.title || "Foto")}`}
                      className="flex items-center gap-2 text-xs font-bold text-white bg-emerald-500/80 hover:bg-emerald-600 px-4 py-2 rounded-lg transition-colors"
                    >
                      <DownloadCloud className="w-4 h-4" /> Unduh
                    </a>
                    {(isSuperadmin ||
                      lightboxPhoto.userId === currentUser?.id) && (
                      <>
                        <button
                          onClick={() => handleSetCover(lightboxPhoto)}
                          className="flex items-center gap-2 text-xs font-bold text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 px-4 py-2 rounded-lg transition-colors"
                        >
                          <ImageIcon className="w-4 h-4" /> Jadikan Sampul
                        </button>
                        <button
                          onClick={() => {
                            setLightboxPhoto(null);
                            setEditingPhoto(lightboxPhoto);
                            setPhotoFormData({
                              title: lightboxPhoto.title,
                              description: lightboxPhoto.description,
                            });
                          }}
                          className="flex items-center gap-2 text-xs font-bold text-white bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg transition-colors"
                        >
                          <Edit3 className="w-4 h-4" /> Edit Meta
                        </button>
                        <button
                          onClick={() => handleDeletePhoto(lightboxPhoto.id)}
                          className="flex items-center gap-2 text-xs font-bold text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 px-4 py-2 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" /> Hapus
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
              {albumPhotos.length > 1 && (
                <button
                  onClick={handleNext}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-white/50 hover:text-white p-4 z-10 transition-colors"
                >
                  <ChevronRight className="w-10 h-10" />
                </button>
              )}
            </div>
          );
        })()}

      {/* Custom Confirm Dialog */}
      {confirmDialog.isOpen && (
        <div className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[24px] w-full max-w-sm overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200 text-center p-6 md:p-8">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertTriangle className="w-8 h-8 text-red-600" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2 font-display">
              {confirmDialog.title}
            </h3>
            <p className="text-sm text-slate-600 mb-8 font-sans leading-relaxed">
              {confirmDialog.message}
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={() =>
                  setConfirmDialog((prev) => ({ ...prev, isOpen: false }))
                }
                className="flex-1 px-6 py-3.5 text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={confirmDialog.onConfirm}
                className="flex-1 px-6 py-3.5 text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-all shadow-lg shadow-red-600/20 cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
