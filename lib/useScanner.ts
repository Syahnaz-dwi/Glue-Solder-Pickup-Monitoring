"use client";

import { RefObject, useEffect, useRef } from "react";

/**
 * Deteksi input barcode scanner USB HID (mode keyboard).
 *
 * Scanner "mengetik" karakter jauh lebih cepat dari manusia (± 5–20 ms per
 * karakter) lalu biasanya mengirim Enter (kadang Tab, kadang tanpa akhiran).
 * Hook ini memasang listener keydown pada <form> dan:
 *  - mengenali rangkaian karakter cepat sebagai hasil scan,
 *  - meneruskan hasil scan ke onScan() bila kursor ada di kolom ber-atribut
 *    data-scan (Badge Number / Device Running),
 *  - memanggil onMisplacedScan() bila scan masuk ke kolom lain, agar isi
 *    kolom itu bisa dikembalikan seperti semula,
 *  - menahan Enter supaya form tidak tersimpan tanpa sengaja; Enter manual
 *    diteruskan ke onEnter() (dipakai untuk pindah ke kolom berikutnya).
 */

export const SCAN_MAX_AVG_GAP_MS = 35; // rata-rata jeda antar karakter maksimal
export const SCAN_MIN_LENGTH = 4; // panjang minimal hasil scan
export const SCAN_IDLE_MS = 100; // akhir scan untuk scanner tanpa Enter/Tab

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export interface ScannerHandlers {
  onScan: (target: Field, value: string) => void;
  onMisplacedScan: (target: Field, valueBeforeScan: string) => void;
  onEnter: (target: Field) => void;
}

interface Burst {
  target: Field;
  chars: string;
  times: number[];
  startValue: string;
}

function isField(el: EventTarget | null): el is Field {
  return el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;
}

function looksLikeScan(b: Burst): boolean {
  if (b.chars.length < SCAN_MIN_LENGTH) return false;
  const span = b.times[b.times.length - 1] - b.times[0];
  return span / (b.times.length - 1) <= SCAN_MAX_AVG_GAP_MS;
}

export function useScanner(formRef: RefObject<HTMLFormElement | null>, handlers: ScannerHandlers) {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;

    let burst: Burst | null = null;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;

    /** Menutup rangkaian karakter saat ini. Mengembalikan true jika itu hasil scan. */
    const finish = (): boolean => {
      clearTimeout(idleTimer);
      const b = burst;
      burst = null;
      if (!b || !looksLikeScan(b)) return false;

      if (b.target.dataset.scan) {
        handlersRef.current.onScan(b.target, b.chars.trim());
      } else {
        handlersRef.current.onMisplacedScan(b.target, b.startValue);
      }
      return true;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (!isField(target)) return; // tombol, dll. → perilaku normal

      if (e.key === "Enter" || e.key === "Tab") {
        const wasScan = finish();
        if (e.key === "Enter") {
          e.preventDefault(); // Enter tidak pernah langsung menyimpan form
          if (!wasScan) handlersRef.current.onEnter(target);
        } else if (wasScan) {
          e.preventDefault(); // akhiran Tab dari scanner: fokus diatur oleh onScan
        }
        return;
      }

      if (e.key.length !== 1 || e.ctrlKey || e.altKey || e.metaKey) return;

      const now = performance.now();
      const last = burst?.times[burst.times.length - 1] ?? 0;
      if (!burst || burst.target !== target || now - last > SCAN_MAX_AVG_GAP_MS * 3) {
        burst = { target, chars: "", times: [], startValue: target.value };
      }
      burst.chars += e.key;
      burst.times.push(now);

      clearTimeout(idleTimer);
      idleTimer = setTimeout(finish, SCAN_IDLE_MS);
    };

    form.addEventListener("keydown", onKeyDown, true);
    return () => {
      clearTimeout(idleTimer);
      form.removeEventListener("keydown", onKeyDown, true);
    };
  }, [formRef]);
}
