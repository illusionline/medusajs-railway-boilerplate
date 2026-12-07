/**
 * Pure TypeScript Size Guide Conversion, Body Measurement Data (Sizes 32–46),
 * and How-To-Measure Instructions.
 * IMPORTANT: Keep free of `"use client"` so Server and Client components can import safely.
 */

export type SizeGuideRow = {
  size: string
  eu: string
  uk: string
  us: string
  it: string
  au: string
  bustIn: string
  bustCm: string
  waistIn: string
  waistCm: string
  hipsIn: string
  hipsCm: string
}

export const SIZE_GUIDE_ROWS: SizeGuideRow[] = [
  {
    size: "32",
    eu: "EU 32",
    uk: "UK 4",
    us: "US 0",
    it: "IT 36",
    au: "AU 4",
    bustIn: "31",
    bustCm: "78",
    waistIn: "24",
    waistCm: "60",
    hipsIn: "33",
    hipsCm: "83.5",
  },
  {
    size: "34",
    eu: "EU 34",
    uk: "UK 6",
    us: "US 2",
    it: "IT 38",
    au: "AU 6",
    bustIn: "32",
    bustCm: "80.5",
    waistIn: "25",
    waistCm: "62.5",
    hipsIn: "34",
    hipsCm: "86",
  },
  {
    size: "36",
    eu: "EU 36",
    uk: "UK 8",
    us: "US 4",
    it: "IT 40",
    au: "AU 8",
    bustIn: "33",
    bustCm: "83",
    waistIn: "26",
    waistCm: "65",
    hipsIn: "35",
    hipsCm: "88.5",
  },
  {
    size: "38",
    eu: "EU 38",
    uk: "UK 10",
    us: "US 6",
    it: "IT 42",
    au: "AU 10",
    bustIn: "35",
    bustCm: "88",
    waistIn: "28",
    waistCm: "70",
    hipsIn: "37",
    hipsCm: "93.5",
  },
  {
    size: "40",
    eu: "EU 40",
    uk: "UK 12",
    us: "US 8",
    it: "IT 44",
    au: "AU 12",
    bustIn: "37",
    bustCm: "93",
    waistIn: "30",
    waistCm: "75",
    hipsIn: "39",
    hipsCm: "98.5",
  },
  {
    size: "42",
    eu: "EU 42",
    uk: "UK 14",
    us: "US 10",
    it: "IT 46",
    au: "AU 14",
    bustIn: "39",
    bustCm: "98",
    waistIn: "31",
    waistCm: "80",
    hipsIn: "41",
    hipsCm: "103.5",
  },
  {
    size: "44",
    eu: "EU 44",
    uk: "UK 16",
    us: "US 12",
    it: "IT 48",
    au: "AU 16",
    bustIn: "41",
    bustCm: "103",
    waistIn: "33",
    waistCm: "85",
    hipsIn: "43",
    hipsCm: "108.5",
  },
  {
    size: "46",
    eu: "EU 46",
    uk: "UK 18",
    us: "US 14",
    it: "IT 50",
    au: "AU 18",
    bustIn: "44",
    bustCm: "110.5",
    waistIn: "36",
    waistCm: "92.5",
    hipsIn: "46",
    hipsCm: "116",
  },
]

export type HowToMeasureStep = {
  step: number
  title: string
  instruction: string
}

export const HOW_TO_MEASURE_STEPS: HowToMeasureStep[] = [
  {
    step: 1,
    title: "Bust",
    instruction: "Measure around the fullest part.",
  },
  {
    step: 2,
    title: "Waist",
    instruction: "Measure around natural waistline.",
  },
  {
    step: 3,
    title: "Hips",
    instruction: "Feet together, measure around the fullest part.",
  },
]
