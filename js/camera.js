/**
 * camera.js — izin kamera dan mikrofon, plus ukuran kanvas kerja.
 *
 * Wajib dijalankan lewat HTTPS atau http://localhost. Kalau dibuka sebagai
 * berkas (file://), browser menolak memberi akses kamera.
 */

/**
 * @param {{width?:number, height?:number}} [opts]
 * @returns {Promise<MediaStream>}
 */
export async function startCamera(opts = {}) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Browser ini tidak mendukung getUserMedia, atau halaman dibuka tanpa HTTPS.');
  }
  const video = {
    width: { ideal: opts.width ?? 1280 },
    height: { ideal: opts.height ?? 720 },
    facingMode: 'user',
    frameRate: { ideal: 30 },
  };
  // echoCancellation dimegakan MATI supaya suara nyanyi tidak dipotong
  // algoritma pengeras suara otomatis saat aplikasi merekam.
  const audio = {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
  };
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video, audio });
  } catch (err) {
    if (err && (err.name === 'NotAllowedError' || err.name === 'NotFoundError')) throw err;
    // Beberapa perangkat menolak permintaan audio; coba video saja lalu laporkan.
    console.warn('Permintaan video+audio gagal, mencoba video saja', err);
    stream = await navigator.mediaDevices.getUserMedia({ video });
  }
  return stream;
}

/**
 * Menyiapkan elemen video dan kanvas kerja.
 * Tinggi kanvas mengikuti rasio aspek kamera supaya gambar tidak gepeng.
 *
 * @param {HTMLVideoElement} video
 * @param {HTMLCanvasElement} canvas
 * @param {number} targetWidth
 * @returns {{w:number, h:number}}
 */
export function layoutCanvas(video, canvas, targetWidth) {
  const vw = video.videoWidth || 1280;
  const vh = video.videoHeight || 720;
  const w = Math.min(targetWidth, vw);
  const h = Math.round((vh / vw) * w);
  canvas.width = w;
  canvas.height = h;
  return { w, h };
}

/** Menghentikan semua jejak kamera dan mikrofon. */
export function stopStream(stream) {
  if (!stream) return;
  for (const track of stream.getTracks()) track.stop();
}
