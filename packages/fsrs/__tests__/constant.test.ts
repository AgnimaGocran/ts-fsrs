import {
  CLAMP_PARAMETERS,
  default_enable_fuzz,
  default_maximum_interval,
  default_request_retention,
  default_w,
  generatorParameters,
} from 'ts-fsrs'

describe('default params', () => {
  const expected_w = [
    0.041, 2.4175, 4.1283, 11.9709, 5.6385, 0.4468, 3.262,
    2.3054, 0.1688, 1.3325, 0.3524, 0.0049, 0.7503, 0.0896, 0.6625, 1.3,
    0.882, 0.3072, 3.5875, 0.303, 0.0107, 0.2279, 2.6413, 0.5594, 1.3,
    2.5, 1.0,
    0.0723, 0.1634, 0.5, 0.9555, 0.2245, 0.6232, 0.1362, 0.3862,
  ]
  expect(default_request_retention).toEqual(0.9)
  expect(default_maximum_interval).toEqual(36500)
  expect(default_enable_fuzz).toEqual(false)
  expect(default_w.length).toBe(35)
  expect(default_w).toEqual(expected_w)

  const params = generatorParameters()
  it('default_request_retention', () => {
    expect(params.request_retention).toEqual(default_request_retention)
  })
  it('default_maximum_interval', () => {
    expect(params.maximum_interval).toEqual(default_maximum_interval)
  })
  it('default_w', () => {
    expect(params.w).toEqual(expected_w)
  })
  it('default_enable_fuzz', () => {
    expect(params.enable_fuzz).toEqual(default_enable_fuzz)
  })

  it('clamp w to limit the minimum', () => {
    const w = Array.from({ length: 35 }, () => 0)
    const params = generatorParameters({ w })
    const w_min = CLAMP_PARAMETERS.map((x) => x[0])
    expect(params.w).toEqual(w_min)
  })

  it('clamp w to limit the maximum', () => {
    const w = Array.from({ length: 35 }, () => Number.MAX_VALUE)
    const params = generatorParameters({ w })
    const w_max = CLAMP_PARAMETERS.map((x) => x[1])
    // w[28] must be >= w[27] and w[30] >= w[29]
    expect(params.w[28]).toBeGreaterThanOrEqual(params.w[27])
    expect(params.w[30]).toBeGreaterThanOrEqual(params.w[29])
    for (let i = 0; i < 35; i++) {
      if (i !== 28 && i !== 30) {
        expect(params.w[i]).toEqual(w_max[i])
      }
    }
  })

  it('default w can not be overwritten', () => {
    expect(() => {
      // @ts-expect-error test modify
      default_w[4] = 0.5
    }).toThrow()
  })

  it('CLAMP_PARAMETERS is a static readonly array', () => {
    expect(Array.isArray(CLAMP_PARAMETERS)).toBe(true)
    expect(CLAMP_PARAMETERS.length).toBe(35)
    expect(CLAMP_PARAMETERS[0]).toEqual([0.001, 50])
  })
})
