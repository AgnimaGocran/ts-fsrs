import {
  createEmptyCard,
  date_diff,
  FSRS,
  type FSRSState,
  fsrs,
  type Grade,
  Grades,
  Rating,
  State,
} from 'ts-fsrs'

describe('FSRS-7', () => {
  const f: FSRS = fsrs({})

  it('ivl_history', () => {
    let card = createEmptyCard()
    let now = new Date(2022, 11, 29, 12, 30, 0, 0)
    let scheduling_cards = f.repeat(card, now)
    const ratings: Grade[] = [
      Rating.Good, Rating.Good, Rating.Good, Rating.Good, Rating.Good,
      Rating.Good, Rating.Again, Rating.Again, Rating.Good, Rating.Good,
      Rating.Good, Rating.Good, Rating.Good,
    ]
    const ivl_history: number[] = []
    for (const rating of ratings) {
      for (const check of Grades) {
        const rollbackCard = f.rollback(
          scheduling_cards[check].card,
          scheduling_cards[check].log
        )
        expect(rollbackCard).toEqual(card)
        expect(scheduling_cards[check].log.elapsed_days).toEqual(
          card.last_review
            ? date_diff(now, card.last_review as Date, 'days')
            : 0
        )
        const next = fsrs({}).next(card, now, check)
        expect(scheduling_cards[check]).toEqual(next)
      }
      card = scheduling_cards[rating].card
      ivl_history.push(card.scheduled_days)
      now = card.due
      scheduling_cards = f.repeat(card, now)
    }
    expect(ivl_history).toEqual([0, 3, 15, 50, 131, 301, 0, 0, 1, 2, 2, 2, 4])
  })

  describe('memory state', () => {
    const ratings: Grade[] = [
      Rating.Again, Rating.Good, Rating.Good,
      Rating.Good, Rating.Good, Rating.Good,
    ]
    const intervals: number[] = [0, 0, 1, 3, 8, 21]

    function assertMemoryState(
      f: FSRS,
      text: string,
      expect_stability: number,
      expect_difficulty: number
    ) {
      let card = createEmptyCard()
      let now = new Date(2022, 11, 29, 12, 30, 0, 0)
      for (const [index, rating] of ratings.entries()) {
        now = new Date(+now + intervals[index] * 86400000)
        card = f.next(card, now, rating).card
        console.debug(text, index + 1, card.stability, card.difficulty)
      }
      expect(card.stability).toBeCloseTo(expect_stability, 4)
      expect(card.difficulty).toBeCloseTo(expect_difficulty, 4)
    }

    it('memory state[short-term]', () => {
      assertMemoryState(fsrs({ enable_short_term: true }), 'short-term', 28.92785429, 5.50026393)
    })

    it('memory state[long-term]', () => {
      assertMemoryState(fsrs({ enable_short_term: false }), 'long-term', 28.92785429, 5.50026393)
    })

    it('memory state using next_state[short-term]', () => {
      const f = fsrs({ enable_short_term: true })
      let state: FSRSState | null = null
      for (const [index, rating] of ratings.entries()) {
        state = f.next_state(state, intervals[index], rating)
      }
      expect(state!.stability).toBeCloseTo(28.92785429, 4)
      expect(state!.difficulty).toBeCloseTo(5.50026393, 4)
    })

    it('memory state using next_state[long-term]', () => {
      const f = fsrs({ enable_short_term: false })
      let state: FSRSState | null = null
      for (const [index, rating] of ratings.entries()) {
        state = f.next_state(state, intervals[index], rating)
      }
      expect(state!.stability).toBeCloseTo(28.92785429, 4)
      expect(state!.difficulty).toBeCloseTo(5.50026393, 4)
    })
  })

  it('first repeat', () => {
    const card = createEmptyCard()
    const now = new Date(2022, 11, 29, 12, 30, 0, 0)
    const scheduling_cards = f.repeat(card, now)

    const stability: number[] = []
    const difficulty: number[] = []
    const scheduled_days: number[] = []
    const states: State[] = []
    for (const item of scheduling_cards) {
      stability.push(item.card.stability)
      difficulty.push(item.card.difficulty)
      scheduled_days.push(item.card.scheduled_days)
      states.push(item.card.state)
    }
    expect(stability).toEqual([0.041, 2.4175, 4.1283, 11.9709])
    expect(difficulty).toEqual([5.6385, 5.07519839, 4.19458808, 2.81792857])
    expect(scheduled_days).toEqual([0, 0, 0, 17])
    expect(states).toEqual([
      State.Learning, State.Learning, State.Learning, State.Review,
    ])
  })
})

describe('get retrievability', () => {
  const f = new FSRS({})

  test('return 0.00% for new cards', () => {
    const card = createEmptyCard()
    expect(f.get_retrievability(card, new Date())).toBe('0.00%')
  })

  test('return retrievability percentage for review cards', () => {
    const card = createEmptyCard('2023-12-01 04:00:00')
    const sc = f.repeat(card, '2023-12-01 04:05:00')
    const r_pct = ['100.00%', '100.00%', '100.00%', '89.98%']
    const r_num = [1, 1, 1, 0.89982468]
    Grades.forEach((grade, index) => {
      expect(f.get_retrievability(sc[grade].card, sc[grade].card.due)).toBe(r_pct[index])
      expect(f.get_retrievability(sc[grade].card, sc[grade].card.due, false)).toBeCloseTo(r_num[index], 5)
    })
  })

  test('fake the current system time', () => {
    const card = createEmptyCard('2023-12-01 04:00:00')
    const sc = f.repeat(card, '2023-12-01 04:05:00')
    const r_pct = ['100.00%', '100.00%', '100.00%', '89.98%']
    const r_num = [1, 1, 1, 0.89982468]
    vi.useFakeTimers()
    Grades.forEach((grade, index) => {
      vi.setSystemTime(sc[grade].card.due)
      expect(f.get_retrievability(sc[grade].card)).toBe(r_pct[index])
      expect(f.get_retrievability(sc[grade].card, undefined, false)).toBeCloseTo(r_num[index], 5)
    })
    vi.useRealTimers()
  })

  test('loop Again — retrievability never NaN', () => {
    const f = new FSRS({})
    let card = createEmptyCard()
    let now = new Date()
    for (let i = 0; i < 5; i++) {
      card = f.next(card, now, Rating.Again).card
      now = card.due
      expect(f.get_retrievability(card, now, false)).not.toBeNaN()
    }
  })
})
