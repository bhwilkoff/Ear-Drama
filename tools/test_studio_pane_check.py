#!/usr/bin/env python3
"""The studio pane check fails on the numbers the owner saw (an unsized pane with flush cards) and passes a column."""
import unittest

from studio_pane_check import judge

SEEN = "[pane] reader=867 pane=433 class=regular safe=0,0,0,0 cardLead=0 cardTrail=0 cardTop=82 fold=false"
RIGHT = "[pane] reader=867 pane=360 class=regular safe=0,0,0,0 cardLead=16 cardTrail=16 cardTop=16 fold=false"


class Pane(unittest.TestCase):
    # MEASURES (design): the check says the owner's screen is wrong: a half-width pane with cards flush to the script
    # IF RED (2): hold the merge; the reported overlap could return and the Duo check would pass it
    # EXPECTS: docs/PLAYS-DESIGN.md "stand 16 from both of its edges"
    # SEEN RED: tools/studio_pane_check.py: `if wrong else` -> `if False else`
    def test_the_reported_overlap_fails(self):
        code, said = judge(SEEN)
        self.assertEqual(code, 1)
        self.assertEqual(len(said), 4)

    # MEASURES (design): the pane is judged as it stands after layout settles, not on its first frame
    # IF RED (3): fix the check; it would report a settled column as broken
    # EXPECTS: docs/PLAYS-DESIGN.md "The pane is 360 wide (340 to 380)"
    # SEEN RED: tools/studio_pane_check.py: `found[-1]` -> `found[0]`
    def test_a_column_passes_and_the_last_line_decides(self):
        self.assertEqual(judge(SEEN + "\n" + RIGHT)[0], 0)

    # MEASURES (function): a run that read nothing, or a folded screen, never reads as a pass
    # IF RED (2): hold the merge; a device pass would be reported that did not happen
    # SEEN RED: tools/studio_pane_check.py: `if fold == "true":` -> `if False:`
    def test_nothing_read_is_not_a_pass(self):
        self.assertEqual(judge("")[0], 2)
        self.assertEqual(judge(RIGHT.replace("fold=false", "fold=true"))[0], 2)


if __name__ == "__main__":
    unittest.main()
