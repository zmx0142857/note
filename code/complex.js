var Complex = (() => {
const round = (x, digits) => {
  const pow = Math.pow(10, digits)
  return Math.round(x * pow) / pow
}

class Complex {
  static i = Object.freeze(new Complex(0, 1))

  /**
   * @param {number} real 
   * @param {number} imag 
   */
  constructor (real = 0, imag = 0) {
    this.real = real
    this.imag = imag
  }

  static of (a) {
    if (a instanceof Complex) return a
    return new Complex(a)
  }

  /**
   * 把字符串表达式解析为复变函数, 例如 'z^2 + 1', '1/z', 'exp(z)'。
   * @param {string} str
   * @returns {(z: Complex|number) => Complex}
   */
  static parse (str) {
    return compile(String(str))
  }

  /**
   * Complex.parse 的别名
   * @param {string} str
   * @returns {(z: Complex|number) => Complex}
   */
  static compile (str) {
    return compile(String(str))
  }

  clone () {
    return new Complex(this.real, this.imag)
  }

  conj () {
    return new Complex(this.real, -this.imag)
  }

  abs2 () {
    return this.real * this.real + this.imag * this.imag
  }

  abs () {
    return Math.hypot(this.real, this.imag)
  }

  neg () {
    return this.mul(-1)
  }

  exp () {
    return Complex.i.mul(Math.sin(this.imag))
      .addBy(Math.cos(this.imag))
      .mulBy(Math.exp(this.real))
  }

  // 辐角, 取值范围 (-pi, pi]
  arg () {
    return Math.atan2(this.imag, this.real)
  }

  // 主值对数
  log () {
    return new Complex(Math.log(this.abs()), this.arg())
  }

  // 主值平方根
  sqrt () {
    const r = Math.sqrt(this.abs())
    const theta = this.arg() / 2
    return new Complex(r * Math.cos(theta), r * Math.sin(theta))
  }

  sin () {
    const { real: x, imag: y } = this
    return new Complex(Math.sin(x) * Math.cosh(y), Math.cos(x) * Math.sinh(y))
  }

  cos () {
    const { real: x, imag: y } = this
    return new Complex(Math.cos(x) * Math.cosh(y), -Math.sin(x) * Math.sinh(y))
  }

  tan () {
    return this.sin().div(this.cos())
  }

  sinh () {
    const { real: x, imag: y } = this
    return new Complex(Math.sinh(x) * Math.cos(y), Math.cosh(x) * Math.sin(y))
  }

  cosh () {
    const { real: x, imag: y } = this
    return new Complex(Math.cosh(x) * Math.cos(y), Math.sinh(x) * Math.sin(y))
  }

  tanh () {
    return this.sinh().div(this.cosh())
  }

  gamma () {
    return gammaValue(this)
  }

  zeta () {
    return zetaValue(this)
  }

  // n 为非负整数, 取值范围 uint32
  powNat (n) {
    let ret = new Complex(1)
    let base = this.clone()
    while (n) {
      if (n & 1) ret.mulBy(base)
      base.mulBy(base)
      n >>>= 1
    }
    return ret
  }

  // 复数幂: 整数指数用快速幂, 否则用 exp(a * log(z))
  pow (a) {
    a = Complex.of(a)
    if (a.imag === 0 && Number.isInteger(a.real) && Math.abs(a.real) <= 1024) {
      const n = a.real
      return n >= 0 ? this.powNat(n) : new Complex(1).div(this.powNat(-n))
    }
    return a.mul(this.log()).exp()
  }

  // 结果保存在原地
  addBy (a) {
    a = Complex.of(a)
    this.real += a.real
    this.imag += a.imag
    return this
  }

  subBy (a) {
    a = Complex.of(a)
    this.real -= a.real
    this.imag -= a.imag
    return this
  }

  mulBy (a) {
    if (typeof a === 'number') {
      this.real *= a
      this.imag *= a
    } else {
      const { real, imag } = this
      const { real: aReal, imag: aImag } = a
      this.real = real * aReal - imag * aImag
      this.imag = real * aImag + imag * aReal
    }
    return this
  }

  divBy (a) {
    if (typeof a === 'number') {
      this.real /= a
      this.imag /= a
      return this
    }
    return this.mulBy(a.conj()).divBy(a.abs2())
  }

  add (a) {
    return this.clone().addBy(a)
  }

  sub (a) {
    return this.clone().subBy(a)
  }

  mul (a) {
    return this.clone().mulBy(a)
  }

  div (a) {
    return this.clone().divBy(a)
  }

  /**
   * @param {number} [digits] 保留的小数位数, 传入 undefined 则不作处理
   */
  toString (digits) {
    const str = digits === undefined ? String : n => String(round(n, digits))
    const real = str(this.real)
    const imag = str(this.imag)
    const sign = imag[0] === '-' ? '' : '+'
    return `${real}${sign}${imag}i`
  }
}

/**
 * 提到 gamma 与 zeta 函数, 最简单的想法是
 * ```
 * gamma(s) n^s/s * 1/(s+1) * 2/(s+2) ...
 * zeta(s) = s == 0 ? -1/2
 *   : s.real > 0 ? eta(s)/(1-2^(1-s))
 *   : (2pi)^s * pi^-1 * sin(pi*s/2) * gamma(1-s) * zeta(1-s)
 * ```
 * 但问题是 η 级数收敛太慢, gamma 的乘积收敛也不快
 * 下面使用更准确的方法:
 */

// ----------------------------------------------------------------
// Gamma: Lanczos 近似, double 精度下误差约 1e-15
// ----------------------------------------------------------------
const LANCZOS_G = 7
const LANCZOS_P = [
  0.99999999999980993,
  676.5203681218851,
  -1259.1392167224028,
  771.32342877765313,
  -176.61502916214059,
  12.507343278686905,
  -0.13857109526572012,
  9.9843695780195716e-6,
  1.5056327351493116e-7,
]

function gammaValue (s) {
  // 反射公式: Γ(s) = π / (sin(πs) Γ(1-s))
  if (s.real < 0.5) {
    return new Complex(Math.PI).div(
      s.mul(Math.PI).sin().mulBy(gammaValue(new Complex(1 - s.real, -s.imag)))
    )
  }
  const z = new Complex(s.real - 1, s.imag)
  let x = new Complex(LANCZOS_P[0])
  for (let i = 1; i < LANCZOS_P.length; i++) {
    x.addBy(new Complex(LANCZOS_P[i]).div(z.add(i)))
  }
  const t = z.add(LANCZOS_G + 0.5)
  // Γ(s) = sqrt(2π) * t^(z+1/2) * e^(-t) * x
  return t.log().mulBy(z.add(0.5)).exp()
    .mulBy(new Complex(-t.real, -t.imag).exp())
    .mulBy(x)
    .mulBy(Math.sqrt(2 * Math.PI))
}

// ----------------------------------------------------------------
// Zeta: Borwein 加速的 η 级数 + 函数方程
//   ζ(s) = η(s) / (1 - 2^(1-s))
//   η(s) ≈ (1/d_n) Σ_{k=0}^{n-1} (-1)^k (d_n - d_k) / (k+1)^s
// 误差界约 log2(err) ≈ 2.28|Im s| - 2.54n
// ----------------------------------------------------------------
const borweinCache = new Map()

// 缓存每个 n 对应的权重与 log(k+1), 避免在绘图时重复计算
function borweinData (n) {
  let data = borweinCache.get(n)
  if (data) return data

  const d = new Float64Array(n + 1)
  let term = 1
  let sum = 1
  d[0] = 1
  for (let i = 1; i <= n; i++) {
    term = term * 4 * (n + i - 1) * (n - i + 1) / ((2 * i) * (2 * i - 1))
    sum += term
    d[i] = sum
  }

  const dn = d[n]
  const weight = new Float64Array(n)
  const log = new Float64Array(n)
  for (let k = 0; k < n; k++) {
    weight[k] = (dn - d[k]) / dn
    log[k] = Math.log(k + 1)
  }

  data = { weight, log }
  borweinCache.set(n, data)
  return data
}

function borweinTerms (s) {
  // 按虚部大小估计所需项数, 量化到 8 的倍数以便复用系数
  const n = 24 + 8 * Math.ceil(0.9 * Math.abs(s.imag) / 8)
  // n 接近 400 时系数会超出 double 范围
  return Math.min(n, 384)
}

function zetaBorwein (s) {
  const n = borweinTerms(s)
  const { weight, log } = borweinData(n)
  let eta = new Complex(0)
  for (let k = 0; k < n; k++) {
    const term = new Complex(-s.real * log[k], -s.imag * log[k]).exp().mulBy(weight[k])
    if (k % 2) eta.subBy(term)
    else eta.addBy(term)
  }
  // 1 - 2^(1-s)
  const q = new Complex((1 - s.real) * Math.LN2, -s.imag * Math.LN2).exp()
  return eta.div(new Complex(1).subBy(q))
}

function zetaValue (s) {
  // s = 1 是极点
  if (s.real === 1 && s.imag === 0) return new Complex(Infinity)
  // ζ(0) = -1/2 (函数方程在 s=0 处是 0 * ∞, 需单独处理)
  if (s.real === 0 && s.imag === 0) return new Complex(-0.5)
  // 负偶整数是平凡零点
  if (s.imag === 0 && s.real < 0 && Number.isInteger(s.real) && s.real % 2 === 0) {
    return new Complex(0)
  }
  // 函数方程: ζ(s) = 2^s π^(s-1) sin(πs/2) Γ(1-s) ζ(1-s)
  if (s.real < 0.5) {
    const t = new Complex(1 - s.real, -s.imag)
    return s.mul(Math.log(2 * Math.PI)).exp().divBy(Math.PI)
      .mulBy(s.mul(Math.PI / 2).sin())
      .mulBy(gammaValue(t))
      .mulBy(zetaValue(t))
  }
  return zetaBorwein(s)
}

// ----------------------------------------------------------------
// 表达式解析: 把字符串编译为 (z) => Complex 的闭包树
// ----------------------------------------------------------------

const FUNCTIONS = {
  exp: c => c.exp(),
  log: c => c.log(),
  ln: c => c.log(),
  sqrt: c => c.sqrt(),
  sin: c => c.sin(),
  cos: c => c.cos(),
  tan: c => c.tan(),
  sinh: c => c.sinh(),
  cosh: c => c.cosh(),
  tanh: c => c.tanh(),
  abs: c => new Complex(c.abs()),
  arg: c => new Complex(c.arg()),
  re: c => new Complex(c.real),
  real: c => new Complex(c.real),
  im: c => new Complex(c.imag),
  imag: c => new Complex(c.imag),
  conj: c => c.conj(),
  neg: c => c.neg(),
  gamma: c => c.gamma(),
  zeta: c => c.zeta(),
}

function tokenize (str) {
  const tokens = []
  let i = 0
  while (i < str.length) {
    const ch = str[i]
    if (/\s/.test(ch)) {
      i++
      continue
    }
    // 数字 (含小数和科学计数法)
    if (/[0-9.]/.test(ch)) {
      let j = i
      let dot = false
      while (j < str.length && /[0-9.]/.test(str[j])) {
        if (str[j] === '.') {
          if (dot) break
          dot = true
        }
        j++
      }
      if (/[eE]/.test(str[j] || '') && /[0-9+\-]/.test(str[j + 1] || '')) {
        j += 2
        while (j < str.length && /[0-9]/.test(str[j])) j++
      }
      tokens.push(str.slice(i, j))
      i = j
      continue
    }
    // 标识符
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1
      while (j < str.length && /[A-Za-z0-9_]/.test(str[j])) j++
      tokens.push(str.slice(i, j))
      i = j
      continue
    }
    // ** 等同于 ^
    if (ch === '*' && str[i + 1] === '*') {
      tokens.push('^')
      i += 2
      continue
    }
    if ('+-*/^(),'.includes(ch)) {
      tokens.push(ch)
      i++
      continue
    }
    throw new Error(`无法识别的字符 "${ch}"`)
  }
  return tokens
}

function compile (str) {
  const tokens = tokenize(str)
  if (!tokens.length) throw new Error('表达式为空')
  let pos = 0
  const peek = () => tokens[pos]
  const next = () => tokens[pos++]
  const startsAtom = t => t !== undefined && (/^[0-9.]/.test(t) || /^[A-Za-z_]/.test(t) || t === '(')

  function parseExpr () {
    let node = parseTerm()
    for (;;) {
      const op = peek()
      if (op !== '+' && op !== '-') break
      next()
      const left = node
      const right = parseTerm()
      node = op === '+' ? z => left(z).add(right(z)) : z => left(z).sub(right(z))
    }
    return node
  }

  function parseTerm () {
    let node = parseUnary()
    for (;;) {
      const op = peek()
      if (op === '*' || op === '/') {
        next()
        const left = node
        const right = parseUnary()
        node = op === '*' ? z => left(z).mul(right(z)) : z => left(z).div(right(z))
      } else if (startsAtom(op)) {
        // 隐式乘法: 2z, 2(z+1), (z+1)(z-1)
        const left = node
        const right = parseUnary()
        node = z => left(z).mul(right(z))
      } else {
        break
      }
    }
    return node
  }

  function parseUnary () {
    const op = peek()
    if (op === '-') {
      next()
      const node = parseUnary()
      return z => node(z).neg()
    }
    if (op === '+') {
      next()
      return parseUnary()
    }
    return parsePower()
  }

  function parsePower () {
    const base = parseAtom()
    if (peek() !== '^') return base
    next()
    const exponent = parseUnary() // 右结合, 且允许 2^-1
    return z => base(z).pow(exponent(z))
  }

  function parseAtom () {
    const token = next()
    if (token === undefined) throw new Error('表达式不完整')
    if (token === '(') {
      const node = parseExpr()
      if (next() !== ')') throw new Error('缺少右括号 ")"')
      return node
    }
    if (/^[0-9.]/.test(token)) {
      const value = Number(token)
      if (!Number.isFinite(value)) throw new Error(`无效数字 "${token}"`)
      return () => new Complex(value)
    }
    if (/^[A-Za-z_]/.test(token)) {
      const name = token.toLowerCase()
      if (name === 'z') return z => z
      if (name === 'i') return () => Complex.i
      if (name === 'pi') return () => new Complex(Math.PI)
      if (name === 'e') return () => new Complex(Math.E)
      if (peek() === '(') {
        next()
        const arg = parseExpr()
        if (next() !== ')') throw new Error('缺少右括号 ")"')
        const fn = FUNCTIONS[name]
        if (!fn) throw new Error(`未知函数 "${token}"`)
        return z => fn(arg(z))
      }
      throw new Error(`未知符号 "${token}"`)
    }
    throw new Error(`无法解析 "${token}"`)
  }

  const node = parseExpr()
  if (pos < tokens.length) throw new Error(`多余的字符 "${tokens[pos]}"`)
  return z => node(Complex.of(z))
}

function testMath() {
  console.log(new Complex(2).powNat(6))
}

return Complex
})()
