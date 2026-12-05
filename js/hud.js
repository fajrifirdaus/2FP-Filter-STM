/**
 * hud.js — pengelolaan angka & indikator layar yang hemat DOM.
 *
 * Prinsip hemat FPS:
 *  - FPS & latensi diperbarui setiap 250 ms, bukan tiap frame.
 *  - Label nada & sorotan 8 tuts tangga nada hanya menyentuh DOM kalau nilainya
 *    benar-benar berubah (dirty check).
 */

export class Hud {
  constructor() {
    this.el = {
      fps: document.getElementById('fps'),
      latency: document.getElementById('latency'),
      noteLeft: document.getElementById('noteLeft'),
      noteRight: document.getElementById('noteRight'),
      status: document.getElementById('statusLine'),
      statusDetail: document.getElementById('statusDetail'),
      statusDot: document.getElementById('statusDot'),
      rec: document.getElementById('recBadge'),
      recTimer: document.getElementById('recTimer'),
      hits: document.getElementById('hitCount'),
      toast: document.getElementById('stageToast'),
      scaleKeys: Array.from(document.querySelectorAll('.scale-key')),
    };
    this.frameTimes = [];
    this.totalHits = 0;
    this.lastPaint = 0;
    this._acc = 0;
    this._accN = 0;

    this._lastLeftText = '';
    this._lastRightText = '';
    this._lastSelLeft = -2;
    this._lastSelRight = -2;
    this._lastTarget = -2;
    this._recStart = 0;
    this._recording = false;
    this._toastTimer = 0;
    this._hitTimers = new Map();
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
    if (this.el.hits) {
      this.el.hits.textContent = String(this.totalHits);
    }
    if (this._recording && this.el.recTimer) {
      const sec = Math.max(0, Math.floor((nowMs - this._recStart) / 1000));
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      this.el.recTimer.textContent = `${mm}:${ss}`;
    }
  }

  /** Memperbarui label nada tiap tangan dan sorotan strip 8 nada (hemat DOM). */
  setNotes(states) {
    const leftText = label('Kiri', states?.Left);
    const rightText = label('Kanan', states?.Right);

    if (this.el.noteLeft && leftText !== this._lastLeftText) {
      this._lastLeftText = leftText;
      this.el.noteLeft.textContent = leftText;
      this.el.noteLeft.classList.toggle('active', Boolean(states?.Left?.present && !states.Left.note.muted));
    }
    if (this.el.noteRight && rightText !== this._lastRightText) {
      this._lastRightText = rightText;
      this.el.noteRight.textContent = rightText;
      this.el.noteRight.classList.toggle('active', Boolean(states?.Right?.present && !states.Right.note.muted));
    }

    const selL = states?.Left?.present && !states.Left.note.muted ? states.Left.note.index : -1;
    const selR = states?.Right?.present && !states.Right.note.muted ? states.Right.note.index : -1;
    if (selL !== this._lastSelLeft || selR !== this._lastSelRight) {
      this._lastSelLeft = selL;
      this._lastSelRight = selR;
      for (const btn of this.el.scaleKeys) {
        const idx = Number(btn.dataset.note);
        btn.classList.toggle('selected', idx === selL || idx === selR);
      }
    }
  }

  /** Menyorot nada target dari Panduan Lagu pada strip 8 nada. */
  setTargetNote(noteIndex) {
    if (noteIndex === this._lastTarget) return;
    this._lastTarget = noteIndex;
    for (const btn of this.el.scaleKeys) {
      btn.classList.toggle('target', Number(btn.dataset.note) === noteIndex);
    }
  }

  /** Memicu kilau singkat pada tuts tangga nada saat ketukan berbunyi. */
  flashNote(noteIndex) {
    const btn = this.el.scaleKeys[noteIndex];
    if (!btn) return;
    btn.classList.add('hit');
    clearTimeout(this._hitTimers.get(noteIndex));
    this._hitTimers.set(
      noteIndex,
      setTimeout(() => btn.classList.remove('hit'), 220),
    );
  }

  addHit() {
    this.totalHits += 1;
  }

  resetHits() {
    this.totalHits = 0;
    if (this.el.hits) this.el.hits.textContent = '0';
  }

  setStatus(text, state = null) {
    if (this.el.status) {
      this.el.status.textContent = text;
      this.el.status.title = text;
    }
    if (this.el.statusDetail) {
      this.el.statusDetail.textContent = text;
    }
    if (this.el.statusDot && state) {
      this.el.statusDot.dataset.state = state;
    }
  }

  setRecording(on) {
    this._recording = Boolean(on);
    if (on) {
      this._recStart = performance.now();
      if (this.el.recTimer) this.el.recTimer.textContent = '00:00';
    }
    if (this.el.rec) this.el.rec.hidden = !on;
    if (this.el.statusDot) {
      this.el.statusDot.dataset.state = on ? 'rec' : this.el.statusDot.dataset.state === 'rec' ? 'live' : this.el.statusDot.dataset.state;
    }
  }

  /** Menampilkan pemberitahuan singkat di panggung. */
  toast(text, durationMs = 2200) {
    if (!this.el.toast) return;
    this.el.toast.textContent = text;
    this.el.toast.hidden = false;
    this.el.toast.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.el.toast.classList.remove('show');
      this._toastTimer = setTimeout(() => {
        this.el.toast.hidden = true;
      }, 180);
    }, durationMs);
  }
}

function label(prefix, st) {
  if (!st || !st.present) return `${prefix}: —`;
  if (st.note.muted) {
    return st.fingers === 5 ? `${prefix}: 5 jari (belum ada nada)` : `${prefix}: ${st.fingers} jari (bisu)`;
  }
  const held = st.fingers === 5 ? '5 (tahan)' : `${st.fingers} jari`;
  return `${prefix}: ${held} → ${st.note.name}`;
}
