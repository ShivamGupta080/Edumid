"""Generates assets/audio/ringtone.wav — a 4s dual-tone ringback cadence.

EdumID in-app call screen ringtone (owner ruling 2026-12-20: the ringing screen
must ring like a real call). Pure stdlib, no external asset, no network.
"""
import math
import os
import struct
import wave

out_dir = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "audio"
)
os.makedirs(out_dir, exist_ok=True)
path = os.path.join(out_dir, "ringtone.wav")

sr = 22050
dur = 4.0
n = int(sr * dur)


def cadence(t):
    """1.2 s ring, 0.8 s silence, repeating (two bursts per 4 s loop)."""
    c = t % 2.0
    if c < 1.2:
        if c < 0.02:
            return c / 0.02
        if c > 1.18:
            return (1.2 - c) / 0.02
        return 1.0
    return 0.0


frames = bytearray()
for i in range(n):
    t = i / sr
    env = cadence(t)
    s = 0.5 * math.sin(2 * math.pi * 440 * t) + 0.5 * math.sin(2 * math.pi * 480 * t)
    s *= 0.6 + 0.4 * math.sin(2 * math.pi * 20 * t)
    v = int(max(-1.0, min(1.0, s * env * 0.45)) * 32767)
    frames += struct.pack("<h", v)

with wave.open(path, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(sr)
    w.writeframes(bytes(frames))

print(path, os.path.getsize(path), "bytes")
