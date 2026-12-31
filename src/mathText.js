/* Tiny math-typesetting for canvas: "L = -Σ y_i log ŷ_i", "e^{-z}", "∂L/∂w". Supports _x, _{xy}, ^x, ^{xy}. */
const FONT = size => `italic 600 ${size}px "Cambria Math","STIX Two Math","Times New Roman",serif`;

function parse(str) {
  const runs = []; let i = 0;
  const group = () => {
    if (str[i] === '{') { const j = str.indexOf('}', i); const g = str.slice(i + 1, j); i = j + 1; return g; }
    return str[i++];
  };
  while (i < str.length) {
    const c = str[i];
    if (c === '_' || c === '^') { i++; runs.push({ t: group(), s: 0.62, dy: c === '_' ? 0.26 : -0.36 }); }
    else { let j = i; while (j < str.length && str[j] !== '_' && str[j] !== '^') j++; runs.push({ t: str.slice(i, j), s: 1, dy: 0 }); i = j; }
  }
  return runs;
}

export function drawMath(ctx, str, cx, cy, size) {
  const runs = parse(str);
  let w = 0; runs.forEach(r => { ctx.font = FONT(size * r.s); r.w = ctx.measureText(r.t).width; w += r.w; });
  let x = cx - w / 2; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  runs.forEach(r => { ctx.font = FONT(size * r.s); ctx.fillText(r.t, x, cy + r.dy * size); x += r.w; });
  return w;
}

/** shrink the font until the expression fits `maxW`, then draw it */
export function drawMathFit(ctx, str, cx, cy, size, maxW) {
  let s = size;
  for (; s > 14; s -= 4) {
    let w = 0; parse(str).forEach(r => { ctx.font = FONT(s * r.s); w += ctx.measureText(r.t).width; });
    if (w <= maxW) break;
  }
  return drawMath(ctx, str, cx, cy, s);
}

export const ML_EQUATIONS = [
  'σ(z) = 1 / (1 + e^{-z})',
  'softmax(z_i) = e^{z_i} / Σ_j e^{z_j}',
  'L = −Σ y_i log ŷ_i',
  'θ ← θ − η ∇L(θ)',
  '∂L/∂w = ∂L/∂ŷ · ∂ŷ/∂z · ∂z/∂w',
  'Attention = softmax(QK^T / √d_k) V',
  'P(A|B) = P(B|A) P(A) / P(B)',
  'ReLU(x) = max(0, x)',
  'D_KL(P‖Q) = Σ P log(P/Q)',
  'MSE = (1/n) Σ (y_i − ŷ_i)^2',
  'm_t = β_1 m_{t−1} + (1−β_1) g_t',
  'a = σ(Wx + b)',
  'H(p) = −Σ p(x) log p(x)',
  'argmin_θ  E[ L(f(x;θ), y) ]',
  '∇_θ L = (1/n) Σ ∇_θ ℓ_i',
  'z = Σ w_i x_i + b',
];
