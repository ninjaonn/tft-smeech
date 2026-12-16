// Finds champion portraits in a picture by comparing every place and size with Riot's icons. No page, no network.
// A picture is {data, width, height} as in ImageData. Only flat portraits: not the 3D models on the board.
const makeReader = (() => {         // only makeReader is seen by the page, which has a look() of its own
const READ = { small: 24, large: 150, step: 0.14, coarse: 5, fine: 10, from: 0.15, part: 0.7, maybe: 0.75, sure: 0.938, ahead: 0.06 };

function sums(picture) {            // summed areas of red, green and blue: the mean of any box in a few steps
  const { data, width, height } = picture, w = width + 1, out = [0, 1, 2].map(() => new Float64Array(w * (height + 1)));
  for (let c = 0; c < 3; c++) for (let y = 0, s = out[c]; y < height; y++) for (let x = 0, line = 0; x < width; x++) {
    line += data[4 * (y * width + x) + c];
    s[(y + 1) * w + x + 1] = s[y * w + x + 1] + line;
  }
  return { out, w, width, height };
}

// n x n x 3 mean colours of the middle of a square, without its frame, as a vector of length 1. null for a plain area.
function look(sum, x, y, size, n) {
  const v = new Float32Array(n * n * 3), step = size * READ.part / n, x0 = x + size * READ.from, y0 = y + size * READ.from;
  let mean = 0;
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = Math.round(x0 + i * step), b = Math.round(y0 + j * step), c = Math.max(a + 1, Math.round(x0 + (i + 1) * step)), d = Math.max(b + 1, Math.round(y0 + (j + 1) * step));
    const area = (c - a) * (d - b);
    for (const s of sum.out) mean += v[k++] = (s[d * sum.w + c] - s[b * sum.w + c] - s[d * sum.w + a] + s[b * sum.w + a]) / area;
  }
  mean /= v.length;
  let norm = 0;
  for (let k = 0; k < v.length; k++) { v[k] -= mean; norm += v[k] * v[k]; }
  norm = Math.sqrt(norm);
  if (norm < 12 * Math.sqrt(v.length)) return null;
  for (let k = 0; k < v.length; k++) v[k] /= norm;
  return v;
}
const alike = (a, b) => { let s = 0; for (let k = 0; k < a.length; k++) s += a[k] * b[k]; return s; };

return function (icons) {        // icons: [{id, picture}]
  const known = icons.map(({ id, picture }) => { const s = sums(picture); return { id, coarse: look(s, 0, 0, picture.width, READ.coarse), fine: look(s, 0, 0, picture.width, READ.fine) }; });

  // Scan of one row with the coarse icons: the same as look() at whole pixels, with the places of the cells worked out once.
  const N = READ.coarse, K = N * N * 3, table = new Float32Array(known.length * K);
  known.forEach((k, i) => table.set(k.coarse, i * K));
  const v = new Float32Array(K);
  function scan(sum, size, y, step, hit) {
    const { w, width } = sum, [R, G, B] = sum.out, cell = size * READ.part / N, at = i => Math.round(size * READ.from + i * cell);
    const p = [], q = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { p.push((y + at(j)) * w + at(i), (y + at(j)) * w + at(i + 1)); q.push((y + at(j + 1)) * w + at(i), (y + at(j + 1)) * w + at(i + 1)); }
    const flat = 144 * K;
    for (let x = 0; x + size <= width; x += step) {
      let mean = 0, norm = 0, k = 0;
      for (let c = 0; c < p.length; c += 2) {
        const a = p[c] + x, b = p[c + 1] + x, d = q[c] + x, e = q[c + 1] + x, f = (q[c] - p[c]) / w * (p[c + 1] - p[c]);
        mean += (v[k++] = (R[e] - R[b] - R[d] + R[a]) / f) + (v[k++] = (G[e] - G[b] - G[d] + G[a]) / f) + (v[k++] = (B[e] - B[b] - B[d] + B[a]) / f);
      }
      mean /= K;
      for (k = 0; k < K; k++) { v[k] -= mean; norm += v[k] * v[k]; }
      if (norm < flat) continue;
      const need = READ.maybe * Math.sqrt(norm);
      let best = need;
      for (let t = 0; t < table.length; t += K) {
        let s = 0;
        for (k = 0; k < K; k++) s += v[k] * table[t + k];
        if (s > best) best = s;
      }
      if (best > need) hit(x, best / Math.sqrt(norm));
    }
  }

  // Generator, so that the page stays alive: yields how far it is (0 to 1), returns [{id, x, y, size, score}].
  return function* find(picture) {
    const sum = sums(picture), { width, height } = picture, sizes = [], rough = [];
    for (let s = READ.small; s <= Math.min(READ.large, width, height); s *= 1.1) sizes.push(Math.round(s));
    const work = sizes.map(s => 1 / Math.max(2, s * READ.step) ** 2), all = work.reduce((a, b) => a + b, 0);
    let done = 0;
    for (const [n, size] of sizes.entries()) {
      const step = Math.max(2, Math.round(size * READ.step)), rows = Math.floor((height - size) / step) + 1;
      for (let j = 0; j < rows; j++) {
        scan(sum, size, j * step, step, (x, score) => rough.push({ x, y: j * step, size, step, score }));
        yield 0.9 * (done + work[n] * (j + 1) / rows) / all;
      }
      done += work[n];
    }
    const apart = (a, b) => Math.hypot(a.x + a.size / 2 - b.x - b.size / 2, a.y + a.size / 2 - b.y - b.size / 2) > 0.5 * Math.min(a.size, b.size);
    // The best rough places, a few for each spot, moved a little until they fit.
    rough.sort((a, b) => b.score - a.score);
    const tries = [], found = [];
    for (const r of rough) if (tries.length < 400 && tries.filter(t => !apart(t, r)).length < 3) tries.push(r);
    for (const [n, r] of tries.entries()) {
      if (found.some(f => f.score > 0.95 && !apart(f, r))) continue;
      const here = look(sum, r.x, r.y, r.size, READ.coarse);
      const near = known.map(k => [alike(here, k.coarse), k]).sort((a, b) => b[0] - a[0]).slice(0, 6).map(x => x[1]);
      let at = { ...r, score: 0 };
      for (let move = r.step; move >= 0.9; move /= 2) {
        const c = { ...at };
        for (const grow of [-move, 0, move]) for (const dx of [-move, 0, move]) for (const dy of [-move, 0, move]) {
          const size = c.size + grow, x = c.x + dx, y = c.y + dy;
          if (x < 0 || y < 0 || x + size > width - 1 || y + size > height - 1) continue;
          const v = look(sum, x, y, size, READ.fine);
          if (!v) continue;
          for (const k of near) { const score = alike(v, k.fine); if (score > at.score) at = { x, y, size, score, id: k.id, v }; }
        }
      }
      if (at.score >= READ.sure) {
        const next = Math.max(...known.filter(k => k.id !== at.id).map(k => alike(at.v, k.fine)));
        if (at.score - next >= READ.ahead) found.push({ id: at.id, x: at.x, y: at.y, size: at.size, score: at.score });
      }
      yield 0.9 + 0.1 * n / tries.length;
    }
    const out = [];
    for (const f of found.sort((a, b) => b.score - a.score)) if (out.every(o => apart(o, f))) out.push(f);
    return out.sort((a, b) => Math.abs(a.y - b.y) > 0.5 * Math.min(a.size, b.size) ? a.y - b.y : a.x - b.x);
  };
};
})();
