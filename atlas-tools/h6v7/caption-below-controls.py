#!/usr/bin/env python3
"""H6 · caption beneath the controls (homepage stage layout, 21 Dec 2026, draft for founder review).

Moves the caption block (#h6p-caption: Power Station captions and their reveal steps) from between the picture and the
controls to directly after the controls (.h6p-deck), before the rail's "Explore all possibilities" link where present. A caption that appears, grows or changes between scenes then
never moves the six controls, and the reading and focus order still follow the visual order: picture, controls,
explanation. Nothing else in the snippet changes: markup, ids, copy and behaviour are byte-identical apart from the
position of this one block.

  python3 atlas-tools/h6v7/caption-below-controls.py        apply (idempotent)
  python3 atlas-tools/build-h6-homepage.py --mount          then mount the snippet and re-record the component

Refuses unless the snippet holds exactly one caption block and one deck block in the expected places."""
import os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SNIP = os.path.join(ROOT, 'assets/h6/stage-snippet.part')
CAP = re.compile(r'  <div class="h6p-caption" id="h6p-caption" aria-live="polite">\n.*?\n  </div>\n\n', re.S)
DECK = re.compile(r'  <div class="h6p-deck">\n.*?\n  </div>\n(?=  <a class="h6p-gallery-cta"|  <p class="h6p-sr" id="h6p-status")', re.S)

s = open(SNIP, encoding='utf-8').read()
caps, decks = CAP.findall(s), DECK.findall(s)
if len(caps) != 1 or len(decks) != 1:
    print('REFUSED: expected one caption block and one deck block (found %d and %d)' % (len(caps), len(decks))); sys.exit(1)
cap, deck = caps[0], decks[0]
if s.index(cap) > s.index(deck):
    print('already applied: the caption follows the controls'); sys.exit(0)
before = s
s = s.replace(cap, '', 1)
s = s.replace(deck, deck + '\n' + cap.rstrip('\n') + '\n', 1)
# exactly the same characters, one block moved
if sorted(before) != sorted(s) and sorted(before.replace('\n', '')) != sorted(s.replace('\n', '')):
    print('REFUSED: the move changed more than the caption position'); sys.exit(1)
open(SNIP, 'w', encoding='utf-8').write(s)
print('caption moved beneath the controls')
