#!/usr/bin/env python3
"""Live, human-readable view of a Codex `exec --json` session log. OWNER: lead.

Usage: python3 scripts/lead-codex-watch.py .sessions/logs/codex-engine.jsonl
Shows commands (with exit codes), web searches, file changes, agent messages and errors as they happen.
"""
import json
import os
import sys
import time

DIM, BOLD, RED, GREEN, CYAN, YELLOW, RESET = "\033[2m", "\033[1m", "\033[31m", "\033[32m", "\033[36m", "\033[33m", "\033[0m"
ROOT_MARK = "/FashionSkillSpaceHackathon/"


def short(path: str) -> str:
    return path.split(ROOT_MARK, 1)[-1]


def render(event: dict) -> str | None:
    kind = event.get("type")
    item = event.get("item") or {}
    stamp = time.strftime("%H:%M:%S")
    if kind == "item.started" and item.get("type") == "command_execution":
        cmd = (item.get("command") or "").replace("/bin/zsh -lc ", "")
        return f"{DIM}{stamp}{RESET} {CYAN}$ {cmd[:220]}{RESET}"
    if kind != "item.completed":
        if kind in ("error", "turn.failed"):
            return f"{DIM}{stamp}{RESET} {RED}{BOLD}ERROR{RESET} {json.dumps(event)[:400]}"
        if kind == "turn.completed":
            usage = event.get("usage") or {}
            return f"{DIM}{stamp}{RESET} {GREEN}{BOLD}TURN COMPLETED{RESET} {DIM}{usage}{RESET}"
        return None
    t = item.get("type")
    if t == "command_execution":
        code = item.get("exit_code")
        colour = GREEN if code == 0 else RED
        out = (item.get("aggregated_output") or "").strip().splitlines()
        tail = f"\n{DIM}    " + f"\n    ".join(out[-3:])[:600] + RESET if out and code != 0 else ""
        return f"{DIM}{stamp}{RESET}   {colour}exit {code}{RESET}{tail}"
    if t == "agent_message":
        return f"\n{DIM}{stamp}{RESET} {BOLD}Codex:{RESET} {item.get('text', '').strip()}\n"
    if t == "reasoning":
        text = (item.get("text") or "").strip().replace("\n", " ")
        return f"{DIM}{stamp} thinking: {text[:300]}{RESET}" if text else None
    if t == "web_search":
        return f"{DIM}{stamp}{RESET} {YELLOW}search:{RESET} {item.get('query')}"
    if t == "file_change":
        files = ", ".join(f"{c.get('kind', '')} {short(c.get('path', ''))}" for c in item.get("changes", []))
        return f"{DIM}{stamp}{RESET} {GREEN}files:{RESET} {files[:400]}"
    return None


def follow(path: str) -> None:
    while not os.path.exists(path):
        time.sleep(1)
    with open(path, encoding="utf-8", errors="replace") as fh:
        while True:
            line = fh.readline()
            if not line:
                time.sleep(0.5)
                continue
            line = line.strip()
            if not line.startswith("{"):
                continue
            try:
                text = render(json.loads(line))
            except json.JSONDecodeError:
                continue
            if text:
                print(text, flush=True)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: lead-codex-watch.py <codex-session.jsonl>")
    name = os.path.basename(sys.argv[1]).removesuffix(".jsonl")
    print(f"{BOLD}── {name} (Codex · gpt-6.2-astra) — live log ──{RESET}", flush=True)
    try:
        follow(sys.argv[1])
    except KeyboardInterrupt:
        pass
