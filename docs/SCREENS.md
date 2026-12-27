# What each screen is for

One section for each screen: who uses each thing on it, what they came to do, and how often, the most used first. The fleet's
screen check reads this file before a change to a screen merges. The Owner column holds only the owner's own typed words.

## Record

Files: apple/Shared/RecordScreen.swift, apple/Shared/TodaysScene.swift, apple/Shared/PlayFind.swift, apple/Shared/PageParts.swift, apple/Shared/HomeBrowse.swift, apple/Shared/OwnScreens.swift, apple/Shared/PlaysScreens.swift, apple/App/EarDramaApp.swift, apple/macOS/ContentView_macOS.swift, android/app/src/main/java/com/example/appname/ui/screens/RecordScreen.kt, android/app/src/main/java/com/example/appname/ui/screens/PlaysScreens.kt, android/app/src/main/java/com/example/appname/ui/screens/LibrarySides.kt, android/app/src/main/java/com/example/appname/ui/screens/SharedPlaysScreens.kt, android/app/src/main/java/com/example/appname/ui/AppRoot.kt, css/styles.css, index.html, js/plays-ui.js
For: choose a play or a scene and record it, or go on with one already started

Order on a phone: Yours, Today's Scene, then Your Scripts and Add a Script (rare, so never above the scene), then the plays.

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Today's Scene, with Try a Line, Hear It, and Read | anyone who wants to perform now and has no play in mind | say one line of a short scene aloud, after hearing or reading it | most visits | |
| Yours, the recordings already started, and All | someone partway through a recording | go on from the line they stopped at | many visits | |
| Shelves of plays and scenes, each with All, and each card's Read button | someone looking for a play that fits the people they have | pick a play or scene by its voices and length, or read it first | many visits | |
| Search field for plays | someone who knows a title, author, character, or line | find that play to record | some visits | |
| Voices, Length, Form, Era, Sort, and Filters | someone with a set number of people or minutes | narrow the plays to the ones that fit | some visits | |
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
