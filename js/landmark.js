/**
 * landmark.js — pembungkus MediaPipe HandLandmarker.
 *
 * Berkas ini hanya mengurus model: memuat aset lokal, menjalankan deteksi per
 * frame, dan mengembalikan data tangan dalam bentuk sederhana. Tidak ada
 * gambar, tidak ada suara.
 *
 * Catatan penting (jebakan yang sudah pernah kena):
 *  - Mode VIDEO mewajibkan timestamp naik KETAT. Satu timestamp mundur atau
 *    sama membuat graph internal error dan landmarker tidak pulih sendiri.
 *    Karena itu timestamp dipaksa monoton di sini.
 *  - Path aset dibuat absolut terhadap halaman, karena FilesetResolver
 *    menyisipkan <script> dan model di-fetch dari halaman. Path relatif
 *    'assets/' salah kalau aplikasi dipasang di subfolder (mis. GitHub Pages).
 */

const ASET = new URL('assets/', document.baseURI).href;
const MODEL = 'hand_landmarker.task';

/** Indeks landmark yang dipakai aplikasi ini. */
export const LM = {
  WRIST: 0,
  THUMB_TIP: 4,
  INDEX_PIP: 6,
  INDEX_TIP: 8,
  MIDDLE_TIP: 12,
  RING_TIP: 16,
  PINKY_TIP: 20,
};

let landmarker = null;
let loading = null;
let lastTs = 0;

/**
 * Memuat model sekali saja (idempoten).
 * @param {(msg:string)=>void} [onStatus] Pemanggil pesan status untuk HUD.
 * @returns {Promise<object>} instance HandLandmarker
 */
export async function ensureLandmarker(onStatus = () => {}) {
  if (landmarker) return landmarker;
  if (loading) return loading;

  loading = (async () => {
    onStatus('memuat vision_bundle.mjs');
    const bundle = await import(new URL('assets/vision_bundle.mjs', document.baseURI).href);
    onStatus('memuat WASM');
    const fileset = await bundle.FilesetResolver.forVisionTasks(ASET + 'wasm');
    onStatus('memuat model tangan');
    const made = await bundle.HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: ASET + MODEL, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    landmarker = made;
    onStatus('model siap');
    return made;
  })();

  return loading;
}

/**
 * Menjalankan deteksi pada satu elemen video.
 *
 * @param {HTMLVideoElement} video
 * @param {number} tMs Waktu frame (ms). Akan dipaksa naik monoton.
 * @returns {Promise<Array<{side:'Left'|'Right', lm:Array, score:number}>>}
 */
export async function detectHands(video, tMs) {
  if (!landmarker) return [];
  if (!video.videoWidth) return [];
  const ts = Math.max(tMs, lastTs + 1);
  lastTs = ts;
  let res;
  try {
    res = landmarker.detectForVideo(video, ts);
  } catch (err) {
    console.warn('detectForVideo gagal, timestamp di-reset', err);
    lastTs = 0;
    return [];
  }
  if (!res || !res.landmarks) return [];
  const out = [];
  for (let i = 0; i < res.landmarks.length; i += 1) {
    const cat = res.handedness?.[i]?.[0];
    out.push({
      side: cat?.categoryName === 'Right' ? 'Right' : 'Left',
      score: cat?.score ?? 0,
      lm: res.landmarks[i],
    });
  }
  return out;
}

/** Melepas model dari memori GPU. */
export function closeLandmarker() {
  try {
    landmarker?.close?.();
  } catch (_) {
    /* diabaikan, hanya pembersihan */
  }
  landmarker = null;
  loading = null;
  lastTs = 0;
}
