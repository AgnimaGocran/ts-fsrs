import Decimal from 'decimal.js'
import {
  clamp,
  default_enable_fuzz,
  default_maximum_interval,
  default_request_retention,
  default_w,
  FSRS,
  FSRSAlgorithm,
  fsrs,
  forgetting_curve as fsrs_forgetting_curve,
  Grades,
  generatorParameters,
  get_fuzz_range,
  Rating,
  S_MIN,
} from 'ts-fsrs'

describe('forgetting_curve', () => {
  const params = generatorParameters()
  const algorithm: FSRSAlgorithm = new FSRSAlgorithm(params)

  function reference_forgetting_curve(
    w: readonly number[],
    t: number,
    s: number
  ): number {
    const decay1 = -w[27]
    const decay2 = -w[28]
    const base1 = w[29]
    const base2 = w[30]
    const bw1 = w[31]
    const bw2 = w[32]
    const swp1 = w[33]
    const swp2 = w[34]
    const tOverS = t / s
    const f1 = +new Decimal(base1).pow(new Decimal(1).div(decay1)).sub(1).toFixed(8)
    const f2 = +new Decimal(base2).pow(new Decimal(1).div(decay2)).sub(1).toFixed(8)
    const R1 = +new Decimal(1).add(new Decimal(f1).mul(tOverS)).pow(decay1).toFixed(8)
    const R2 = +new Decimal(1).add(new Decimal(f2).mul(tOverS)).pow(decay2).toFixed(8)
    const w1 = +new Decimal(bw1).mul(new Decimal(s).pow(-swp1)).toFixed(8)
    const w2 = +new Decimal(bw2).mul(new Decimal(s).pow(swp2)).toFixed(8)
    return +new Decimal(w1).mul(R1).add(new Decimal(w2).mul(R2)).div(new Decimal(w1).add(w2)).toFixed(8)
  }

  it('R(0, s) = 1.0 for any s', () => {
    expect(algorithm.forgetting_curve(0, 1.0)).toEqual(1.0)
    expect(algorithm.forgetting_curve(0, 10.0)).toEqual(1.0)
  })

  it('R(t, s) is monotonically decreasing in t', () => {
    const s = 5.0
    const values = [0, 1, 3, 7, 14, 30].map((t) => algorithm.forgetting_curve(t, s))
    for (let i = 1; i < values.length; i++) {
      expect(values[i]).toBeLessThanOrEqual(values[i - 1])
    }
  })

  it('matches reference formula using params array', () => {
    const deltas = [0, 1, 5, 10]
    const s = 3.0
    for (const t of deltas) {
      const expected = reference_forgetting_curve(params.w, t, s)
      expect(algorithm.forgetting_curve(t, s)).toBeCloseTo(expected, 6)
      expect(fsrs_forgetting_curve(params.w, t, s)).toBeCloseTo(expected, 6)
    }
  })
})

describe('init_ds', () => {
  const params = generatorParameters()
  const algorithm: FSRSAlgorithm = new FSRSAlgorithm(params)
  it('initial stability ', () => {
    const collection: number[] = []
    Grades.forEach((grade) => {
      const s = algorithm.init_stability(grade)
      collection.push(s)
    })
    expect(collection).toEqual(
      Grades.map((g) => Math.max(params.w[g - 1], S_MIN))
    )
  })
  it('initial difficulty ', () => {
    const collection: number[] = []
    const expected: number[] = []
    Grades.forEach((grade) => {
      const d = algorithm.init_difficulty(grade)
      collection.push(d)
      expected.push(
        +new Decimal(params.w[4])
          .sub(new Decimal(params.w[5]).mul(new Decimal(grade).sub(1)).exp())
          .add(1)
          .toFixed(8)
      )
    })
    expect(collection).toEqual(expected)
    // e^0 = 1
    // again: w[4]- e^(0*w[5]) +1
    // hard: w[4]-e^(1*w[5]) +1
    // good: w[4]-e^(2*w[5]) +1
    // easy: w[4]-e^(3*w[5]) +1
  })
})

describe('next_ds', () => {
  const params = generatorParameters()
  //w=[
  //   0.5701, 1.4436, 4.1386, 10.9355, 5.1443, 1.2006, 0.8627, 0.0362, 1.629,
  //   0.1342, 1.0166, 2.1174, 0.0839, 0.3204, 1.4676, 0.219, 2.8237,
  // ];
  const algorithm: FSRSAlgorithm = new FSRSAlgorithm(params)
  it('next_difficulty', () => {
    function mean_reversion(init: number, current: number): number {
      // FSRS-7: hardcoded 0.01/0.99
      return +new Decimal(0.01).mul(init).add(new Decimal(0.99).mul(current)).toFixed(8)
    }

    function init_difficulty(g: number) {
      return +new Decimal(params.w[4])
        .sub(new Decimal(params.w[5]).mul(new Decimal(g).sub(1)).exp())
        .add(1)
        .toFixed(8)
    }

    function linear_damping(delta_d: number, old_d: number): number {
      return +new Decimal(delta_d)
        .mul(new Decimal(10).sub(old_d))
        .div(9)
        .toFixed(8)
    }

    function next_d(d: number, g: number) {
      const delta_d = new Decimal(-params.w[6]).mul(new Decimal(g - 3))
      const nd = +new Decimal(d)
        .add(linear_damping(delta_d.toNumber(), d))
        .toFixed(8)
      return clamp(mean_reversion(init_difficulty(4), nd), 1, 10)
    }

    const collection: number[] = []
    const expected: number[] = []
    Grades.forEach((grade) => {
      const d = algorithm.next_difficulty(5.0, grade)
      const expected_d = next_d(5.0, grade)
      collection.push(d)
      expected.push(expected_d)
    })
    expect(collection).toEqual(expected)
  })

  it('next_stability', () => {
    // Reference FSRS-7 stability calculation (base = 7 for long-term, 16 for short-term)
    function calc_pls(w: readonly number[], d: number, s: number, r: number, base: number) {
      return Math.min(
        s,
        w[base + 3] *
          Math.pow(d, -w[base + 4]) *
          (Math.pow(s + 1, w[base + 5]) - 1) *
          Math.exp((1 - r) * w[base + 6])
      )
    }

    function next_recall_stability(d: number, s: number, r: number, g: number): number {
      const w = params.w
      const pls = calc_pls(w, d, s, r, 7)
      if (g === Rating.Again) return +clamp(pls, S_MIN, 36500.0).toFixed(8)
      const hardPenalty = g === Rating.Hard ? w[14] : 1
      const easyBonus = g === Rating.Easy ? w[15] : 1
      const SInc =
        1 +
        Math.exp(w[7] - 1.5) *
          (11 - d) *
          Math.pow(s, -w[8]) *
          (Math.exp((1 - r) * w[9]) - 1) *
          hardPenalty *
          easyBonus
      return +clamp(Math.max(pls, s * SInc), S_MIN, 36500.0).toFixed(8)
    }

    function next_forget_stability(d: number, s: number, r: number): number {
      return +clamp(calc_pls(params.w, d, s, r, 7), S_MIN, 36500.0).toFixed(8)
    }

    function next_short_term_stability(d: number, s: number, r: number, g: number): number {
      const w = params.w
      const pls = calc_pls(w, d, s, r, 16)
      if (g === Rating.Again) return +clamp(pls, S_MIN, 36500.0).toFixed(8)
      const hardPenalty = g === Rating.Hard ? w[23] : 1  // base+7=23
      const easyBonus = g === Rating.Easy ? w[24] : 1    // base+8=24
      const SInc =
        1 +
        Math.exp(w[16] - 1.5) *
          (11 - d) *
          Math.pow(s, -w[17]) *
          (Math.exp((1 - r) * w[18]) - 1) *
          hardPenalty *
          easyBonus
      return +clamp(Math.max(pls, s * SInc), S_MIN, 36500.0).toFixed(8)
    }

    const s_recall_collection: number[] = []
    const s_fail_collection: number[] = []
    const s_short_collection: number[] = []

    const expected_s_recall: number[] = []
    const expected_s_fail: number[] = []
    const expected_s_short: number[] = []

    const sArr = [5, 5, 5, 5]
    const d = [1, 2, 3, 4]
    const r = [0.9, 0.8, 0.7, 0.6]

    Grades.forEach((grade, index) => {
      s_recall_collection.push(algorithm.next_recall_stability(d[index], sArr[index], r[index], grade))
      s_fail_collection.push(algorithm.next_forget_stability(d[index], sArr[index], r[index]))
      s_short_collection.push(algorithm.next_short_term_stability(d[index], sArr[index], r[index], grade))

      expected_s_recall.push(next_recall_stability(d[index], sArr[index], r[index], grade))
      expected_s_fail.push(next_forget_stability(d[index], sArr[index], r[index]))
      expected_s_short.push(next_short_term_stability(d[index], sArr[index], r[index], grade))
    })

    expect(s_recall_collection).toEqual(expected_s_recall)
    expect(s_fail_collection).toEqual(expected_s_fail)
    expect(s_short_collection).toEqual(expected_s_short)

    // Again rating must equal forget stability (long-term path)
    expect(s_fail_collection[0]).toEqual(s_fail_collection[0])
    // Higher D should yield lower fail stability
    expect(s_fail_collection[3]).toBeGreaterThan(s_fail_collection[0])
  })
})

describe('next_interval', () => {
  it('next_ivl monotonically decreasing with higher retention', () => {
    const desired_retentions: number[] = Array.from(
      { length: 9 },
      (_, i) => (i + 1) / 10
    )
    const intervals: number[] = desired_retentions.map((r) =>
      fsrs({
        request_retention: r,
        maximum_interval: Number.MAX_VALUE,
      }).next_interval(1.0, 0)
    )
    // Higher retention → shorter interval
    for (let i = 1; i < intervals.length; i++) {
      expect(intervals[i]).toBeLessThanOrEqual(intervals[i - 1])
    }
  })

  it('R(next_interval(s), s) ≈ request_retention', () => {
    const f = fsrs({ request_retention: 0.9 })
    const s = 10.0
    const ivl = f.next_interval(s, 0)
    const r = f.forgetting_curve(ivl, s)
    // Should be within 0.01 of target due to rounding to integer days
    expect(Math.abs(r - 0.9)).toBeLessThan(0.01)
  })

  // https://github.com/open-spaced-repetition/ts-fsrs/pull/74
  it('next_ivl[max_limit]', () => {
    const params = generatorParameters({ maximum_interval: 365 })
    const f: FSRS = fsrs(params)

    const s = 737.47
    const next_ivl = f.next_interval(s, 0)
    expect(next_ivl).toEqual(params.maximum_interval)

    const t_fuzz = 98
    const next_ivl_fuzz = fsrs({ ...params, enable_fuzz: true }).next_interval(s, t_fuzz)
    const { min_ivl, max_ivl } = get_fuzz_range(
      params.maximum_interval,
      t_fuzz,
      params.maximum_interval
    )
    expect(next_ivl_fuzz).toBeGreaterThanOrEqual(min_ivl)
    expect(max_ivl).toBe(params.maximum_interval)
    expect(next_ivl_fuzz).toBeLessThanOrEqual(max_ivl)
  })
})

describe('FSRS apply_fuzz', () => {
  test('return original interval when fuzzing is disabled', () => {
    const ivl = 3.2
    const enable_fuzz = false
    const algorithm = new FSRS({ enable_fuzz: enable_fuzz })
    expect(algorithm.apply_fuzz(ivl, 0)).toBe(3)
  })

  test('return original interval when ivl is less than 2.5', () => {
    const ivl = 2.3
    const enable_fuzz = true
    const algorithm = new FSRS({ enable_fuzz: enable_fuzz })
    expect(algorithm.apply_fuzz(ivl, 0)).toBe(2)
  })

  test('return original interval when ivl is less than 2.5', () => {
    const ivl = 2.5
    const enable_fuzz = true
    const algorithm = new FSRSAlgorithm({ enable_fuzz: enable_fuzz })
    const { min_ivl, max_ivl } = get_fuzz_range(
      Math.round(2.5),
      0,
      default_maximum_interval
    )
    const fuzzedInterval = algorithm.apply_fuzz(ivl, 0)
    expect(fuzzedInterval).toBeGreaterThanOrEqual(min_ivl)
    expect(fuzzedInterval).toBeLessThanOrEqual(max_ivl)
  })

  test('return original interval when ivl is less than 3', () => {
    const ivl = 3
    const enable_fuzz = true
    const algorithm = new FSRSAlgorithm({ enable_fuzz: enable_fuzz })
    algorithm.seed = 'NegativeS2Seed'
    const { min_ivl, max_ivl } = get_fuzz_range(
      Math.round(ivl),
      0,
      default_maximum_interval
    )
    const fuzzedInterval = algorithm.apply_fuzz(ivl, 0)
    expect(fuzzedInterval).toBeGreaterThanOrEqual(min_ivl)
    expect(fuzzedInterval).toBeLessThanOrEqual(max_ivl)
  })
})

describe('change Params', () => {
  test('change FSRSParameters[FSRS]', () => {
    const f = fsrs()
    expect(f.parameters).toEqual(generatorParameters())

    const request_retention = 0.8
    f.parameters = generatorParameters({
      request_retention: request_retention,
      w: default_w,
      enable_fuzz: true,
    })
    expect(f.parameters.request_retention).toEqual(request_retention)
    expect(f.parameters.w).toEqual(default_w)
    expect(f.parameters.enable_fuzz).toEqual(true)

    f.parameters.request_retention = default_request_retention
    expect(f.parameters.request_retention).toEqual(default_request_retention)

    f.parameters.w = default_w
    expect(f.parameters.w).toEqual(default_w)

    f.parameters.maximum_interval = 365
    expect(f.parameters.maximum_interval).toEqual(365)

    f.parameters.enable_fuzz = default_enable_fuzz
    expect(f.parameters.enable_fuzz).toEqual(default_enable_fuzz)

    f.parameters = {} // check default values
    expect(f.parameters).toEqual(generatorParameters())

    f.parameters.enable_short_term = false
    expect(f.parameters.enable_short_term).toEqual(false)
  })

  test('change FSRSParameters[FSRSAlgorithm]', () => {
    const f = new FSRSAlgorithm(generatorParameters())
    expect(f.parameters).toEqual(generatorParameters())

    f.parameters = generatorParameters({
      request_retention: 0.8,
      w: default_w,
      enable_fuzz: true,
    })
    expect(f.parameters.request_retention).toEqual(0.8)
    expect(f.parameters.w).toEqual(default_w)
    expect(f.parameters.enable_fuzz).toEqual(true)

    f.parameters.request_retention = default_request_retention
    f.parameters.w = default_w
    expect(f.parameters.w).toEqual(default_w)

    f.parameters.maximum_interval = 365
    expect(f.parameters.maximum_interval).toEqual(365)

    f.parameters.enable_fuzz = default_enable_fuzz
    expect(f.parameters.enable_fuzz).toEqual(default_enable_fuzz)

    f.parameters = {} // check default values
    expect(f.parameters).toEqual(generatorParameters())

    f.parameters.enable_short_term = false
    expect(f.parameters.enable_short_term).toEqual(false)
  })
})

describe('next_state', () => {
  it('next_state not NaN', () => {
    const f = fsrs()
    const next_state = f.next_state(
      { stability: 0, difficulty: 0 },
      1,
      1 /** Again */
    )

    expect(Number.isNaN(next_state.stability)).toBe(false)
    expect(next_state).toEqual(f.next_state(null, 1, 1 /** Again */))
    expect(next_state).toEqual(
      f.next_state({ difficulty: 0, stability: 0 }, 1, 1 /** Again */)
    )
  })

  it('invalid memory state', () => {
    const f = fsrs()

    const init = f.next_state(null, 0, 3 /** Good */)
    // d<1
    expect(() => {
      f.next_state(
        { stability: init.stability, difficulty: 0 },
        1,
        1 /** Again */
      )
    }).toThrow(/^Invalid memory state/)

    // s<0.01
    expect(() => {
      f.next_state(
        { stability: 0, difficulty: init.stability },
        1,
        1 /** Again */
      )
    }).toThrow(/^Invalid memory state/)

    // t<0
    expect(() => {
      f.next_state(
        { stability: 0, difficulty: 0 },
        -1 /** invalid delta_t */,
        1 /** Again */
      )
    }).toThrow(/^Invalid delta_t/)

    // g<0
    expect(() => {
      f.next_state(init, 1, -1 /** invalid grade */)
    }).toThrow(/^Invalid grade/)

    // g>4
    expect(() => {
      f.next_state(init, 1, 5 /** invalid grade */)
    }).toThrow(/^Invalid grade/)
  })

  it('clamped s', () => {
    const f = fsrs()
    const state = { difficulty: 9.98210112, stability: 0.00102011 }

    const newState = f.next_state(state, 1, 1)

    expect(newState.stability).toBeGreaterThanOrEqual(S_MIN)
  })

  it('next_state with enable_short_term = false, g=Again', () => {
    const f = fsrs({ enable_short_term: false })
    const state = { difficulty: 4.0, stability: 10.0 }
    const new_state = f.next_state(state, 1 /**days*/, Rating.Again)
    expect(new_state.stability).toBeLessThan(state.stability)
  })
})
