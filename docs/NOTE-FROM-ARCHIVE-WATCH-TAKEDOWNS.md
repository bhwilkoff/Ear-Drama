# Note from Archive Watch: take-down process (2026-11-04)

Archive Watch got its first two copyright notices and rebuilt its process. The
owner asked that what we learned come back to Ear Drama. These are proposals to
weigh, not finished decisions; the owner decides. Reference: Archive-Watch
`docs/TAKEDOWNS.md`, Decision 175.

1. **Do not ask for more than a notice requires.** `takedown/index.html` says a
   recording "is removed once its claim can be opened and read", and it asks for a
   readable record on top of the §512(c)(3) elements. Refusing a complete notice for
   lack of extra evidence may cost the safe harbor (catalog Decision 001 relies on
   it). Keep "a claim a reader can open" as the bar for what we hide unprompted, and
   let a complete notice remove on its own. Worth a lawyer's read.
2. **Fill in the agent details.** The page still says "Listed in the directory", and
   the Copyright Office requires the agent's contact information on the site.
   DMCA-1083942 now lists Archive Watch too; both are the owner's, and the owner says
   they are the same for take-down purposes.
3. **Keep people out of the public repo.** The repo is public, and the schema in
   `catalog/editorial/takedowns.json` has `claimant` and `letter_url`. The owner's
   rule: "We need to protect folks privacy." Archive Watch's public list now holds a
   date and a case number; details sit in a private table, erased three years after
   a case closes, with a retention line in the privacy policy.
4. **Check the file automatically.** The owner does not want manual review to be the
   process. The rule that worked: a complete notice removes unless evidence
   CONTRADICTS it; a contradiction goes to the owner; a file that could not be read
   contradicts nothing. For audio the signals will differ, but one carries over:
   notices are often matched on a title word ("UNIDENTIFIED" named a home movie), so
   test whether the claim names the work or only a word of it.
5. **Offer a form.** Email-only is harder for a requester, and it cannot start a
   check by itself. Keep it quiet: one footer link, no highlight. Cap automatic
   removals per run so a false sworn form cannot do much.
6. **Say what happens after a mistake**, and state a repeat-infringer line in the
   terms. Neither is on the page yet.
7. **Actions logs are public.** Anything a requester wrote, including the name of the
   work, stays out of logs and issues. Test it with planted data: Archive Watch's
   first version of that test passed with the leak in place.

A worked example of why a file must be read: archive.org's record for a 1919 film
gave no sign it was a modern TV broadcast. For radio, the same trap would be a
modern restoration, narration or music bed on an old recording.
