"""Runs in the Check workflow against an Android emulator: install, update over the air, play through a day."""
import functools
import http.server
import re
import subprocess
import threading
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

# Play a day, to see the animations and the pace coach on real Android.
tap('Name your party')
adb('shell', 'input', 'text', 'Tester')
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
tap('Solo', 5)
tap('Accept the quest', 5)
expect('Daily quest')
time.sleep(4)
shot('3-quest')
# Scroll the drawings in and out of view and switch tabs, the hardest part for web views.
pid = running()
for i in range(20):
    adb('shell', 'input', 'swipe', '500', '1700', '500', '500', '150')
    adb('shell', 'input', 'swipe', '500', '700', '500', '1900', '150')
    if i % 4 == 3:
        for x in ('970', '755', '540', '325', '108'):  # Progress, Party, Guides, Plan and back to Today
            adb('shell', 'input', 'tap', x, '2240')
            time.sleep(0.6)
        time.sleep(0.6)
    if running() != pid:
        fail(f'The app closed after {i + 1} rounds of scrolling')
# Fresh starts, reading the screen while the drawings load and scroll.
for i in range(12):
    adb('shell', 'am', 'force-stop', APP)
    adb('shell', 'monkey', '-p', APP, '-c', 'android.intent.category.LAUNCHER', '1')
    expect('Daily quest')
    pid = running()
    for _ in range(3):
        dump()
        adb('shell', 'input', 'swipe', '500', '1700', '500', '700')
    time.sleep(1)
    if not pid or running() != pid:
        fail(f'The app closed on fresh start {i + 1}')
top()
tap('Start quest', tabbed=True)
time.sleep(12)
# The coach must be playing its recorded words, not falling back to the phone's own voice.
uid = re.search(rf'{APP} uid:(\d+)', adb('shell', 'pm', 'list', 'packages', '-U', APP).decode()).group(1)
audio = adb('shell', 'dumpsys', 'audio').decode(errors='replace').splitlines()
players = [p for p in audio if f'u/pid:{uid}/' in p]
print('Sound:', *players[-3:], sep='\n')
if not any('state:started' in p for p in players):
    print('All players:', *[p for p in audio if 'u/pid:' in p], sep='\n')
    fail('The coach is silent')
if b'Recorded voice failed' in adb('logcat', '-d'):
    fail('The recorded voice failed')
shot('4-coach')
tap("I've stopped")
expect('How many did you do?')
for _ in range(20):
    tap('One more')
tap('Save set')
time.sleep(3)
shot('5-rest')
adb('shell', 'input', 'tap', '540', '2032')  # Skip rest; a screen with a running clock is slow to read
time.sleep(8)
tap("I've stopped")
expect('How many did you do?')
for _ in range(30):
    tap('One more')
tap('Save set')
time.sleep(1)
shot('6-impact')
expect('Quest cleared')
shot('7-cleared')
for i in range(6):
    if not find('Continue', 6):
        break
    tap('Continue')
    time.sleep(3.5)
    shot(f'8-celebration-{i + 1}')
expect('Train more')
time.sleep(2)
shot('9-done')
tab('Progress')
time.sleep(3)
shot('10-progress')
tap('Stats and trophies', tabbed=True)
expect('Player stats')
time.sleep(2)
shot('11-stats')
back()

# A technique guide, with the moving figure.
tab('Guides')
tap('Squat', tabbed=True)
time.sleep(8)
shot('12-guide')
tap('Common mistake')
time.sleep(3)
shot('13-mistake')
# The emulator asks for less motion, so the figure waits for Play.
tap('Play')
moves = set()
for _ in range(4):
    moves.add(adb('exec-out', 'screencap'))
    time.sleep(0.7)
if len(moves) < 3:
    fail('The figure does not move')
back()

# A strength session from another day of the week, so it doesn't matter which day it is.
tab('Plan')
shot('14-plan')
today = adb('shell', 'date', '+%A').decode().strip()
days = [(t, x, y) for t, x, y in dump() if re.match(r'\w+day, (?!rest|Run|Easy run|Mobility)', t) and not t.startswith(today)]
if not days:
    fail(f'No strength session in the week. Seen: {[t for t, _, _ in dump()]}')
adb('shell', 'input', 'tap', *map(str, days[0][1:]))
tap('Do this one today', tabbed=True)
tap('None of these')
time.sleep(2)
shot('15-warm-up')
footer()
expect('Set 1 of')
time.sleep(5)
shot('16-set')
tap('Set done')
time.sleep(1)
shot('17-rest')
footer()
expect('Set 2 of')
tap('Something hurts')
expect('Stop this exercise')
back()
expect('Set 2 of')
back()
tap('End and save')
expect('damage on the raid boss')
shot('18-saved')
tap('See the hit on the boss')
time.sleep(1.2)
shot('19-hit')
expect('HP')
if find('Continue', 3):  # a level up or a trophy
    tap('Continue')
    time.sleep(3)
tab('Today')

# A goal in the player's own words.
tab('Plan')
tap('Write your first goal', tabbed=True)
tap('For example')
adb('shell', 'input', 'text', 'Stretch%s3%stimes%sa%sweek')
back()  # the keyboard
for _ in range(3):
    tap('Continue')
shot('20-goal')
tap('Save goal')
expect('Your week now follows')
shot('21-new-week')

# The coach's page, with its recorded sentences.
tab('Today')
top()
tap('Coach', tabbed=True)
expect('Say it')
adb('logcat', '-c')
tap('Say it')
time.sleep(1.5)
audio = adb('shell', 'dumpsys', 'audio').decode(errors='replace').splitlines()
if not any('state:started' in p for p in audio if f'u/pid:{uid}/' in p):
    fail('The coach does not speak its sentences')
if b'Recorded voice failed' in adb('logcat', '-d'):
    fail('The recorded sentences failed')
time.sleep(4)
shot('22-coach')
tap('Injury')
tap('Wrist')
time.sleep(2)
shot('23-injury')
back()
top()
expect('Recovery quest')
time.sleep(3)
shot('24-recovery')
if not running():
    fail('The app closed')
print('Played a full day.')

# A watch, through the real Health Connect. A small app stands in for the one that comes with the watch.
SEED = 'com.duoleveling.seed'
adb('install', 'seed/seed.apk')
for what in ('SLEEP', 'HEART_RATE', 'RESTING_HEART_RATE', 'STEPS', 'EXERCISE', 'DISTANCE', 'WEIGHT'):
    adb('shell', 'pm', 'grant', SEED, f'android.permission.health.WRITE_{what}')
adb('shell', 'am', 'start', '-W', '-n', f'{SEED}/.Seed')
for _ in range(20):
    said = adb('logcat', '-d', '-s', 'SEED').decode(errors='replace')
    if 'wrote' in said or 'failed' in said:
        break
    time.sleep(1)
print(said[-1500:])
if 'wrote' not in said:
    fail('Health Connect did not take the numbers')

launch()
expect('Daily quest')
top()
tap('Connect your watch', tabbed=True)
time.sleep(1)
shot('25-watches')
tap('Samsung')
expect('This works')
shot('26-samsung')
tap_exact('Connect')
time.sleep(4)
shot('27-android-asks')
print('Android asks:', [t for t, _, _ in dump()])
if find('Get started', 3):  # Health Connect introduces itself the first time
    tap_exact('Get started')
tap_exact('Allow all')
time.sleep(1)
tap_exact('Allow')
expect('Samsung, connected')
expect('Last update today')
shot('28-connected')
back()
scroll_to('Go a little easier today')
scroll_to("Today's session")
seen = [t for t, _, _ in dump()]
for want in ('5 h 36', '63', '6,200'):
    if not any(want in t for t in seen):
        fail(f'Not from the watch: {want}. Seen: {seen}')
shot('29-today')
tab('Progress')
scroll_to('Cardio minutes')
time.sleep(1)
shot('30-body')
tab('Today')
top()
tap('Coach', tabbed=True)
expect('Say it')
scroll_to('Average 141 beats a minute')
expect('Football yesterday')
shot('31-coach-sees')
launch()
expect('Daily quest')
scroll_to('Go a little easier today')  # still there after a fresh start
if not running():
    fail('The app closed')
print('Read a watch through Health Connect.')
