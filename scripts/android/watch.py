"""Connects the app to Health Connect on the emulator, where a small app stands in for the one of a watch."""
import time

from phone import (
    APP, adb, back, begin, dump, expect, fail, find, install, launch, running, scroll_to, shot, tab, tap, tap_exact, top,
)

WATCH_APP = 'com.duoleveling.seed'
READINGS = ('SLEEP', 'HEART_RATE', 'RESTING_HEART_RATE', 'STEPS', 'EXERCISE', 'DISTANCE', 'WEIGHT')


def texts():
    return [t for t, _, _ in dump()]


def connect():
    """From the list of brands to Android's own page."""
    tap('Samsung')
    expect('This works')
    shot('32-samsung')
    tap_exact('Connect')
    time.sleep(4)
    if find('Get started', 2):  # Health Connect introduces itself the first time
        tap_exact('Get started')
        time.sleep(2)
    print('Android asks:', texts())


adb('install', 'seed/seed.apk')
for what in READINGS:
    adb('shell', 'pm', 'grant', WATCH_APP, f'android.permission.health.WRITE_{what}')
adb('shell', 'am', 'start', '-W', '-n', f'{WATCH_APP}/.Seed')
said = ''
for _ in range(20):
    said = adb('logcat', '-d', '-s', 'SEED').decode(errors='replace')
    if 'wrote' in said or 'failed' in said:
        break
    time.sleep(1)
print(said[-1500:])
if 'wrote' not in said:
    fail('Health Connect did not take the numbers')

# The app that everybody has now comes first, and this one goes on top of it, like on a real phone.
install('released.apk')
launch()
expect('You have been selected.', 120)
begin()
install()
launch()
expect('Daily quest', 120)
print('Installed over the released app, and the player is still there.')
tap('Connect your watch', tabbed=True)
expect('What stays private')
shot('31-brands')
connect()
shot('33-android-asks')

# First the player says no.
tap_exact('Cancel')
expect('Open Health Connect')  # the page moved up to show it
expect('Android has not given me permission')
shot('34-refused')
tap_exact('Connect')
time.sleep(4)
print('Android asks again:', texts())
tap_exact('Allow all')
time.sleep(1)
tap_exact('Allow')
expect('Samsung, connected')
expect('Last update today')
shot('35-connected')
back()

# What the coach makes of it: a short night, a high heart rate and football yesterday.
scroll_to('Go a little easier today')
scroll_to("Today's session")
seen = texts()
for want in ('5 h 36', '63', '6,200'):
    if not any(want in t for t in seen):
        fail(f'Not from the watch: {want}. Seen: {seen}')
shot('36-today')
tab('Progress')
scroll_to('Cardio minutes')
time.sleep(1)
shot('37-body')
tab('Plan')
shot('38-plan')
tab('Today')
top()
tap('Coach', tabbed=True)
expect('Say it')
scroll_to('Football yesterday')
expect('Average 141 beats a minute')
shot('39-coach')

# Everything is still there after a fresh start, also when Android takes the permission back.
for what in READINGS:
    adb('shell', 'pm', 'revoke', APP, f'android.permission.health.READ_{what}')
launch()
expect('Daily quest')
scroll_to('Go a little easier today')
top()
tap('Settings', tabbed=True)
tap('Watch')
expect('Android no longer lets me read')
shot('40-taken-back')
if not running():
    fail('The app closed')
print('Read a watch through Health Connect.')
