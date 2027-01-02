'use strict';
const EPSILON = 1e-10;

/* ===== Helper matriks ===== */
const MatrixUtils = {
  create: (rows, cols, fill = 0) =>
    Array.from({ length: rows }, () => Array(cols).fill(fill)),
  clone: (m) => m.map((row) => [...row]),
  identity(n) {
    const I = this.create(n, n);
    for (let i = 0; i < n; i++) I[i][i] = 1;
    return I;
  },
  augment: (A, B) => A.map((row, i) => [...row, ...B[i]]),
  normalizeZero: (v) => (Math.abs(v) < EPSILON ? 0 : v),
  formatNumber(v) {
    const x = this.normalizeZero(v);
    return x === 0 ? '0' : String(Number(x.toPrecision(10)));
  },
  // Pecahan sederhana; kembali ke desimal jika penyebut melebihi batas
  toFraction(val, maxDenominator = 1000) {
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    const x = this.normalizeZero(val);
    for (let d = 1; d <= maxDenominator; d++) {
      const n = Math.round(x * d);
      if (Math.abs(x - n / d) < EPSILON && (n !== 0 || x === 0)) {
        const g = gcd(Math.abs(n), d);
        return d === g ? String(n / g) : `${n / g}/${d / g}`;
      }
    }
    return this.formatNumber(x);
  },
  swapRows(m, r1, r2) {
    [m[r1], m[r2]] = [m[r2], m[r1]];
  },
  // Menerima bilangan bulat, desimal, atau pecahan "a/b" (mis. -3/4, 1,5/2)
  parseEntry(text) {
    const pattern = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)([eE][+-]?\d+)?$/;
    const parts = String(text).replace(/\u2212/g, '-').split('/').map((p) => p.trim());
    if (parts.length > 2 || !parts.every((p) => pattern.test(p))) return { value: NaN };
    const [num, den = 1] = parts.map((p) => Number(p.replace(',', '.')));
    if (den === 0) return { value: NaN, zeroDen: true };
    return { value: num / den };
  },
  validateMatrix(raw) {
    const invalid = [];
    const matrix = raw.map((row, r) => row.map((cell, c) => {
      const { value: v, zeroDen } = this.parseEntry(cell);
      if (!Number.isFinite(v)) invalid.push({ r, c, empty: String(cell).trim() === '', zeroDen });
      return v;
    }));
    return { matrix, invalid };
  },
};

const makeStep = (M, text, reason, rows = [], pivot = null, swap = false) =>
  ({ text, reason, rows, pivot, swap, matrix: MatrixUtils.clone(M) });

/* ===== Algoritma inti (tanpa DOM) ===== */
const LinearAlgebra = {
  /* --- Operasi baris dasar --- */
  _subtractRow(M, r, p, factor) {
    M[r] = M[r].map((v, c) => MatrixUtils.normalizeZero(v - factor * M[p][c]));
  },

  /* --- Perhitungan MEBT --- */
  mebt(matrix, pivotLimit = matrix[0].length) {
    const fmt = (v) => MatrixUtils.formatNumber(v);
    const M = MatrixUtils.clone(matrix).map((row) => row.map(MatrixUtils.normalizeZero));
    const pivotCols = [];
    const steps = [];
    let p = 0;
    for (let col = 0; col < pivotLimit && p < M.length; col++) {
      let max = p;
      for (let r = p + 1; r < M.length; r++) {
        if (Math.abs(M[r][col]) > Math.abs(M[max][col])) max = r;
      }
      if (Math.abs(M[max][col]) < EPSILON) continue;
      if (max !== p) {
        MatrixUtils.swapRows(M, p, max);
        steps.push(makeStep(M, `B${p + 1} ↔ B${max + 1}`, `Menukar baris agar nilai mutlak terbesar di kolom ${col + 1} menjadi elemen pivot.`, [p, max], [p, col], true));
      }
      const pivot = M[p][col];
      if (pivot !== 1) {
        M[p] = M[p].map((v) => MatrixUtils.normalizeZero(v / pivot));
        steps.push(makeStep(M, `B${p + 1} ← B${p + 1} / (${fmt(pivot)})`, `Membagi baris ${p + 1} untuk membuat satu utama pada kolom ${col + 1}.`, [p], [p, col]));
      }
      M[p][col] = 1;
      for (let r = 0; r < M.length; r++) {
        const f = M[r][col];
        if (r === p || f === 0) continue;
        this._subtractRow(M, r, p, f);
        M[r][col] = 0;
        steps.push(makeStep(M, `B${r + 1} ← B${r + 1} − (${fmt(f)})·B${p + 1}`, `Menolkan elemen ${r < p ? 'di atas' : 'di bawah'} satu utama kolom ${col + 1}.`, [r], [p, col]));
      }
      pivotCols.push(col);
      p++;
    }
    const freeCols = [...Array(pivotLimit).keys()].filter((c) => !pivotCols.includes(c));
    return { result: M, pivotCols, freeCols, steps };
  },

  /* --- Perhitungan Determinan --- */
  determinant(matrix) {
    const n = matrix.length;
    if (n !== matrix[0].length) {
      return { error: 'Determinan hanya dapat dihitung untuk matriks persegi (jumlah baris harus sama dengan jumlah kolom).' };
    }
    const M = MatrixUtils.clone(matrix);
    const steps = [];
    let det = 1;
    for (let i = 0; i < n; i++) {
      let max = i;
      for (let r = i + 1; r < n; r++) {
        if (Math.abs(M[r][i]) > Math.abs(M[max][i])) max = r;
      }
      if (Math.abs(M[max][i]) < EPSILON) {
        steps.push(makeStep(M, 'det = 0', `Kolom ${i + 1} tidak memiliki elemen pivot tak nol.`));
        return { value: 0, steps };
      }
      if (max !== i) {
        MatrixUtils.swapRows(M, i, max);
        det = -det;
        steps.push(makeStep(M, `B${i + 1} ↔ B${max + 1}`, 'Menukar dua baris membalik tanda determinan.', [i, max], [i, i], true));
      }
      det *= M[i][i];
      steps.push(makeStep(M, `Pivot ${i + 1} = ${MatrixUtils.formatNumber(M[i][i])}`, 'Elemen diagonal utama ini ikut dikalikan ke nilai determinan.', [], [i, i]));
      for (let r = i + 1; r < n; r++) {
        const f = M[r][i] / M[i][i];
        if (f === 0) continue;
        this._subtractRow(M, r, i, f);
        steps.push(makeStep(M, `B${r + 1} ← B${r + 1} − (${MatrixUtils.formatNumber(f)})·B${i + 1}`, `Menolkan elemen di bawah pivot kolom ${i + 1}; nilai determinan tetap.`, [r], [i, i]));
      }
    }
    return { value: MatrixUtils.normalizeZero(det), steps };
  },

  /* --- Perhitungan Invers Matriks --- */
  inverse(matrix) {
    const n = matrix.length;
    if (n !== matrix[0].length) {
      return { error: 'Matriks non-persegi tidak memiliki invers. Samakan jumlah baris dan kolom.' };
    }
    const singular = { result: null, isSingular: true, steps: [] };
    if (this.determinant(matrix).value === 0) return singular;
    const R = this.mebt(MatrixUtils.augment(matrix, MatrixUtils.identity(n)), n);
    if (R.pivotCols.length < n) return singular;
    return { result: R.result.map((row) => row.slice(n)), isSingular: false, steps: R.steps };
  },

  /* --- Perhitungan Solusi SPL --- */
  solveSPL(augmented, fmt = (v) => MatrixUtils.formatNumber(v)) {
    const n = augmented[0].length - 1;
    const { result: M, pivotCols, freeCols, steps } = this.mebt(augmented, n);
    const bad = M.find((row) => row.slice(0, n).every((v) => v === 0) && Math.abs(row[n]) >= EPSILON);
    if (bad) {
      return {
        status: 'inconsistent', solution: null, freeVars: [], steps,
        message: `SPL tidak konsisten (tidak ada solusi) karena muncul baris yang kontradiktif: 0 = ${fmt(bad[n])}.`,
      };
    }
    if (freeCols.length === 0) {
      return {
        status: 'unique', solution: pivotCols.map((_, i) => M[i][n]), freeVars: [], steps,
        message: 'SPL memiliki solusi tunggal (unik).',
      };
    }
    const params = freeCols.map((_, i) => `t${i + 1}`);
    const solution = Array(n);
    freeCols.forEach((c, i) => { solution[c] = params[i]; });
    pivotCols.forEach((c, row) => {
      let expr = fmt(M[row][n]);
      freeCols.forEach((f, i) => {
        const k = -M[row][f];
        if (k === 0) return;
        const abs = fmt(Math.abs(k));
        const term = (abs === '1' ? '' : abs.includes('/') ? `(${abs})` : abs) + params[i];
        if (expr === '0') expr = (k < 0 ? '-' : '') + term;
        else expr += (k < 0 ? ' - ' : ' + ') + term;
      });
      solution[c] = expr;
    });
    return {
      status: 'infinite', solution, steps,
      freeVars: freeCols.map((c) => `x${c + 1}`),
      message: `SPL memiliki tak hingga banyak solusi, dengan parameter ${params.join(', ')} ∈ ℝ.`,
    };
  },
};

/* ===== Mesin diagnosis ===== */
const MatrixExplainer = {
  dependency(A) {
    const zero = (v) => Math.abs(v) < EPSILON;
    for (let i = 0; i < A.length; i++) if (A[i].every(zero)) return `Baris ${i + 1} seluruhnya nol.`;
    for (let j = 0; j < A[0].length; j++) if (A.every((r) => zero(r[j]))) return `Kolom ${j + 1} seluruhnya nol.`;
    for (let i = 0; i < A.length; i++) for (let k = i + 1; k < A.length; k++) {
      const p = A[i].findIndex((v) => !zero(v));
      const f = A[k][p] / A[i][p];
      if (A[k].every((v, j) => zero(v - f * A[i][j]))) return `Baris ${k + 1} merupakan ${MatrixUtils.formatNumber(f)} kali baris ${i + 1} (bergantung linear).`;
    }
    return 'Ada baris yang merupakan kombinasi linear dari baris lain, sehingga satu utamanya berkurang.';
  },

  analyze(op, input, out, fmt) {
    const spl = op === 'spl';
    const A = spl ? input.map((r) => r.slice(0, -1)) : input;
    const m = A.length, n = A[0].length;
    const { pivotCols, freeCols } = LinearAlgebra.mebt(A);
    const rank = pivotCols.length;
    const cols = (list) => list.map((c) => c + 1).join(', ');
    const paren = (v) => (v < 0 ? `(${fmt(v)})` : fmt(v));
    const chips = [`${m}×${n}`, `Rank ${rank}`];
    const sections = [];
    const add = (title, text) => sections.push([title, text]);

    if (spl) {
      const eq = input.map((row) => `${row.slice(0, n).map((v, j) => `${paren(v)}·x${j + 1}`).join(' + ')} = ${fmt(row[n])}`);
      add('Apa yang dicari', `Nilai x1 sampai x${n} yang memenuhi semua persamaan berikut sekaligus:<br>${eq.join('<br>')}`);
    } else {
      add('Matriks yang dianalisis', `Matriks ini berordo ${m}×${n} (${m} baris dan ${n} kolom). Operasi baris elementer (OBE) digunakan untuk menyederhanakannya tanpa mengubah himpunan solusi.`);
    }

    add('Mencari satu utama (pivot)', `Satu utama adalah elemen tak nol pertama pada suatu baris yang telah dijadikan 1. ${rank
      ? `Eliminasi menghasilkan ${rank} satu utama pada kolom ${cols(pivotCols)}. Jadi rank = ${rank}, artinya ada ${rank} baris yang bebas linear.`
      : 'Seluruh elemen nol, sehingga tidak ada satu utama dan rank = 0.'}${rank < m ? ` Sisa ${m - rank} baris menjadi nol karena merupakan kombinasi linear dari baris lainnya (bergantung linear).` : ''}`);

    add(spl ? 'Variabel bebas' : 'Nolitas (Nullity)', freeCols.length
      ? `Kolom ${cols(freeCols)} tidak memiliki satu utama. Nolitas = jumlah kolom − rank = ${n} − ${rank} = ${n - rank}. Artinya ${spl ? (out.status === 'inconsistent' ? 'koefisien tidak cukup untuk menentukan semua variabel, dan konsistensi sistem bergantung pada ruas kanan' : 'variabel pada kolom tersebut menjadi parameter bebas, lalu variabel lainnya mengikuti') : `terdapat ${n - rank} vektor bebas linear pada ruang nol (solusi A·x = 0)`}.`
      : `Semua ${n} kolom memiliki satu utama, jadi nolitas = ${n} − ${rank} = 0. ${spl ? 'Tidak ada variabel bebas.' : 'Satu-satunya solusi A·x = 0 adalah solusi trivial (x = 0).'}`);

    if (m === n) {
      chips.push('Persegi');
      const all = (test) => A.every((r, i) => r.every((v, j) => test(v, i, j)));
      const upper = all((v, i, j) => i <= j || v === 0);
      const lower = all((v, i, j) => i >= j || v === 0);
      if (all((v, i, j) => v === (i === j ? 1 : 0))) chips.push('Identitas');
      if (upper && lower) chips.push('Diagonal');
      else if (upper) chips.push('Segitiga atas');
      else if (lower) chips.push('Segitiga bawah');
      if (all((v, i, j) => Math.abs(v - A[j][i]) < EPSILON)) chips.push('Simetris');
      const det = LinearAlgebra.determinant(A).value;
      if (det === 0) {
        chips.push('Singular');
        add('Determinan', `det(A) = 0, sehingga matriks bersifat singular dan tidak memiliki invers. ${rank < n ? `Penyebabnya: ${this.dependency(A)}` : 'Nilainya berada di bawah toleransi 1e-10.'}`);
      } else {
        add('Determinan', `det(A) = ${fmt(det)} ≠ 0, sehingga matriks tak singular (memiliki invers). Secara geometris, transformasinya menskalakan ukuran (panjang, luas, atau volume) sebesar ${fmt(Math.abs(det))}${det < 0 ? ' dan membalik orientasi ruang' : ''}.`);
      }
    }

    if (spl) {
      const shape = n === 2 ? 'garis' : n === 3 ? 'bidang' : n === 1 ? 'persamaan' : 'hiperbidang';
      if (out.status === 'unique') {
        const checks = input.map((row, i) => {
          const left = row.slice(0, n).map((v, j) => `${paren(v)}·${paren(out.solution[j])}`).join(' + ');
          return `Persamaan ${i + 1}: ${left} = ${fmt(row[n])}`;
        });
        add('Kesimpulan: solusi tunggal (unik)', `Tidak ada baris kontradiktif dan tidak ada variabel bebas, sehingga semua ${shape} berpotongan di satu titik: ${out.solution.map((v, i) => `x${i + 1} = ${fmt(v)}`).join(', ')}.`);
        add('Cek dengan substitusi', checks.join('<br>'));
      } else if (out.status === 'infinite') {
        add('Kesimpulan: solusi banyak (tak hingga)', `Tidak ada baris kontradiktif, tetapi terdapat ${n - rank} variabel bebas. Setiap nilai parameter menghasilkan satu solusi yang memenuhi, sehingga ${shape} berimpit atau berpotongan di banyak titik.`);
      } else {
        add('Kesimpulan: tidak ada solusi', `${out.message} Pernyataan tersebut mustahil benar, sehingga persamaan-persamaannya saling bertentangan dan ${shape} tidak memiliki titik potong bersama.`);
      }
    } else if (op === 'inv' && !out.isSingular) {
      add('Proses invers (Gauss-Jordan)', 'Matriks identitas disandingkan di sebelah kanan A membentuk matriks diperbesar [A | I]. Saat sisi kiri direduksi menjadi I, operasi baris yang sama mengubah sisi kanan menjadi A⁻¹.');
    } else if (op === 'det' && out.value !== 0) {
      add('Cara determinannya dihitung', 'Matriks diubah menjadi segitiga atas, lalu seluruh elemen diagonal utamanya dikalikan. Setiap pertukaran baris membalik tanda determinan.');
    }
    return { chips, sections };
  },
};

/* ===== Riwayat sesi ===== */
const HistoryManager = {
  items: [],
  add(op, data, raw) {
    const key = JSON.stringify([op, data]);
    this.items = [{ key, op, data: MatrixUtils.clone(data), raw }, ...this.items.filter((h) => h.key !== key)].slice(0, 5);
  },
};

const CONTEXT = {
  mebt: ['Reduksi baris', 'Sederhanakan matriks ke bentuk eselon baris tereduksi.'],
  det: ['Determinan', 'Hitung det(A) dan periksa apakah matriks singular atau tak singular.'],
  inv: ['Invers', 'Cari matriks balikan A⁻¹ dengan metode Gauss-Jordan.'],
  spl: ['Sistem persamaan linear', 'Tentukan solusi SPL: tunggal, tak hingga, atau tidak ada solusi.'],
};

/* ===== Antarmuka ===== */
const UIController = {
  op: 'mebt',
  sizes: { matrix: [3, 3], spl: [3, 3] }, // SPL: [persamaan, variabel]
  $: (id) => document.getElementById(id),

  init() {
    this.$('tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      this.op = btn.dataset.op;
      for (const b of this.$('tabs').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === btn));
      this.syncControls();
    });
    ['rows', 'cols'].forEach((id) => this.$(id).addEventListener('change', () => this.resize()));
    this.$('solve').addEventListener('click', () => this.solve());
    this.$('grid').addEventListener('keydown', (e) => { if (e.key === 'Enter') this.solve(); });
    this.$('reset').addEventListener('click', () => {
      this.$('grid').querySelectorAll('input').forEach((i) => { i.value = ''; i.removeAttribute('aria-invalid'); });
      this.message('Isi semua sel, lalu tekan Hitung.');
    });
    this.bindExtras();
    this.syncControls();
  },

  get key() { return this.op === 'spl' ? 'spl' : 'matrix'; },

  syncControls() {
    const spl = this.op === 'spl';
    const [r, c] = this.sizes[this.key];
    this.$('rowLabel').textContent = spl ? 'Persamaan' : 'Baris';
    this.$('colLabel').textContent = spl ? 'Variabel' : 'Kolom';
    this.$('rows').max = spl ? 4 : 10;
    this.$('cols').max = spl ? 5 : 10;
    this.$('rows').value = r;
    this.$('cols').value = c;
    this.renderGrid();
    this.message('Isi semua sel, lalu tekan Hitung.');
    const [title, desc] = CONTEXT[this.op];
    this.$('context').innerHTML = `<div><h2>${title}</h2><p class="muted">${desc}</p></div>`;
    this.movePill();
  },

  movePill() {
    const b = this.$('tabs').querySelector('[aria-pressed="true"]');
    Object.assign(this.$('pill').style, {
      width: `${b.offsetWidth}px`, height: `${b.offsetHeight}px`,
      transform: `translate(${b.offsetLeft}px, ${b.offsetTop}px)`,
    });
  },

  num(v) {
    return this.$('fraction').checked ? MatrixUtils.toFraction(v) : MatrixUtils.formatNumber(v);
  },

  load(op, data, raw = data) {
    this.sizes[op === 'spl' ? 'spl' : 'matrix'] = [data.length, data[0].length - (op === 'spl' ? 1 : 0)];
    this.$('tabs').querySelector(`[data-op="${op}"]`).click();
    this.fill((r, c) => raw[r][c]);
  },

  renderHistory() {
    this.$('history').innerHTML = HistoryManager.items.map((h, i) =>
      `<button type="button" data-history="${i}">${CONTEXT[h.op][0]} ${h.data.length}×${h.data[0].length}: ${h.raw[0].slice(0, 3).map((v) => v.trim()).join(', ')}…</button>`).join('');
  },

  cross(cell) {
    const grid = this.$('grid');
    grid.querySelectorAll('.cross').forEach((e) => e.classList.remove('cross'));
    if (!cell) return;
    [...cell.parentElement.cells].forEach((c) => c.classList.add('cross'));
    grid.querySelectorAll('tr').forEach((tr) => tr.cells[cell.cellIndex].classList.add('cross'));
  },

  // Grafik dua garis a·x + b·y = c
  drawGraph(A, out) {
    const cv = this.$('graph');
    const g = cv.getContext('2d');
    const size = cv.width;
    const lines = A.filter(([a, b]) => Math.abs(a) >= EPSILON || Math.abs(b) >= EPSILON);
    const foot = ([a, b, c]) => [(a * c) / (a * a + b * b), (b * c) / (a * a + b * b)];
    const [cx, cy] = out.status === 'unique' ? out.solution : lines[0] ? foot(lines[0]) : [0, 0];
    const gap = lines.length === 2 ? Math.hypot(...foot(lines[0]).map((v, i) => v - foot(lines[1])[i])) : 0;
    const half = Math.max(5, gap * 1.5);
    const px = (x) => ((x - cx + half) / (2 * half)) * size;
    const py = (y) => size - ((y - cy + half) / (2 * half)) * size;
    const stroke = (x1, y1, x2, y2, color, width = 2, dash = []) => {
      g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash);
      g.beginPath(); g.moveTo(px(x1), py(y1)); g.lineTo(px(x2), py(y2)); g.stroke();
    };
    stroke(cx - half, 0, cx + half, 0, '#b8aea0', 1);
    stroke(0, cy - half, 0, cy + half, '#b8aea0', 1);
    lines.forEach(([a, b, c], i) => {
      const color = i ? '#4f775a' : '#2c2623';
      const dash = i ? [10, 8] : [];
      const w = i ? 3 : 5;
      if (Math.abs(b) >= Math.abs(a)) {
        const y = (x) => (c - a * x) / b;
        stroke(cx - half, y(cx - half), cx + half, y(cx + half), color, w, dash);
      } else {
        const x = (y) => (c - b * y) / a;
        stroke(x(cy - half), cy - half, x(cy + half), cy + half, color, w, dash);
      }
    });
    if (out.status === 'unique') {
      g.fillStyle = '#c2613f';
      g.beginPath(); g.arc(px(cx), py(cy), 9, 0, 2 * Math.PI); g.fill();
    }
  },

  resize() {
    this.sizes[this.key] = ['rows', 'cols'].map((id) => {
      const el = this.$(id);
      el.value = Math.min(Number(el.max), Math.max(1, Math.trunc(Number(el.value)) || 1));
      return Number(el.value);
    });
    this.renderGrid();
    this.message('Ukuran diubah. Isi semua sel, lalu tekan Hitung.');
  },

  renderGrid() {
    const spl = this.op === 'spl';
    const [rows, vars] = this.sizes[this.key];
    const cols = spl ? vars + 1 : vars;
    const old = this.readRaw();
    const head = Array.from({ length: cols }, (_, c) =>
      `<th scope="col">${spl ? (c === vars ? 'b' : `x${c + 1}`) : c + 1}</th>`).join('');
    const body = Array.from({ length: rows }, (_, r) => '<tr>' + Array.from({ length: cols }, (_, c) =>
      `<td class="${spl && c === vars ? 'sep' : ''}"><input type="text" autocomplete="off" aria-label="Baris ${r + 1}, kolom ${c + 1}"></td>`).join('') + '</tr>').join('');
    this.$('grid').innerHTML = `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
    this.inputRows().forEach((row, r) => row.forEach((input, c) => { input.value = old[r]?.[c] ?? ''; }));
  },

  inputRows() {
    return [...this.$('grid').querySelectorAll('tbody tr')].map((tr) => [...tr.querySelectorAll('input')]);
  },
  readRaw() { return this.inputRows().map((row) => row.map((i) => i.value)); },

  message(text) { this.lastA = null; this.stop(); this.$('output').innerHTML = `<p>${text}</p>`; },

  solve() {
    const inputs = this.inputRows();
    const { matrix, invalid } = MatrixUtils.validateMatrix(this.readRaw());
    inputs.flat().forEach((i) => i.removeAttribute('aria-invalid'));
    if (invalid.length) {
      invalid.forEach(({ r, c }) => inputs[r][c].setAttribute('aria-invalid', 'true'));
      const list = invalid.slice(0, 5).map(({ r, c, empty, zeroDen }) =>
        `baris ${r + 1} kolom ${c + 1} (${empty ? 'kosong' : zeroDen ? 'penyebut nol' : 'bukan angka'})`).join(', ');
      this.message(`Perbaiki ${invalid.length} sel sebelum menghitung: ${list}${invalid.length > 5 ? ', dan lainnya' : ''}.`);
      return;
    }
    this.show(matrix);
    if (this.lastA) { HistoryManager.add(this.op, matrix, this.readRaw()); this.renderHistory(); }
  },

  table(matrix, sep = -1, step = null) {
    const rows = matrix.map((row, r) => `<tr class="${step?.rows.includes(r) ? 'changed' : ''}">` + row.map((v, c) =>
      `<td class="${c === sep ? 'sep ' : ''}${step?.pivot?.[0] === r && step.pivot[1] === c ? 'pivot' : ''}">${this.num(v)}</td>`).join('') + '</tr>').join('');
    return `<table>${rows}</table>`;
  },

  show(A) {
    this.stop();
    const op = this.op, n = A[0].length;
    const out = op === 'mebt' ? LinearAlgebra.mebt(A)
      : op === 'det' ? LinearAlgebra.determinant(A)
      : op === 'inv' ? LinearAlgebra.inverse(A) : LinearAlgebra.solveSPL(A, (v) => this.num(v));
    if (out.error) return this.message(out.error);
    this.lastA = A;
    const fmt = (v) => (typeof v === 'number' ? this.num(v) : v);
    const asText = (M) => M.map((r) => r.map(fmt).join('\t')).join('\n');
    let title, body = '', tone = 'ok';
    if (op === 'mebt') { title = 'Hasil MEBT'; body = this.table(out.result); this.copy = asText(out.result); }
    if (op === 'det') { title = this.copy = `det(A) = ${fmt(out.value)}`; if (out.value === 0) tone = 'warn'; }
    if (op === 'inv') {
      title = out.isSingular ? 'Matriks singular, tidak memiliki invers' : 'Invers A⁻¹';
      if (out.isSingular) { tone = 'warn'; this.copy = title; }
      else { body = this.table(out.result); this.copy = asText(out.result); }
    }
    if (op === 'spl') {
      title = out.message;
      const lines = out.solution?.map((v, i) => `x${i + 1} = ${fmt(v)}`).join('\n') ?? '';
      body = `<pre>${lines}</pre>`;
      this.copy = `${title}\n${lines}`;
      if (out.status !== 'unique') tone = 'warn';
    }
    const info = MatrixExplainer.analyze(op, A, out, (v) => this.num(v));
    // Invers singular: putar langkah MEBT dari [A | I] agar penyebabnya terlihat
    let steps = out.steps, start = A;
    if (op === 'inv') {
      start = MatrixUtils.augment(A, MatrixUtils.identity(n));
      if (out.isSingular) steps = LinearAlgebra.mebt(start, n).steps;
    }
    this.frames = [{ text: 'Matriks awal', reason: 'Titik mulai sebelum operasi baris elementer (OBE).', rows: [], matrix: start }, ...steps];
    this.sep = op === 'spl' ? n - 1 : op === 'inv' ? n : -1;
    this.$('output').innerHTML = `<h2 class="${tone}">${title}</h2>
      <div class="result"><div class="scroll">${body}</div>${op === 'spl' && A.length === 2 && n === 3
        ? '<figure><canvas id="graph" width="560" height="560" role="img" aria-label="Grafik kedua garis"></canvas><figcaption>Garis 1: utuh gelap. Garis 2: putus-putus hijau.</figcaption></figure>' : ''}</div>
      <button type="button" data-act="copy">Salin hasil</button>
      <div class="card"><h3>Analisis dan sifat matriks</h3>
        <p>${info.chips.map((c) => `<span class="chip">${c}</span>`).join(' ')}</p>
        <ol>${info.sections.map(([h, t]) => `<li><b>${h}</b><br>${t}</li>`).join('')}</ol></div>
      <h3>Langkah OBE</h3>
      <div class="actions"><button type="button" data-act="prev">Sebelumnya</button>
        <button type="button" data-act="next">Berikutnya</button>
        <button type="button" data-act="play">Putar otomatis</button></div>
      <p id="caption"></p><div id="stage" class="scroll"></div>`;
    this.go(0);
    if (this.$('graph')) this.drawGraph(A, out);
  },

  go(i) {
    const last = this.frames.length - 1;
    this.index = Math.min(last, Math.max(0, i));
    const f = this.frames[this.index];
    this.$('caption').innerHTML = `<b class="mono">${this.index}/${last}: ${this.$('fraction').checked ? f.text.replace(/-?\d+\.\d+/g, (v) => MatrixUtils.toFraction(Number(v))) : f.text}</b><br>${f.reason}`;
    this.$('stage').innerHTML = this.table(f.matrix, this.sep, f);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const trs = this.$('stage').querySelectorAll('tr');
    f.rows.forEach((r, k) => {
      const dy = f.swap ? trs[f.rows[1 - k]].offsetTop - trs[r].offsetTop : 8;
      trs[r].animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 450, easing: 'ease-out' });
    });
  },

  stop() {
    clearInterval(this.timer);
    this.timer = null;
    const b = document.querySelector('[data-act="play"]');
    if (b) b.textContent = 'Putar otomatis';
  },

  bindExtras() {
    this.$('output').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'copy') {
        const done = (t) => { btn.textContent = t; };
        if (!navigator.clipboard) return done('Browser tidak mengizinkan salin');
        navigator.clipboard.writeText(this.copy).then(() => done('Tersalin'), () => done('Gagal menyalin, blok teks secara manual'));
      } else if (act === 'play') {
        if (this.timer) return this.stop();
        if (this.index === this.frames.length - 1) this.go(0);
        btn.textContent = 'Jeda';
        this.timer = setInterval(() => {
          this.go(this.index + 1);
          if (this.index === this.frames.length - 1) this.stop();
        }, 1400);
      } else { this.stop(); this.go(this.index + (act === 'next' ? 1 : -1)); }
    });

    this.$('presets').addEventListener('click', (e) => {
      const p = PRESETS[e.target.dataset.preset];
      if (!p) return;
      this.load(...p);
      this.$('presetBox').open = false;
      this.solve();
    });

    this.$('history').addEventListener('click', (e) => {
      const h = HistoryManager.items[e.target.dataset.history];
      if (h) { this.load(h.op, h.data, h.raw); this.solve(); }
    });
    this.$('fraction').addEventListener('change', () => { if (this.lastA) this.show(this.lastA); });
    const grid = this.$('grid');
    const restore = () => this.cross(grid.contains(document.activeElement) ? document.activeElement.closest('td') : null);
    grid.addEventListener('mouseover', (e) => { const td = e.target.closest('td'); if (td) this.cross(td); });
    grid.addEventListener('focusin', restore);
    grid.addEventListener('focusout', () => this.cross(null));
    grid.addEventListener('mouseleave', restore);
    addEventListener('resize', () => this.movePill());
    document.fonts.ready.then(() => this.movePill());

    this.$('random').addEventListener('click', () => {
      this.fill(() => Math.floor(Math.random() * 19) - 9);
      this.message('Angka acak sudah diisi. Tekan Hitung.');
    });

    this.$('grid').addEventListener('keydown', (e) => {
      const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      const t = e.target;
      if (!move || t.tagName !== 'INPUT') return;
      // kiri/kanan baru pindah sel saat kursor di tepi teks
      if (e.key === 'ArrowLeft' && t.selectionStart > 0) return;
      if (e.key === 'ArrowRight' && t.selectionEnd < t.value.length) return;
      const rows = this.inputRows();
      const r = rows.findIndex((row) => row.includes(t));
      const next = rows[r + move[0]]?.[rows[r].indexOf(t) + move[1]];
      if (next) { e.preventDefault(); next.focus(); next.select(); }
    });
  },

  fill(value) {
    this.inputRows().forEach((row, r) => row.forEach((input, c) => {
      input.value = value(r, c);
      input.removeAttribute('aria-invalid');
    }));
  },
};

const PRESETS = {
  unik: ['spl', [[1, 1, 3], [1, -1, 1]]],
  takhingga: ['spl', [[1, 1, 1, 6], [2, 2, 2, 12]]],
  tanpa: ['spl', [[1, 1, 2], [1, 1, 5]]],
  singular: ['inv', [[1, 2], [2, 4]]],
  simetris: ['det', [[2, 1, 0], [1, 2, 1], [0, 1, 2]]],
};

UIController.init();