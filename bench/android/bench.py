"""Android benchmark for the chat apps (React Native and zero-native), run the same way for both, on release builds.

The tools in bench/ (Swift, XCUITest) are iPhone-only; this is their Android counterpart:

  python bench/android/bench.py cold   [runs]   start from no process: am start -W, plus a screen recording
  python bench/android/bench.py warm   [runs]   app in the background (Home), then am start -W
  python bench/android/bench.py idle   [secs]   CPU and memory at rest, one message arriving every second
  python bench/android/bench.py scroll [flings] robot flings towards older messages, frame times from gfxinfo
  python bench/android/bench.py size             APK and installed sizes

Apps are ended with `am stop-app` (Android 14+): `am force-stop` makes some phones block the app afterwards.
Results are printed and appended to bench/android/results/<test>.csv.
Needs adb on PATH (one device, or ANDROID_SERIAL set), ffmpeg/ffprobe, numpy, Pillow.
"""
import csv
import shutil
import os
import statistics
import subprocess
import sys
import tempfile
import time

import numpy as np

APPS = {
    "rn": ("com.magrinj.rn", "com.magrinj.rn/.MainActivity"),
    "zn": ("com.magrinj.zn", "com.magrinj.zn/.MainActivity"),
}
HERE = os.path.dirname(os.path.abspath(__file__))
RESULTS = os.path.join(HERE, "results")
ENV = dict(os.environ, MSYS_NO_PATHCONV="1")


def adb(*args, check=True):
    r = subprocess.run(["adb", *args], capture_output=True, text=True, env=ENV)
    if check and r.returncode != 0:
        raise RuntimeError(f"adb {' '.join(args)}: {r.stderr.strip()}")
    return r.stdout


def sh(cmd):
    return adb("shell", cmd)


def pid_of(pkg):
    return adb("shell", f"pidof {pkg}", check=False).strip()


def stop(pkg):
    sh(f"am stop-app {pkg}")
    for _ in range(30):
        if not pid_of(pkg):
            return
        time.sleep(0.1)
    raise RuntimeError(f"{pkg} did not stop")


def start(activity):
    out = sh(f"am start -W -n {activity}")
    for line in out.splitlines():
        if line.startswith("TotalTime:"):
            return int(line.split()[1])
    raise RuntimeError(out)


def save(test, rows):
    os.makedirs(RESULTS, exist_ok=True)
    path = os.path.join(RESULTS, f"{test}.csv")
    new = not os.path.exists(path)
    with open(path, "a", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        if new:
            w.writeheader()
        w.writerows(rows)


def med(xs):
    return statistics.median(xs) if xs else float("nan")


# ---------- screen recording analysis ----------
W, H = 180, 400  # frames are scaled down to this before analysis


def frames(mp4):
    """Every frame of the recording (variable rate, as recorded) as an RGB array, with its time in seconds."""
    pts = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "frame=pts_time", "-of", "csv=p=0", mp4],
        capture_output=True, text=True,
    ).stdout.split()
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", mp4, "-fps_mode", "passthrough", "-vf", f"scale={W}:{H}", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"],
        capture_output=True,
    ).stdout
    n = len(raw) // (W * H * 3)
    arr = np.frombuffer(raw[: n * W * H * 3], dtype=np.uint8).reshape(n, H, W, 3).astype(np.int16)
    return [float(t) for t in pts[:n]], arr


WALLPAPER = (239, 234, 226)
BUBBLES = [(217, 253, 211), (255, 255, 255)]  # my bubbles, their bubbles


def share(f, rgb):
    """Share of the message area (below the header, above the composer) close to this colour."""
    area = f[int(H * 0.12): int(H * 0.86)]
    return float((np.abs(area - np.array(rgb)).max(axis=2) < 10).mean())


def launch_times(mp4):
    """From the first frame that differs from the home screen (the launch animation starts) to:
    - chat_ms: the chat screen is there (half of the final screen's wallpaper colour shows);
    - messages_ms: the bubbles are drawn too (90% of the final screen's bubble colour, and the wallpaper).
    Home screen and splash screens have neither colour, so neither counts early. Accurate to one recorded frame."""
    ts, fs = frames(mp4)
    if len(fs) < 3:
        return None
    base = fs[0]
    t0 = next((ts[i] for i in range(1, len(fs)) if np.abs(fs[i] - base).mean() > 1.5), None)
    wall_f = share(fs[-1], WALLPAPER)
    bub_f = sum(share(fs[-1], c) for c in BUBBLES)
    if t0 is None or wall_f == 0 or bub_f == 0:
        return None
    after = [i for i in range(len(fs)) if ts[i] >= t0]
    walls = {i: share(fs[i], WALLPAPER) for i in after}
    # The first frame from which the condition stays true to the end (a launch animation's blend of colours can
    # match for a frame or two before the app has drawn anything).
    def settled(ok):
        last_bad = max((k for k, i in enumerate(after) if not ok(i)), default=-1)
        return ts[after[last_bad + 1]] if last_bad + 1 < len(after) else None
    t_chat = settled(lambda i: walls[i] >= 0.5 * wall_f)
    t_msgs = settled(lambda i: walls[i] >= 0.5 * wall_f and sum(share(fs[i], c) for c in BUBBLES) >= 0.9 * bub_f)
    ms = lambda t: None if t is None else round((t - t0) * 1000)
    return ms(t_chat), ms(t_msgs)


def cold(runs=10):
    rows = []
    tmp = tempfile.mkdtemp(prefix="znbench-")
    for i in range(runs):
        for name, (pkg, act) in APPS.items():  # alternate the apps so both see the same phone state
            stop(pkg)
            sh("input keyevent KEYCODE_HOME")
            time.sleep(2.5)
            rec = subprocess.Popen(["adb", "shell", "screenrecord", "--time-limit", "5", "--bit-rate", "12000000", "/sdcard/znbench.mp4"], env=ENV)
            time.sleep(1.2)  # screenrecord needs a moment before its first frame
            total = start(act)
            rec.wait()
            local = os.path.join(tmp, f"{name}-{i}.mp4")
            adb("pull", "/sdcard/znbench.mp4", local)
            if os.environ.get("KEEP"):
                shutil.copy(local, os.path.join(RESULTS, f"cold-{name}-{i}.mp4"))
            lt = launch_times(local) or (None, None)
            rows.append({"app": name, "run": i, "am_start_total_ms": total, "chat_ms": lt[0], "messages_ms": lt[1]})
            print(rows[-1], flush=True)
    sh("rm -f /sdcard/znbench.mp4")
    save("cold", rows)
    summary(rows, ["am_start_total_ms", "chat_ms", "messages_ms"])
    shutil.rmtree(tmp, ignore_errors=True)


def warm(runs=20):
    rows = []
    for name, (pkg, act) in APPS.items():
        stop(pkg)
        start(act)
        time.sleep(3)
    for i in range(runs):
        for name, (pkg, act) in APPS.items():
            sh("input keyevent KEYCODE_HOME")
            time.sleep(1.5)
            rows.append({"app": name, "run": i, "am_start_total_ms": start(act)})
            time.sleep(1.5)
    save("warm", rows)
    summary(rows, ["am_start_total_ms"])


def proc_ticks(pid):
    f = sh(f"cat /proc/{pid}/stat").split(")")[-1].split()
    return int(f[11]) + int(f[12])  # utime + stime, in clock ticks (100 per second)


def pss_mb(pkg):
    for line in sh(f"dumpsys meminfo {pkg}").splitlines():
        s = line.strip()
        if s.startswith("TOTAL PSS:") or s.startswith("TOTAL:"):
            return round(int(s.split()[2 if s.startswith("TOTAL PSS:") else 1]) / 1024, 1)
    return None


def idle(secs=60):
    rows = []
    for name, (pkg, act) in APPS.items():
        stop(pkg)
        start(act)
        time.sleep(5)
        pid = pid_of(pkg)
        m0, c0, t0 = pss_mb(pkg), proc_ticks(pid), time.time()
        time.sleep(secs)
        c1, t1, m1 = proc_ticks(pid), time.time(), pss_mb(pkg)
        cpu = round((c1 - c0) / 100 / (t1 - t0) * 100, 2)
        rows.append({"app": name, "secs": secs, "cpu_pct_one_core": cpu, "pss_mb_start": m0, "pss_mb_end": m1})
        print(rows[-1], flush=True)
        sh("input keyevent KEYCODE_HOME")
    save("idle", rows)


def gfx(pkg):
    out = sh(f"dumpsys gfxinfo {pkg}")
    r = {}
    for line in out.splitlines():
        s = line.strip()
        for key, label in [("Total frames rendered:", "frames"), ("Janky frames:", "janky"), ("50th percentile:", "p50_ms"),
                           ("90th percentile:", "p90_ms"), ("95th percentile:", "p95_ms"), ("99th percentile:", "p99_ms")]:
            if s.startswith(key) and label not in r:
                v = s[len(key):].split()[0].rstrip("ms")
                r[label] = int(v)
    if r.get("frames"):
        r["janky_pct"] = round(100 * r["janky"] / r["frames"], 1)
    return r


def scroll(flings=60):
    rows = []
    for name, (pkg, act) in APPS.items():
        stop(pkg)
        start(act)
        time.sleep(4)
        sh(f"dumpsys gfxinfo {pkg} reset")
        # finger down at the top, lifted near the bottom, fast: a fling towards older messages
        for _ in range(flings):
            sh("input swipe 360 450 360 1300 60")
            time.sleep(0.25)
        time.sleep(1)
        r = {"app": name, "flings": flings, **gfx(pkg)}
        rows.append(r)
        print(r, flush=True)
        sh("input keyevent KEYCODE_HOME")
    save("scroll", rows)


def size():
    for name, (pkg, _) in APPS.items():
        path = sh(f"pm path {pkg}").strip().splitlines()[0].split(":", 1)[1]
        apk = int(sh(f"stat -c %s {path}").strip())
        print({"app": name, "installed_apk_mb": round(apk / 1e6, 1)})


def summary(rows, keys):
    for name in APPS:
        r = [x for x in rows if x["app"] == name]
        print(name, {k: med([x[k] for x in r if x[k] is not None]) for k in keys}, f"n={len(r)}")


if __name__ == "__main__":
    test = sys.argv[1]
    arg = int(sys.argv[2]) if len(sys.argv) > 2 else None
    {"cold": cold, "warm": warm, "idle": idle, "scroll": scroll, "size": lambda _=None: size()}[test](*([arg] if arg else []))
