#!/usr/bin/env python3
"""Pictures of the reader, the studio, and the sound board on the booted emulator, through the debug doors."""
import os, re, subprocess, sys, time

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
ADB = os.path.join(os.environ['ANDROID_HOME'], 'platform-tools', 'adb')
PKG = 'app.eardrama.debug'
PLAY, SOUND = 'gut-53388', 'gut-67583'
TABLET = 'tablet' in out


def sh(*a, **k):
    return subprocess.run([ADB, *a], capture_output=True, timeout=120, **k).stdout


def start(look, wait, **doors):
    sh('shell', 'am', 'force-stop', PKG)
    args = ['shell', 'am', 'start', '-W', '-n', f'{PKG}/com.example.appname.MainActivity', '--ez', 'appname_mute', 'true', '--ez', 'appname_skip_onboard', 'true',
            '--ez', 'appname_studio_stub', 'true', '--es', 'appname_appearance', look]
    for k, v in doors.items():
        args += ['--es', 'appname_' + k, v]
    print(sh(*args).decode()[-200:])
    time.sleep(wait)


TURN = 0


def shot(name):
    # Reopening the app let a phone go back to upright, so the turn is set again and read before each picture.
    for _ in range(3):
        sh('shell', 'cmd', 'window', 'user-rotation', 'lock', str(TURN))
        time.sleep(2)
        now = sh('shell', 'dumpsys', 'window', 'displays').decode()
        if f'mCurrentRotation=ROTATION_{TURN * 90}' in now or f'mRotation={TURN}' in now or f'mRotation=ROTATION_{TURN * 90}' in now:
            break
    open(os.path.join(out, name + '.png'), 'wb').write(sh('exec-out', 'screencap', '-p'))


def tree():
    sh('shell', 'uiautomator', 'dump', '/sdcard/ui.xml')
    return sh('exec-out', 'cat', '/sdcard/ui.xml').decode('utf-8', 'replace')


def tap(rx):
    for node in re.findall(r'<node [^>]+>', tree()):
        said = re.search(r' text="([^"]*)"', node).group(1) + '|' + re.search(r' content-desc="([^"]*)"', node).group(1)
        if re.search(rx, said):
            x1, y1, x2, y2 = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', node).groups())
            sh('shell', 'input', 'tap', str((x1 + x2) // 2), str((y1 + y2) // 2))
            time.sleep(3)
            return True
    print('nothing to tap for', rx)
    return False


sh('install', '-r', 'android/app/build/outputs/apk/debug/app-debug.apk')
sh('shell', 'pm', 'grant', PKG, 'android.permission.RECORD_AUDIO')
sh('shell', 'pm', 'grant', PKG, 'android.permission.POST_NOTIFICATIONS')
sh('shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0')
for g in ('window_animation_scale', 'transition_animation_scale', 'animator_duration_scale'):
    sh('shell', 'settings', 'put', 'global', g, '0')
start('light', 60, start_read=PLAY)          # the first launch downloads what it needs
for turn in ((0, 1) if TABLET else (0, 1)):
    TURN = turn
    sh('shell', 'cmd', 'window', 'user-rotation', 'lock', str(turn))
    time.sleep(3)
    w, h = map(int, re.search(rb'cur=(\d+)x(\d+)', sh('shell', 'dumpsys', 'window', 'displays')).groups())
    way = 'sideways' if w > h else 'upright'
    for look in ('light', 'dark'):
        sh('shell', 'cmd', 'uimode', 'night', 'yes' if look == 'dark' else 'no')
        start(look, 14, start_read=PLAY)
        shot(f'{way}-reader-{look}')
        start(look, 14, start_read=PLAY, start_studio='NORA')
        shot(f'{way}-studio-{look}')
        start(look, 14, start_read=PLAY, start_studio='NORA', studio_phase='listening')
        shot(f'{way}-studio-take-{look}')
        start(look, 14, start_read=PLAY, start_studio='NORA', studio_phase='takes')
        shot(f'{way}-studio-takes-{look}')
        start(look, 14, start_read=SOUND, start_studio='sound')
        shot(f'{way}-sound-{look}')
        if look == 'light' and turn == 0:
            open(os.path.join(out, 'sound-tree.xml'), 'w').write(tree())
        if tap(r'^Sounds\|'):
            shot(f'{way}-sound-board-{look}')
print('\n'.join(sorted(os.listdir(out))))
