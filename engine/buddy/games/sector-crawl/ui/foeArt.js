/** Battle portraits. They look down and to the left, at the pet. Two frames each: standing, and breathing or blinking. */
const art = (text) => text.split('\n').slice(1, -1);
export const FOE_ART = {
    glitchbug: { color: 'yellow', frames: [art(String.raw `
    \   /
   __\_/__
  / o   o \
 <|   ~   |>
 <|  www  |>
   \_____/
   /  |  \
`), art(String.raw `
     \ /
   __\_/__
  / o   o \
 <|   ~   |>
<<|  vvv  |>>
   \_____/
   \  |  /
`)] },
    packet: { color: 'yellow', frames: [art(String.raw `
  ___________
 |\   _ _   /|
 | \ (o o) / |
=|  \_____/  |
=| TO: ????? |
 |___________|
    '     '
`), art(String.raw `
  ___________
 |\   _ _   /|
 | \ (- -) / |
 |  \_____/  |=
 | TO: ????? |=
 |___________|
     '   '
`)] },
    mimic: { color: 'red', frames: [art(String.raw `
   ___________
  /    ___    \
 /____/ $ \____\
 \/\/\/\/\/\/\/
   (O)    (O)
 /\/\/\/\/\/\/\
 |   0 bytes   |
 |_____________|
`), art(String.raw `
   ___________
  /    ___    \
 /____/ $ \____\
 \/\/\/\/\/\/\/
 /\(O)/\/\(O)/\
 |   0 bytes   |
 |             |
 |_____________|
`)] },
    elite: { color: 'red', frames: [art(String.raw `
  ~  \   /  ~
   ___\_/___
  / @     @ \
 {|    ~    |}
={|  WWWWW  |}=
 {|  MMMMM  |}
   \_______/
   //  |  \\
`), art(String.raw `
 ~    \ /    ~
   ___\_/___
  / O     O \
={|    ~    |}=
 {|  VVVVV  |}
={|  ^^^^^  |}=
   \_______/
   \\  |  //
`)] },
    hound: { color: 'red', frames: [art(String.raw `
   /\___
  /  @  \_________________
 /_  ___               __ \__/
 VVV/   \  [####..  ]    \
 ^^^\___/   ____________  |
     |  |  |            | | |
     |  |  |            | | |
     |__|__|            |_|_|
`), art(String.raw `
   /\___                    /
  /  @  \__________________/
 /_  ___               __ \
 VVV/   \  [######. ]    \
    \___/   ____________  |
 ^^^ |  |  |            | | |
     |  |  |            | | |
     |__|__|            |_|_|
`)] },
    worm: { color: 'yellow', frames: [art(String.raw `
   ____
  / oo \
 ( >--< )__
  \____/   \__
     \   ()   \__
      \__   ()   \
         \________)
`), art(String.raw `
   ____
  / oo \
 ( <--> )___
  \____/    \_
     \   ()   \___
      \___  ()    \
          \_______)
`)] },
    cursor: { color: 'yellow', frames: [art(String.raw `
  |\
  | \
  |  \
  | o \
  | __ \
  |/ \ \\
      \_\
`), art(String.raw `
 .|\
  | \  '
  |  \
  | - \
  | __ \
  |/ \ \\
      \_\
`)] },
    leech: { color: 'magenta', frames: [art(String.raw `
    ______
  /  .  .  \
 |  ( NULL ) |
 |   ~~~~~~  |
  \ (vvvvvv)/
   \  |  | /
    ~~ ~~ ~~
`), art(String.raw `
    ______
  /  -  -  \
 |  ( NULL ) |
 |    ~~~~   |
  \  (vvvv) /
   \  |  | /
   ~~ ~~ ~~
`)] },
    turret: { color: 'red', frames: [art(String.raw `
      _______
 ____/   o   \
|____    |    |
     \_______/
       |   |
     __|___|__
    /_________\
`), art(String.raw `
      _______
 ____/   -   \
|____    |    |
     \_______/
       |   |
     __|___|__
    /_________\
`)] },
    sentinel: { color: 'red', frames: [art(String.raw `
          _____________
  ____   /  _________  \
 |    | |  |  0 x F  |  |
 | /\ | |  |___(@)___|  |
 | \/ |=|_______________|
 | /\ |   |  [|||||]  |=[]
 | \/ |   |___________|
  \__/     |  |   |  |
           |__|   |__|
`), art(String.raw `
          _____________
  ____   /  _________  \
 |    | |  |  0 x F  |  |
 | <> | |  |___(o)___|  |
 | || |=|_______________|
 | <> |   |  [|:|:|]  |=[]
 | || |   |___________|
  \__/     |  |   |  |
           |__|   |__|
`)] },
    stalker: { color: 'magenta', frames: [art(String.raw `
     .-""-.
    / _  _ \
    | O  O |
   /|  /\  |\
  / |      | \
 V   \ :: /   V
      '..'
     .    .
`), art(String.raw `
     .-""-.
    / _  _ \
    | o  o |
  _/|  /\  |\_
 /  |      |  \
 V   : :: :   V
      '  '
   .   .
`)] },
    wraith: { color: 'magenta', frames: [art(String.raw `
     _______
    / 0 1 0 \
   |  O   O  |
   |    ^    |
  /| 1 0 1 0 |\
 / | 0 1 0 1 | \
    \/\/\/\/\/
`), art(String.raw `
     _______
    / 1 0 1 \
   |  o   o  |
   |    ^    |
  /| 0 1 0 1 |\
 / | 1 0 1 0 | \
    /\/\/\/\/\
`)] },
    // A Mirror Echo is drawn as the pet itself, the wrong way round.
    echo: { color: 'magenta', frames: [[], []] },
    unallocated: { color: 'magenta', frames: [art(String.raw `
      .  . - ~ ~ - .  .
   .                    '
  .    ( O )    ( O )     .
 :          . .            :
 :     \/\/\/\/\/\/\       :
  .                       .
   '   . ?  ? . ?  .     '
      ~  . _  _  .  ~
   |   |    |     |    |
`), art(String.raw `
     .  . - ~ ~ - .   .
   '                    .
  :    ( o )    ( o )     :
 .          . .            .
 :      /\/\/\/\/\/        :
  :                       :
   .   ?  . ?  . ? .     .
      ~  . _  _  .  ~
    |    |   |    |   |
`)] },
};
