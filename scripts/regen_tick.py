#!/usr/bin/env python3
"""
Regenerate the in-game tick sound (assets/audio/drop-tick.wav).

This is the canonical source for the current marble-drop tick. Tweak
the parameters here (or export a new set from marble-tone-lab/index.html)
to change the tick character.

Usage:
    python3 scripts/regen_tick.py

Output:
    assets/audio/drop-tick.wav
"""
import struct, math, wave, os, sys
from pathlib import Path

# Resolve repo root relative to this file (scripts/ subdir)
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'audio' / 'drop-tick.wav'

# --- Parameters (match marble-tone-lab "Glass Marble" preset) ---
PARAMS = {
    'waveform':   'triangle',
    'frequency':  660,
    'attack':     1,        # ms
    'decay':      80,       # ms
    'amplitude':  0.28,
    'echo_count': 4,
    'echo_delay': 50,       # ms between echoes
    'echo_decay': 0.45,     # amplitude ratio per echo (0.45 = each is 45% of prior)
    'body_freq':  220,      # Hz, low-freq body resonance
    'body_amp':   0.04,
}

DURATION = 0.6  # seconds
RATE = 44100


def write_wav(path, samples, rate=RATE):
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        data = b''.join(
            struct.pack('<h', max(-32767, min(32767, int(s * 32767))))
            for s in samples
        )
        w.writeframes(data)


def waveform(kind, phase):
    if kind == 'sine':     return math.sin(2 * math.pi * phase)
    if kind == 'triangle': return 4 * abs(phase - 0.5) - 1
    if kind == 'square':   return 1.0 if phase < 0.5 else -1.0
    return 2 * phase - 1  # sawtooth


def transient(freq, amp, decay_ms, attack_ms, kind, rate=RATE):
    decay = decay_ms / 1000
    attack = attack_ms / 1000
    n = int(rate * decay)
    out = []
    for i in range(n):
        t = i / rate
        phase = (freq * t) % 1.0
        env = math.exp(-t / (decay * 0.4))
        att = min(1.0, t / attack) if attack > 0 else 1.0
        out.append(amp * waveform(kind, phase) * env * att)
    return out


def synth():
    n = int(RATE * DURATION)
    samples = [0.0] * n
    p = PARAMS

    # Main hit
    main = transient(p['frequency'], p['amplitude'], p['decay'], p['attack'], p['waveform'])
    for i, v in enumerate(main):
        if i < n: samples[i] += v

    # Echo chain
    for e in range(1, p['echo_count'] + 1):
        delay = p['echo_delay'] * e
        amp = p['amplitude'] * (p['echo_decay'] ** e)
        if amp < 0.005: break
        echo = transient(p['frequency'], amp, p['decay'] + delay * 0.3, p['attack'], p['waveform'])
        off = int(RATE * delay / 1000)
        for i, v in enumerate(echo):
            if off + i < n: samples[off + i] += v

    # Body resonance (subtle low-freq tail)
    if p['body_amp'] > 0.005:
        body = transient(p['body_freq'], p['body_amp'], p['decay'] * 2.5, p['attack'], 'sine')
        for i, v in enumerate(body):
            if i < n: samples[i] += v

    # Peak normalize to 0.7 (headroom)
    peak = max(abs(x) for x in samples) or 1.0
    if peak > 0.7:
        samples = [x * (0.7 / peak) for x in samples]

    return samples


if __name__ == '__main__':
    samples = synth()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    write_wav(OUT, samples)
    print(f'Wrote {OUT} ({OUT.stat().st_size} bytes, {DURATION}s @ {RATE}Hz)')
