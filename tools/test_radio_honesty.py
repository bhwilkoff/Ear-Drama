#!/usr/bin/env python3
"""The radios' honesty list, read from the source (Decision 093, RADIOS-DESIGN §4.1 items 1, 2 and 7):
  1. no delay is added to audio: radio code never starts playback and sets no timer that could gate it;
  2. nothing is mixed into the audio: radio code holds no audio API;
  7. the lock screen and other system surfaces keep the episode's picture: no media-session, Now Playing info,
     CarPlay, Android Auto or Top Shelf file names a radio type.
Covers the stacks that exist so far (web now; the Swift and Kotlin radio files when R4 and R5 add them).

    python3 tools/test_radio_honesty.py      # exit 1 on any breach

Negative control: run with --control; it plants `navigator.mediaSession.metadata = Radio` in a copy of js/player.js
and an `new AudioContext()` in a copy of js/radio.js, and both must be caught.
"""
import glob, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RADIO_CODE = ['js/radio.js', 'js/radio-core.js'] + [p for p in glob.glob('apple/**/*.swift', root_dir=ROOT, recursive=True)
    + glob.glob('android/**/*.kt', root_dir=ROOT, recursive=True) if re.match(r'(RadioSpec|RadioView|RadioArt|RadioSprite|RadioMode|RadioChrome|RadioRender)', os.path.basename(p))]
AUDIO = re.compile(r'AudioContext|webkitAudioContext|AVAudioEngine|AVAudioPlayer|AVPlayer\b|SoundPool|MediaPlayer|ToneGenerator|'
                   r'ExoPlayer|new Audio\(|\.play\(\)|createOscillator|setTimeout')
SYSTEM = ['js/player.js'] + [p for p in glob.glob('apple/**/*.swift', root_dir=ROOT, recursive=True)
                              if re.search(r'NowPlaying(Info|Center)|CarPlay|TopShelf|RemoteCommand', p)] \
    + [p for p in glob.glob('android/**/*.kt', root_dir=ROOT, recursive=True) if re.search(r'MediaSession|Auto|Car', p)]
RADIO_TYPE = re.compile(r'\bRadio(Core|View|Art|Spec)?\b\s*[.(]|radioSpec|RadioSpec|design-radios')


def check(read):
    bad = []
    for p in RADIO_CODE:
        src = read(p)
        for m in AUDIO.finditer(src):
            bad.append(f'{p}: radio code uses {m.group(0)} (items 1 and 2: no audio, no timers that gate it)')
    for p in SYSTEM:
        src = read(p)
        if RADIO_TYPE.search(src):
            bad.append(f'{p}: a system media surface names a radio type (item 7: the picture stays there)')
    return bad


def main():
    files = {}
    def read(p):
        if p not in files:
            files[p] = open(os.path.join(ROOT, p), encoding='utf-8').read()
        return files[p]
    if '--control' in sys.argv:
        read('js/player.js'); read('js/radio.js')
        files['js/player.js'] += '\nnavigator.mediaSession.metadata = Radio.view(1);\n'
        files['js/radio.js'] += '\nconst ctx = new AudioContext();\n'
        bad = check(read)
        caught = sum('player.js' in b for b in bad) and sum('AudioContext' in b for b in bad)
        print('PASS: the control caught both plants' if caught else 'FAIL: a planted breach passed')
        return 0 if caught else 1
    bad = check(read)
    for b in bad:
        print('  FAIL ', b)
    print(f'FAIL: {len(bad)} breaches' if bad else f'PASS: {len(RADIO_CODE)} radio files hold no audio API; {len(SYSTEM)} system media files name no radio')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
