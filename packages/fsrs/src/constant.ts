import { version } from '../package.json'
import type { StepUnit } from './models'

export const default_request_retention = 0.9
export const default_maximum_interval = 36500
export const default_enable_fuzz = false
export const default_enable_short_term = true
export const default_learning_steps: readonly StepUnit[] = Object.freeze([
  '1m',
  '10m',
]) // New->Learning,Learning->Learning

export const default_relearning_steps: readonly StepUnit[] = Object.freeze([
  '10m',
]) // Relearning->Relearning

export const FSRSVersion: string = `v${version} using FSRS-7.0`

export const S_MIN = 0.001
export const S_MAX = 36500.0
export const INIT_S_MAX = 100.0

export const default_w = Object.freeze([
  0.041,    // w[0]  Initial stability (Again)
  2.4175,   // w[1]  Initial stability (Hard)
  4.1283,   // w[2]  Initial stability (Good)
  11.9709,  // w[3]  Initial stability (Easy)
  5.6385,   // w[4]  Initial difficulty (Good)
  0.4468,   // w[5]  Difficulty exponent
  3.262,    // w[6]  Difficulty multiplier
  2.3054,   // w[7]  Long-term SInc base
  0.1688,   // w[8]  Long-term SInc stability exponent
  1.3325,   // w[9]  Long-term SInc retrievability multiplier
  0.3524,   // w[10] Long-term fail stability multiplier
  0.0049,   // w[11] Long-term fail difficulty exponent
  0.7503,   // w[12] Long-term fail stability exponent
  0.0896,   // w[13] Long-term fail retrievability exponent
  0.6625,   // w[14] Long-term Hard penalty
  1.3,      // w[15] Long-term Easy bonus
  0.882,    // w[16] Short-term SInc base
  0.3072,   // w[17] Short-term SInc stability exponent
  3.5875,   // w[18] Short-term SInc retrievability multiplier
  0.303,    // w[19] Short-term fail stability multiplier
  0.0107,   // w[20] Short-term fail difficulty exponent
  0.2279,   // w[21] Short-term fail stability exponent
  2.6413,   // w[22] Short-term fail retrievability exponent
  0.5594,   // w[23] Short-term Hard penalty
  1.3,      // w[24] Short-term Easy bonus
  2.5,      // w[25] Transition function k
  1.0,      // w[26] Transition function a
  0.0723,   // w[27] Forgetting curve decay1
  0.1634,   // w[28] Forgetting curve decay2
  0.5,      // w[29] Forgetting curve base1
  0.9555,   // w[30] Forgetting curve base2
  0.2245,   // w[31] Forgetting curve base_weight1
  0.6232,   // w[32] Forgetting curve base_weight2
  0.1362,   // w[33] Forgetting curve S-weight power1
  0.3862,   // w[34] Forgetting curve S-weight power2
]) satisfies readonly number[]

export const CLAMP_PARAMETERS: readonly (readonly [number, number])[] = [
  [S_MIN, INIT_S_MAX / 2], // w[0]  Initial stability (Again)
  [S_MIN, INIT_S_MAX],     // w[1]  Initial stability (Hard)
  [S_MIN, INIT_S_MAX],     // w[2]  Initial stability (Good)
  [S_MIN, INIT_S_MAX],     // w[3]  Initial stability (Easy)
  [1.0, 10.0],             // w[4]  Initial difficulty
  [0.001, 4.0],            // w[5]  Difficulty exponent
  [0.1, 4.0],              // w[6]  Difficulty multiplier
  [0.0, 4.0],              // w[7]  Long-term SInc base
  [0.0, 1.2],              // w[8]  Long-term SInc stability exponent
  [0.3, 3.0],              // w[9]  Long-term SInc retrievability multiplier
  [0.01, 1.5],             // w[10] Long-term fail stability multiplier
  [0.001, 0.9],            // w[11] Long-term fail difficulty exponent
  [0.1, 1.0],              // w[12] Long-term fail stability exponent
  [0.0, 3.5],              // w[13] Long-term fail retrievability exponent
  [0.0, 1.0],              // w[14] Long-term Hard penalty
  [1.0, 7.0],              // w[15] Long-term Easy bonus
  [0.0, 4.0],              // w[16] Short-term SInc base
  [0.0, 2.0],              // w[17] Short-term SInc stability exponent
  [0.5, 6.0],              // w[18] Short-term SInc retrievability multiplier
  [0.001, 1.5],            // w[19] Short-term fail stability multiplier
  [0.001, 2.0],            // w[20] Short-term fail difficulty exponent
  [0.001, 1.0],            // w[21] Short-term fail stability exponent
  [0.0, 5.0],              // w[22] Short-term fail retrievability exponent
  [0.0, 1.0],              // w[23] Short-term Hard penalty
  [1.0, 7.0],              // w[24] Short-term Easy bonus
  [2.5, 15.0],             // w[25] Transition function k
  [0.0, 1.0],              // w[26] Transition function a
  [0.01, 0.25],            // w[27] Forgetting curve decay1
  [0.01, 0.95],            // w[28] Forgetting curve decay2 (≥ decay1)
  [0.5, 0.85],             // w[29] Forgetting curve base1
  [0.5, 0.99],             // w[30] Forgetting curve base2 (≥ base1)
  [0.01, 1.0],             // w[31] Forgetting curve base_weight1
  [0.1, 1.0],              // w[32] Forgetting curve base_weight2
  [0.0, 0.9],              // w[33] Forgetting curve S-weight power1
  [0.1, 1.1],              // w[34] Forgetting curve S-weight power2
]
