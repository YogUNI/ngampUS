"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";
import { useToast } from "@/components/ui/toast-provider";

type ServerAction = (formData: FormData) => void | Promise<void>;

export function ConfirmDeleteForm({
  action,
  id,
  itemName,
  fields = {},
}: {
  action: ServerAction;
  id: string;
  itemName: string;
  fields?: Record<string, string>;
}) {
  const { showToast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  async function executeDelete() {
    setLoading(true);
    try {
      const formData = new FormData();
      formData.set("id", id);
      for (const [name, value] of Object.entries(fields)) {
        formData.set(name, value);
      }
      await action(formData);
      showToast(`${itemName} berhasil dihapus!`, "delete");
      setConfirmOpen(false);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "Gagal menghapus data.";
      showToast(errorMsg, "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={loading}
        onClick={() => setConfirmOpen(true)}
        title={`Hapus ${itemName}`}
        aria-label={`Hapus ${itemName}`}
        className="grid h-9 w-9 place-items-center rounded-lg text-[var(--muted)] transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 disabled:opacity-50 cursor-pointer"
      >
        <Trash2 size={16} />
      </button>

      {mounted &&
        confirmOpen &&
        createPortal(
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 animate-in fade-in duration-150">
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => !loading && setConfirmOpen(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#1c2d22] bg-white dark:bg-[#111914] p-5 sm:p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-800/60 text-rose-600 dark:text-rose-400">
                    <AlertTriangle size={20} />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Konfirmasi Penghapusan
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tindakan ini bersifat permanen
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setConfirmOpen(false)}
                  aria-label="Tutup dialog"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-white transition"
                >
                  <X size={16} />
                </button>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Apakah kamu yakin ingin menghapus{" "}
                <strong className="font-semibold text-slate-900 dark:text-white">{itemName}</strong>?
                Data yang sudah dihapus tidak dapat dikembalikan.
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setConfirmOpen(false)}
                  className="rounded-xl border border-slate-200 dark:border-[#1c2d22] bg-slate-50 dark:bg-[#16221a] px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1d2e23] transition cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={executeDelete}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white transition active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  {loading && <Loader2 size={13} className="animate-spin" />}
                  <span>{loading ? "Menghapus..." : "Ya, Hapus"}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
