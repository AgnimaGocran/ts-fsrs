import {
  type CardInput,
  createEmptyCard,
  fsrs,
  type Grade,
  generatorParameters,
  Rating,
  State,
} from 'ts-fsrs'

describe('Long-term  scheduler', () => {
  const w = [
    0.4197, 1.1869, 3.0412, 15.2441, 7.1434, 0.6477, 1.0007, 0.0674, 1.6597,
    0.1712, 1.1178, 2.0225, 0.0904, 0.3025, 2.1214, 0.2498, 2.9466, 0.4891,
    0.6468,
  ]
  const params = generatorParameters({ w, enable_short_term: false })
  const f = fsrs(params)
  // Grades => const grade: Grade[] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy]

  test('test1', () => {
    let card = createEmptyCard()
    let now = new Date(2022, 11, 29, 12, 30, 0, 0)
    const ratings: Grade[] = [
      Rating.Good,
      Rating.Good,
      Rating.Good,
      Rating.Good,
      Rating.Good,
      Rating.Good,
      Rating.Again,
      Rating.Again,
      Rating.Good,
      Rating.Good,
      Rating.Good,
      Rating.Good,
      Rating.Good,
    ]
    const ivl_history: number[] = []
    const s_history: number[] = []
    const d_history: number[] = []
    for (const rating of ratings) {
      const record = f.repeat(card, now)[rating]
      // https://github.com/open-spaced-repetition/ts-fsrs/issues/105
      const next = fsrs(params).next(card, now, rating)
      expect(record).toEqual(next)

      card = record.card
      ivl_history.push(card.scheduled_days)
      s_history.push(card.stability)
      d_history.push(card.difficulty)
      now = card.due
    }
    expect(ivl_history).toEqual([3,3,3,3,3,3,1,1,3,3,3,3,3])
    expect(s_history).toEqual([
      3.0412,3.08909707,3.1366667,3.18391955,3.23086567,3.27751452,
      0.04849732,0.00215682,0.78776803,0.87670348,0.96050157,1.0401858,1.11647929,
    ])
    expect(d_history).toEqual([
      4.49094334,4.45766434,4.42471813,4.39210138,4.3598108,4.32784313,
      5.54494316,6.48192275,6.42873396,6.37607705,6.32394671,6.27233768,6.22124474,
    ])
  })

  test('test2', () => {
    let card = createEmptyCard()
    let now = new Date(2022, 11, 29, 12, 30, 0, 0)
    const ratings: Grade[] = [
      Rating.Again,
      Rating.Hard,
      Rating.Good,
      Rating.Easy,
      Rating.Again,
      Rating.Hard,
      Rating.Good,
      Rating.Easy,
    ]
    const ivl_history: number[] = []
    const s_history: number[] = []
    const d_history: number[] = []
    for (const rating of ratings) {
      const record = f.repeat(card, now)[rating]
      // https://github.com/open-spaced-repetition/ts-fsrs/issues/105
      const next = fsrs(params).next(card, now, rating)
      expect(record).toEqual(next)

      card = record.card
      ivl_history.push(card.scheduled_days)
      s_history.push(card.stability)
      d_history.push(card.difficulty)
      now = card.due
    }
    expect(ivl_history).toEqual([1,2,3,4,1,2,3,4])
    expect(s_history).toEqual([
      0.4197,0.58170832,0.6706499,0.75016872,0.0121527,0.39375596,0.49150096,0.5776595,
    ])
    expect(d_history).toEqual([
      7.1434,7.39804239,7.3356924,6.98068692,7.58722433,7.78857363,7.72231833,7.40600522,
    ])
  })

  test('test3', () => {
    let card = createEmptyCard()
    let now = new Date(2022, 11, 29, 12, 30, 0, 0)
    const ratings: Grade[] = [
      Rating.Hard,
      Rating.Good,
      Rating.Easy,
      Rating.Again,
      Rating.Hard,
      Rating.Good,
      Rating.Easy,
      Rating.Again,
    ]
    const ivl_history: number[] = []
    const s_history: number[] = []
    const d_history: number[] = []
    for (const rating of ratings) {
      const record = f.repeat(card, now)[rating]
      // https://github.com/open-spaced-repetition/ts-fsrs/issues/105
      const next = fsrs(params).next(card, now, rating)
      expect(record).toEqual(next)

      card = record.card
      ivl_history.push(card.scheduled_days)
      s_history.push(card.stability)
      d_history.push(card.difficulty)
      now = card.due
    }
    expect(ivl_history).toEqual([2,3,4,1,2,3,4,1])
    expect(s_history).toEqual([
      1.1869,1.2658144,1.33414117,0.02194523,0.44410933,0.56041434,0.66065739,0.01181455,
    ])
    expect(d_history).toEqual([
      6.23225985,6.18156769,5.71106087,6.6098078,6.92852234,6.87086755,6.4693438,7.19356888,
    ])
  })

  test('test4', () => {
    let card = createEmptyCard()
    let now = new Date(2022, 11, 29, 12, 30, 0, 0)
    const ratings: Grade[] = [
      Rating.Good,
      Rating.Easy,
      Rating.Again,
      Rating.Hard,
      Rating.Good,
      Rating.Easy,
      Rating.Again,
      Rating.Hard,
    ]
    const ivl_history: number[] = []
    const s_history: number[] = []
    const d_history: number[] = []
    for (const rating of ratings) {
      const record = f.repeat(card, now)[rating]
      // https://github.com/open-spaced-repetition/ts-fsrs/issues/105
      const next = fsrs(params).next(card, now, rating)
      expect(record).toEqual(next)

      card = record.card
      ivl_history.push(card.scheduled_days)
      s_history.push(card.stability)
      d_history.push(card.difficulty)
      now = card.due
    }
    expect(ivl_history).toEqual([3,4,1,2,3,4,1,2])
    expect(s_history).toEqual([
      3.0412,3.0897529,0.05226974,0.49659887,0.64005696,0.76022651,0.0162889,0.52114486,
    ])
    expect(d_history).toEqual([
      4.49094334,3.85124391,5.17803516,5.66867266,5.62361637,5.09727146,6.13728448,6.51273821,
    ])
  })
  test('test5', () => {
    let card = createEmptyCard()
    let now = new Date(2022, 11, 29, 12, 30, 0, 0)
    const ratings: Grade[] = [
      Rating.Easy,
      Rating.Again,
      Rating.Hard,
      Rating.Good,
      Rating.Easy,
      Rating.Again,
      Rating.Hard,
      Rating.Good,
    ]
    const ivl_history: number[] = []
    const s_history: number[] = []
    const d_history: number[] = []
    for (const rating of ratings) {
      const record = f.repeat(card, now)[rating]
      // https://github.com/open-spaced-repetition/ts-fsrs/issues/105
      const next = fsrs(params).next(card, now, rating)
      expect(record).toEqual(next)

      card = record.card
      ivl_history.push(card.scheduled_days)
      s_history.push(card.stability)
      d_history.push(card.difficulty)
      now = card.due
    }
    expect(ivl_history).toEqual([24,1,2,3,4,1,2,3])
    expect(s_history).toEqual([
      15.2441,0.32341092,0.68080709,0.84273604,0.97708836,0.03050943,0.59414272,0.73645762,
    ])
    expect(d_history).toEqual([
      1.16304343,3.10853476,3.84767166,3.82082538,3.11406256,4.61051904,5.16930218,5.12923959,
    ])
  })

  test('[State.(Re)Learning]switch long-term scheduler', () => {
    // Good(short)->Good(long)->Again(long)->Good(long)->Good(short)->Again(short)
    const ivl_history: number[] = []
    const s_history: number[] = []
    const d_history: number[] = []
    const state_history: string[] = []

    const grades: Grade[] = [
      Rating.Good,
      Rating.Good,
      Rating.Again,
      Rating.Good,
      Rating.Good,
      Rating.Again,
    ]
    const short_term = [true, false, false, false, true, true]

    let now = new Date(2022, 11, 29, 12, 30, 0, 0)
    let card = createEmptyCard(now)
    const f = fsrs({ w })
    for (let i = 0; i < grades.length; i++) {
      const grade = grades[i]
      const enable = short_term[i]
      f.parameters.enable_short_term = enable
      const record = f.repeat(card, now)[grade]
      // https://github.com/open-spaced-repetition/ts-fsrs/issues/105
      const next = fsrs({ ...params, enable_short_term: enable }).next(
        card,
        now,
        grade
      )
      expect(record).toEqual(next)

      card = record.card
      now = card.due
      ivl_history.push(card.scheduled_days)
      s_history.push(card.stability)
      d_history.push(card.difficulty)
      state_history.push(State[card.state])
    }

    expect(ivl_history).toEqual([0,3,1,3,2,0])
    expect(s_history).toEqual([
      3.0412,3.0412,0.04531984,0.53333505,0.66788795,0.01384467,
    ])
    expect(d_history).toEqual([
      4.49094334,4.45766434,5.6448855,5.60006708,5.55569684,6.49020142,
    ])
    expect(state_history).toEqual([
      'Learning',
      'Review',
      'Review',
      'Review',
      'Review',
      'Relearning',
    ])
  })

  test('[Long-term]get_retrievability ', () => {
    const f = fsrs({
      w: [
        0.4072, 1.1829, 3.1262, 15.4722, 7.2102, 0.5316, 1.0651, 0.0234, 1.616,
        0.1544, 1.0824, 1.9813, 0.0953, 0.2975, 2.2042, 0.2407, 2.9466, 0.5034,
        0.6567,
      ],
      enable_short_term: false,
    })
    const now = '2024-08-03T18:15:34.500Z'
    const view_date = '2024-08-03T18:25:34.500Z'
    let card: CardInput = createEmptyCard(now)
    card = f.repeat(card, now)[Rating.Again].card
    let r = f.get_retrievability(card, view_date)
    expect(r).toEqual('100.00%')

    card = {
      cid: 81,
      due: '2024-08-04T18:15:34.500Z',
      stability: 0.4072,
      difficulty: 7.2102,
      elapsed_days: 0,
      scheduled_days: 1,
      reps: 1,
      lapses: 0,
      learning_steps: 0,
      state: 'Review',
      last_review: '2024-08-03T18:15:34.500Z',
      nid: 82,
      suspended: false,
      deleted: false,
    } as CardInput
    r = f.get_retrievability(card, view_date)
    expect(r).toEqual('100.00%')
  })
})
