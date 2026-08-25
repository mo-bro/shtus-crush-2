#!/usr/bin/env python3
"""Generate game SFX (ElevenLabs sound-generation) and voiceover lines
(ElevenLabs TTS) into assets/audio/. Reads ELEVENLABS_API_KEY from env.
Usage: ELEVENLABS_API_KEY=... /tmp/imgenv/bin/python tools/gen-audio.py [names...]
With no args, generates everything that's missing; pass names to force-regen."""

import os, sys, json, urllib.request, pathlib

KEY = os.environ['ELEVENLABS_API_KEY']
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'audio'
OUT.mkdir(parents=True, exist_ok=True)

VOICE = 'IKne3meq5aSn9XLyUdCD'  # Charlie — deep, confident, energetic (hyped)

SFX = {
    # name: (prompt, seconds)
    'pop':      ('single soft juicy cartoon bubble pop, candy game match pop, clean, no music', 0.7),
    'swap':     ('single quick soft airy whoosh swish, candy sliding, subtle, clean', 0.5),
    'bad':      ('single short rubbery cartoon boing, gentle wobble, soft, clean', 0.6),
    'special':  ('single short magical sparkle chime shimmer, bright fairy dust twinkle, clean', 1.0),
    'stripe':   ('single gentle magical sweep, soft sparkling glide whoosh gliding across, smooth and pleasant, twinkly, no harshness, no impact, clean', 1.0),
    'wrap':     ('single deep soft candy explosion poof with sparkle tail, cartoon, clean', 1.0),
    'bomb':     ('big magical candy explosion with glittery chime burst, cartoon, satisfying, clean', 1.5),
    'goo':      ('single wet slime squish splat, thick gooey, cartoon, clean', 0.7),
    'junk':     ('single wooden crate cracking open, light wood break, cartoon, clean', 0.7),
    'pushka':   ('gold coins dropping into a small wooden charity box, two or three coin clinks with a warm bell ding, clean', 1.2),
    'meter':    ('rising magical shimmer glissando, building sparkle sweep upward, short, clean', 1.2),
    'win':      ('short joyful victory fanfare with bells and glockenspiel flourish, celebratory, bright, clean ending', 2.5),
    'lose':     ('three warm hopeful soft chime notes, gentle and encouraging, not sad, clean', 1.5),
    'machine':  ('cartoon machine powering down with a comical descending whir then a single happy soft bell, clean', 2.0),
    'shuffle':  ('quick shuffling of many small candies sliding and settling, soft rattle swish, clean', 1.0),
    'click':    ('single soft round UI button click, gentle pluck, clean', 0.5),
    'tyh':      ('joyful confetti party popper burst with jingling bells and a bright celebratory sparkle, clean', 1.5),
    'star':     ('single bright star ding chime, magical twinkle, short, clean', 0.8),
}

VOICES = {
    # name: spoken text (Charlie shouting with game-show excitement)
    'vo-yummy':     'Yummy!',
    'vo-delicious': 'Delicious!',
    'vo-amazing':   'Amazing!',
    'vo-geshmak':   'Geshmak!',
    'vo-gevaldig':  'Gevaldig!',
    'vo-tyh':       'Thank you Hashem!',
    'vo-sweet':     'Sweet finish!',
}

def post(url, body):
    req = urllib.request.Request(url, data=json.dumps(body).encode(),
        headers={'xi-api-key': KEY, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()

def gen_sfx(name, prompt, secs):
    data = post('https://api.elevenlabs.io/v1/sound-generation',
                {'text': prompt, 'duration_seconds': secs, 'prompt_influence': 0.4})
    (OUT / f'{name}.mp3').write_bytes(data)
    print(f'sfx {name}: {len(data)//1024}KB')

def gen_vo(name, text):
    data = post(f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=mp3_44100_128',
                {'text': text, 'model_id': 'eleven_multilingual_v2',
                 'voice_settings': {'stability': 0.55, 'similarity_boost': 0.85,
                                    'style': 0.55, 'use_speaker_boost': True}})
    (OUT / f'{name}.mp3').write_bytes(data)
    print(f'vo  {name}: {len(data)//1024}KB  "{text}"')

only = set(sys.argv[1:])
for name, (prompt, secs) in SFX.items():
    if only and name not in only: continue
    if not only and (OUT / f'{name}.mp3').exists(): continue
    gen_sfx(name, prompt, secs)
for name, text in VOICES.items():
    if only and name not in only: continue
    if not only and (OUT / f'{name}.mp3').exists(): continue
    gen_vo(name, text)
print('done')
