"""Run the same L05 fixture in two fresh processes and sample Linux process-tree RSS."""
import json
import os
from pathlib import Path
import platform
import subprocess
import sys
import time

SAMPLE_SECONDS = 0.02


def tree_rss(pid):
    rows = subprocess.check_output(["ps", "-eo", "pid=,ppid=,rss="], text=True)
    sizes = {}
    children = {}
    for row in rows.splitlines():
        process, parent, rss = map(int, row.split())
        sizes[process] = rss
        children.setdefault(parent, []).append(process)
    pending = [pid]
    total = 0
    while pending:
        process = pending.pop()
        total += sizes.get(process, 0)
        pending.extend(children.get(process, []))
    return total


def measure(node_file, mode):
    with subprocess.Popen(["node", str(node_file), mode], stdout=subprocess.PIPE, text=True) as child:
        readings = []
        while child.poll() is None:
            readings.append(tree_rss(child.pid))
            time.sleep(SAMPLE_SECONDS)
        output, _ = child.communicate()
        if child.returncode:
            raise RuntimeError(f"{mode} benchmark failed with exit status {child.returncode}")
    result = json.loads(output)
    result["peakTreeRssKiB"] = max(readings, default=0)
    if not result["peakTreeRssKiB"]:
        raise RuntimeError(f"No resident-memory samples for {mode}")
    result["memorySampleCount"] = len(readings)
    return result


def main():
    if len(sys.argv) != 2 or sys.platform != "linux":
        raise SystemExit("Usage on Linux: python3 next/benchmarks/l05/run.py <output.json>")
    node_file = Path(__file__).with_name("counter.mjs")
    cpu = next(line.split(":", 1)[1].strip() for line in Path("/proc/cpuinfo").read_text().splitlines()
               if line.startswith("model name"))
    tool = subprocess.check_output([Path(os.environ["UNVIBE_LEAN_TOOLCHAIN"]) / "bin" / "lean", "--version"], text=True).strip()
    report = {"schema":1,"machine":{"platform":platform.platform(),"cpu":cpu,"logicalCpus":len(os.sched_getaffinity(0))},
              "lean":tool,"protocol":{"coldRepeats":7,"warmupRequests":9,"warmRepeats":36,
              "rssSamplingMs":SAMPLE_SECONDS*1000,"memory":"Sum of observed process-tree RSS; shared pages may be counted twice."},
              "runs":[measure(node_file,"release"),measure(node_file,"candidate")]}
    Path(sys.argv[1]).write_text(json.dumps(report,indent=2)+"\n")


if __name__ == "__main__":
    main()
