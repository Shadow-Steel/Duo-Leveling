"""Record the coach's words into src/flow/voice.clips.ts. Only needed when the words or the voice change.

Uses Kokoro 82M, a free voice model (Apache 2.0): `pip install onnxruntime numpy`, plus ffmpeg.
    python scripts/make-voice.py kokoro.onnx config.json voices/af_bella.bin
"""
import base64
import json
import pathlib
import subprocess
import sys

import numpy as np
import onnxruntime

OUT = pathlib.Path(__file__).parent.parent / 'src/flow/voice.clips.ts'
# Kokoro reads sounds, not spelling. The voice is a stock one; no real person's is copied.
WORDS = {
    'get ready': 'ɡɛt ɹˈɛdi.',
    'down': 'dˈWn.',
    # On its own this voice's "up" sounds like "nope", so it says "ready? up!" and only the last word is kept.
    'up': 'ɹˈɛdi? ˈʌp!',
    '5': 'fˈIv.',
    '4': 'fˈɔɹ.',
    '3': 'θɹˈi.',
    '2': 'tˈu.',
    '1': 'wˈʌn.',
}
RATE = 24000
PAUSE = RATE // 9  # a silence this long separates words

model, config, voice = sys.argv[1:]
session = onnxruntime.InferenceSession(model, providers=['CPUExecutionProvider'])
vocab = json.loads(pathlib.Path(config).read_text())['vocab']
styles = np.fromfile(voice, np.float32).reshape(-1, 1, 256)


def record(sounds):
    phrase = '? ' in sounds
    ids = [vocab[c] for c in sounds]
    inputs = {'input_ids': np.array([[0, *ids, 0]]), 'style': styles[len(ids)], 'speed': np.array([0.75 if phrase else 1], np.float32)}
    sound = session.run(None, inputs)[0].reshape(-1)
    # Start right at the word: silence before it would make the coach late.
    loud = np.where(np.abs(sound) > 0.02 * np.abs(sound).max())[0]
    if phrase:
        gaps = np.where(np.diff(loud) > PAUSE)[0]
        loud = loud[gaps[-1] + 1 :]
    sound = sound[max(0, loud[0] - 120) : loud[-1] + 900]
    sound = sound / np.abs(sound).max() * 0.95
    fade = np.linspace(1, 0, 400)
    sound[-400:] *= fade
    cmd = f'ffmpeg -v error -f f32le -ar {RATE} -ac 1 -i - -af acompressor=threshold=-18dB:ratio=3:attack=3:makeup=2'
    cmd += ',volume=1.3,alimiter=limit=0.95:level=0 -c:a libopus -b:a 40k -f ogg -'
    out = subprocess.run(cmd.split(), input=sound.astype('<f4').tobytes(), capture_output=True, check=True)
    return base64.b64encode(out.stdout).decode()


lines = ''.join(f"  '{word}': '{record(sounds)}',\n" for word, sounds in WORDS.items())
OUT.write_text(
    f'// Made by scripts/make-voice.py\n/* prettier-ignore */\nexport const CLIPS: Record<string, string> = {{\n{lines}}};\n'
)
