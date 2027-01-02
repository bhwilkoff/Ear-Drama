# What each screen is for

One section for each screen: how a person gets there, who uses each thing on it, what they came to do, and how often, the most
used first. The fleet's screen check reads this file before a change to a screen merges. Came to is what a newcomer would say
they want, and never names the control. The Owner column holds only the owner's own typed words.

## Record

Files: apple/Shared/RecordScreen.swift, apple/Shared/TodaysScene.swift, apple/Shared/PlayFind.swift, apple/Shared/PageParts.swift, apple/Shared/HomeBrowse.swift, apple/Shared/OwnScreens.swift, apple/Shared/PlaysScreens.swift, apple/App/EarDramaApp.swift, apple/macOS/ContentView_macOS.swift, android/app/src/main/java/com/example/appname/ui/screens/RecordScreen.kt, android/app/src/main/java/com/example/appname/ui/screens/PlaysScreens.kt, android/app/src/main/java/com/example/appname/ui/screens/LibrarySides.kt, android/app/src/main/java/com/example/appname/ui/screens/SharedPlaysScreens.kt, android/app/src/main/java/com/example/appname/ui/AppRoot.kt, css/styles.css, index.html, js/plays-ui.js, js/app.js, apple/Shared/ScriptReader.swift
Views: RecordScreen, view plays
From: Record
For: choose a play or a scene and record it, or go on with one already started

Order on a phone: Join With a Code and Make a Class beside the title, then Yours, Classes, Today's Scene, then Your Scripts and Add a Script (rare, so never above the scene), then the plays.

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Today's Scene, with Try a Line, Hear It, and Read | anyone who wants to perform now and has no play in mind | act something short right now | most visits | |
| Yours: the recordings already started (each with its menu on Android), Your Parts from a class, and All | someone partway through a recording | pick up where they stopped last time | many visits | |
| Shelves of plays and scenes, each with All, and each card's Read button | someone looking for a play that fits the people they have | look around at what else there is to perform | many visits | |
| Search field for plays | someone who knows a title, author, character, or line | get to one they already know by name | some visits | |
| Voices, Length, Form, Era, Sort, and Filters | someone with a set number of people or minutes | see only what suits five people and half an hour | some visits | |
| Classes, one row for each class with its code | a teacher who has set up a class | check how their students are doing | some visits | |
| Your Scripts and Add a Script | someone who wrote a script or has one as a file | perform something they wrote themselves | rarely | |
| Join With a Code | someone who was invited to a reading or a class | take part in the reading a friend invited them to | rarely | |
| Make a Class | a teacher, once for each class | get a group of students started | rarely | |

## Join

Files: apple/Shared/JoinSheet.swift, android/app/src/main/java/com/example/appname/ui/screens/JoinScreens.kt, js/read-ui.js, tv.css
From: Record > Join With a Code
For: turn a code someone gave you into the reading or the class parts it opens

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Code field, with Join | someone holding a code from a reader or a teacher | take part in what a friend or a teacher invited them to | most visits | |

## Yours

Files: apple/Shared/LibraryPlaces.swift, apple/Shared/ListScreens.swift, js/app.js, js/plays-ui.js, android/app/src/main/java/com/example/appname/ui/AppRoot.kt, android/app/src/main/java/com/example/appname/ui/screens/PlaysScreens.kt
From: Record > All
For: find any recording already started, when it is not one of the two newest on Record

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| A row for each recording, with the part, how many lines are done, and the date (and its menu on Android) | someone with three or more recordings | go on with an older one | most visits | |
| Credits, Support, Privacy, and the other links at the foot of the web page | someone with a question about the app or the site | find out what the site keeps about them | rarely | |

## Line panels

Files: apple/Shared/OwnPartsScreen.swift, apple/Shared/EarScreen.swift
Views: OwnLinePanel, EarLinePanel
From: an item > Edit Words
For: correct the words of one line

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The words in a field, with Save | someone who saw a word the import or the transcript got wrong | fix what the transcript got wrong | most visits | |

## Reader

Files: apple/Shared/ScriptReader.swift, apple/Shared/ReaderMarks.swift, apple/Shared/ReadRoomReader.swift, android/app/src/main/java/com/example/appname/ui/screens/ReaderScreen.kt, js/read-ui.js, css/styles.css, tv.css, apple/Core/Plays/PlayPage.swift, apple/Core/Plays/ScriptPagination.swift, js/plays-core.js
Views: ReaderScreen, ReaderWindow_macOS, ScriptReaderView, view reader, NotebookSheet
From: Record > Read
For: read a play, alone or aloud with a part

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The pages of the script | anyone who opened a play | read it | most visits | |
| I'm Playing, with the next line and Hide My Lines | someone learning or reading one part | learn one character by heart | many visits | |
| Hear the Cast | someone who wants to hear it before reading | have it read aloud to them | some visits | |
| Record | someone ready to perform | perform it and keep the result | some visits | |
| Contents, Search, and Text | someone looking for a place, or for larger words | go to a certain scene | some visits | |
| Voices, bookmark, marks, and Print | someone working on the play over days | keep what they worked out, and take it along on paper | rarely | |

## Studio

Files: apple/Shared/StudioViews.swift, apple/Shared/ScriptReader.swift, apple/Shared/SoundStudioViews.swift, js/studio.js, css/styles.css, android/app/src/main/java/com/example/appname/ui/screens/StudioUi.kt, android/app/src/main/java/com/example/appname/ui/screens/ReaderScreen.kt
Views: StudioPanel
From: Record > Read > Record
For: perform one part of a play line by line, reading from the script the whole time

The script and the controls are one screen. On a phone the controls are a bar under the page, or beside it when an iPhone is held sideways, and the rest is a sheet. From 860 points wide (an iPad or an open iPhone Duo on its side, a Mac, an Android tablet on its side, a wide web page) they are the column beside the page.

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The script, with the line to say now outlined | someone performing a part | see what to say and what comes before it | most visits | |
| Start Recording, then the round record button with the lines before and after it | the same person | get this line down in their own voice | most visits | |
| The part's name, and how many of its lines are recorded | the same person | know how much is left | most visits | |
| Takes of this line, each with Play, With Cue, and Delete | someone who said a line more than once | keep the best one | many visits | |
| Listen From Here, Hear My Line, and Run-Up | someone checking or rehearsing | hear how it sounds with the others | many visits | |
| Cast, with the voice that reads each other part | someone recording alone | have somebody to act against | some visits | |
| Hide My Lines | someone who knows the part | say it from memory | some visits | |
| Microphone and Device Voice Speed | someone in a new room, or who needs a slower cue | be heard clearly | rarely | |
| Keys | someone at a keyboard | work without reaching for the screen | rarely | |

## Note

Files: apple/Shared/ReaderMarks.swift, apple/Shared/ScriptReader.swift
Views: MarkComposeSheet, MarkPopover
From: Record > Read > an item > Note
For: write a note on the words picked in a script

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Note field, with Save | someone preparing a part or a class | jot down a thought about how to say that word | most visits | |

## Sound board

Files: apple/Shared/SoundStudioViews.swift, apple/Shared/StudioViews.swift, android/app/src/main/java/com/example/appname/ui/screens/SoundBoard.kt, js/sound-studio.js, css/styles.css
Views: SoundBoardPanel, SoundScreen, SoundStudio
From: Record > an item > Sound
For: give each sound cue in the script a sound

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Record, with the cue before and the cue after | the person making the sounds | make the noise for this moment themselves | most visits | |
| Search sounds, and the sounds under it | the same person, with nothing at hand to make the sound | get a knock on a door that somebody else made | many visits | |
| Leave Silent | the same person | have nothing at all at this moment | some visits | |
| Listen From Here | the same person, after adding a sound | check how it fits with the voices | some visits | |
| Mine, with Record a Sound and Bring a File | someone who makes or has their own sounds | use a noise they already have on this computer | some visits | |
| Hide Sound Names | someone who wants to choose by ear | choose by ear, not by what it is called | rarely | |
| Download, beside each kind of sound | someone who will be somewhere with no connection | keep those sounds on this computer | rarely | |

## Sound

Files: android/app/src/main/java/com/example/appname/ui/screens/SoundScreen.kt
From: Record > an item > Sound
For: put noises and music into the scene at the lines that call for them

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Each line that calls for a noise, with what is on it | the person making the sounds | see which moments still need something | most visits | |
| The board for the chosen line | the same person | pick or make the noise for that moment | most visits | |

## Mic check and read along panels

Files: android/app/src/shots/java/com/example/appname/shots/Gallery.kt
From: Record > an item > Record
For: see that the microphone hears them, or follow the words as they are read

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Level meter, and the way on | someone about to record | know their voice is coming through | most visits | |
| The words being read aloud | someone listening along | keep their place | many visits | |

## Cast by ear

Files: apple/Shared/EarScreen.swift, apple/Core/Catalog/ItemLead.swift
Views: EarScreen, EarPage
From: Search > an item > Cast by Ear
For: remake a broadcast that has no script, voicing the parts heard in it

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Each line, with who says it | someone who wants to perform the broadcast | check the words and who speaks them | most visits | |
| Hearing a line | the same person | listen to how it was said | many visits | |

## Finished drama and play page

Files: apple/Shared/FinishedViews.swift, apple/Shared/PlaysScreens.swift
Views: DramaScreen, ProductionScreen
From: Record > an item
For: hear a finished recording, or decide what to do with a play

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Playing the finished recording | someone who made it or was sent it | hear how it turned out | most visits | |
| Reading and recording the play | someone choosing a play | perform it themselves | many visits | |

## Sound studio page

Files: js/sound-studio.js
Views: dialog attach in sound-studio.js
From: Record > an item > Sound
For: give the scene its noises and music

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The script with a mark at each noise | the person making the sounds | see which moments still need something | most visits | |

## Sound board sheet

Files: js/sound-studio.js
From: Record > an item > Sound
For: fill one moment with a noise

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Making or finding a noise for the chosen line | the person making the sounds | have something play at that moment | most visits | |

## Class review and publishing

Files: apple/Shared/ClassReviewViews.swift, apple/Shared/ClassPrivacyViews.swift
From: Record > an item
For: a teacher answers each student's take, and publishes finished work of a class that is 13 and over

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| A take waiting, with its seat, part, play, and line, then Play, Approve, and Again | the teacher | hear what a student did and answer it | most visits | |
| Note chips and the note field | the teacher asking for another take | tell the student what to change | many visits | |
| Approved by and Record | the teacher or school | show that the school said yes | rarely | |
| Credit name, the two confirmations, I agree, and Publish Under My Name | the teacher of a 13-and-over class | let anyone hear the finished work | rarely | |

## PIN step

Files: apple/Shared/SeatPinStep.swift
From: Record > Join With a Code > Join
For: prove a seat card is yours before any class name or list is shown

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| PIN field, with Join, and the line under it when it did not work | a student holding a seat card | take their place in the class | most visits | |

## Support page

Files: support/index.html
From: Support
For: find an answer about the app, or how to reach a person

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The support@eardrama.org address | someone with something broken | get help from a person | most visits | |
| The answers, plain text to read with nothing to tap, under a heading for where it works, listening, recording, and your account | someone with a question others have had | find out whether it runs on their TV | many visits | |
| The links to Security, Take-down requests, and For schools | someone with one of those three needs | have a recording they own come off the site | rarely | |
| The links to eardrama.org and Google Play | someone who came here first | start using it on another device | rarely | |

## Home

Files: android/app/src/main/java/com/example/appname/ui/screens/ListenScreen.kt, android/app/src/main/java/com/example/appname/ui/screens/HomeOnAir.kt, android/app/src/main/java/com/example/appname/data/ItemLead.kt, android/app/src/main/java/com/example/appname/ui/Grammar.kt, apple/Shared/ListScreens.swift, apple/Shared/HomeOnAir.swift, apple/Core/Catalog/ItemLead.swift
Views: ListenScreen, ContentView_macOS
From: open
For: put on an old radio show

On a phone held sideways, the show on now, its name, and the button that plays it are all on the first screen.

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| On the air, with the show's name and Listen Live | someone who wants company | hear whatever is playing now | most visits | |
| Start a show | someone choosing for the evening | find a series to follow | most visits | |
| Resume | someone partway through an episode | carry on from where they stopped | many visits | |
| The station dial, and All Stations | someone in a mood for one kind of story | hear a mystery, or a comedy, right now | many visits | |
| Surprise | someone who cannot decide | be handed something | some visits | |

## Listening home

Files: index.html, js/app.js, css/styles.css, tv.css, apple/Shared/HomeOnAir.swift, apple/Shared/PageParts.swift, js/read-ui.js, js/plays-ui.js
Views: view listen, view radio, ListenScreen
From: open
For: put on an old radio show

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| On the air, and Listen live | someone who wants company | hear whatever is playing now | most visits | |
| Start a show | someone choosing for the evening | find a series to follow | most visits | |
| Surprise | someone who cannot decide | be handed something | some visits | |

## Show

Files: index.html, js/app.js, css/styles.css, tv.css, apple/Shared/ListScreens.swift, apple/Shared/ItemHead.swift, apple/Core/Catalog/ItemLead.swift, android/app/src/main/java/com/example/appname/ui/screens/SeriesScreen.kt
Views: view show, SeriesScreen, SeriesScreen_tvOS
From: Search > an item
For: choose an episode of one series

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Play | someone new to it | start hearing it | most visits | |
| The seasons, and the episodes | someone after one night of it | find that broadcast | many visits | |
| Follow | someone who liked it | get back to it later | some visits | |

## Episode

Files: index.html, js/app.js, css/styles.css, tv.css, apple/Core/Catalog/ItemLead.swift, apple/Shared/ItemHead.swift, apple/Shared/ListScreens.swift
Views: view episode, EpisodeScreen, EpisodeScreen_tvOS
From: Search > an item > an item
For: hear one broadcast

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Play | someone who chose it | hear it | most visits | |
| Automatic transcript | someone who missed a line | read what was said | some visits | |
| Cast and credits | someone who knows that voice | find out who it was | some visits | |

## Find a show

Files: index.html, js/app.js, css/styles.css, tv.css, apple/Shared/ListScreens.swift, apple/Shared/FiltersControl.swift, apple/Core/Catalog/GrammarRules.swift, android/app/src/main/java/com/example/appname/ui/screens/BrowseShows.kt, android/app/src/main/java/com/example/appname/ui/screens/SearchScreen.kt
Views: view search, SearchScreen, SearchScreen_tvOS
From: Search
For: find a show, a person, or words they remember

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The field | someone with a name in mind | find it | most visits | |
| Most downloaded first | someone with nothing in mind | pick something good without knowing a title | many visits | |
| Genre, Decade, Network, Sort | someone after a kind of show | see only those | some visits | |
| Shows, Voices, and Ear dramas | someone who knows the actor, or wants one made by a listener | look among those instead | some visits | |
| By decade and genre | someone curious about radio's history | hear what was on when their parents were young | rarely | |
| Single recordings | someone who has heard the famous ones | turn up something nobody talks about | rarely | |

## Person

Files: index.html, js/app.js, css/styles.css, tv.css, apple/Shared/ListScreens.swift, apple/Shared/ItemHead.swift, apple/Core/Catalog/ItemLead.swift, android/app/src/main/java/com/example/appname/ui/screens/PersonScreen.kt
Views: view person, PersonScreen, PersonScreen_tvOS
From: Search > an item > an item
For: hear more from someone whose voice they know

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Their shows, and the episodes | someone who knew the voice | hear them in something else | most visits | |
| The name, the years, and the counts | someone who met the name in a cast | know who this was | many visits | |
| Order | someone hearing them from the start | see the oldest first | rarely | |

## Stations

Files: apple/Shared/RadioScreen.swift, android/app/src/main/java/com/example/appname/ui/screens/RadioScreen.kt
Views: RadioScreen, RadioScreen_tvOS
From: Home > All stations
For: choose something already playing

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| A station's play button | someone who wants a kind of show now | hear it without choosing an episode | most visits | |
| What each station is playing | someone who wants to be sure | know what they would join | many visits | |
| Tonight's evening | someone settling in until bedtime | have the radio on as a family once did | some visits | |

## Library

Files: index.html, js/app.js, css/styles.css, apple/Shared/ListScreens.swift, apple/Shared/LibraryPlaces.swift, android/app/src/main/java/com/example/appname/ui/screens/LibraryScreen.kt, android/app/src/main/java/com/example/appname/ui/screens/LibrarySides.kt
Views: LibraryScreen, LibraryScreen_tvOS, view library
From: Library
For: get back to what they started, saved, or made

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Continue, Up next, Following, and Downloads | someone who listens most evenings | pick up where they stopped | most visits | |
| History | someone who liked something last week | find out what it was called | some visits | |
| Making | someone partway through a part | go back to their recording | some visits | |
| Account, voices, and radio choices | someone setting up a new device | sign in, or change how it sounds | rarely | |

## Surprise

Files: index.html, js/app.js, css/styles.css, tv.css, apple/Shared/SurpriseScreen.swift, apple/Shared/PageParts.swift
Views: view surprise, SurpriseScreen, SurpriseScreen_tvOS
From: Surprise
For: be handed something to hear or perform

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The picks | someone who cannot decide | get one thing of each kind | most visits | |
| Shuffle | someone the picks said nothing to | get others | many visits | |

## Class signed out

Files: js/class-ui.js, js/app.js, css/styles.css, tv.css, js/plays-ui.js, js/read-ui.js
Views: view class
From: open
For: get to a class they run

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Sign in | a teacher on a new computer | get back to their class | most visits | |

## Back from Apple

Files: auth/apple/index.html, css/styles.css
Views: page auth/apple
From: open
For: return to the Android app after signing in

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Open Ear Drama | someone the browser kept | get back to where they were | rarely | |

## Cast receiver

Files: cast/index.html
Views: page cast
From: open
For: play a show on the television or speaker a phone sent it to

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The show | someone who sent it from their phone | hear it in the room | most visits | |
| The credit | someone waiting for it to start | know it was received | most visits | |

## Now playing

Files: apple/iOS/PlayerViews_iOS.swift, apple/iOS/RadioMode_iOS.swift
Views: PlayerSheet_iOS
From: Search > an item > Play
For: listen, and move around in what is playing

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Play and pause, with back and ahead | someone listening while doing something else | stop for a moment, or hear a line again | most visits | |
| The timeline | someone who drifted off | go back to where they lost the thread | many visits | |
| Up next | someone with an evening ahead | see what follows, and change the order | some visits | |
| Speed, sleep timer, and AirPlay | someone going to bed, or with a speaker | change how it plays | rarely | |

## Finished drama

Files: apple/Shared/FinishedViews.swift, apple/Core/Catalog/ItemLead.swift, apple/Shared/ItemHead.swift, apple/Shared/PageParts.swift, js/plays-ui.js, js/read-ui.js, js/app.js
Views: FinishedDramaScreen, view drama
From: Record > an item
For: hear a drama people made, and see who is in it

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Listen | a friend of the cast | hear what they made | most visits | |
| The parts, with the people who read them | someone in it, or a parent | see who played whom | many visits | |
| Share | someone proud of it | send it to family | some visits | |

## Invitation

Files: apple/Shared/InviteScreen.swift, apple/Shared/PageParts.swift, android/app/src/main/java/com/example/appname/ui/screens/OpenPlaysScreens.kt
Views: InviteScreen, InvitationScreen
From: open
For: join a drama a friend started

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Take Part, on each part still open | someone a friend asked | agree to play somebody | most visits | |
| Listen Through | someone deciding | hear how it sounds so far | some visits | |
| Not Now | someone who cannot | leave without joining | rarely | |

## Reading on a screen

Files: apple/Core/Plays/ReadScreenView.swift, apple/Core/Plays/PlayPage.swift, apple/Core/Plays/ShareCard.swift, apple/Core/Plays/ScriptPagination.swift, js/read-ui.js
Views: ReadScreenHost, ReadScreenView, ReadScreenWindow_macOS, ReadPairHost
From: Record > an item > Show on This Screen
For: put the script where a whole room can read it

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The lines, with whose turn it is | a room reading aloud together | follow along and come in on time | most visits | |
| The code to join | someone who came in late | get a part on their own phone | some visits | |
| Leave | whoever set it up | put the screen back when they are done | rarely | |

## Class code

Files: apple/Shared/ReadViews.swift, apple/Core/Plays/ShareCard.swift
Views: ClassCodeSheet
From: Record > an item > Show Code
For: let a class in without typing a link

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The code, large enough for a room | a teacher at the front | have everyone get in at once | most visits | |
| Share Link | a teacher with someone at home | reach a student who is not in the room | some visits | |
| Done | the same teacher | go on with the lesson | some visits | |

## Age question

Files: apple/Shared/ClassPrivacyViews.swift
Views: AgeQuestionSheet
From: Record > Make a Class
For: say how old they are before a voice is shared

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Year | anyone about to share their voice | answer and get on with it | most visits | |
| Continue | the same person | go on to what they were doing | most visits | |
| Cancel | someone who would rather not say | go back without answering | rarely | |

## Cast

Files: apple/Shared/PlaysScreens.swift, apple/Core/Plays/PlayPage.swift
Views: CastSheet, PartScreen
From: Record > an item
For: find a voice for every part

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Take Part, on each part | someone with a play and some friends | pick who they will be | most visits | |
| Invite | someone short of voices | bring in a person who is not here | many visits | |
| Listen Through | someone partway | hear what is done so far | some visits | |
| Read Along | someone learning the play | read it through first | some visits | |
| Sound | someone finishing | add doors, storms, and music | rarely | |

## Scenes for a few voices

Files: apple/Shared/PlayFind.swift, apple/Shared/PlaysScreens.swift
Views: PlayScenesScreen, PlayScriptScreen
From: Record > Scenes for two voices > All
For: find a scene that fits the people in the room

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The scenes, with their parts and minutes | two people with ten minutes | choose something short they can both be in | most visits | |

## Parts of a script

Files: apple/Shared/OwnPartsScreen.swift, js/plays-core.js, js/plays-ui.js
Views: OwnPartsPage, view own
From: Record > Add a Script
For: make sure each line of their own script has the right speaker

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The script, with each line to touch | someone who brought in their own play | fix a line given to the wrong person | most visits | |
| Parts | the same | join two spellings of one name | many visits | |
| Next, beside the count of lines with no part | someone with a long play | get to the ones that still need them | many visits | |
| Done | the same | go on and record it | some visits | |

## Your parts

Files: apple/Shared/RelayViews.swift
Views: PartsScreen
From: Library > Your Parts
For: read the lines a class gave them

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Each part, with the lines left | a student partway | carry on with their lines | most visits | |
| Class code and Next | a student with a code on the board | get to their own name | some visits | |
| Their name | the same student | say which seat is theirs | some visits | |

## Reading room

Files: apple/Shared/ReadRoomReader.swift, apple/Shared/ReadViews.swift, apple/Shared/ScriptReader.swift, js/read-ui.js
Views: ReadRoomScreen
From: Record > Join With a Code > Join
For: read a play aloud with people, each on their own phone

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Your name, and Join | someone who was given a code | get in with the others | most visits | |
| Your Parts | someone who has joined | see which lines are theirs | many visits | |

## Filters

Files: apple/Shared/FiltersControl.swift
Views: FiltersControl, PanelPresentation
From: Search > Filters
For: narrow a long list of shows or plays by what they are

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The choices, each with its count | someone with a kind of show in mind | cut the list down before reading it | some visits | |
| Done | the same person | go back to the shorter list | some visits | |

## Sharing an ear drama

Files: apple/Shared/SharedPlaysViews.swift
Views: InviteSignInSheet, PeopleSheet, ConsentSheet
From: Record > An ear drama > Invite
For: get other people into a drama, and publish it when everyone agrees

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Sign in with Apple or Google | someone inviting for the first time | send the invitation | once | |
| The people and their parts | whoever started the drama | see who has joined and who has recorded | some visits | |
| I agree to publish, and Not Now | everyone who recorded | say yes or no for their own voice | once a drama | |

## Better voices

Files: apple/Shared/VoicesStep.swift
Views: VoicesStepSheet
From: Record > An ear drama, the first time a device voice reads
For: have the parts nobody has cast read by a better voice

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Download Voices, with its size | someone hearing the device's plain voice | get the better ones once | once | |
| Not Now | someone short of space or time | go on with what is here | once | |

## A play's page

Files: android/app/src/main/java/com/example/appname/ui/screens/PlaysScreens.kt, android/app/src/main/java/com/example/appname/ui/screens/ReadScreens.kt
Views: ScriptScreen
From: Record > an item
For: decide to record this play, read it with others, read it alone, or print it

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Record this | someone who wants to perform the play | make their own recording of it | most visits | |
| Read | someone choosing | look through the words first | many visits | |
| Read together | a group | perform it out loud with friends, each on their own phone | some visits | |
| Print | a teacher or director | hand people paper copies | rarely | |

## Here sheet

Files: android/app/src/main/java/com/example/appname/ui/screens/JoinScreens.kt, android/app/src/main/java/com/example/appname/ui/ShareCard.kt
Views: HereSheet
From: Read together > an item
For: get another person into this reading

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| QR code, address, and code | the person who started the reading | let a friend beside them in | most visits | |
| Share link | the same person | send it to someone who is elsewhere | some visits | |
| Each person, with Remove | the leader | put out someone who should not be there | rarely | |

## Takes

Files: android/app/src/main/java/com/example/appname/ui/screens/ReaderRoom.kt, apple/Shared/ReadRoomReader.swift, js/read-ui.js
Views: TakesSheet, ReadTakesSheet
From: Read together > Record > Takes
For: see which lines have been recorded and hear them

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Each line, with its part, its words, and where it stands | the person collecting the recording | see what is still missing | most visits | |
| Play, Approve, and Again | the same person or a teacher | hear a line and ask for another try | many visits | |

## Shared reading screen

Files: android/app/src/main/java/com/example/appname/ui/screens/ReadScreens.kt, apple/Core/Plays/ReadScreenView.swift, js/read-ui.js, android/app/src/main/java/com/example/appname/ui/PrintedText.kt, android/app/src/main/java/com/example/appname/plays/ScriptReading.kt, apple/Core/Plays/ShareCard.swift, apple/Core/Plays/ScriptReading.swift
Views: ReadScreenScreen, ReadScreenView, ReadScreenHost, ReadScreenWindow_macOS
From: Read together > More > Open the screen
For: a room reads along from one large screen

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The line being read, with the one before and after | everyone in the room | follow where the reading is | most visits | |
| QR code, address, code, and who is here | someone who just walked in | join the reading | some visits | |

## Show a reading

Files: android/app/src/main/java/com/example/appname/ui/screens/ReadScreens.kt, apple/Core/Plays/ReadScreenView.swift, js/read-ui.js
Views: ReadPairScreen, ReadPairView, ReadPairHost
From: Record > Show a reading
For: put a reading that someone else leads onto this screen

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The code and what to do with it | the leader in the room | connect the screen to their reading | most visits | |
| Leave | anyone | get out | rarely | |

## Class page

Files: android/app/src/main/java/com/example/appname/ui/screens/ReadScreens.kt, android/app/src/main/java/com/example/appname/ui/screens/PrivacyUi.kt, android/app/src/main/java/com/example/appname/ui/Components.kt
Views: ClassPageScreen
From: Record > Classes > a class
For: a teacher runs a class and sees how each student is doing

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The code, Show code, and Share link | the teacher | get students in | most visits | |
| Each ear drama, with Start reading, Casting, and each student's progress | the teacher | start today's reading and check the work | most visits | |
| Seats, names, dates, and Delete class | the teacher | keep the class list right | rarely | |

## Casting board

Files: android/app/src/main/java/com/example/appname/ui/screens/ReadScreens.kt
Views: CastingBoardScreen
From: a class > Casting
For: a teacher gives each student a part

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Each part, with who has it | the teacher | choose who reads what | most visits | |
| Fill evenly, Clear, and Save | the teacher | share the lines fairly and keep it | most visits | |
| Each student's line count | the teacher | check nobody has too little | some visits | |

## A link for another device

Files: android/app/src/main/java/com/example/appname/ui/screens/JoinScreens.kt
Views: PhoneOnlyScreen
From: open
For: say where this link does work

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Back | the same person | return to the app | most visits | |
| The sentence and the address | someone on a TV | open it on something else | rarely | |
