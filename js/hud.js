/**
 * hud.js — angka yang tampil di layar: FPS, latensi, nada aktif, status rekam.
 *
 * FPS dihitung dari jendela 1 detik terakhir, bukan rata-rata seumur sesi,
 * supaya penurunan performa langsung terlihat. Latensi yang dilaporkan adalah
 * latensi PEMROSESAN (dari frame diambil sampai efek selesai digambar), bukan
 * latensi kamera ke mata; batas bawah latensi kamera tidak bisa diukur dari
 * dalam halaman.
 */

export class Hud {
  constructor() {
    this.el = {
      fps: document.getElementById('fps'),
      latency: document.getElementById('latency'),
      noteLeft: document.getElementById('noteLeft'),
      noteRight: document.getElementById('noteRight'),
      status: document.getElementById('statusLine'),
      rec: document.getElementById('recBadge'),
      hits: document.getElementById('hitCount'),
    };
    this.frameTimes = [];
    this.totalHits = 0;
    this.lastPaint = 0;
    this._acc = 0;
    this._accN = 0;
  }

  /** Mencatat satu frame selesai diproses. */
  tick(nowMs, processingMs) {
    this.frameTimes.push(nowMs);
    while (this.frameTimes.length > 2 && nowMs - this.frameTimes[0] > 1000) {
      this.frameTimes.shift();
    }
    this._acc += processingMs;
    this._accN += 1;

    if (nowMs - this.lastPaint < 250) return;
    this.lastPaint = nowMs;

    const span = (nowMs - this.frameTimes[0]) / 1000;
    const fps = span > 0 ? (this.frameTimes.length - 1) / span : 0;
    const avgMs = this._accN ? this._acc / this._accN : 0;
    this._acc = 0;
    this._accN = 0;

    if (this.el.fps) {
      this.el.fps.textContent = fps.toFixed(1);
      this.el.fps.classList.toggle('warn', fps > 0 && fps < 15);
    }
    if (this.el.latency) {
      this.el.latency.textContent = `${avgMs.toFixed(0)} ms`;
    }
    if (this.el.hits) this.el.hits.textContent = String(this.totalHits);
  }

  /** Memperbarui label nada tiap tangan. */
  setNotes(states) {
    if (this.el.noteLeft) {
      this.el.noteLeft.textContent = label(states?.Left);
    }
    if (this.el.noteRight) {
      this.el.noteRight.textContent = label(states?.Right);
    }
  }

  addHit() {
    this.totalHits += 1;
  }

  resetHits() {
    this.totalHits = 0;
  }

  setStatus(text) {
    if (this.el.status) this.el.status.textContent = text;
  }

  setRecording(on) {
    if (this.el.rec) this.el.rec.hidden = !on;
  }
}

function label(st) {
  if (!st || !st.present) return 'tangan tidak terlihat';
  if (st.note.muted) {
    return st.fingers === 5 ? '5 jari — nada terakhir belum ada' : `${st.fingers} jari — bisu`;
  }
  const held = st.fingers === 5 ? '5 jari (tahan)' : `${st.fingers} jari`;
  return `${held} → ${st.note.name}`;
}
