/**
 * Indicator metadata shared between IndicatorPicker and IndicatorSettings.
 *
 * Extracted into its own module so both components can import the same
 * definitions — paramLabels, variableLength, and defaultParams are needed
 * by the settings form and would be duplicated otherwise.
 */

/** Describes one indicator we can toggle and configure. */
export interface IndicatorMeta {
  /** The name klinecharts uses internally (e.g. 'MA', 'MACD'). */
  name: string
  /** Human-readable label for the button and settings title. */
  label: string
  /** Where the indicator renders: on the candles or in a sub-pane. */
  group: 'overlay' | 'sub-pane'
  /**
   * Labels for each calcParams slot.
   * Empty for variable-length indicators (MA, EMA, VOL) — the settings form
   * falls back to "Period 1", "Period 2", …
   */
  paramLabels: string[]
  /** Whether the user may add/remove parameter slots (MA, EMA, VOL). */
  variableLength: boolean
  /** The library's default calcParams (used by the Reset button). */
  defaultParams: number[]
}

/**
 * The seven built-in klinecharts v10 indicators shipped in P2-S1,
 * now with parameter metadata for P2-S3.
 *
 * Default calcParams verified against klinecharts@10.0.0-beta3.
 */
export const INDICATORS: IndicatorMeta[] = [
  {
    name: 'MA',
    label: 'MA (Moving Average)',
    group: 'overlay',
    paramLabels: [],
    variableLength: true,
    defaultParams: [5, 10, 30, 60],
  },
  {
    name: 'EMA',
    label: 'EMA (Exp. Moving Avg)',
    group: 'overlay',
    paramLabels: [],
    variableLength: true,
    defaultParams: [6, 12, 20],
  },
  {
    name: 'BOLL',
    label: 'Bollinger Bands',
    group: 'overlay',
    paramLabels: ['Period', 'Std Dev'],
    variableLength: false,
    defaultParams: [20, 2],
  },
  {
    name: 'MACD',
    label: 'MACD',
    group: 'sub-pane',
    paramLabels: ['Fast', 'Slow', 'Signal'],
    variableLength: false,
    defaultParams: [12, 26, 9],
  },
  {
    name: 'KDJ',
    label: 'Stochastic (KDJ)',
    group: 'sub-pane',
    paramLabels: ['Period', 'K Smooth', 'D Smooth'],
    variableLength: false,
    defaultParams: [9, 3, 3],
  },
  {
    name: 'VOL',
    label: 'Volume',
    group: 'sub-pane',
    paramLabels: [],
    variableLength: true,
    defaultParams: [5, 10, 20],
  },
  {
    name: 'OBV',
    label: 'OBV (On Balance Vol.)',
    group: 'sub-pane',
    paramLabels: ['Smoothing'],
    variableLength: false,
    defaultParams: [30],
  },
]
