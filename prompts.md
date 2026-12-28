# Prompts

Every prompt entered in this project, oldest first, for documentation and for
looking up how something was done before. New ones go at the end, under their day.
(Bare commands such as `/model` or `/clear` are left out; `[Image #n]` stands for a
pasted image.)

## 2026-12-21

- 16:56 do #15...#17
- 18:21 UIP-02 do Option A and Option C. do UIP-01. the bag button is the only one left of the red pill(with some
  distance between them, the red pill sits on the top right corner of all other buttons in the bottom right corner, why
  is the dailyrewards button sitting a bit higher than the other buttons in the row?[Image #2]), make this look
  uniformly[Image #1]. UIP-03 is working as desired, note that and dont change anything. do UIP-04,
  UIP-05, UIP-06, UIP-07, UIP-08, UIP-09, UIP-10
  , UIP-11,
- 18:52 keep painting whats left on ui-todo.md
- 19:07 yes do UIA-04...18, then do #18 afterwards and #hot-1. then when all done do #vid-3 and #Screen-1
- 19:38 move src/assets/promotion from /promotion
- 19:49 /btw whats the estimated time left
- 20:43 the treasure chest stays visible from the beginning, the duel pass appear after round 3 won.
- 21:34 commit it in those groups
- 21:39 the the favicon update too.
- 21:45 remove 1 bumper on stage 4. boss on stage 5 is way too hard to beat without special abilities, make his at least
  slide 50% stronger when getting hit hard, otherwise he can easily stay away from borders if he is at turn every other
  turn.
- 21:45 the Poki recordings dont show anything apply the Poki-recordings skill
- 22:54 commit it in those two groups, then redo the border-image plates
- 22:54 deploy to poki quick when the poki recordings where fixed.
- 23:23 commit the plate fix
- 23:27 commit the version bump too, then merge to main
- 23:34 do #playtest-recordings-readout

## 2026-12-22

- 00:03 do #rec-1 to #rec-6, make level 1 an easy win with the enemy shooting down his own pucks on purpose from
  recoils. it should be very hard to loose for first-time players. remove the map button from the result screen for the
  first 3 rounds.
- 01:24 commit it, then deploy to poki quick
- 01:25 use the currently compressed images
- 01:44 commit the version bump and merge to main
- 02:33 do #rec-7
- 12:36 do #rec-8 to #rec-10
- 13:09 do #Event-Analysis, the main goal is to make the players enjoy the first 5 levels, currently the game seem to be
  too hard for most players and too few get far enough to see all the variety in gameplay and all the cool egg skins.
  Also why are egg skins on a different tab, they should reskin the player pucks(make the colored player pucks a lot
  cheaper and gift the first santas elf skin with the first win insted of the smaragd puck skin, add a button there also
  to explore all puck skins, so the player can see the variety depth).
- 13:56 commit it in groups
- 14:30 deploy to poki quick
- 14:38 do "An early attention hook idea
  Something happening in the first 10 seconds besides the lesson: the egg reacting to the player's first pull, a toy
  flying across the table, a first knock-off that lands with a bigger moment. 13 % are gone by 15 s and 28 % by 45 s."
  aside from that hook offer the player a button for an "Air Strike AirshipIcon" (painted airship and strike bomb for
  release with art-desk), on stage 1 and buyable from the special weapons tab where the bomb etc is bought. The
  Airstrike is off-turn and can drop a small bomb onto the enemies pucks while it flies automatically, the player can
  choose when to release the bomb by clicking/tapping on the screen (show keyboard shortcut and mouse button and tap
  hint during the airstrike), generally the blast radius is only big enough to kill one enemy puck that way, but if
  luckily hit between multiple pucks this airstrike can erase 2-4 units at once(blast radius is moderate and applies
  only a small push away from impact point), if the player does not click the airplane automatically drops its bomber
  bomb on the last enemy target it flies over for a precise 1 puck kill( cant kill bosses that way).
- 14:39 put an skinned player puck in the cockpit of the airstrike plane
- 15:08 commit it in groups, then deploy to poki quick
- 15:10 the airship is not painted, paint everything related to the airship[Image #3], the airship disappears in a
  overflow edge, not on the viewport edge.(I mean the automatic airship at the beginning of stage 1 and the triggered
  one too)
- 15:13 do "Split the "blast" event analytics
  Send a spent own bomb as its own label (lost_by / S02 / spent), so blast losses are readable next time."
- 15:15 make the airship ~35% smaller, so the bomb drop looks better, also change the flight path slightly based on how
  units are places on the board currently.
- 15:19 the player has no way to surrender or restart the game add a white flag icon (painted with art-desk) left of the
  treasure chest icon during stage play offering to replay or surrender the current stage or change stages. Show the
  skins shop icon during play.
- 15:27 allow claiming low cost skins on the battlepass, one of the rare skins is available on the last battleplass
  claim (level 50, skins already bought or received elsewhere are replaced on opening the battlepass), add a roulette
  wheel (painted in Egg Snap art style) like in Chaos Arena and implement the same mechanics like a respin for a
  rewarded ad(only ad-Provider builds, none on localhost) and the rewards on the roulette wheel are coin multipliers 1x,
  1.5x, 2x, 3x(~12%) and 5x(~15% chance to hit, one leave showing 5x) and 1 normal skin (5% chance) and 1 rare skin (
  2.5% chance to hit). its important that claimed skins are replaced on other positions like battlepass and
  dailyRewards. dailyrewards offers a normal skin on day 3 and a rare skin on day 5 and 7(already aquired skins updated
  on opening the dailyRewards modal).
- 15:28 the label on that buttons is not vertically centered correctly, check other buttons too[Image #4].
- 15:29 roulette wheel only appears after beating a boss and once after first stage 1 beating
- 15:41 the special units dont get the egg skins applied correctly[Image #5] (the special ability icon should be placed
  like for enemy eggs). why is the music always so much louder than the voices even at 0.05 value. Why is the web audio
  not scaling correctly, it feels like 0.1 till 1 value is 100% volume of the device and 0.1 till 0 is the actual
  100%-0% volume, why is that so fix the sound and music sliders scale to adjust for that if my thinking is right. there
  is a horizontal scrollbar appearing due to the dynamic spotlight behind the roulette wheel, show the roulette wheel on
  the FReward component instead of a Fmodal [Image #6], the horizontal scrollbar jumps left and right.
- 15:44 show the coinIcon below the e.g. 2x and the 1.5x etc.[Image #7], upon getting coins, use the CoinExplosion
  effect flying over to the CoinBadge, always when the player gets coins, also on respin of the roulette wheel.
- 15:49 I have reset the campaign but the roulette wheel on stage 1 win does not play again, even though the campaign is
  reset
- 15:50 skins should stay through a campaign reset
- 15:52 paint 25 more egg skins with art desk for the player, I will decide in a brave browser report which to include,
  remove the neon pulse and ruby fire skins.
- 15:55 the santas elf skin should be gifted to the player after winning stage 1 in a FReward reveal component. if that
  component does not have the reveal functionality take it from Glyphyx game project in __p/glyphyx
- 16:06 add an alternative buy option of special pucks[Image #9], a rewarded ad (ad-provider builts only) button with
  the MovieIcon prepended allows buying those pucks for a rewarded ad played. display the button right of the normal
  coinprice icon. vertically center the label better in the tab design [Image #10]. the rare skins have a buy button
  that is a bit lower than the other rows[Image #11], display the "rare" with an badge in the top right corner of the
  skin image instead to save space, so e.g. here [Image #12] and here [Image #13]. activating a board skin or puck skin
  should directly apply it to the board even during active play[Image #14]. rotate the walls on stage 3 by -10 to
  23degree at random, so the walls are not so boring. open the painted egg skin report when done
- 16:23 add and paint a trump caricatur egg skin and a obby(roblox character) egg skin and a minecrafts creeper egg
  skin.
- 16:30 make the board ~10% smaller on the field(including all units and obstacles and all sorts) so the player has more
  space to drag to full charge. on stage 4 result screen the big yolk boss is introduced, but uses the old image, not
  the egg npc image, same for the stage level selection, check all those result screen preview and render the correct
  images there and all stage select icons, so we have a consistent look in the game. Keep these egg skins: pirate,
  ninja, wizard, knight, viking, diver, chef, panda, bee, penguin, kitten, princess, king, robot, snowman, vampire,
  rockstar, frog, dragon, dino, strawberry, mummy, detective, bunny
- 17:42 the bomb lesson didnt show anything animated, was it not loaded correctly, I tested in the Poki inspector.
- 17:46 on such a small window[Image #15], the FReward result screen cant fit all element, scale the element accordingly
  to fit everything into the virtual height of the viewport(use percent values for elements to achieve that[Image #16]).
  actually none of the lessons play in the Poki inspector
- 17:54 never reset the pull idle indicator on a click or anything, only if the player truely pulled a puck backwards.
- 18:00 merge everything into main and delete this branch when done, then commit and push and deploy-quick to poki
- 18:49 do #playtest-recordings-readout
- 19:16 remove the wheel after winning stage 1, show the gift directly instead of the result screen after stage 1 is won
  and continue after auto-selecting the new skin, though player can click to keep old puck skin. No rematch at all, the
  player only continues forward and can use the Level selector to replay old rounds. #rec-14 its better if the player
  wins stage-1 at all, do #rec-12, #rec-13, #rec-15, #rec-16, #rec-17
- 20:53 do #playtest-recordings-readout for 0.2.3
- 22:33 do #Event-Analysis
- 23:11 lets change the default puck skin to the bunny skin. remove the white puck skin. introduce the bomb unit from
  the stage 1 (only player has one). Do "What to do, in order" from file:///C:/Users/konst/Documents/__
  p/egg-snap/reports/event-analysis-023/index.html. do #rec-23...24. Make stages 6-30 easier, with stronger rubber
  banding the more the player looses in a row. add an animated show-case of upgrading an ordinary puck into a bomb puck
  from stage 2(grant 2 free bombs after stage 1). reward 1 glue puck or a feather puck after stage 2 and stage 3.

## 2026-12-23

- 08:51 do #rec-21
- 10:42 add a ghost player on stage 1 and stage 2 that shows how to play the game(he shoots the players puck by showing
  the pulled up pull indicator in and animated fashion and shoots down 2 enemy pucks, on stage 2 he uses a bomb to
  destroy 3 ghost pucks of the enemy).
- 11:36 the ghost player should also show its animation even if the player is aiming or clicking on the board, clicking
  or tapping the viewport should not reset the animation
- 12:01 remove the small puck image below the player egg skins[Image #17]. then commit and push and deploy quick to poki

## 2026-12-25

- 19:03 install blender mcp here
- 19:07 do #3d
- 23:23 yes, redo the NEW! cards in 3D. I perceive the 3d version as not real 3d, what is the issue, show me another image and open with an image tool.
- 23:23 I perceive the 3d version as not real 3d, what is the issue, show me another image and open with an image tool.
- 23:29 yes, build it a real 3d table with modelled props. also the eggs and pucks are rotated to look at the camera and not like a chess piece with sit on the game board, fix that, that should fix the 3d perspective issue and use the 38deg view from the beggining, add camera rotation by right-clicking and show a simply wordless tuturial helper for the camera rotation around the table in the bottom right corner above the skin button. also do the "NEW!" cards animations in 3d.
- 23:30 merge all static props and table and board into one mesh to reduce draw calls

## 2026-12-26

- 00:01 /btw whats the estimated time left?
- 00:48 the units should rotate a bit on getting hit, so that they not always face the player camera. paint that animation badge[Image #1] with art-desk and use F-Components
- 00:50 the glue effect on the board is not fitting the art style of Egg Snap, check all other effects too[Image #2].
- 00:52 place the special weapon icon better on the egg and puck, so it looks cleaner and more realistic[Image #3]
- 01:14 commit this and push
- 01:17 model a very simplified childrens toy room as the background skydome, so the player can see the surroundings when rotating around the board.
- 01:24 when done, commit, push, deploy quick to poki
- 01:24 afterwards create new covers using the knight skin kicking the stage 1 eggs out of the board(same scene like the current cover images, just the pucks and egg images replaced), save them in src/assets/promotion/hero
- 01:27 install blender mcp here
- 01:50 before the commiting, sculpt a hand using blender mcp replicating this 2d hand[Image #4] and animate the hand
  perfectly for a very realistic snip animation(like a player would snip a puck from behind to shoot at something, the
  middle finger moves during pull back based on pull strength)
- 01:58 /btw whats the estimated time
- 02:32 deploy quick to poki. after that do a performance analysis to compare the previous 2d version with the current
  3d version in terms of fps on 3 tiers of devices(devices with software rasterizer beeing the lowest tier)
- 02:39 the connection between the middle finger and pointing finger of the 3d hand is weird, its has too few space and
  therefore bends unnaturally on a fully drawn back shot,see [Image #5], fix it, make it a realistic hand with correct
  proportion of e.g. a caucausian human hand.
- 02:43 why does it show [Image #6] "no video" in Poki inspector if one of the checkpoints in the list asks to check
  rewarded ads?
- 02:43 /btw how do I trigger a rewarded ad with an click/tap chord
- 02:44 enable rewarded ads for skins from the beginning of the game
- 04:06 fix the WARP fallback, then commit and push. Do #Event-Analysis, why did the playtime deteriorate that heavily, might the first skin changed so much? the player now starts on penguin skin, what would be the best skin to loose the least amount of players. I expected the 3d version to perform better than the 2d version to be honest.
- 04:42 do the "Suggested" fixes from the "What to do" from the analysis report and follow up by commiting, pushing and deploying to poki normally. dont run unit tests and fps tests for now, wait until the machines is not under load anymore, currently too many playtesters and unit tests are run by too many processes.
- 05:23 the qa finished
- 14:55 do #playtest-recordings-readout once the remaining 10 playtests finish [Image #1]
- 16:26 do 2, 3, 4, heavily simplify the 3d scene around the table and the 3d props details on the table(create very low poly versions for medium and weak device tiers, so the player can have a pleasant fps gameplay and enjoy the game actually, the goal is to have the weak device tier like mobiles with software rasteriser or no-gpu laptops and phones to be able to play at 30+ fps on average, preferably 40+), merge all static assets includign the board into 1 big object to reduce draw calls. Sculpt or model new very-low poly models(all props around the table and in the background as super low-priority in terms of triangle size, try to aim for max 1k triangles per prop in the background that is only seen during table turning, maybe excluding props from rendering when not in viewport is an even better option in addition to lowering overall triangle size). Only show the New Card with the new mechanics if VITE_APP_MECHANICS_CARD_SHOWN=true, I disabled it in .env with  VITE_APP_MECHANICS_CARD_SHOWN=false
- 18:21 commit this
- 18:21 and push

## 2026-12-27

- 02:34 do #Event-Analysis, 0.4.2 is by far the best player fit test result, yet still not good enough, I changed the categories to arcade, shooting, skill, mouse, as I think board does bring the wrong players. I dont know what else I could optimize to catch more players attention and get them playing longer, are there any cheaty hooks or advanced game mechanics I could add to make the game more interesting to first-time players? How can I make the game more engaging for everyone? add to the report 10 ULTRA-top world-class suggestions of hooks or small mechanics that have the highest chance of turning this game into a smash success hit, dont mention roguelike elements or deckbuilding. Whats you take on puns and funny moments created in the first 45 seconds or some crazy hilarious Egg reaction, egg dances or any other cultural adaptations to make players entertained?
- 02:37 why is the default starker egg skin of the player still the bunny skin, I told you [Image #2] to change it to the ninja skin.
- 02:38 or do you have a better default egg skin that would draw the most players in, as that is the only goal. write your suggestions to #7 on roadmap.md and why
- 02:55 I mean set the default egg skin of the player to knight as the covers show.
- 02:56 do #10 afterwards
- 03:00 do "2. Let them shoot in stage 2 straight away
  Start with the bomb already loaded and no ghost demonstration; show it only to someone who does nothing for four seconds. Today 47 % need eight seconds or more to their first shot, against 39 % in stage 1, although they already know how to pull.

  3. Make the big egg visible on desktop
  On phones it sits big behind the board. On desktop it is a small figure at the left edge, so nobody sees its face when it matters. Bring the camera in on it for half a second after a big hit.

  4. The Christmas elf is about to expire
  The first-win gift dresses everyone as Santa's Elf by itself, about 25 seconds in. From January that looks forgotten. It also means your starter skin is only on screen in stage 1.", no auto equip of the acquired skin, the player needs to find it himself if he really wants it. The second stage must at the very least start with a more interesting lineup/formation than another row of eggs vs enemys row of eggs, makie more dynamic and cool.
- 03:02 the enemies eggs needs quite a while to settle, player eggs that are not moving can start to be shot ~1.5 seconds before all other eggs have settled and stopped moving, that way the player is spending less time waiting and can plan his shots ahead in time faster.
- 03:06 paint a new skin with art-desk called "Egg Surprise" which mimics the "Kinder Überraschung" choclate with its design, but changes it enough to look different and not hurt trademarks(any hatch from a "Egg Surprise" hatches an "blauer Schlumpf"(new 3d design))
- 03:22 /btw what is the estimated time left?
- 03:23 after your done with everything: do implement "4. Flip the table", "1. Crack the egg, see what hatches", "5. Teeter on the edge" and "6. Block its shot" and "7. Trick shots into the room" and "8. A new rival every stage" and "9. The dare" and "10. Victory dances you collect"(must be performant for all devices) from file:///C:/Users/konst/Documents/__p/egg-snap/reports/event-analysis-042/index.html, also do "The first 45 seconds as a comedy" for however it fits with the previous list of tasks, make it epicly comedic, so the player is graciously entertained and keeps playing as long as possible wanting to know what happens next. do all the cheasy cheaty tricks from "In the first three matches, gently bend a shot toward the best double when the aim is nearly right.
  Make sure the first shot always knocks at least two off.
  The big egg misses narrowly rather than widely, so every win feels close.
  Your last piece gets a slightly heavier grip on the edge.
  After a win, show a glimpse of the next rival's shadow before the stage loads."
- 03:27 /btw what is the estimated time left?
- 03:48 do #13 with an opus xHigh subagent and start him with higher priority than the current task, but finish the current immediate task to not loose information or your task list.
- 04:12 /btw what is the estimated time left?
- 04:59 commit this and push, then build the three helpers. 2. do as recommended. yes commit comedy work
- 05:00 write the comedy implementations to #19 on roadmap.md
- 06:29 commit and push the helpers and the roadmap entry. the crack decals on the big egg look super weird and do not fit[Image #3]. why is the enemy big egg so close the to players side of the board?[Image #4]
- 13:50 commit and push the cracks and egg position fix
- 14:58 the hatched frog is not 3d, fix it for all. [Image #5] why is the black silhouete and the arrow, it looks buggy
- 15:05 [Image #6] all hatched things are 2d instead of 3d, also remove the cracks on the parent egg completely please, adjust the egg design slightly between every round for the enemy so the player always sees something interesting[Image #7]. Also make the drag idle indicator and the indicator 3d fully, so and change the color around the draged unit to indicate drag strength.
- 15:05 what about the cracked open enemy eggs that turn to egg-white and yolk on falling off the board and cracking in half and spilling the insides as gel like fluids, build it please.
- 15:10 the airship looks so low-quality, how is the player egg sitting on zeppelin, that makes no sense at all, make hit sit in a passenger basket hanging below the airship and the bomb(looking bigger) is dropped from the passenger basket[Image #8]. Change the special unit 3d designs, so the fit natually into the 3d scene, for the bomb unit just replace the head of the egg with a bomb with a vfx on the fuse rope. this 2d bubble effect[Image #9] on the 3d npc egg is awefull, make it look realistic, dont do shortcuts bro! The dances must be done on the 3d animated hatched characters from the big stage npc egg.
- 15:13 remove the next enemy silhouette effect, its super aweful, looks too buggy.
- 15:50 the cracked eggs should sink into the ground after 10 seconds and the fluid dispeares to free up resources[Image #10]. make the cracked egg part fall differently on the table each time, so it does not look the same all the time and look like an organic event, not a scripted one.
- 15:53 can you show the 3d version of the egg skin on the gift skin screen too please[Image #11]
- 16:12 commit this and push
- 16:12 what are the helpers you mentioned?
- 16:13 use the placement helpers for each stage please, for all players
- 16:14 play the placement helpers on each visit and each round replay please
- 16:20 the skin on the fortune wheel is replaced right after the wheel settles, this is buggy, even if the skin was not picked(I understand the change if the skin was rewarded and the player respins the wheel, but not if the reward is a coin rewrad)
- 16:20 the top half of the egg now wobbles unanturally and not like a physics object before setteling[Image #12], make it better please, keep the slight randomness of the egg shells positions and rotations.
- 16:20 the hatched things out of the defeated egg should be ~35% smaller and have proper animated walk cycles and rigs for the dance animations, most of them look very low-effort, do a full animation and rigging pass to make the dances look epic and not cheap.
- 16:20 the glasses clip into the hat],, analyse such inconsistencies for
    all egg designs and fix them.
- 16:57 sorry, continue the interrupted task
- 16:59 update those 2d images with the 3d versions of the special units and add the other new special units like the freeze egg[Image #13].
- 17:02 the AI is playing super stupidly around crates and walls, let it play a bit smarter by not fully charging against walls to get bounced off into death.
- 17:05 let the player eggs also crack open and spill, otherwise it feels inconsistent and weird
- 19:17 commit this and push
- 19:20 the players special eggs and the enemies special eggs are looking too similar, especially if the bottom part is similar too, that is too hard to distinguish, we need a better differentiator [Image #14].
- 19:29 let the turning wall turn in real-time and not only during turn switch.
- 19:36 the sweat animation is having the droplet rotated incorreclty, make it realistic[Image #15].
- 21:09 commit this and push
- 21:21 yes, update the poki deploy tool
- 22:01 the enemy should never be missing his shots with any kind of margin of error if the enemy is more than 2 units behind the player.
- 22:02 and the aim error is minimal if enemy is 2 units behind the player. he should neve miss his target if 2+ units behind the player
- 22:11 continue
- 23:45 bring stages 6-30 back to old win rates, then commit and push

## 2026-12-28

- 14:26 I would like the "Places and formations" feature to be implemented from file:///C:/Users/konst/Documents/__p/egg-snap/reports/places-10/index.html, start with stages 1-5 first and put the rest onto the #tables for later implementation as this heavily changes balance and games perception and I want to test stage 1-5 myself first. Also all stages should use the placement helpers reuse the placement helpers we already have for later stages and built at least 3 new ones, as they should bring in variety and fun moments, keep a memory to update the placers usage based on the line up we want to place, especially as we will have more complex formations later with the "line formation" update. Also the players formation should be also placed with a placer helper(a different one that fits the players formation, to avoid having the player play the same line formations all over again).
- 14:36 do "Twelve lineups, ranked", so we have unique enemies and player formations, also the goal is to have the player be excited about the playing field each stage, currently only obstacles are placed in the middle between the 2 parties, which is kind frustrating for the boxs and ice walls and walls part, consider redesigning these stages with e.g. some walls on the outside of the board(not too many, not too symetric) so some eggs would be saved and bounce off the wall on the gamefield edges instead of a clear drop outside, just make it a breathing and entertaining game experience throughout the whole campaign, do stage 1-10 first, and put the rest of the stages on #lineups bullet point in roadmap.md. finish the interrupted task first
- 15:28 continue the interrupted tasks
    first
- 16:15 /btw what is the estimated time left?
- 16:30 paint the new drawings with art-desk and put on ui-todo.md and tick them off when done.
- 16:43 what is missing for #tables and #lineups?
- 16:45 do #tables for stages 6-10 too, so we are in line with the #lineups task, then I run a Player Fit Test on Poki.
- 17:19 /btw what is the estimated time left?
- 17:20 commit and push and run deploy-quick to Poki when done with all
- 17:56 [Image #16] 2x button is not using the button ui, check others
- 18:07 I cannot drag the egg in this corner with a mouse, there is clearly a bug[Image #17].
- 18:36 commit this and push, then run deploy-quick to Poki
- 18:38 remove the zoom in on the big egg for his emotions, its quite annoying after the first time.
- 18:44 remove the teeter zoom too
- 18:44 make the teeter zoom only happen 1 in 3 times
