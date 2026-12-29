function reel(pose, second, third) {
    const rest = pose.split('\n').slice(1, -1);
    const withRows = (rows) => rest.map((row, i) => rows[i] ?? row);
    return [rest, withRows(second), withRows(third)];
}
const art = String.raw;
export const EGG_PETS = {
    // Swimming, tail up; the ripples travel.
    duck: reel(art `

      ,--.
 |\   | E)=>
  \'--'  |
   \  )) /
 -~-~-~-~-~-
`, { 5: art ` ~-~-~-~-~-~` }, { 0: art `          "`, 2: art ` |\   | E)->`, 4: art `   \ ))  /` }),
    // All neck, looking back over its shoulder.
    goose: reel(art `

   ,-.
 <=(E|
    ||_____,
    |  ))) /
    '-L--L'
`, { 5: art `    '--LL-'` }, { 0: art ` !`, 2: art ` <~(E|`, 4: art `    | ))) _\ ` }),
    // Melting from the top down.
    blob: reel(art `

     /\
    /  \
   / E E\
 _(   o  )_
(_,-._,--._)
`, { 4: art ` _(  o   )_`, 5: art `(_.--,_.-,_)` }, { 0: art `      ,`, 1: art `     ,.`, 3: art `   / - -\ ` }),
    // Sitting up straight, tail beside it.
    cat: reel(art `

   A__A
  (E v E)
   >   <  _
  /  "  \  )
 (_u___u_)/
`, { 3: art `   >   <   _`, 4: art `  /  "  \ (` }, { 2: art `  (- v -)`, 5: art ` (_u___u_)~` }),
    // Side view: horns, one wing up, warm breath.
    dragon: reel(art `

   ,,
  /E '.   /|
 <__,  \_/ |
    |  <<  /
    /_/-\_\~
`, { 2: art `  /E '.  /|`, 3: art ` <__,  \/  |`, 4: art `    |  <<  )` }, { 0: art `o .`, 3: art ` <_v,  \_/ |`, 5: art `    /_/-\_\-` }),
    // A big soft head over arms that never stop curling.
    octopus: reel(art `

    ____
  .'    '.
 |  E  E  |
  \_ oo _/
 (_/)  (\_)
`, { 5: art ` \_()  ()_/` }, { 0: art `         o`, 4: art `  \_ -- _/`, 5: art `  (_)/\(_)` }),
    // On its branch, wide awake.
    owl: reel(art `

 ,\_____/,
 |[E] [E]|
 |: 'v' :|
  \ ::: /
====w=w=====
`, { 3: art ` |. 'v' .|`, 4: art `  \ .:. /` }, { 2: art ` |[-] [-]|`, 4: art `  \ ''' /` }),
    // Black coat, white front, flippers out for balance.
    penguin: reel(art `

    ,##.
   #E  E#
  /# <> #\
 / #    # \
   'w''w'
`, { 3: art ` \_# <> #_/`, 4: art `   #    #` }, { 2: art `   #E  -#`, 5: art `   'w''W'` }),
    // Neck up to see what is going on.
    turtle: reel(art `

  ,--.
  |E  ) ___
  '-. \/#_#\
    |_|_#_#|
     LL  LL
`, { 5: art `    LL  LL` }, { 1: art ` ,--.`, 2: art ` |E   ) ___`, 3: art ` '--. \/#_#\ ` }),
    // Eyes on stalks, house on its back.
    snail: reel(art `

  E  E
   \/  .--.
  (  )/ ,. \
   \ \ '-'/
 \________/~
`, { 2: art `   ||  .--.`, 5: art `\_________/~` }, { 1: art `  E  -`, 5: art ` \________/-` }),
    // Someone under a sheet, arms up.
    ghost: reel(art `

   .-""-.
 _/ E  E \_
(_   ()   _)
  )      (
  '~.__.~'
`, { 4: art `  }      {`, 5: art `  ~.'~~'.~` }, { 2: art `\_/ E  E \_/`, 3: art `  \  <>  /` }),
    // Feathery gills and a permanent smile.
    axolotl: reel(art `

    ____
\\,'    ',//
--| E  E |--
//\ '--' /\\
   /|__|\
`, { 2: art `>>,'    ',<<`, 4: art `>>\ '--' /<<` }, { 0: art `  o`, 3: art `==| E  E |==`, 4: art `//\ \__/ /\\ ` }),
    // Calm enough to carry a fruit on its head.
    capybara: reel(art `
   (')
 ,n---n.
 |  E   '--.
 (..       \
  '-.      |
    u_u--u_u
`, { 3: art ` (.,       \ ` }, { 0: art `    (')`, 1: art ` ,n---u.`, 2: art ` |  -   '--.` }),
    // Potted, one arm higher than the other, in flower.
    cactus: reel(art `
     *
    ,--.
 _  |EE| ,.
 \'-|::|-'/
   _|::|_
   \____/
`, { 0: art `      *`, 4: art `   _|.:|_` }, { 0: art `     +`, 2: art ` _  |--| ,.`, 4: art `   _|:.|_` }),
    // Aerial, charge gauge and wheels.
    robot: reel(art `
     !
  +======+
  |[E][E]|
  +==__==+
 o-|=== |-o
  (+)--(+)
`, { 0: art `     *`, 4: art ` o-|==  |-o`, 5: art `  (x)--(x)` }, { 4: art ` o-|====|-o` }),
    // One ear up, one ear down, cotton tail.
    rabbit: reel(art `

   /|  __
   ||_/ _\
  (E ,, E)
   '=YY='
  (_)..(_)o
`, { 1: art `   /|  _.`, 2: art `   ||_/ |\ ` }, { 4: art `   '=vv='`, 5: art `  (_)..(_)*` }),
    // Tall spotted cap, shy face on the stem.
    mushroom: reel(art `

    .''.
  .' o  '.
 /  o   O \
 '-.,__,.-'
   )E  E(
`, { 2: art `  .'  o '.`, 3: art ` / O   o  \ ` }, { 0: art `  . ' .  '`, 5: art `   )-  -(` }),
    // Wider than it is tall, and pleased about it.
    chonk: reel(art `

  /\,__,/\
 /  E  E  \
(  = ww =  )
(  (    )  )
 '-uu--uu-'
`, { 4: art `( (      ) )` }, { 3: art `(  = vv =  )`, 5: art ` '-nn--nn-'` }),
};
