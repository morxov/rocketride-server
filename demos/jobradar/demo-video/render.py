"""Render the captured app views as an exact 45-second silent 1080p MP4."""

from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parent
shots = json.loads((ROOT / '.work/shots.json').read_text())
assert sum(shot['seconds'] for shot in shots) == 45
clips = ROOT / '.work/clips'
clips.mkdir(parents=True, exist_ok=True)
output = ROOT / 'output'
output.mkdir(exist_ok=True)
FPS = 30
TRANSITION = 0.2


def encode(item):
    index, shot = item
    duration = shot['seconds'] + (TRANSITION if index < len(shots) - 1 else 0)
    destination = clips / f'{index:02}.mp4'
    subprocess.run(
        [
            'ffmpeg',
            '-y',
            '-hide_banner',
            '-loglevel',
            'error',
            '-loop',
            '1',
            '-i',
            str(ROOT / shot['file']),
            '-vf',
            'fps=30,format=yuv420p',
            '-frames:v',
            str(round(duration * FPS)),
            '-an',
            '-c:v',
            'libx264',
            '-preset',
            'ultrafast',
            '-crf',
            '17',
            '-threads',
            '2',
            str(destination),
        ],
        check=True,
    )
    return destination


with ThreadPoolExecutor(max_workers=2) as pool:
    paths = list(pool.map(encode, enumerate(shots)))

args = ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-filter_complex_threads', '2']
for clip in paths:
    args.extend(['-threads', '1', '-i', str(clip)])
filters = []
previous = '0:v'
offset = 0
for index in range(1, len(shots)):
    offset += shots[index - 1]['seconds']
    label = f'cut{index}'
    filters.append(f'[{previous}][{index}:v]xfade=transition=fade:duration={TRANSITION}:offset={offset}[{label}]')
    previous = label
filters.append('color=c=0xa6f0d7:s=1920x4:r=30:d=45[progress]')
filters.append(f'[{previous}]fade=t=in:d=0.2,fade=t=out:st=44.8:d=0.2[picture]')
filters.append("[picture][progress]overlay=x='-overlay_w+main_w*t/45':y=main_h-4:shortest=1,format=yuv420p[film]")
destination = output / 'jobradar-45s.mp4'
args.extend(
    [
        '-filter_complex',
        ';'.join(filters),
        '-map',
        '[film]',
        '-an',
        '-t',
        '45',
        '-r',
        str(FPS),
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '18',
        '-threads',
        '4',
        '-movflags',
        '+faststart',
        str(destination),
    ]
)
subprocess.run(args, check=True)
probe = json.loads(
    subprocess.check_output(
        ['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(destination)]
    )
)
assert abs(float(probe['format']['duration']) - 45) < 0.05
assert not any(stream['codec_type'] == 'audio' for stream in probe['streams'])
video = next(stream for stream in probe['streams'] if stream['codec_type'] == 'video')
assert (video['width'], video['height']) == (1920, 1080)
(output / 'verification.json').write_text(
    json.dumps(
        {
            **json.loads((ROOT / '.work/verification.json').read_text()),
            'resolution': [1920, 1080],
            'fps': video['r_frame_rate'],
            'duration': probe['format']['duration'],
            'audioTracks': 0,
            'sizeBytes': destination.stat().st_size,
        },
        indent=2,
    )
    + '\n'
)
subprocess.run(
    [
        'ffmpeg',
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-ss',
        '1',
        '-i',
        str(destination),
        '-frames:v',
        '1',
        str(output / 'poster.jpg'),
    ],
    check=True,
)
subprocess.run(
    [
        'ffmpeg',
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-i',
        str(destination),
        '-vf',
        'fps=1/3,scale=480:270,tile=5x3',
        '-frames:v',
        '1',
        str(output / 'storyboard.jpg'),
    ],
    check=True,
)
print(f'Rendered {destination} ({destination.stat().st_size / 1_000_000:.1f} MB), 45 seconds, no audio.')
