#!/usr/bin/env python3
"""The studio pane check fails on the numbers the owner saw (words against the edges of a card, under an empty bar) and passes a column."""
import unittest

from studio_pane_check import judge

# Read from the owner's picture of 1.3.29: the pane's width was right, its words were not.
SEEN = "[pane] reader=867 pane=360 class=regular safe=82,0,21,0 wordsLead=16 wordsTrail=16 wordsMid=128 fold=false"
RIGHT = "[pane] reader=867 pane=360 class=regular safe=82,0,21,0 wordsLead=24 wordsTrail=24 wordsMid=48 fold=false"


class Pane(unittest.TestCase):
    # MEASURES (design): the check says the owner's 1.3.29 screen is wrong: words cut against their card, and an empty top
    # IF RED (2): hold the merge; the reported clipping could return and the Duo check would pass it
    # EXPECTS: docs/PLAYS-DESIGN.md "24 on an iPad and the Duo"
    # SEEN RED: tools/studio_pane_check.py: `int(lead) < 24` -> `int(lead) < 16`
    def test_the_reported_clipping_fails(self):
        code, said = judge(SEEN)
        self.assertEqual(code, 1)
        self.assertEqual(len(said), 3)

    # MEASURES (design): the pane is judged as it stands after layout settles, not on its first frame
    # IF RED (3): fix the check; it would report a settled column as broken
    # EXPECTS: docs/PLAYS-DESIGN.md "The pane is 360 wide (340 to 380)"
    # SEEN RED: tools/studio_pane_check.py: `found[-1]` -> `found[0]`
    def test_a_column_passes_and_the_last_line_decides(self):
        self.assertEqual(judge(SEEN + "\n" + RIGHT)[0], 0)
        self.assertEqual(judge(RIGHT.replace("pane=360", "pane=433"))[0], 1)

    # MEASURES (function): a run that read nothing, or a folded screen, never reads as a pass
    # IF RED (2): hold the merge; a device pass would be reported that did not happen
    # SEEN RED: tools/studio_pane_check.py: `if fold == "true":` -> `if False:`
    def test_nothing_read_is_not_a_pass(self):
        self.assertEqual(judge("")[0], 2)
        self.assertEqual(judge(RIGHT.replace("fold=false", "fold=true"))[0], 2)


if __name__ == "__main__":
    unittest.main()
