"""Record the coach's words into src/flow/voice.clips.ts. Only needed when the words change.

Needs `apt install libttspico-utils ffmpeg`. SVOX Pico is free software (Apache 2.0).
"""
import base64
import concurrent.futures
import pathlib
import subprocess
import tempfile

OUT = pathlib.Path(__file__).parent.parent / 'src/flow/voice.clips.ts'
WORDS = {'get ready': 'Get ready!', 'down': 'Down.', 'up': 'Up!', '100': 'One hundred.'}
WORDS |= {str(n): f'{n}.' for n in range(1, 100)}
# No silence before the word, an even and loud level, no silence after it.
TRIM = 'silenceremove=start_periods=1:start_threshold=-42dB'
FILTER = f'{TRIM},areverse,{TRIM},areverse,acompressor=threshold=-20dB:ratio=4:attack=2:makeup=4,alimiter=limit=0.95,'
FILTER += 'apad=pad_dur=0.03'


def record(word):
    with tempfile.TemporaryDirectory() as tmp:
        wav, ogg = f'{tmp}/a.wav', f'{tmp}/a.ogg'
        text = f'<speed level="105"><volume level="140">{WORDS[word]}</volume></speed>'
        subprocess.run(['pico2wave', '-l', 'en-US', '-w', wav, text], check=True)
        cmd = ['ffmpeg', '-v', 'error', '-i', wav, '-af', FILTER, '-c:a', 'libopus', '-b:a', '24k', ogg]
        subprocess.run(cmd, check=True)
        return word, base64.b64encode(pathlib.Path(ogg).read_bytes()).decode()


with concurrent.futures.ThreadPoolExecutor(4) as pool:
    clips = list(pool.map(record, WORDS))
lines = ''.join(f"  '{word}': '{data}',\n" for word, data in clips)
OUT.write_text(f'// Made by scripts/make-voice.py\n/* prettier-ignore */\nexport const CLIPS: Record<string, string> = {{\n{lines}}};\n')
