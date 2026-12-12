"""Local voice for the showroom computer: speech recognition and speech synthesis that never leave this PC.

Nothing here is bundled. ELKA installs each engine separately (see docs/VOICE.md), then names it in config.json:

  "voice": {
    "stt": "faster-whisper" | "whisper.cpp" | "",           which recogniser to use ("" = none, the app falls back to typing)
    "whisper_model": "small",                                 faster-whisper model name or folder
    "whisper_cpp_exe": "C:/ELKA/whisper/whisper-cli.exe",     whisper.cpp program
    "whisper_cpp_model": "C:/ELKA/whisper/ggml-small.bin",
    "whisper_cpp_cmd": ["{exe}", "-m", "{model}", "-f", "{wav}", "-l", "{lang}", "-nt"],
    "piper_exe": "C:/ELKA/piper/piper.exe",                   Piper program (GPL-3.0, run as a separate program)
    "piper_cmd": ["{exe}", "--model", "{model}", "--output_file", "{out}"],
    "piper_voices": {"en": {"model": "C:/ELKA/piper/en_GB-cori-medium.onnx", "licence": "CC BY 4.0", "licence_confirmed": true}}
  }

A Piper voice is used ONLY when management has set licence_confirmed for it after reading its model card,
because each voice carries its own dataset licence. Without one, the browser uses the computer's own
Windows voices instead (included with Windows).

Audio sent for recognition is written to a temporary file, transcribed and deleted at once; it is never stored.
"""
import json, os, platform, shutil, subprocess, sys, tempfile, threading

LANGS = ('en', 'ar')
_model = {'name': None, 'obj': None}
_lock = threading.Lock()


def _cfg(cfg):
    return cfg.get('voice') or {}


def _fmt(cmd, **kw):
    return [str(c).format(**kw) for c in cmd]


def piper_ready(cfg, lang):
    v = _cfg(cfg)
    exe, voice = v.get('piper_exe') or '', (v.get('piper_voices') or {}).get(lang) or {}
    if not exe or not os.path.exists(exe):
        return False, 'Piper not installed'
    if not voice.get('model') or not os.path.exists(voice['model']):
        return False, 'no %s voice model' % lang
    if not voice.get('licence_confirmed'):
        return False, 'voice licence not confirmed by management'
    return True, None


def stt_engine(cfg):
    v = _cfg(cfg)
    eng = v.get('stt') or ''
    if eng == 'faster-whisper':
        try:
            import importlib.util
            return ('faster-whisper', None) if importlib.util.find_spec('faster_whisper') else (None, 'faster-whisper not installed')
        except Exception:
            return None, 'faster-whisper not installed'
    if eng == 'whisper.cpp':
        exe, model = v.get('whisper_cpp_exe') or '', v.get('whisper_cpp_model') or ''
        if not exe or not os.path.exists(exe):
            return None, 'whisper.cpp program not found'
        if not model or not os.path.exists(model):
            return None, 'whisper.cpp model not found'
        return 'whisper.cpp', None
    return None, 'no speech recogniser configured'


def status(cfg):
    tts, why = {}, {}
    for l in LANGS:
        ok, reason = piper_ready(cfg, l)
        tts[l] = ok
        if reason:
            why['tts_' + l] = reason
    stt, reason = stt_engine(cfg)
    if reason:
        why['stt'] = reason
    return {'tts': tts, 'stt': stt, 'reasons': why, 'retain_audio': False, 'hardware': hardware()}


def synthesize(cfg, text, lang):
    """Returns WAV bytes from Piper. Text goes in on stdin, so nothing typed by a visitor reaches a command line."""
    ok, reason = piper_ready(cfg, lang)
    if not ok:
        raise RuntimeError(reason)
    v = _cfg(cfg)
    voice = v['piper_voices'][lang]
    fd, out = tempfile.mkstemp(suffix='.wav')
    os.close(fd)
    try:
        cmd = _fmt(v.get('piper_cmd') or ['{exe}', '--model', '{model}', '--output_file', '{out}'], exe=v['piper_exe'], model=voice['model'], out=out)
        r = subprocess.run(cmd, input=text.encode('utf-8'), capture_output=True, timeout=60)
        if r.returncode != 0 or not os.path.exists(out) or os.path.getsize(out) < 44:
            raise RuntimeError('Piper failed: ' + r.stderr.decode('utf-8', 'replace')[-300:])
        with open(out, 'rb') as f:
            return f.read()
    finally:
        try:
            os.remove(out)
        except OSError:
            pass


def transcribe(cfg, wav, lang='auto'):
    """Returns {'text', 'lang'}. The audio file is deleted before this returns, whatever happens."""
    eng, reason = stt_engine(cfg)
    if not eng:
        raise RuntimeError(reason)
    if wav[:4] != b'RIFF' or wav[8:12] != b'WAVE':
        raise ValueError('expected a WAV recording')
    v = _cfg(cfg)
    fd, path = tempfile.mkstemp(suffix='.wav')
    try:
        with os.fdopen(fd, 'wb') as f:
            f.write(wav)
        if eng == 'faster-whisper':
            from faster_whisper import WhisperModel  # documented API: WhisperModel(...).transcribe(path, language=...)
            with _lock:
                name = v.get('whisper_model') or 'small'
                if _model['name'] != name:
                    _model['obj'] = WhisperModel(name, device=v.get('whisper_device') or 'cpu', compute_type=v.get('whisper_compute') or 'int8')
                    _model['name'] = name
                segs, info = _model['obj'].transcribe(path, language=None if lang == 'auto' else lang, vad_filter=True)
                text = ' '.join(s.text.strip() for s in segs).strip()
            return {'text': text, 'lang': getattr(info, 'language', None)}
        cmd = _fmt(v.get('whisper_cpp_cmd') or ['{exe}', '-m', '{model}', '-f', '{wav}', '-l', '{lang}', '-nt'], exe=v['whisper_cpp_exe'], model=v['whisper_cpp_model'], wav=path, lang=lang if lang in LANGS else 'auto')
        r = subprocess.run(cmd, capture_output=True, timeout=120)
        if r.returncode != 0:
            raise RuntimeError('whisper.cpp failed: ' + r.stderr.decode('utf-8', 'replace')[-300:])
        lines = [ln.strip() for ln in r.stdout.decode('utf-8', 'replace').splitlines() if ln.strip() and not ln.startswith('[')]
        return {'text': ' '.join(lines).strip(), 'lang': None if lang == 'auto' else lang}
    finally:
        try:
            os.remove(path)
        except OSError:
            pass


def hardware():
    """What this computer has, so ELKA does not load models it cannot run. Advice only; staff decide."""
    ram = None
    try:
        if platform.system() == 'Windows':
            import ctypes

            class MS(ctypes.Structure):
                _fields_ = [('dwLength', ctypes.c_ulong), ('dwMemoryLoad', ctypes.c_ulong), ('ullTotalPhys', ctypes.c_ulonglong), ('ullAvailPhys', ctypes.c_ulonglong),
                            ('ullTotalPageFile', ctypes.c_ulonglong), ('ullAvailPageFile', ctypes.c_ulonglong), ('ullTotalVirtual', ctypes.c_ulonglong),
                            ('ullAvailVirtual', ctypes.c_ulonglong), ('ullAvailExtendedVirtual', ctypes.c_ulonglong)]
            m = MS()
            m.dwLength = ctypes.sizeof(MS)
            ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
            ram = round(m.ullTotalPhys / 1024 ** 3, 1)
        elif hasattr(os, 'sysconf'):
            ram = round(os.sysconf('SC_PAGE_SIZE') * os.sysconf('SC_PHYS_PAGES') / 1024 ** 3, 1)
    except Exception:
        ram = None
    gpu = None
    smi = shutil.which('nvidia-smi')
    if smi:
        try:
            r = subprocess.run([smi, '--query-gpu=name,memory.total', '--format=csv,noheader,nounits'], capture_output=True, timeout=5)
            first = r.stdout.decode('utf-8', 'replace').strip().splitlines()[0].split(',')
            gpu = {'name': first[0].strip(), 'vram_gb': round(float(first[1]) / 1024, 1)}
        except Exception:
            gpu = None
    cores = os.cpu_count() or 0
    vram = gpu['vram_gb'] if gpu else 0
    if (ram or 0) >= 16 and vram >= 8:
        tier = {'tier': 'high', 'whisper': 'medium', 'llm': 'qwen3:8b'}
    elif (ram or 0) >= 16:
        tier = {'tier': 'medium', 'whisper': 'small', 'llm': 'qwen3:4b'}
    elif (ram or 0) >= 8:
        tier = {'tier': 'basic', 'whisper': 'base', 'llm': 'qwen3:1.7b'}
    else:
        tier = {'tier': 'minimal', 'whisper': 'tiny', 'llm': None}
    return {'ram_gb': ram, 'cores': cores, 'gpu': gpu, 'advice': tier, 'note': 'Advice only: test speed on this computer before choosing.'}
