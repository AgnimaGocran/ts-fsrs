import {
  checkParameters,
  clipParameters,
  createEmptyCard,
  default_w,
  fsrs,
  generatorParameters,
  migrateParameters,
} from 'ts-fsrs'

describe('default params', () => {
  it('convert FSRS-4.5 (17 params) to FSRS-7 (35 params)', () => {
    const params = generatorParameters({
      w: [
        0.4, 0.6, 2.4, 5.8, 4.93, 0.94, 0.86, 0.01, 1.49, 0.14, 0.94, 2.18,
        0.05, 0.34, 1.26, 0.29, 2.61,
      ],
    })
    expect(params.w).toHaveLength(35)
    // w[4,5,6] are transformed from FSRS-4.5
    expect(params.w[4]).toBeCloseTo(6.81, 5)
    expect(params.w[5]).toBeCloseTo(0.44675014, 5)
    expect(params.w[6]).toBeCloseTo(1.36, 5)
    // New FSRS-7 params (w[25-34]) filled from defaults
    expect(params.w[27]).toEqual(default_w[27]) // decay1
    expect(params.w[34]).toEqual(default_w[34]) // swp2
  })

  it('convert FSRS-5 (19 params) to FSRS-7 (35 params)', () => {
    const params = generatorParameters({
      w: [
        0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046,
        1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898,
        0.51655, 0.6621,
      ],
    })
    expect(params.w).toHaveLength(35)
    expect(params.w[27]).toEqual(default_w[27])
    expect(params.w[34]).toEqual(default_w[34])
  })

  it('convert FSRS-6 (21 params) to FSRS-7 (35 params)', () => {
    const fsrs6w = [
      0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722,
      0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425,
      0.0912, 0.0658, 0.1542,
    ]
    const params = generatorParameters({ w: fsrs6w })
    expect(params.w).toHaveLength(35)
    // First 21 params clipped and kept
    expect(params.w[0]).toEqual(0.212)
    // New FSRS-7 params filled from defaults
    expect(params.w[27]).toEqual(default_w[27])
  })

  it('revert to default params', () => {
    const params = generatorParameters({
      w: [0.40255],
    })
    expect(params.w).toEqual(default_w)

    const f = fsrs(params)
    f.parameters.w = [0]
    expect(f.parameters.w).toEqual(default_w)
  })

  it('checkParameters', () => {
    const w = [...default_w]

    expect(checkParameters(w)).toBe(w)
    expect(checkParameters(w)).toMatchObject(default_w)
    expect(() => checkParameters(w.slice(0, 19))).not.toThrow()
    expect(() => checkParameters(w.slice(0, 17))).not.toThrow()
    expect(() => checkParameters([0.40255])).toThrow(
      /^Invalid parameter length/
    )
    expect(() => checkParameters(w.slice(0, 16))).toThrow(
      /^Invalid parameter length/
    )
    w[5] = Infinity
    expect(() => checkParameters(w)).toThrow(/^Non-finite/)
  })

  it('migrateParameters', () => {
    // undefined parameters
    expect(migrateParameters()).toEqual(default_w)

    // parameters with length 35 (FSRS-7)
    const params35 = [...default_w]
    expect(migrateParameters(params35)).toEqual(params35)

    // parameters with length 21 (FSRS-6) → migrated to 35
    const params21 = [
      0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722,
      0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425,
      0.0912, 0.0658, 0.1542,
    ]
    const migrated21 = migrateParameters(params21)
    expect(migrated21).toHaveLength(35)
    expect(migrated21[27]).toEqual(default_w[27])

    // parameters with invalid length → default
    const invalidParams = [1, 2, 3]
    expect(migrateParameters(invalidParams)).toEqual(default_w)

    const { w: NaNParams, relearning_steps } = generatorParameters()
    // @ts-expect-error Simulate NaN in parameters
    NaNParams[0] = NaN
    const expectedParams = [...default_w]
    expectedParams[0] = 0
    expect(migrateParameters(NaNParams)).toEqual(
      clipParameters(expectedParams, relearning_steps.length)
    )
  })

  it('clipParameters enforces ordering constraints w[28]>=w[27] and w[30]>=w[29]', () => {
    const w = [...default_w]
    w[28] = 0.0  // less than w[27]=0.0723
    w[30] = 0.0  // less than w[29]=0.5
    const clipped = clipParameters(w)
    expect(clipped[28]).toBeGreaterThanOrEqual(clipped[27])
    expect(clipped[30]).toBeGreaterThanOrEqual(clipped[29])
  })
})

describe('default Card', () => {
  it('empty card', () => {
    const time = [new Date(), new Date('2023-10-3 00:00:00')]
    for (const now of time) {
      const card = createEmptyCard(now)
      expect(card.due).toEqual(now)
      expect(card.stability).toEqual(0)
      expect(card.difficulty).toEqual(0)
      expect(card.elapsed_days).toEqual(0)
      expect(card.scheduled_days).toEqual(0)
      expect(card.reps).toEqual(0)
      expect(card.lapses).toEqual(0)
      expect(card.state).toEqual(0)
    }
  })
})
