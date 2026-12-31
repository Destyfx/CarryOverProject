'use client';

import { useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import { AppState } from '@/lib/types';
import { exportBackupJSON, parseBackupJSON } from '@/lib/storage';

interface BackupModalProps {
  open: boolean;
  state: AppState;
  onClose: () => void;
  onImportState: (next: AppState) => void;
  onLoadExamples: () => void;
  onResetAll: () => void;
}

export default function BackupModal({
  open,
  state,
  onClose,
  onImportState,
  onLoadExamples,
  onResetAll,
}: BackupModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  function handleDownload() {
    const json = exportBackupJSON(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `carryover-2027-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Backup file downloaded.');
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupJSON(text);
      if (!parsed) {
        setNotice('That file did not look like a Carryover backup.');
        return;
      }
      onImportState(parsed);
      setNotice('Backup restored.');
      setTimeout(onClose, 600);
    } catch {
      setNotice('Could not read that file.');
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Your saved progress"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white border border-[#DFE3E0] p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-medium text-[#1E2421]">
              Your saved progress
            </h2>
            <p className="text-sm text-[#525C57] mt-1">
              Everything saves automatically in this browser. Download a backup
              anytime if you want to move devices.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#525C57] hover:bg-[#EDF0ED] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {notice && (
          <p className="rounded-lg bg-[#E9F0ED] px-3.5 py-2.5 text-sm text-[#24473D]">
            {notice}
          </p>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleDownload}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#2F5D50] px-4 min-h-[44px] text-sm font-medium text-white hover:bg-[#264D42] cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download JSON backup</span>
          </button>

          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#DFE3E0] bg-white px-4 min-h-[44px] text-sm font-medium text-[#1E2421] hover:bg-[#F6F7F6] cursor-pointer"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Restore from backup</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onLoadExamples();
              onClose();
            }}
            className="w-full rounded-lg bg-[#EDF0ED] px-4 min-h-[44px] text-sm font-medium text-[#1E2421] hover:bg-[#DFE3E0] cursor-pointer"
          >
            Load example 2026 goals
          </button>
        </div>

        <div className="border-t border-[#DFE3E0] pt-4">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 text-xs text-[#525C57] hover:text-[#1E2421] cursor-pointer min-h-[36px]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Start over with a blank slate</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#525C57]">
                Clear all saved goals on this device?
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                  onClose();
                }}
                className="rounded-md bg-[#F5F0E5] px-3 py-1.5 text-xs font-medium text-[#5C441A] cursor-pointer"
              >
                Yes, clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-md px-3 py-1.5 text-xs text-[#525C57] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
