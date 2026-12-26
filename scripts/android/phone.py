"""The Android emulator of the Check workflow: reading the screen, tapping, and starting the app."""
import re
import subprocess
import time
from pathlib import Path
from xml.etree import ElementTree

APP = 'com.duoleveling.app'
SCREENS = Path('screens')
SCREENS.mkdir(exist_ok=True)
TABS = 2095  # where the bar with the tabs starts


def adb(*args, **kw):
    return subprocess.run(['adb', *args], check=True, capture_output=True, **kw).stdout


def shot(name):
    (SCREENS / f'{name}.png').write_bytes(adb('exec-out', 'screencap', '-p'))


def dump():
    """The texts on screen with the middle of each."""
    for _ in range(8):
        try:
            adb('shell', 'rm', '-f', '/sdcard/ui.xml')  # a failed dump would leave the old one
            adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml')
            xml = adb('exec-out', 'cat', '/sdcard/ui.xml').decode()
            xml = xml[xml.index('<?xml') :]
            break
        except (subprocess.CalledProcessError, ValueError):
            time.sleep(1)  # a moving screen can't be read
    else:
        return []
    out = []
    for node in ElementTree.fromstring(xml).iter('node'):
        text = node.get('text') or node.get('content-desc') or node.get('hint')
        box = list(map(int, re.findall(r'-?\d+', node.get('bounds', ''))))
        if text and len(box) == 4:
            out.append((text, (box[0] + box[2]) // 2, (box[1] + box[3]) // 2))
    return out


def find(text, seconds=30, tabbed=False):
    """Where a text is. On a page with tabs it may be behind their bar, where it can't be tapped."""
    end = time.time() + seconds
    while time.time() < end:
        for t, x, y in dump():
            if text in t and not (tabbed and y > TABS - 40):
                return x, y
        time.sleep(1)
    return None


def fail(why):
    shot('missing')
    print(adb('shell', 'dumpsys', 'activity', 'exit-info', APP).decode(errors='replace')[:3000])
    print(adb('logcat', '-b', 'crash', '-d').decode(errors='replace')[-9000:])
    print(adb('logcat', '-d', '-t', '300').decode(errors='replace')[-9000:])
    raise SystemExit(why)


def running():
    return subprocess.run(['adb', 'shell', 'pidof', APP], capture_output=True).stdout.strip()


def tap(text, seconds=30, tabbed=False):
    for _ in range(6):
        at = find(text, seconds, tabbed)
        if at:
            adb('shell', 'input', 'tap', *map(str, at))
            return
        adb('shell', 'input', 'swipe', '500', '1700', '500', '700')
        seconds = 3
    fail(f'Not on screen: {text}. Seen: {[t for t, _, _ in dump()]}')


def tap_exact(text, seconds=30):
    end = time.time() + seconds
    while time.time() < end:
        at = [(x, y) for t, x, y in dump() if t == text]
        if at:
            adb('shell', 'input', 'tap', *map(str, at[-1]))
            return
        time.sleep(1)
    fail(f'Not on screen: {text}. Seen: {[t for t, _, _ in dump()]}')


def expect(text, seconds=60):
    if not find(text, seconds):
        fail(f'Not on screen: {text}. Seen: {[t for t, _, _ in dump()]}')


def scroll_to(text):
    for _ in range(8):
        if find(text, 2, tabbed=True):
            return
        adb('shell', 'input', 'swipe', '500', '1600', '500', '1000', '400')
    fail(f'Not on this page: {text}. Seen: {[t for t, _, _ in dump()]}')


def tab(name):
    """One of the five tabs, at the bottom of the screen."""
    end = time.time() + 30
    while time.time() < end:
        at = [(x, y) for t, x, y in dump() if t == name and y > TABS]
        if at:
            adb('shell', 'input', 'tap', *map(str, at[-1]))
            time.sleep(1.5)
            return
        time.sleep(1)
    fail(f'No tab {name}. Seen: {[t for t, _, _ in dump()]}')


def top():
    for _ in range(3):
        adb('shell', 'input', 'swipe', '500', '700', '500', '1900', '150')
    time.sleep(1)


def back():
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
    time.sleep(1)


def footer():
    """The lowest button of a page with a running clock, which is slow to read."""
    adb('shell', 'input', 'tap', '540', '2180')
    time.sleep(1.5)


def launch():
    adb('shell', 'am', 'force-stop', APP)
    adb('shell', 'monkey', '-p', APP, '-c', 'android.intent.category.LAUNCHER', '1')


def install(apk='android/app/build/outputs/apk/release/app-release.apk'):
    adb('install', '-r', apk)
    adb('shell', 'pm', 'grant', APP, 'android.permission.POST_NOTIFICATIONS')


def begin():
    """From the first page to Today."""
    tap('Name your party')
    adb('shell', 'input', 'text', 'Tester')
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
    tap('Solo', 5)
    tap('Accept the quest', 5)
    expect('Daily quest')
