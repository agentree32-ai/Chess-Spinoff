#!/usr/bin/env python3
"""MateIQ puzzle generator (Stockfish).

Plays games between deliberately weakened Stockfish instances (so real blunders happen),
then looks for the moment one side blunders and the other has a *unique* winning reply.
The solution is extended move by move for as long as every solver move stays the only
good one. Each puzzle is checked again at a higher depth before it is kept.

Usage:  python3 gen.py OUT.jsonl SECONDS [SEED]
Needs:  pip install chess ; a `stockfish` binary on PATH or in /usr/games.
"""
import json, math, random, shutil, sys, time
import chess, chess.engine

SF = shutil.which("stockfish") or "/usr/games/stockfish"
SCAN_DEPTH = 9         # quick look at every position of a game
DEEP_DEPTH = 18        # uniqueness checks
VERIFY_DEPTH = 22      # final re-check of the first move
MATE = 100000


def wp(cp):
    """win percentage for the side to move (Lichess formula)"""
    return 50 + 50 * (2 / (1 + math.exp(-0.00368208 * cp)) - 1)


def sc(score):
    s = score.relative
    if s.is_mate():
        m = s.mate()
        return MATE - abs(m) if m > 0 else -MATE + abs(m)
    return s.score()


def mate_in(score):
    s = score.relative
    return s.mate() if s.is_mate() else None


def material(b, color):
    v = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9}
    return sum(len(b.pieces(p, color)) * x for p, x in v.items())


def balance(b, color):
    return material(b, color) - material(b, not color)


class Gen:
    def __init__(self, seed):
        self.rnd = random.Random(seed)
        self.eng = chess.engine.SimpleEngine.popen_uci(SF)
        self.eng.configure({"Threads": 1, "Hash": 64})

    def multipv(self, b, depth, n=2):
        r = self.eng.analyse(b, chess.engine.Limit(depth=depth), multipv=n)
        return [(x["pv"][0], sc(x["score"]), mate_in(x["score"]), x["pv"]) for x in r if x.get("pv")]

    # ---------- 1. a game full of human-like mistakes ----------
    def play_game(self):
        b = chess.Board()
        lvl = {chess.WHITE: self.rnd.randint(0, 12), chess.BLACK: self.rnd.randint(0, 12)}
        hist = []
        n_open = self.rnd.randint(4, 12)
        while not b.is_game_over() and b.ply() < 180:
            if b.ply() < n_open:   # varied openings: a random pick among the engine's top moves
                lines = self.multipv(b, 8, 5)
                good = [l for l in lines if l[1] > (lines[0][1] - 60)] or lines
                mv = self.rnd.choice(good)[0]
            else:
                self.eng.configure({"Skill Level": lvl[b.turn]})
                mv = self.eng.play(b, chess.engine.Limit(depth=self.rnd.randint(4, 10), time=0.05)).move
                self.eng.configure({"Skill Level": 20})
            hist.append((b.fen(), mv))
            b.push(mv)
        return hist

    # ---------- 2. is the opponent's last move a blunder with a unique punishment? ----------
    def candidate(self, fen0, pre):
        b = chess.Board(fen0)
        before = self.eng.analyse(b, chess.engine.Limit(depth=SCAN_DEPTH))
        b.push(pre)
        if b.is_game_over():
            return None
        after = self.eng.analyse(b, chess.engine.Limit(depth=SCAN_DEPTH))
        s_after = sc(after["score"])          # solver's view
        s_before = -sc(before["score"])       # solver's view before the blunder
        if s_after < 220 or s_before > 150 or s_before < -400:
            return None
        return b

    def solve(self, b):
        solver = b.turn
        start = b.copy()
        line, first_info = [], None
        while True:
            top = self.multipv(b, DEEP_DEPTH, 2)
            if not top:
                break
            best = top[0]
            if best[1] < 200:          # no longer winning
                break
            unique = len(top) == 1
            if not unique:
                a, c = best, top[1]
                if a[2] is not None and a[2] > 0:          # mating line: alternative mates are not unique...
                    unique = not (c[2] is not None and c[2] > 0)
                    if not unique and a[2] == 1:           # ...except mate in 1, which the site accepts in any form
                        unique = True
                else:
                    unique = wp(a[1]) - wp(c[1]) >= 30 or (a[1] >= 600 and c[1] < 150)
            if not unique:
                break
            if first_info is None:
                first_info = top
            line.append(best[0])
            b.push(best[0])
            if b.is_game_over():
                break
            if len([m for i, m in enumerate(line) if i % 2 == 0]) >= 6:
                break
            reply = self.eng.analyse(b, chess.engine.Limit(depth=DEEP_DEPTH - 2))
            if not reply.get("pv"):
                break
            line.append(reply["pv"][0])
            b.push(reply["pv"][0])
            if b.is_game_over():
                line.pop(); b.pop()
                break
        # the puzzle must end with the solver's move
        if len(line) % 2 == 0 and line:
            line.pop(); b.pop()
        if not line:
            return None
        return start, solver, line, b, first_info

    # ---------- 3. quality checks, difficulty, themes ----------
    def evaluate(self, fen0, pre, start, solver, line, end, top):
        mated = end.is_checkmate()
        n = (len(line) + 1) // 2
        gain = balance(end, solver) - balance(start, solver)
        first = start.copy()
        first_move = line[0]
        is_cap = first.is_capture(first_move)
        gives_check = first.gives_check(first_move)
        # the end position must still be clearly winning (for non-mates)
        if not mated:
            e = self.eng.analyse(end, chess.engine.Limit(depth=16))
            if -sc(e["score"]) < 250:
                return None
            # count the gain after the opponent's best reply, so a recapture doesn't inflate it
            if e.get("pv"):
                tmp = end.copy(); tmp.push(e["pv"][0])
                gain = min(gain, balance(tmp, solver) - balance(start, solver))
            if gain < 2:
                return None
        # trivial puzzles: a single move that just takes a piece that was left hanging
        prev = chess.Board(fen0)
        if n == 1 and not mated:
            if is_cap and pre.to_square == first_move.to_square:
                return None          # plain recapture
            if is_cap and not start.is_attacked_by(not solver, first_move.to_square) and not gives_check:
                return None          # free piece, nothing to calculate
        # first move found late by the engine = harder
        found = DEEP_DEPTH
        with self.eng.analysis(start, chess.engine.Limit(depth=DEEP_DEPTH)) as an:
            stable = None
            for info in an:
                if "pv" in info and "depth" in info and info.get("multipv", 1) == 1:
                    if info["pv"][0] == first_move:
                        if stable is None:
                            stable = info["depth"]
                    else:
                        stable = None
            found = stable or DEEP_DEPTH
        # final re-check at a higher depth: the first move must still be the clear best
        ver = self.multipv(start, VERIFY_DEPTH, 2)
        if not ver or ver[0][0] != first_move:
            return None
        if len(ver) > 1 and not (ver[0][2] and ver[0][2] > 0 and ver[0][2] == 1):
            a, c = ver[0], ver[1]
            if a[2] is not None and a[2] > 0:
                if c[2] is not None and c[2] > 0:
                    return None
            elif wp(a[1]) - wp(c[1]) < 25:
                return None

        quiet = not is_cap and not gives_check
        sac = False
        bb = start.copy()
        for i, mv in enumerate(line):
            if i % 2 == 0:
                if bb.is_capture(mv):
                    pass
                piece = bb.piece_at(mv.from_square)
                bb.push(mv)
                if piece and piece.piece_type != chess.PAWN and bb.is_attacked_by(not solver, mv.to_square) \
                        and not bb.is_attacked_by(solver, mv.to_square) and not bb.is_checkmate():
                    victim = bb.piece_at(mv.to_square)
                    sac = sac or (victim and victim.piece_type in (chess.QUEEN, chess.ROOK, chess.BISHOP, chess.KNIGHT))
            else:
                bb.push(mv)
        promo = any(m.promotion for i, m in enumerate(line) if i % 2 == 0)

        r = 500 + 260 * (n - 1) + found * 38 + (170 if quiet else 0) + (90 if not gives_check else 0) \
            + (140 if sac else 0) - (120 if (mated and n == 1) else 0)
        pieces = len(start.piece_map())
        if pieces <= 8:
            r += 60
        r += self.rnd.randint(-60, 60)
        r = max(400, min(2600, int(round(r / 10) * 10)))

        ply = start.ply()
        phase = "opening" if ply < 20 and pieces > 26 else "endgame" if material(start, chess.WHITE) + material(start, chess.BLACK) <= 26 else "middlegame"
        t = [phase]
        if mated:
            t += ["mate", "mateIn%d" % n]
        else:
            t.append("material")
        if n >= 3:
            t.append("long")
        if quiet:
            t.append("quiet")
        if promo:
            t.append("promotion")
        if sac:
            t.append("sacrifice")
        if start.is_check():
            t.append("defense")
        out = {"f": start.fen(), "fen0": fen0, "pre": pre.uci(), "m": [m.uci() for m in line], "r": r, "t": t}
        if mated:
            out["mate"] = n
        else:
            out["gain"] = gain
        return out

    def run(self, out, seconds):
        t_end = time.time() + seconds
        seen = set()
        with open(out, "a") as fh:
            while time.time() < t_end:
                try:
                    hist = self.play_game()
                    # one quick evaluation per position (side to move's view), reused for every check
                    evs = []
                    for fen, _ in hist:
                        evs.append(sc(self.eng.analyse(chess.Board(fen), chess.engine.Limit(depth=SCAN_DEPTH))["score"]))
                except chess.engine.EngineTerminatedError:
                    self.restart(); continue
                except Exception:
                    continue
                found = 0
                for i in range(len(hist) - 1):
                    fen0, pre = hist[i]
                    if chess.Board(fen0).ply() < 8:
                        continue
                    s_before, s_after = -evs[i], evs[i + 1]       # both from the solver's side
                    if s_after < 280 or s_before > 250 or s_after - s_before < 250:
                        continue
                    try:
                        b = chess.Board(fen0); b.push(pre)
                        key = b.board_fen()
                        if key in seen:
                            continue
                        res = self.solve(b)
                        if not res:
                            continue
                        p = self.evaluate(fen0, pre, *res)
                        if p:
                            seen.add(key)
                            fh.write(json.dumps(p) + "\n"); fh.flush()
                            found += 1
                            if found >= 4:          # a few puzzles per game at most, for variety
                                break
                    except chess.engine.EngineTerminatedError:
                        self.restart()
        self.eng.quit()

    def restart(self):
        try:
            self.eng.quit()
        except Exception:
            pass
        self.eng = chess.engine.SimpleEngine.popen_uci(SF)
        self.eng.configure({"Threads": 1, "Hash": 64})


if __name__ == "__main__":
    out, secs = sys.argv[1], float(sys.argv[2])
    seed = int(sys.argv[3]) if len(sys.argv) > 3 else int(time.time())
    Gen(seed).run(out, secs)
