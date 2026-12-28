# What each screen is for

One section for each screen, written before the screen is built or changed. It says who uses each thing on the screen, what
they came to do, and how often. A change to a screen does not merge without it (`fleet-plugin/kit/policy/MERGE-POLICY.md`).

- **Files** are the files that draw the screen, on every platform.
- **Views** are the names the code has for what the section covers, from `python3 fleet-plugin/scripts/grid.py` (the fleet
  plugin's copy, in an app). That list comes from the code: every tab, page, sheet, popover, dialog, and route, on every
  device the app is built for, with the iPhone Duo open and closed. A screen that no section names has not passed, and
  nothing goes to a store until each has, on each device.
- **Never on** is a line to add when the owner ruled that a screen is not for a device: `Never on: Duo closed: "the studio is
  not for the closed Duo"`. The words must say no, and name the screen by its word in the code and every device on the line.
  They are looked for in what the owner typed or chose. The line counts once it is on the main branch, so merge it first.
- **From** is what a person taps to get here: the labels on the things, word for word as the app's code has them, four
  words each at most, such as `Library > History`. The first screen says `open`. A thing whose name changes from day to
  day is `an item`, as in `Library > an item`. Once readers fail the screen, this line stays as it is until the screen
  passes.
- **For** is what a person comes to the screen to do.
- **Element** is the thing as a person sees it. A set of like things, such as a shelf, is one row. Every row is asked
  about, also when no reader noticed the thing.
- **On** is a column to add, before Owner, when a thing is not on every platform. It names those that have it, such as `web`
  or `iPhone, iPad`: web, iPhone, iPad, Mac, Android, Windows, TV, car, watch, or Apple for iPhone, iPad, and Mac.
  Empty means all. The Element then names a label on the thing, word for word. The reading of a platform left out is refused
  when a file in Files that draws there has that label, and held when readers see the thing there. A platform that shares
  that code and really never shows it has its own section, such as `Sing on TV`, with the rows it has.
- **Who** is the person, in the moment they need it. "Users" is not an answer.
- **Came to** is what they wanted, as they would say it to a friend, not what the control does. It finishes the sentence
  "I came here to". Three new readers are given it word for word and asked where they would tap, so it may not name the
  control, by its own word or another for it, or say where to look. Commit it before the first reading: a goal that
  readers failed cannot be changed until the screen passes with it, and a new name for the section does not free it.
- **How often** is one of `most visits`, `many visits`, `some visits`, or `rarely`. Put the most used first. Something
  used rarely goes below the main thing on the screen, in the bar, or off the screen.
- **Owner** stays empty, unless the owner ruled on that row. Then quote their words, with the date. The words must name the
  screen or the thing, and they are looked for in what the owner typed. Write a ruling down soon: a session's record is
  deleted after about a month, and this file is what lasts.

Readers know what a newcomer knows: the device, how they got here, and what the app is in one line. That line is the
`description` in `manifest.json`, or else in `index.html`, as it stands on the main branch. Give the app one.

A thing further down the screen, or on what a quiet button opens, counts when the readers are shown that picture too
(`--further`, `--then`). A quiet button with a plain name, in the bar, is enough for something rare.
Do not add a line that explains it, and do not make it larger, to pass a reading.

Copy this file to `docs/SCREENS.md`, and replace the example.

## Sing

Files: js/sing.js
Views: view sing
From: open
For: pick a song and sing it with other people

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Today's song | someone with a few minutes | sing something without choosing | most visits | |
| Songs | someone with a group in mind | pick something that four friends can sing | many visits | |
| The code, and Join | someone a friend invited | sing with a friend who invited them | rarely | |
