"""Record the coach's sentences (src/coach/lines.ts) into src/flow/voice.lines.ts. Run it when a sentence changes.

Uses Kokoro 82M, a free voice model (Apache 2.0), and the same stock voice as make-voice.py.
    pip install kokoro-onnx      (plus ffmpeg)
    python scripts/make-lines.py kokoro-v1.0.onnx voices-v1.0.bin
The two files are on https://github.com/thewh1teagle/kokoro-onnx/releases
"""
import ast
import base64
import pathlib
import re
import subprocess
import sys

import numpy as np
from kokoro_onnx import Kokoro

SRC = pathlib.Path(__file__).parent.parent / 'src'
RATE = 24000

source = (SRC / 'coach/lines.ts').read_text()
lines = {}
for key, text in re.findall(r"""^  (\w+): ('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"),$""", source, re.M):
    lines[key] = ast.literal_eval(text)
if len(lines) != len(re.findall(r'^  \w+: ', source, re.M)):
    raise SystemExit('Some sentences in lines.ts were not understood')

voice = Kokoro(sys.argv[1], sys.argv[2])


def record(text):
    sound, rate = voice.create(text, voice='af_bella', speed=1.05, lang='en-us')
    assert rate == RATE
    sound = np.asarray(sound, np.float32).reshape(-1)
    loud = np.where(np.abs(sound) > 0.02 * np.abs(sound).max())[0]
    sound = sound[max(0, loud[0] - 240) : loud[-1] + 1800]
    sound = sound / np.abs(sound).max() * 0.95
    sound[-600:] *= np.linspace(1, 0, len(sound[-600:]))
    cmd = f'ffmpeg -v error -f f32le -ar {RATE} -ac 1 -i - -af acompressor=threshold=-18dB:ratio=3:attack=3:makeup=2'
    cmd += ',volume=1.3,alimiter=limit=0.95:level=0 -c:a libopus -b:a 28k -f ogg -'
    out = subprocess.run(cmd.split(), input=sound.astype('<f4').tobytes(), capture_output=True, check=True)
    return base64.b64encode(out.stdout).decode(), len(sound) / RATE


body, seconds = '', 0
for key, text in lines.items():
    clip, length = record(text)
    seconds += length
    body += f"  {key}: '{clip}',\n"
    print(f'{length:5.1f} s  {key}')
(SRC / 'flow/voice.lines.ts').write_text(
    "// Made by scripts/make-lines.py\nimport { LineId } from '../coach/lines';\n\n"
    f'/* prettier-ignore */\nexport const LINE_CLIPS: Partial<Record<LineId, string>> = {{\n{body}}};\n'
)
print(f'{len(lines)} sentences, {seconds:.0f} seconds, {len(body) // 1024} KB')
