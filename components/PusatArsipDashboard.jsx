"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  CheckCircle2,
  ChevronRight,
  Cloud,
  CloudUpload,
  Database,
  Download,
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  LogOut,
  Menu,
  Plus,
  Search,
  Trash2,
  X
} from "lucide-react";

function formatBytes(bytes) {
  const num = Number(bytes || 0);
  if (num === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(num) / Math.log(k));
  return `${parseFloat((num / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function formatDate(dateStr) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function getFileBadge(ext) {
  const clean = (ext || "").toLowerCase();
  if (clean === "pdf") {
    return {
      label: "PDF",
      bg: "bg-rose-50 text-rose-600 border-rose-200",
      pill: "bg-rose-600 text-white",
      Icon: FileText
    };
  }
  if (clean === "docx") {
    return {
      label: "DOCX",
      bg: "bg-blue-50 text-blue-600 border-blue-200",
      pill: "bg-blue-600 text-white",
      Icon: FileText
    };
  }
  if (clean === "xlsx") {
    return {
      label: "XLSX",
      bg: "bg-emerald-50 text-emerald-600 border-emerald-200",
      pill: "bg-emerald-600 text-white",
      Icon: FileSpreadsheet
    };
  }
  return {
    label: "JPG",
    bg: "bg-amber-50 text-amber-600 border-amber-200",
    pill: "bg-amber-500 text-white",
    Icon: FileImage
  };
}

export default function PusatArsipDashboard({ admin }) {
  const router = useRouter();
  const fileInputRef = useRef(null);
  const storageReqIdRef = useRef(0);

  const [buckets, setBuckets] = useState([]);
  const [selectedBucketId, setSelectedBucketId] = useState(null);
  const [folderStack, setFolderStack] = useState([]);
  const [folders, setFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchAllBuckets, setSearchAllBuckets] = useState(false);

  const [loadingBuckets, setLoadingBuckets] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [showNewBucketModal, setShowNewBucketModal] = useState(false);
  const [newBucketName, setNewBucketName] = useState("");
  const [newBucketLabel, setNewBucketLabel] = useState("");

  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");

  const [confirmDelete, setConfirmDelete] = useState(null);
  const [previewFile, setPreviewFile] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  }, []);

  const activeBucket = useMemo(
    () => buckets.find((b) => Number(b.id) === Number(selectedBucketId)) || null,
    [buckets, selectedBucketId]
  );

  const currentFolder = folderStack.length > 0 ? folderStack[folderStack.length - 1] : null;
  const currentFolderId = currentFolder ? currentFolder.id : null;

  const totalUsedBytes = useMemo(
    () => buckets.reduce((acc, b) => acc + Number(b.total_bytes || 0), 0),
    [buckets]
  );

  const fetchStorageItems = useCallback(
    async (
      targetBucketId,
      targetParentId = null,
      targetQuery = "",
      targetSearchAll = false
    ) => {
      const cleanQuery = (targetQuery || "").trim();
      if (!targetBucketId && !targetSearchAll && !cleanQuery) {
        setFolders([]);
        setFiles([]);
        setLoadingItems(false);
        return;
      }

      const reqId = ++storageReqIdRef.current;
      setLoadingItems(true);
      try {
        const params = new URLSearchParams();
        if (!targetSearchAll && targetBucketId) {
          params.set("bucketId", String(targetBucketId));
        }
        if (cleanQuery) {
          params.set("q", cleanQuery);
        } else if (targetParentId) {
          params.set("parentId", String(targetParentId));
        }
        params.set("_t", String(Date.now()));

        const res = await fetch(`/api/storage?${params.toString()}`, {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache" }
        });
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        const data = await res.json();
        if (reqId === storageReqIdRef.current) {
          setFolders(Array.isArray(data.folders) ? data.folders : []);
          setFiles(Array.isArray(data.files) ? data.files : []);
        }
      } catch {
        if (reqId === storageReqIdRef.current) {
          showToast("Gagal memuat konten penyimpanan.", "error");
        }
      } finally {
        if (reqId === storageReqIdRef.current) {
          setLoadingItems(false);
        }
      }
    },
    [router, showToast]
  );

  const fetchBuckets = useCallback(
    async (preferredBucketId = null, shouldLoadItems = false) => {
      try {
        const res = await fetch(`/api/buckets?_t=${Date.now()}`, {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache" }
        });
        if (res.status === 401) {
          router.push("/login");
          return [];
        }
        const data = await res.json();
        const list = Array.isArray(data.buckets) ? data.buckets : [];
        setBuckets(list);

        let resolvedId = null;
        if (preferredBucketId && list.some((b) => Number(b.id) === Number(preferredBucketId))) {
          resolvedId = preferredBucketId;
        } else if (selectedBucketId && list.some((b) => Number(b.id) === Number(selectedBucketId))) {
          resolvedId = selectedBucketId;
        } else if (list.length > 0) {
          resolvedId = list[0].id;
        }

        setSelectedBucketId(resolvedId);
        if (shouldLoadItems && resolvedId) {
          await fetchStorageItems(resolvedId, null, "", false);
        }
        return list;
      } catch {
        showToast("Gagal memuat daftar bucket.", "error");
        return [];
      } finally {
        setLoadingBuckets(false);
      }
    },
    [selectedBucketId, fetchStorageItems, router, showToast]
  );

  useEffect(() => {
    fetchBuckets(null, true);
  }, []);

  function handleSelectBucket(bucketId) {
    setSelectedBucketId(bucketId);
    setFolderStack([]);
    setSearchQuery("");
    setSearchAllBuckets(false);
    setMobileSidebarOpen(false);
    fetchStorageItems(bucketId, null, "", false);
  }

  function handleOpenFolder(folder) {
    const nextStack = [...folderStack, { id: folder.id, name: folder.name }];
    setSearchQuery("");
    setSearchAllBuckets(false);
    setFolderStack(nextStack);
    fetchStorageItems(selectedBucketId, folder.id, "", false);
  }

  function handleBreadcrumbClick(index) {
    setSearchQuery("");
    setSearchAllBuckets(false);
    if (index < 0) {
      setFolderStack([]);
      fetchStorageItems(selectedBucketId, null, "", false);
      return;
    }
    const nextStack = folderStack.slice(0, index + 1);
    const nextParentId = nextStack.length > 0 ? nextStack[nextStack.length - 1].id : null;
    setFolderStack(nextStack);
    fetchStorageItems(selectedBucketId, nextParentId, "", false);
  }

  function handleSearchChange(value) {
    setSearchQuery(value);
    fetchStorageItems(selectedBucketId, currentFolderId, value, searchAllBuckets);
  }

  function handleToggleSearchScope() {
    const nextScope = !searchAllBuckets;
    setSearchAllBuckets(nextScope);
    fetchStorageItems(selectedBucketId, currentFolderId, searchQuery, nextScope);
  }

  async function handleCreateBucket(e) {
    e.preventDefault();
    if (!newBucketName.trim()) return;
    try {
      const res = await fetch("/api/buckets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newBucketName,
          label: newBucketLabel || "Penyimpanan dokumen akademik"
        })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal membuat bucket.", "error");
        return;
      }
      const createdId = data.bucket?.id || null;
      setNewBucketName("");
      setNewBucketLabel("");
      setShowNewBucketModal(false);
      setFolderStack([]);
      setSearchQuery("");
      setSearchAllBuckets(false);
      await fetchBuckets(createdId, true);
      showToast(`Bucket '${data.bucket.slug}' berhasil dibuat.`);
    } catch {
      showToast("Terjadi kesalahan saat membuat bucket.", "error");
    }
  }

  async function handleCreateFolder(e) {
    e.preventDefault();
    if (!newFolderName.trim() || !selectedBucketId) return;
    try {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bucketId: selectedBucketId,
          parentId: currentFolderId,
          name: newFolderName
        })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal membuat folder.", "error");
        return;
      }
      setNewFolderName("");
      setShowNewFolderModal(false);
      await Promise.all([
        fetchStorageItems(selectedBucketId, currentFolderId, searchQuery, searchAllBuckets),
        fetchBuckets(selectedBucketId, false)
      ]);
      showToast(`Folder '${data.folder.name}' berhasil dibuat.`);
    } catch {
      showToast("Terjadi kesalahan saat membuat folder.", "error");
    }
  }

  async function handleUploadFiles(fileList) {
    if (!fileList || fileList.length === 0 || !selectedBucketId) return;
    setUploading(true);
    let successCount = 0;

    for (const file of Array.from(fileList)) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("bucketId", String(selectedBucketId));
      if (currentFolderId) {
        formData.append("folderId", String(currentFolderId));
      }

      try {
        const res = await fetch("/api/files", {
          method: "POST",
          body: formData
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(`${file.name}: ${data.error || "Gagal diunggah"}`, "error");
        } else {
          successCount += 1;
        }
      } catch {
        showToast(`Gagal mengunggah ${file.name}.`, "error");
      }
    }

    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (successCount > 0) {
      await Promise.all([
        fetchStorageItems(selectedBucketId, currentFolderId, searchQuery, searchAllBuckets),
        fetchBuckets(selectedBucketId, false)
      ]);
      showToast(`${successCount} berkas berhasil diunggah ke ${activeBucket?.slug}.`);
    }
  }

  async function executeDelete() {
    if (!confirmDelete) return;
    const { type, id, name } = confirmDelete;
    setConfirmDelete(null);

    try {
      const endpoint =
        type === "bucket"
          ? `/api/buckets/${id}`
          : type === "folder"
          ? `/api/folders/${id}`
          : `/api/files/${id}`;

      const res = await fetch(endpoint, { method: "DELETE" });
      if (!res.ok) {
        showToast(`Gagal menghapus ${name}.`, "error");
        return;
      }

      let nextBucketId = selectedBucketId;
      let nextFolderId = currentFolderId;

      if (type === "folder") {
        const idx = folderStack.findIndex((item) => Number(item.id) === Number(id));
        if (idx !== -1) {
          const sliced = folderStack.slice(0, idx);
          setFolderStack(sliced);
          nextFolderId = sliced.length > 0 ? sliced[sliced.length - 1].id : null;
        }
      } else if (type === "bucket" && Number(selectedBucketId) === Number(id)) {
        const remaining = buckets.filter((item) => Number(item.id) !== Number(id));
        nextBucketId = remaining.length > 0 ? remaining[0].id : null;
        nextFolderId = null;
        setFolderStack([]);
      }

      const list = await fetchBuckets(nextBucketId, false);
      const finalBucketId =
        nextBucketId && list.some((b) => Number(b.id) === Number(nextBucketId))
          ? nextBucketId
          : list.length > 0
          ? list[0].id
          : null;

      if (finalBucketId) {
        await fetchStorageItems(finalBucketId, nextFolderId, searchQuery, searchAllBuckets);
      } else {
        setFolders([]);
        setFiles([]);
      }

      showToast(`${type === "bucket" ? "Bucket" : type === "folder" ? "Folder" : "File"} '${name}' dihapus.`);
    } catch {
      showToast("Gagal memproses penghapusan.", "error");
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const activePathString = useMemo(() => {
    if (!activeBucket) return "";
    const sub = folderStack.map((f) => f.name).join("/");
    return sub ? `${activeBucket.slug}/${sub}/` : `${activeBucket.slug}/`;
  }, [activeBucket, folderStack]);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8FAFC] text-slate-900">
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium transition-all ${
            toast.type === "error"
              ? "bg-rose-600 text-white border-rose-500"
              : "bg-slate-900 text-white border-slate-700"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-indigo-300" />
          <span>{toast.message}</span>
        </div>
      )}

      {mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-72 bg-[#0F172A] text-slate-100 flex flex-col justify-between transition-transform duration-200 ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="p-5 flex-1 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/30">
                <Archive className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-white leading-tight">
                  PusatArsip
                </h1>
                <p className="text-[11px] text-slate-400">
                  Sistem Penyimpanan Cloud Akademik
                </p>
              </div>
            </div>
            <button
              onClick={() => setMobileSidebarOpen(false)}
              className="lg:hidden text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <button
            onClick={() => setShowNewBucketModal(true)}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-md shadow-indigo-950/50 flex items-center justify-center gap-2 transition-all active:scale-[0.99] mb-6"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Bucket</span>
          </button>

          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2 mb-2.5">
            <span>Bucket Storage ({buckets.length})</span>
            <Database className="w-3.5 h-3.5 text-indigo-400" />
          </div>

          <nav className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {loadingBuckets ? (
              <div className="text-xs text-slate-400 px-3 py-4">Memuat daftar bucket...</div>
            ) : (
              buckets.map((bucket) => {
                const isActive = Number(bucket.id) === Number(selectedBucketId) && !searchAllBuckets;
                const itemTotal = Number(bucket.folder_count || 0) + Number(bucket.file_count || 0);
                return (
                  <button
                    key={bucket.id}
                    onClick={() => handleSelectBucket(bucket.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 transition-all ${
                      isActive
                        ? "bg-indigo-600/20 border border-indigo-500/40 text-white shadow-xs"
                        : "hover:bg-slate-800/70 text-slate-300 border border-transparent"
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <HardDrive
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          isActive ? "text-indigo-400" : "text-slate-400"
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{bucket.slug}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {bucket.label}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                        isActive
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {itemTotal} item
                    </span>
                  </button>
                );
              })
            )}
          </nav>
        </div>

        <div className="p-4 m-4 rounded-xl bg-slate-900/90 border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
            <span className="text-slate-400">Total terpakai:</span>
            <Cloud className="w-3.5 h-3.5 text-indigo-400" />
          </div>
          <div className="text-xs font-bold text-white mb-2">
            {formatBytes(totalUsedBytes)} dari 10 GB ({buckets.length} bucket)
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-500 rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.max(4, (totalUsedBytes / (10 * 1024 * 1024 * 1024)) * 100))}%`
              }}
            />
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-20">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1.5 text-sm font-bold text-slate-800 flex-wrap">
              <button
                onClick={() => handleBreadcrumbClick(-1)}
                className="inline-flex items-center gap-1.5 text-indigo-600 hover:text-indigo-700"
              >
                <Database className="w-4 h-4" />
                <span>{activeBucket ? activeBucket.slug : "Pilih Bucket"}</span>
              </button>

              {folderStack.map((folder, index) => (
                <div key={folder.id} className="flex items-center gap-1.5">
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                  <button
                    onClick={() => handleBreadcrumbClick(index)}
                    className={`hover:text-indigo-600 transition ${
                      index === folderStack.length - 1 ? "text-slate-900" : "text-slate-600"
                    }`}
                  >
                    {folder.name}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative w-56 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Cari nama file atau dokumen..."
                className="w-full pl-9 pr-7 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition"
              />
              {searchQuery && (
                <button
                  onClick={() => handleSearchChange("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {searchQuery.trim() && (
              <button
                onClick={handleToggleSearchScope}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                  searchAllBuckets
                    ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {searchAllBuckets ? "Semua Bucket" : "Bucket Ini"}
              </button>
            )}

            <button
              disabled={!activeBucket}
              onClick={() => setShowNewFolderModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-slate-700 transition"
            >
              <FolderPlus className="w-4 h-4 text-indigo-600" />
              <span>Folder baru</span>
            </button>

            <button
              disabled={!activeBucket || uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-semibold text-white shadow-xs transition"
            >
              <CloudUpload className="w-4 h-4" />
              <span>{uploading ? "Mengunggah..." : "Unggah file"}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.xlsx,.jpg,.jpeg"
              onChange={(e) => handleUploadFiles(e.target.files)}
              className="hidden"
            />

            {activeBucket && (
              <button
                onClick={() =>
                  setConfirmDelete({
                    type: "bucket",
                    id: activeBucket.id,
                    name: activeBucket.slug
                  })
                }
                title="Hapus Bucket"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-rose-200 hover:bg-rose-50 text-xs font-semibold text-rose-600 transition"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">Hapus bucket</span>
              </button>
            )}

            <div className="pl-2 border-l border-slate-200 flex items-center gap-2.5">
              <div className="hidden xl:block text-right">
                <div className="text-xs font-bold text-slate-800">{admin?.name || "Administrator"}</div>
                <div className="text-[11px] text-slate-400">{admin?.email}</div>
              </div>
              <button
                onClick={handleLogout}
                title="Keluar dari Sesi"
                className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {activeBucket && !searchQuery.trim() && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200/80 rounded-2xl px-5 py-3.5 shadow-2xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{activeBucket.slug}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700">
                    {activeBucket.label}
                  </span>
                </div>
                {activeBucket.description && (
                  <p className="text-xs text-slate-500 mt-0.5">{activeBucket.description}</p>
                )}
              </div>
              <div className="text-xs text-slate-400">
                Format didukung: <span className="font-semibold text-slate-600">PDF, DOCX, XLSX, JPG</span>
              </div>
            </div>
          )}

          {activeBucket && !searchQuery.trim() && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleUploadFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
                isDragging
                  ? "border-indigo-600 bg-indigo-50/80 scale-[1.005]"
                  : "border-indigo-200 bg-indigo-50/30 hover:bg-indigo-50/60 hover:border-indigo-400"
              }`}
            >
              <div className="w-11 h-11 rounded-full bg-white border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-2.5 shadow-xs">
                <CloudUpload className="w-5 h-5" />
              </div>
              <p className="text-xs sm:text-sm text-slate-700">
                Seret file ke sini untuk mengunggah ke{" "}
                <span className="font-bold text-indigo-700">{activePathString}</span> atau klik{" "}
                <span className="font-semibold text-indigo-600 underline">Unggah file</span>
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Mendukung dokumen PDF, DOCX, XLSX, dan gambar JPG (maks. 8 MB)
              </p>
            </div>
          )}

          {searchQuery.trim() && (
            <div className="flex items-center justify-between bg-indigo-50/70 border border-indigo-200/70 rounded-xl px-4 py-2.5 text-xs">
              <span>
                Menampilkan hasil pencarian untuk{" "}
                <strong className="text-indigo-700">"{searchQuery}"</strong> (
                {searchAllBuckets ? "seluruh bucket" : activeBucket?.slug})
              </span>
              <button
                onClick={() => handleSearchChange("")}
                className="font-semibold text-indigo-700 hover:underline"
              >
                Reset pencarian
              </button>
            </div>
          )}

          {loadingItems ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Memuat struktur folder dan berkas...
            </div>
          ) : (
            <>
              {folders.length > 0 && (
                <section>
                  <h2 className="text-sm font-bold text-slate-800 mb-3">
                    Folder ({folders.length})
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {folders.map((folder) => (
                      <div
                        key={folder.id}
                        className="group bg-white border border-slate-200/90 hover:border-indigo-300 rounded-xl p-3.5 flex items-center justify-between gap-2 shadow-2xs hover:shadow-sm transition-all"
                      >
                        <button
                          onClick={() => handleOpenFolder(folder)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-500 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                            <Folder className="w-5 h-5 fill-amber-400/30" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-bold text-slate-800 truncate group-hover:text-indigo-600 transition-colors">
                              {folder.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {folder.file_count} file
                            </div>
                          </div>
                        </button>

                        <button
                          onClick={() =>
                            setConfirmDelete({
                              type: "folder",
                              id: folder.id,
                              name: folder.name
                            })
                          }
                          title="Hapus Folder"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 opacity-80 group-hover:opacity-100 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section>
                <h2 className="text-sm font-bold text-slate-800 mb-3">
                  {searchQuery.trim() ? `Hasil Dokumen (${files.length})` : `Berkas Tersimpan (${files.length})`}
                </h2>

                {files.length === 0 && folders.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
                    <p className="text-sm font-medium text-slate-500">
                      {searchQuery.trim()
                        ? "Tidak ada berkas yang cocok dengan kata kunci pencarian."
                        : "Folder ini masih kosong. Unggah file atau buat folder baru di atas."}
                    </p>
                  </div>
                ) : files.length === 0 ? (
                  <div className="bg-white border border-slate-200/80 rounded-xl p-6 text-center text-xs text-slate-400">
                    Belum ada berkas langsung di tingkat ini. Klik salah satu folder di atas untuk melihat isinya atau unggah file baru.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {files.map((file) => {
                      const badge = getFileBadge(file.extension);
                      const BadgeIcon = badge.Icon;
                      return (
                        <div
                          key={file.id}
                          className="bg-white border border-slate-200/90 hover:border-indigo-200 rounded-xl px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 shadow-2xs hover:shadow-sm transition-all"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div
                              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${badge.bg}`}
                            >
                              <BadgeIcon className="w-5 h-5" />
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wider shrink-0 ${badge.pill}`}
                            >
                              {badge.label}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                {file.name}
                              </div>
                              <div className="text-[11px] text-slate-400 flex items-center gap-2 flex-wrap">
                                <span>{formatBytes(file.size_bytes)}</span>
                                <span>•</span>
                                <span>Diunggah {formatDate(file.created_at)}</span>
                                {(searchQuery.trim() || file.folder_name) && (
                                  <>
                                    <span>•</span>
                                    <span className="text-indigo-600 font-medium">
                                      {file.bucket_slug}
                                      {file.folder_name ? ` / ${file.folder_name}` : ""}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <a
                              href={`/api/files/${file.id}?mode=download`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
                            >
                              <Download className="w-3.5 h-3.5 text-slate-500" />
                              <span>Download</span>
                            </a>

                            <button
                              onClick={() => setPreviewFile(file)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 text-xs font-semibold text-slate-700 transition"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Preview</span>
                            </button>

                            <button
                              onClick={() =>
                                setConfirmDelete({
                                  type: "file",
                                  id: file.id,
                                  name: file.name
                                })
                              }
                              title="Hapus File"
                              className="p-2 rounded-lg border border-rose-100 bg-rose-50/50 hover:bg-rose-100 text-rose-600 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </main>
      </div>

      {showNewBucketModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">Buat Bucket Storage Baru</h3>
              <button
                onClick={() => setShowNewBucketModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateBucket} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Bucket
                </label>
                <div className="flex items-center rounded-xl border border-slate-300 overflow-hidden focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-600">
                  <span className="px-3 py-2.5 bg-slate-100 text-xs font-bold text-slate-600 border-r border-slate-300">
                    bucket-
                  </span>
                  <input
                    type="text"
                    required
                    value={newBucketName}
                    onChange={(e) => setNewBucketName(e.target.value)}
                    placeholder="contoh: keuangan"
                    className="flex-1 px-3 py-2.5 text-sm focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sub-label / Fungsi Bucket
                </label>
                <input
                  type="text"
                  value={newBucketLabel}
                  onChange={(e) => setNewBucketLabel(e.target.value)}
                  placeholder="Contoh: Penyimpanan laporan keuangan"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewBucketModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white"
                >
                  Simpan Bucket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showNewFolderModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">Buat Folder Baru</h3>
              <button
                onClick={() => setShowNewFolderModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateFolder} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lokasi Tujuan
                </label>
                <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-indigo-700">
                  {activePathString}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Folder
                </label>
                <input
                  type="text"
                  required
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Contoh: Data_Mahasiswa_2026"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewFolderModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white"
                >
                  Buat Folder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-sm w-full p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Konfirmasi Penghapusan</h3>
            <p className="text-xs text-slate-500 mt-1.5">
              Anda yakin ingin menghapus{" "}
              <span className="font-bold text-slate-800">{confirmDelete.name}</span>? Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex justify-center gap-2.5 mt-5">
              <button
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                onClick={executeDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {previewFile && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-4xl w-full overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate">{previewFile.name}</h3>
                <p className="text-[11px] text-slate-400">
                  Ukuran: {formatBytes(previewFile.size_bytes)} • Format: {previewFile.extension.toUpperCase()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`/api/files/${previewFile.id}?mode=download`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh</span>
                </a>
                <button
                  onClick={() => setPreviewFile(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-100 p-4 overflow-auto flex items-center justify-center min-h-[420px]">
              {previewFile.extension === "pdf" ? (
                <iframe
                  src={`/api/files/${previewFile.id}?mode=inline`}
                  title={previewFile.name}
                  className="w-full h-[65vh] rounded-xl bg-white border border-slate-200"
                />
              ) : previewFile.extension === "jpg" ? (
                <img
                  src={`/api/files/${previewFile.id}?mode=inline`}
                  alt={previewFile.name}
                  className="max-h-[65vh] rounded-xl shadow-md object-contain bg-white"
                />
              ) : (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center max-w-md">
                  <FileSpreadsheet className="w-12 h-12 text-indigo-600 mx-auto mb-3" />
                  <h4 className="text-sm font-bold text-slate-900">
                    Pratinjau Dokumen {previewFile.extension.toUpperCase()}
                  </h4>
                  <p className="text-xs text-slate-500 mt-1.5 mb-4">
                    Berkas berformat <strong>.{previewFile.extension}</strong> siap diunduh untuk dibuka menggunakan Microsoft Office / aplikasi pengolah dokumen.
                  </p>
                  <a
                    href={`/api/files/${previewFile.id}?mode=download`}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white"
                  >
                    <Download className="w-4 h-4" />
                    <span>Unduh Berkas Sekarang</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}