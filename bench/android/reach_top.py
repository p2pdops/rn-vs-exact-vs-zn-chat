"""Robot flings towards older messages until the screen stops changing (the top of the history, message 1, or a
list that won't go further). Prints how many flings and how long. Same fling for both apps."""
import io, sys, time, subprocess
import numpy as np
from PIL import Image
sys.path.insert(0, __file__.rsplit("\\", 1)[0].rsplit("/", 1)[0])
import bench

def shot():
    png = subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, env=bench.ENV).stdout
    im = Image.open(io.BytesIO(png)).convert("L").resize((90, 200))
    return np.asarray(im, dtype=np.int16)[25:170]  # message area only (no clock, no composer)

for name, (pkg, act) in bench.APPS.items():
    bench.stop(pkg); bench.start(act); time.sleep(4)
    prev, same, t0 = shot(), 0, time.time()
    for n in range(1, 301):
        bench.sh("input swipe 360 450 360 1300 60")
        time.sleep(0.6)
        cur = shot()
        same = same + 1 if np.abs(cur - prev).mean() < 0.5 else 0
        prev = cur
        if same >= 3:
            print({"app": name, "flings_until_still": n - 3, "secs": round(time.time() - t0)}, flush=True)
            Image.fromarray(cur.astype(np.uint8)).save(f"bench/android/results/top-{name}.png")
            break
    else:
        print({"app": name, "flings_until_still": ">300"}, flush=True)
    bench.sh("input keyevent KEYCODE_HOME")
