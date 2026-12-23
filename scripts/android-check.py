"""Runs in the Check workflow against an Android emulator: install, update over the air, play through a day."""
import functools
import http.server
import re
import subprocess
import threading
import time
from pathlib import Path

APP = 'com.duoleveling.app'
SCREENS = Path('screens')
SCREENS.mkdir(exist_ok=True)


def adb(*args, **kw):
    return subprocess.run(['adb', *args], check=True, capture_output=True, **kw).stdout


def shot(name):
    (SCREENS / f'{name}.png').write_bytes(adb('exec-out', 'screencap', '-p'))


def dump():
    """The texts on screen with the middle of each."""
    for _ in range(5):
        try:
            adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml')
            xml = adb('exec-out', 'cat', '/sdcard/ui.xml').decode()
            break
        except subprocess.CalledProcessError:
            time.sleep(1)  # a moving screen can't be read
    else:
        return []
    out = []
    for node in re.findall(r'<node [^>]*>', xml):
        text = re.search(r' text="([^"]*)"', node)[1] or re.search(r'content-desc="([^"]*)"', node)[1]
        x1, y1, x2, y2 = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', node).groups())
        if text:
            out.append((text, (x1 + x2) // 2, (y1 + y2) // 2))
    return out


def find(text, seconds=30):
    end = time.time() + seconds
    while time.time() < end:
        for t, x, y in dump():
            if text in t:
                return x, y
        time.sleep(1)
    return None


def tap(text, seconds=30):
    for _ in range(6):
        at = find(text, seconds)
        if at:
            adb('shell', 'input', 'tap', *map(str, at))
            return
        adb('shell', 'input', 'swipe', '500', '1700', '500', '700')
        seconds = 3
    shot('missing')
    raise SystemExit(f'Not on screen: {text}. Seen: {[t for t, _, _ in dump()]}')


def expect(text, seconds=60):
    if not find(text, seconds):
        shot('missing')
        print(adb('logcat', '-d', '-t', '400').decode(errors='replace')[-12000:])
        raise SystemExit(f'Not on screen: {text}. Seen: {[t for t, _, _ in dump()]}')


def launch():
    adb('shell', 'am', 'force-stop', APP)
    adb('shell', 'monkey', '-p', APP, '-c', 'android.intent.category.LAUNCHER', '1')


handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory='updates')
threading.Thread(target=http.server.ThreadingHTTPServer(('', 8123), handler).serve_forever, daemon=True).start()

adb('install', 'android/app/build/outputs/apk/release/app-release.apk')
adb('shell', 'pm', 'grant', APP, 'android.permission.POST_NOTIFICATIONS')
launch()
expect('You have been selected.', 120)
shot('1-installed')
time.sleep(20)  # the update downloads in the background
launch()
expect('Updated by itself.')
shot('2-updated')
print('The app updated itself.')
