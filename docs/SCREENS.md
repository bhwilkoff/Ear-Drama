# What each screen is for

One section for each screen: who uses each thing on it, what they came to do, and how often, the most used first. The fleet's
screen check reads this file before a change to a screen merges. The Owner column holds only the owner's own typed words.

## Record

Files: apple/Shared/RecordScreen.swift, apple/Shared/TodaysScene.swift, apple/Shared/PlayFind.swift, apple/Shared/PageParts.swift, apple/Shared/HomeBrowse.swift, apple/Shared/OwnScreens.swift, apple/Shared/PlaysScreens.swift, apple/App/EarDramaApp.swift, apple/macOS/ContentView_macOS.swift, android/app/src/main/java/com/example/appname/ui/screens/RecordScreen.kt, android/app/src/main/java/com/example/appname/ui/screens/PlaysScreens.kt, android/app/src/main/java/com/example/appname/ui/screens/LibrarySides.kt, android/app/src/main/java/com/example/appname/ui/screens/SharedPlaysScreens.kt, android/app/src/main/java/com/example/appname/ui/AppRoot.kt, css/styles.css, index.html, js/plays-ui.js, js/app.js
For: choose a play or a scene and record it, or go on with one already started

Order on a phone: Yours, Today's Scene, then Your Scripts and Add a Script (rare, so never above the scene), then the plays.

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Today's Scene, with Try a Line, Hear It, and Read | anyone who wants to perform now and has no play in mind | say one line of a short scene aloud, after hearing or reading it | most visits | |
| Yours, the recordings already started, each with its More menu, and All | someone partway through a recording | go on from the line they stopped at, or delete it | many visits | |
| Shelves of plays and scenes, each with All, and each card's Read button | someone looking for a play that fits the people they have | pick a play or scene by its voices and length, or read it first | many visits | |
| Search field for plays | someone who knows a title, author, character, or line | find that play to record | some visits | |
| Voices, Length, Form, Era, Sort, and Filters | someone with a set number of people or minutes | narrow the plays to the ones that fit | some visits | |
| Classes, one row for each class with its code | a teacher who has set up a class | open the class to see the work, or read its code out | some visits | |
| Your Scripts and Add a Script | someone who wrote a script or has one as a file | bring in their own script, once for each script | rarely | |
| Join With a Code | someone who was given a code for a reading or a class | open that reading, or the parts their teacher gave them | rarely | |
| Make a Class | a teacher | set up a class once, so students can be given parts | rarely | |

## Join

Files: apple/Shared/JoinSheet.swift, android/app/src/main/java/com/example/appname/ui/screens/JoinScreens.kt, js/read-ui.js
For: turn a code someone gave you into the reading or the class parts it opens

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Code field | someone holding a code from a reader or a teacher | type or paste the code they were given | most visits | |
| Join | the same person, with the code typed | open the reading or their parts | most visits | |
| Cancel | someone who opened this by mistake or has no code | go back to Record | some visits | |

## Yours

Files: apple/Shared/LibraryPlaces.swift, apple/Shared/ListScreens.swift, js/app.js, js/plays-ui.js, android/app/src/main/java/com/example/appname/ui/AppRoot.kt, android/app/src/main/java/com/example/appname/ui/screens/PlaysScreens.kt
For: find any recording already started, when it is not one of the two newest on Record

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| A row for each recording, with the part, how many lines are done, and the date | someone with three or more recordings | open the one they want to go on with or hear | most visits | |
| Join With a Code and Make a Class, in the web's heading | someone given a code, or a teacher | the same as on Record; this list does not need them | rarely | |
| Credits, Support, Privacy, and the other links at the foot of the web page | someone with a question about the app or the site | read that page | rarely | |

## Line panels

Files: apple/Shared/OwnPartsScreen.swift, apple/Shared/EarScreen.swift
For: correct the words of one line

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The words, in a field | someone who saw a word the import or the transcript got wrong | correct the words | most visits | |
| Save | the same person, with the words corrected | keep the new words | most visits | |
| Cancel and Close | someone who changed their mind | go back with the words as they were | some visits | |

## Reader

Files: apple/Shared/ScriptReader.swift, apple/Shared/ReaderMarks.swift, apple/Shared/ReadRoomReader.swift
For: read a play, alone or aloud with a part

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The pages of the script | anyone who opened a play | read it | most visits | |
| I'm Playing, with the next line and Hide My Lines | someone learning or reading one part | follow or practice their own lines | many visits | |
| Hear the Cast | someone who wants to hear it before reading | listen to the script read aloud | some visits | |
| Record | someone ready to perform | record the play from here | some visits | |
| Contents, Search, and Text | someone looking for a place, or for larger words | go to a scene or a line, or change the type | some visits | |
| Bookmark, notes, Read Together, and Print | someone working on the play with others or over days | mark a place, write a note, read with others, or print it | rarely | |

## Sound board

Files: apple/Shared/SoundStudioViews.swift
For: give each sound cue in the script a sound

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Record, with the cue before and the cue after | the person making the sounds | perform the sound for this cue, then go to the next | most visits | |
| Search sounds, and the sounds under it | the same person, with nothing at hand to make the sound | find a ready-made sound for the cue | many visits | |
| Leave Silent | the same person | say this cue needs no sound | some visits | |
| Listen From Here | the same person, after adding a sound | hear the sound in its place | some visits | |
| Mine, with Record a Sound and Bring a File | someone who makes or has their own sounds | keep a sound to use on any cue | some visits | |
| Hide Names | someone who wants to choose by ear | play sounds without seeing what they are called | rarely | |

## Class review and publishing

Files: apple/Shared/ClassReviewViews.swift, apple/Shared/ClassPrivacyViews.swift
For: a teacher answers each student's take, and publishes finished work of a class that is 13 and over

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| A take waiting, with its seat, part, play, and line, then Play, Approve, and Again | the teacher | hear a take and accept it or ask for another | most visits | |
| Note chips and the note field | the teacher asking for another take | say what to change; the note goes with Again only | many visits | |
| Approved by and Record | the teacher or school | record the school's approval for the class | rarely | |
| Credit name, the two confirmations, I agree, and Publish Under My Name | the teacher of a 13-and-over class | publish a finished ear drama under their name | rarely | |

## PIN step

Files: apple/Shared/SeatPinStep.swift
For: prove a seat card is yours before any class name or list is shown

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| PIN field | a student holding a seat card | type the PIN on the card | most visits | |
| Join | the same student | take their seat | most visits | |
| The line under the field | the same student, when it did not work | learn why, then type again | some visits | |

## Support

Files: support/index.html
For: find an answer about the app, or how to reach a person

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Where Ear Drama works | someone choosing a device | see which devices run it | some visits | |
| Listening | a listener with a problem | find how playback works | most visits | |
| Reading and recording a play, with classes | someone performing, or a teacher | find how to record, or how a class joins | many visits | |
| Your account and your information | someone asking what is kept | see what is stored and how to delete it | rarely | |
