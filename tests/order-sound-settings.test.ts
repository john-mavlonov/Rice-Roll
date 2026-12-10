import test from "node:test"
import assert from "node:assert/strict"
import {
  DEFAULT_ORDER_SOUND_DURATION_SECONDS,
  DEFAULT_ORDER_SOUND_VOLUME,
  ORDER_SOUND_MAX_DURATION_SECONDS,
  isMp3Audio,
  orderSoundSettingsSchema,
} from "../lib/order-sound-settings"

test("default order sound settings preserve the existing ten-second behavior", () => {
  assert.equal(DEFAULT_ORDER_SOUND_DURATION_SECONDS, 10)
  assert.equal(DEFAULT_ORDER_SOUND_VOLUME, 80)
})

test("order sound settings validate duration, volume and optional selected sound", () => {
  assert.equal(orderSoundSettingsSchema.safeParse({ activeSoundId: null, durationSeconds: 10, volume: 80 }).success, true)
  assert.equal(orderSoundSettingsSchema.safeParse({ activeSoundId: "a7a3d8d1-1f12-4cb0-8d39-60d4b8ac6a11", durationSeconds: 300, volume: 0 }).success, true)
  assert.equal(orderSoundSettingsSchema.safeParse({ activeSoundId: null, durationSeconds: 0, volume: 80 }).success, false)
  assert.equal(orderSoundSettingsSchema.safeParse({ activeSoundId: null, durationSeconds: ORDER_SOUND_MAX_DURATION_SECONDS + 1, volume: 80 }).success, false)
  assert.equal(orderSoundSettingsSchema.safeParse({ activeSoundId: null, durationSeconds: 10, volume: 101 }).success, false)
})

test("MP3 validator accepts MPEG frames with and without ID3 metadata", () => {
  const frame = Uint8Array.from([0xff, 0xfb, 0x90, 0x64, 0x00, 0x00])
  assert.equal(isMp3Audio(frame), true)
  const withId3 = new Uint8Array(16)
  withId3.set([0x49, 0x44, 0x33, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00], 0)
  withId3.set(frame, 10)
  assert.equal(isMp3Audio(withId3), true)
  assert.equal(isMp3Audio(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0x00, 0x00])), false)
})
