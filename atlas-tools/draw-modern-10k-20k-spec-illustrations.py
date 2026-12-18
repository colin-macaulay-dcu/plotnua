#!/usr/bin/env python3
"""Spec-based garden-room illustrations for the Modern €10k–€20k preview (18 Dec 2026).

Drawn from the suppliers' published written specifications only; no supplier
image is read or traced. Oblique projection, 1200 x 800 px. Every opening drawn
is one the specification lists; positions are illustrative where the
specification does not give them.
"""
import math, sys
import cairocffi as cairo

W, H = 1200, 800
S = 120.0                      # px per metre on the front face
K, ANG = 0.5, math.radians(32)  # oblique depth factor and angle
GROUND = 640

def ctx_new():
    surf = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H)
    c = cairo.Context(surf)
    sky = cairo.LinearGradient(0, 0, 0, GROUND)
    sky.add_color_stop_rgb(0, 0.86, 0.89, 0.91); sky.add_color_stop_rgb(1, 0.95, 0.95, 0.93)
    c.set_source(sky); c.rectangle(0, 0, W, GROUND); c.fill()
    lawn = cairo.LinearGradient(0, GROUND - 60, 0, H)
    lawn.add_color_stop_rgb(0, 0.55, 0.64, 0.45); lawn.add_color_stop_rgb(1, 0.42, 0.52, 0.34)
    c.set_source(lawn); c.rectangle(0, GROUND - 60, W, H); c.fill()
    # distant hedge band
    c.set_source_rgb(0.33, 0.43, 0.30); c.rectangle(0, GROUND - 150, W, 92); c.fill()
    c.set_source_rgb(0.29, 0.38, 0.27)
    for i in range(0, W, 46):
        c.arc(i + 23, GROUND - 150, 30, math.pi, 2 * math.pi); c.fill()
    return surf, c

def P(x, y, z):
    """World metres (x along front, y up, z depth back) to pixels."""
    ox, oy = X0, GROUND - 10
    return (ox + x * S + z * S * K * math.cos(ANG), oy - y * S - z * S * K * math.sin(ANG))

def poly(c, pts, rgb, stroke=None, lw=1.5):
    c.move_to(*pts[0])
    for p in pts[1:]: c.line_to(*p)
    c.close_path(); c.set_source_rgb(*rgb)
    if stroke:
        c.fill_preserve(); c.set_source_rgb(*stroke); c.set_line_width(lw); c.stroke()
    else:
        c.fill()

def shadow(c, w, d):
    c.set_source_rgba(0, 0, 0, 0.22)
    a, b, cc, dd = P(-0.1, 0, -0.1), P(w + 0.5, 0, -0.1), P(w + 0.9, 0, d + 0.4), P(0.3, 0, d + 0.4)
    poly_pts = [a, b, cc, dd]
    c.move_to(*poly_pts[0]); [c.line_to(*p) for p in poly_pts[1:]]; c.close_path(); c.fill()

def vertical_boards(c, x0, x1, y0, y1, step, rgb):
    c.set_source_rgb(*rgb); c.set_line_width(1.2)
    x = x0 + step
    while x < x1 - 0.01:
        a, b = P(x, y0, 0), P(x, y1, 0); c.move_to(*a); c.line_to(*b); c.stroke(); x += step

def glazing(c, x, y, w, h, frame=(0.16, 0.17, 0.18), bars=(), fw=0.05):
    poly(c, [P(x, y, 0), P(x + w, y, 0), P(x + w, y + h, 0), P(x, y + h, 0)], frame)
    g = cairo.LinearGradient(*P(x, y + h, 0), *P(x + w, y, 0))
    g.add_color_stop_rgb(0, 0.62, 0.70, 0.74); g.add_color_stop_rgb(1, 0.34, 0.40, 0.44)
    c.set_source(g)
    a = P(x + fw, y + fw, 0); b = P(x + w - fw, y + h - fw, 0)
    c.rectangle(a[0], b[1], b[0] - a[0], a[1] - b[1]); c.fill()
    c.set_source_rgb(*frame); c.set_line_width(max(2, fw * S))
    for bx in bars:
        p, q = P(x + bx, y, 0), P(x + bx, y + h, 0); c.move_to(*p); c.line_to(*q); c.stroke()

def save(surf, path):
    surf.write_to_png(path)

# 1. SteelFrame Garden Room 4 m x 3 m (40 mm insulated panels, composite-finished
#    front, one half-glass PVC door, one large window), anthracite.
def steelframe(path):
    global X0
    X0 = 300
    surf, c = ctx_new()
    w, d, hf, hb = 4.0, 3.0, 2.55, 2.35
    shadow(c, w, d)
    anth, anth_d, anth_s = (0.25, 0.27, 0.29), (0.19, 0.20, 0.22), (0.31, 0.33, 0.35)
    poly(c, [P(w, 0, 0), P(w, 0, d), P(w, hb, d), P(w, hf, 0)], anth_d)          # side panel wall
    for z in (0.75, 1.5, 2.25):                                                   # panel joints
        c.set_source_rgb(0.15, 0.16, 0.17); c.set_line_width(1.2)
        c.move_to(*P(w, 0, z)); c.line_to(*P(w, hf - (hf - hb) * z / d, z)); c.stroke()
    poly(c, [P(0, 0, 0), P(w, 0, 0), P(w, hf, 0), P(0, hf, 0)], anth)            # composite front
    c.set_source_rgb(0.21, 0.22, 0.24); c.set_line_width(1)
    y = 0.15
    while y < hf - 0.15:                                                          # horizontal composite boards
        c.move_to(*P(0, y, 0)); c.line_to(*P(w, y, 0)); c.stroke(); y += 0.15
    poly(c, [P(-0.05, hf, 0), P(w + 0.05, hf, 0), P(w + 0.05, hb, d + 0.05), P(-0.05, hb, d + 0.05)], (0.20, 0.21, 0.22))  # flat roof top
    poly(c, [P(-0.05, hf - 0.12, 0), P(w + 0.05, hf - 0.12, 0), P(w + 0.05, hf, 0), P(-0.05, hf, 0)], (0.14, 0.15, 0.16))  # fascia
    # half-glass PVC door (1.0 x 2.1 m): solid lower half, glazed upper half
    dx = 0.55
    poly(c, [P(dx, 0.05, 0), P(dx + 0.95, 0.05, 0), P(dx + 0.95, 2.1, 0), P(dx, 2.1, 0)], (0.15, 0.16, 0.17))
    poly(c, [P(dx + 0.07, 0.12, 0), P(dx + 0.88, 0.12, 0), P(dx + 0.88, 1.0, 0), P(dx + 0.07, 1.0, 0)], (0.22, 0.23, 0.25))
    glazing(c, dx + 0.07, 1.06, 0.81, 0.97, fw=0.03)
    c.set_source_rgb(0.75, 0.76, 0.77); c.set_line_width(3); c.move_to(*P(dx + 0.8, 1.0, 0)); c.line_to(*P(dx + 0.8, 1.12, 0)); c.stroke()
    # one large window (1.6 x 1.3 m)
    glazing(c, 2.05, 0.75, 1.6, 1.3, bars=(0.8,), fw=0.05)
    save(surf, path)

# 2. Shed Factory Ireland 16 x 10 ft Ultimate OMG (4880 x 3050 mm, pent roof 2450 mm
#    front to 2300 mm back, anthracite uPVC cladding, one PVC double door and two
#    double-glazed PVC windows, EPDM roof). No decking in the specification.
def shedfactory(path):
    global X0
    X0 = 220
    surf, c = ctx_new()
    w, d, hf, hb = 4.88, 3.05, 2.45, 2.30
    shadow(c, w, d)
    anth, anth_d = (0.27, 0.29, 0.31), (0.20, 0.21, 0.23)
    poly(c, [P(w, 0, 0), P(w, 0, d), P(w, hb, d), P(w, hf, 0)], anth_d)
    z = 0.15
    c.set_source_rgb(0.16, 0.17, 0.18); c.set_line_width(1)
    while z < d:
        top = hf - (hf - hb) * z / d
        c.move_to(*P(w, 0.02, z)); c.line_to(*P(w, top, z)); c.stroke(); z += 0.15
    poly(c, [P(0, 0, 0), P(w, 0, 0), P(w, hf, 0), P(0, hf, 0)], anth)
    vertical_boards(c, 0, w, 0.02, hf, 0.15, (0.21, 0.22, 0.24))
    poly(c, [P(-0.12, hf, -0.12), P(w + 0.12, hf, -0.12), P(w + 0.12, hb, d + 0.1), P(-0.12, hb, d + 0.1)], (0.17, 0.18, 0.19))  # EPDM pent roof
    poly(c, [P(-0.12, hf - 0.1, -0.12), P(w + 0.12, hf - 0.1, -0.12), P(w + 0.12, hf, -0.12), P(-0.12, hf, -0.12)], (0.13, 0.14, 0.15))
    # window 1, PVC double door, window 2 (left to right, as on the front elevation)
    glazing(c, 0.55, 0.95, 0.55, 1.05, fw=0.06)
    dx = 1.45
    poly(c, [P(dx, 0.04, 0), P(dx + 1.25, 0.04, 0), P(dx + 1.25, 2.0, 0), P(dx, 2.0, 0)], (0.15, 0.16, 0.17))
    glazing(c, dx + 0.06, 0.1, 0.55, 1.84, fw=0.05)
    glazing(c, dx + 0.64, 0.1, 0.55, 1.84, fw=0.05)
    glazing(c, 3.25, 0.95, 0.55, 1.05, fw=0.06)
    save(surf, path)

# 3. Loghouse 4 m x 6 m single-room Glamping Pod (2026 catalogue p. 59): curved
#    shell with shingle roof tiles, timber end walls, double door in the front end,
#    timber frame and block-pad foundation option. No decking or glazed front.
def logpod(path):
    global X0
    X0 = 330
    surf, c = ctx_new()
    w, d, r = 4.0, 6.0, 2.0
    shadow(c, w, d * 0.6)
    # block pads and timber frame
    for x in (0.2, 1.9, 3.6):
        poly(c, [P(x, 0, 0), P(x + 0.25, 0, 0), P(x + 0.25, 0.18, 0), P(x, 0.18, 0)], (0.55, 0.55, 0.53))
    base = 0.18
    def arc_pt(t, z):  # t from 0 (left) to pi (right)
        return P(r - r * math.cos(t), base + r * 0.95 * math.sin(t) + 0.15, z)
    # shingled barrel: draw from back to front as strips
    n = 48
    for i in range(n):
        t0, t1 = math.pi * i / n, math.pi * (i + 1) / n
        if t0 < math.pi / 2 - 0.05: continue           # far side hidden behind the crown
        shade = 0.10 + 0.10 * (1 - abs(math.cos((t0 + t1) / 2)))
        poly(c, [arc_pt(t0, 0), arc_pt(t1, 0), arc_pt(t1, d), arc_pt(t0, d)], (shade, shade + 0.01, shade + 0.03))
    # shingle courses
    c.set_source_rgba(0, 0, 0, 0.35); c.set_line_width(1)
    for zi in range(1, 24):
        z = d * zi / 24
        c.move_to(*arc_pt(math.pi / 2, z))
        for k in range(1, 25):
            c.line_to(*arc_pt(math.pi / 2 + (math.pi / 2) * k / 24, z))
        c.stroke()
    # top crown band
    for i in range(n // 2):
        t0, t1 = math.pi * i / n, math.pi * (i + 1) / n
        poly(c, [arc_pt(t0, 0), arc_pt(t1, 0), arc_pt(t1, -0.001), arc_pt(t0, -0.001)], (0.12, 0.13, 0.15))
    # timber front end wall
    c.move_to(*P(0, base, 0))
    for k in range(0, 61):
        c.line_to(*arc_pt(math.pi * k / 60, 0))
    c.line_to(*P(w, base, 0)); c.close_path()
    tim = cairo.LinearGradient(*P(0, base, 0), *P(w, 2.2, 0))
    tim.add_color_stop_rgb(0, 0.78, 0.63, 0.43); tim.add_color_stop_rgb(1, 0.70, 0.55, 0.36)
    c.set_source(tim); c.fill_preserve(); c.set_source_rgb(0.36, 0.25, 0.14); c.set_line_width(2); c.stroke()
    c.set_source_rgba(0.45, 0.32, 0.18, 0.55); c.set_line_width(1)
    y = base + 0.12
    while y < base + 2.05:
        half = math.sqrt(max(0.0, 1 - ((y - base - 0.15) / (r * 0.95)) ** 2)) * r if y > base + 0.15 else r
        c.move_to(*P(r - half + 0.02, y, 0)); c.line_to(*P(r + half - 0.02, y, 0)); c.stroke(); y += 0.12
    # shingle edge trim over the end wall
    c.set_source_rgb(0.10, 0.11, 0.12); c.set_line_width(7)
    c.move_to(*arc_pt(0, 0))
    for k in range(1, 61): c.line_to(*arc_pt(math.pi * k / 60, 0))
    c.stroke()
    # double door in the front end
    dx = 1.3
    poly(c, [P(dx, base + 0.03, 0), P(dx + 1.4, base + 0.03, 0), P(dx + 1.4, base + 1.95, 0), P(dx, base + 1.95, 0)], (0.86, 0.85, 0.82))
    glazing(c, dx + 0.07, base + 0.1, 0.6, 1.78, frame=(0.86, 0.85, 0.82), fw=0.05)
    glazing(c, dx + 0.73, base + 0.1, 0.6, 1.78, frame=(0.86, 0.85, 0.82), fw=0.05)
    save(surf, path)

if __name__ == '__main__':
    out = sys.argv[1]
    steelframe(out + '/steelframe-spec.png')
    shedfactory(out + '/shedfactory-spec.png')
    logpod(out + '/loghouse-pod-spec.png')
