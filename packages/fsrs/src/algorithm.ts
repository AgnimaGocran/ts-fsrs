import { alea } from './alea'
import { S_MIN } from './constant'
import { generatorParameters, migrateParameters } from './default'
import { clamp, get_fuzz_range, roundTo } from './help'
import {
  type FSRSParameters,
  type FSRSState,
  type Grade,
  Rating,
} from './models'
import type { int } from './types'

/**
 * FSRS-7 forgetting curve: a stability-weighted mixture of two power-law retention curves.
 *
 * $$R(t,S) = \frac{w_1(S) \cdot R_1(t,S) + w_2(S) \cdot R_2(t,S)}{w_1(S) + w_2(S)}$$
 *
 * where each component follows a power law:
 * $$R_i(t,S) = \left(1 + \left(\text{base}_i^{1/\text{decay}_i} - 1\right) \cdot \frac{t}{S}\right)^{\text{decay}_i}$$
 *
 * and the stability-dependent mixing weights are:
 * $$w_1(S) = \text{bw}_1 \cdot S^{-\text{swp}_1}, \quad w_2(S) = \text{bw}_2 \cdot S^{\text{swp}_2}$$
 *
 * Parameters are taken from w[27..34]:
 * decay1 = -w[27], decay2 = -w[28], base1 = w[29], base2 = w[30],
 * bw1 = w[31], bw2 = w[32], swp1 = w[33], swp2 = w[34]
 *
 * @param params Full FSRS-7 parameter array (length 35)
 * @param elapsed_days t — days since last review
 * @param stability S — memory stability
 * @return R — retrievability (probability of recall)
 */
export function forgetting_curve(
  params: number[] | readonly number[],
  elapsed_days: number,
  stability: number
): number {
  const decay1 = -params[27]
  const decay2 = -params[28]
  const base1 = params[29]
  const base2 = params[30]
  const bw1 = params[31]
  const bw2 = params[32]
  const swp1 = params[33]
  const swp2 = params[34]

  const tOverS = elapsed_days / stability

  const factor1 = Math.pow(base1, 1 / decay1) - 1
  const R1 = Math.pow(1 + factor1 * tOverS, decay1)

  const factor2 = Math.pow(base2, 1 / decay2) - 1
  const R2 = Math.pow(1 + factor2 * tOverS, decay2)

  const w1 = bw1 * Math.pow(stability, -swp1)
  const w2 = bw2 * Math.pow(stability, swp2)

  return roundTo((w1 * R1 + w2 * R2) / (w1 + w2), 8)
}

/**
 * @see https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm
 */
export class FSRSAlgorithm {
  protected param!: FSRSParameters
  protected _seed?: string

  constructor(params: Partial<FSRSParameters>) {
    this.param = new Proxy(
      generatorParameters(params),
      this.params_handler_proxy()
    )
    this.forgetting_curve = forgetting_curve.bind(this, this.param.w)
  }

  set seed(seed: string) {
    this._seed = seed
  }

  /**
   * Get the parameters of the algorithm.
   */
  get parameters(): FSRSParameters {
    return this.param
  }

  /**
   * Set the parameters of the algorithm.
   * @param params Partial<FSRSParameters>
   */
  set parameters(params: Partial<FSRSParameters>) {
    this.update_parameters(params)
  }

  protected params_handler_proxy(): ProxyHandler<FSRSParameters> {
    const _this = this satisfies FSRSAlgorithm
    return {
      set: function (
        target: FSRSParameters,
        prop: keyof FSRSParameters,
        value: FSRSParameters[keyof FSRSParameters]
      ) {
        if (prop === 'w') {
          value = migrateParameters(
            value as FSRSParameters['w'],
            target.relearning_steps.length,
            target.enable_short_term
          )
          _this.forgetting_curve = forgetting_curve.bind(this, value)
        }
        Reflect.set(target, prop, value)
        return true
      },
    }
  }

  private update_parameters(params: Partial<FSRSParameters>): void {
    const _params = generatorParameters(params)
    for (const key in _params) {
      // All keys in _params are guaranteed to exist in this.param due to generatorParameters()
      const paramKey = key as keyof FSRSParameters
      this.param[paramKey] = _params[paramKey] as never
    }
  }

  /**
   * $$S_0(G) = w_{G-1}, \quad S_0 = \max(S_0, 0.1)$$
   * @param g Grade [1.Again, 2.Hard, 3.Good, 4.Easy]
   */
  init_stability(g: Grade): number {
    return Math.max(this.param.w[g - 1], S_MIN)
  }

  /**
   * $$D_0(G) = w_4 - e^{(G-1) \cdot w_5} + 1$$
   * @param g Grade [1.Again, 2.Hard, 3.Good, 4.Easy]
   */
  init_difficulty(g: Grade): number {
    const w = this.param.w
    const d = w[4] - Math.exp((g - 1) * w[5]) + 1
    return roundTo(d, 8)
  }

  /**
   * If fuzzing is disabled or ivl is less than 2.5, returns the original interval.
   * @param ivl The interval to be fuzzed
   * @param elapsed_days Days since last review
   */
  apply_fuzz(ivl: number, elapsed_days: number): int {
    if (!this.param.enable_fuzz || ivl < 2.5) return Math.round(ivl) as int
    const generator = alea(this._seed)
    const fuzz_factor = generator()
    const { min_ivl, max_ivl } = get_fuzz_range(
      ivl,
      elapsed_days,
      this.param.maximum_interval
    )
    return Math.floor(fuzz_factor * (max_ivl - min_ivl + 1) + min_ivl) as int
  }

  /**
   * Finds the interval I such that R(I, s) = request_retention using Newton's
   * method in log(t) space. Converges in ~8 iterations from t₀ = s.
   *
   * The FSRS-7 forgetting curve has no closed-form inverse, so numerical
   * inversion is required. Working in log-space avoids the overshooting
   * that occurs with plain Newton in t when |dR/dt| is tiny at large t.
   *
   * @param s Stability (interval when R=90%)
   * @param elapsed_days Days since last review (for fuzz)
   */
  next_interval(s: number, elapsed_days: number): int {
    const target = this.param.request_retention
    const w = this.param.w

    const decay1 = -w[27]
    const decay2 = -w[28]
    const base1 = w[29]
    const base2 = w[30]
    const bw1 = w[31]
    const bw2 = w[32]
    const swp1 = w[33]
    const swp2 = w[34]

    const weight1 = bw1 * Math.pow(s, -swp1)
    const weight2 = bw2 * Math.pow(s, swp2)
    const wSum = weight1 + weight2

    const factor1 = Math.pow(base1, 1 / decay1) - 1
    const factor2 = Math.pow(base2, 1 / decay2) - 1

    const curve = (t: number): number => {
      const tOverS = t / s
      const R1 = Math.pow(1 + factor1 * tOverS, decay1)
      const R2 = Math.pow(1 + factor2 * tOverS, decay2)
      return (weight1 * R1 + weight2 * R2) / wSum
    }

    const dcurve = (t: number): number => {
      const tOverS = t / s
      const dR1 = (decay1 * factor1) / s * Math.pow(1 + factor1 * tOverS, decay1 - 1)
      const dR2 = (decay2 * factor2) / s * Math.pow(1 + factor2 * tOverS, decay2 - 1)
      return (weight1 * dR1 + weight2 * dR2) / wSum
    }

    let u = Math.log(s)
    for (let i = 0; i < 12; i++) {
      const t = Math.exp(u)
      const R = curve(t)
      const dRdt = dcurve(t)
      const du = (R - target) / (dRdt * t)
      u -= du
      if (Math.abs(du) < 1e-9) {
        break
      }
    }

    const rawInterval = Math.exp(u)
    const newInterval = Math.min(
      Math.max(1, Math.round(rawInterval)),
      this.param.maximum_interval
    ) as int
    return this.apply_fuzz(newInterval, elapsed_days)
  }

  /**
   * @see https://github.com/open-spaced-repetition/fsrs4anki/issues/697
   */
  linear_damping(delta_d: number, old_d: number): number {
    return roundTo((delta_d * (10 - old_d)) / 9, 8)
  }

  /**
   * $$\Delta d = -w_6 \cdot (G - 3)$$
   * $$D' = 0.01 \cdot D_0(4) + 0.99 \cdot (D + \text{linearDamping}(\Delta d, D))$$
   * @param d Difficulty D ∈ [1,10]
   * @param g Grade [1.Again, 2.Hard, 3.Good, 4.Easy]
   */
  next_difficulty(d: number, g: Grade): number {
    const delta_d = -this.param.w[6] * (g - 3)
    const next_d = d + this.linear_damping(delta_d, d)
    return clamp(
      this.mean_reversion(this.init_difficulty(Rating.Easy), next_d),
      1,
      10
    )
  }

  /**
   * In FSRS-7, mean reversion uses hardcoded coefficients 0.01/0.99.
   * $$\text{MR}(\text{init}, \text{current}) = 0.01 \cdot \text{init} + 0.99 \cdot \text{current}$$
   */
  mean_reversion(init: number, current: number): number {
    return roundTo(0.01 * init + 0.99 * current, 8)
  }

  /**
   * FSRS-7 long-term recall stability using parameter set w[7..15].
   * $$\text{SInc} = 1 + e^{w_7 - 1.5} \cdot (11-D) \cdot S^{-w_8} \cdot (e^{(1-R) w_9} - 1) \cdot \text{hard}(w_{14}) \cdot \text{easy}(w_{15})$$
   * $$S'_r = \max(\text{pls},\ S \cdot \text{SInc})$$
   */
  next_recall_stability(d: number, s: number, r: number, g: Grade): number {
    return roundTo(clamp(this.calc_stability(d, s, r, g, 7), S_MIN, 36500.0), 8)
  }

  /**
   * FSRS-7 long-term forget stability (rating=Again) using parameter set w[10..13].
   * $$\text{pls} = \min\!\left(S,\ w_{10} \cdot D^{-w_{11}} \cdot \left((S+1)^{w_{12}}-1\right) \cdot e^{(1-R) w_{13}}\right)$$
   */
  next_forget_stability(d: number, s: number, r: number): number {
    return roundTo(
      clamp(this.calc_stability(d, s, r, Rating.Again, 7), S_MIN, 36500.0),
      8
    )
  }

  /**
   * FSRS-7 short-term stability using parameter set w[16..24].
   * Same structural formula as long-term but for same-day / intraday reviews.
   * @param d Difficulty D ∈ [1,10]
   * @param s Stability
   * @param r Retrievability
   * @param g Grade [1.Again, 2.Hard, 3.Good, 4.Easy]
   */
  next_short_term_stability(d: number, s: number, r: number, g: Grade): number {
    return roundTo(clamp(this.calc_stability(d, s, r, g, 16), S_MIN, 36500.0), 8)
  }

  /**
   * FSRS-7 transition function blending long-term and short-term stability.
   * $$\alpha(t) = 1 - w_{26} \cdot e^{-w_{25} \cdot t}$$
   * α → 1 for multi-day reviews (long-term dominant).
   * α → (1 - w[26]) for same-day reviews (short-term dominant).
   */
  transition_function(delta_t: number): number {
    const w = this.param.w
    return 1 - w[26] * Math.exp(-w[25] * delta_t)
  }

  /**
   * FSRS-7 forgetting curve bound to the current parameter set.
   */
  forgetting_curve: (elapsed_days: number, stability: number) => number

  /**
   * Calculates the next memory state using FSRS-7.
   *
   * For existing cards, computes both long-term and short-term stability
   * and blends them via the transition function α(t):
   * $$S' = \alpha(t) \cdot S'_{\text{long}} + (1 - \alpha(t)) \cdot S'_{\text{short}}$$
   *
   * @param memory_state Current memory state (null for new cards)
   * @param t Elapsed days since last review
   * @param g Grade [0.Manual, 1.Again, 2.Hard, 3.Good, 4.Easy]
   * @param r Optional pre-computed retrievability
   */
  next_state(
    memory_state: FSRSState | null,
    t: number,
    g: number,
    r?: number
  ): FSRSState {
    const { difficulty: d, stability: s } = memory_state ?? {
      difficulty: 0,
      stability: 0,
    }
    if (t < 0) {
      throw new Error(`Invalid delta_t "${t}"`)
    }
    if (g < 0 || g > 4) {
      throw new Error(`Invalid grade "${g}"`)
    }
    if (d === 0 && s === 0) {
      return {
        difficulty: clamp(this.init_difficulty(g), 1, 10),
        stability: this.init_stability(g),
      }
    }
    if (g === 0) {
      return { difficulty: d, stability: s }
    }
    if (d < 1 || s < S_MIN) {
      throw new Error(
        `Invalid memory state { difficulty: ${d}, stability: ${s} }`
      )
    }

    r = typeof r === 'number' ? r : this.forgetting_curve(t, s)

    const new_s_long =
      g === Rating.Again
        ? this.next_forget_stability(d, s, r)
        : this.next_recall_stability(d, s, r, g)

    const new_s_short = this.next_short_term_stability(d, s, r, g)

    const alpha = this.transition_function(t)
    const new_s = clamp(
      roundTo(alpha * new_s_long + (1 - alpha) * new_s_short, 8),
      S_MIN,
      36500.0
    )

    const new_d = this.next_difficulty(d, g)
    return { difficulty: new_d, stability: new_s }
  }

  /**
   * Unified stability calculation for long-term (base=7) and short-term (base=16).
   *
   * Failure path (Again):
   * $$\text{pls} = \min\!\left(S,\ w_{b+3} \cdot D^{-w_{b+4}} \cdot ((S+1)^{w_{b+5}}-1) \cdot e^{(1-R) w_{b+6}}\right)$$
   *
   * Success path (Hard/Good/Easy):
   * $$\text{SInc} = 1 + e^{w_b - 1.5} \cdot (11-D) \cdot S^{-w_{b+1}} \cdot (e^{(1-R) w_{b+2}} - 1) \cdot \text{hard}(w_{b+7}) \cdot \text{easy}(w_{b+8})$$
   * $$S' = \max(\text{pls},\ S \cdot \text{SInc})$$
   *
   * @param base Parameter base index: 7 for long-term, 16 for short-term
   */
  private calc_stability(
    d: number,
    s: number,
    r: number,
    g: number,
    base: 7 | 16
  ): number {
    const w = this.param.w

    const wFailMult = w[base + 3]
    const wFailDExp = w[base + 4]
    const wFailSExp = w[base + 5]
    const wFailRExp = w[base + 6]
    const wHard = w[base + 7]
    const wEasy = w[base + 8]

    const pls = Math.min(
      s,
      wFailMult *
        Math.pow(d, -wFailDExp) *
        (Math.pow(s + 1, wFailSExp) - 1) *
        Math.exp((1 - r) * wFailRExp)
    )

    if (g === Rating.Again) {
      return pls
    }

    const wSincBase = w[base]
    const wSincSExp = w[base + 1]
    const wSincRMult = w[base + 2]
    const hardPenalty = g === Rating.Hard ? wHard : 1
    const easyBonus = g === Rating.Easy ? wEasy : 1

    const SInc =
      1 +
      Math.exp(wSincBase - 1.5) *
        (11 - d) *
        Math.pow(s, -wSincSExp) *
        (Math.exp((1 - r) * wSincRMult) - 1) *
        hardPenalty *
        easyBonus

    return Math.max(pls, s * SInc)
  }
}
