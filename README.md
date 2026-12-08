![# ULTIMATE TTT](img/initial_menu.png)
# *Ultimate-TTT*
**A game of Tic-Tac-Toe inside a game of Tic-Tac-Toe. It’s a bit simplified if you’ve seen this type of game before... Styled like a chess-style system: online, local, against a bot (Big-old), advantage bar, move evaluation (still in progress), game review, visual strategy markers, time mode, and best-of-3... and a unique mode lol.**

_... The system was developed primarily to make the game playable; therefore, it was created by Claude with assistance from the creator, in accordance with the business rules governing its functionality._
<hr>

<br>

## _How to play ?_
![# Empty Map](img/empty_map.png)
This is the map.... obviously, lol.
#### The game is simple: a game of tic-tac-toe inside another game of tic-tac-toe, resulting in `81 possible moves` _(numbered 1–9)_ and `9 quadrants` _(labeled with letters A–I)_. The game’s complexity is based on just `3 simple rules and 3 possible scenarios` (the rest depends on the players’ intelligence and their ability to make stupid mistakes that give the game away—trust me):

### #Rule number 1: How to score
<hr>

#### This might be the most idiotic explanation ever if you’ve ever played Tic-Tac-Toe (I doubt you’ve never played it; if that’s the case, read this). To claim a square—that is, to score a point—you must fill a row with 3 of your symbols. It can be horizontal, vertical, or diagonal—it doesn’t matter: `3 of your symbols lined up in the same row = you scored a point.` Got it? 

(Here are some examples if you still don’t get it—though I highly doubt it.)<br>
![# Examples](img/examples-score.png)

<br>

### #Rule Number 2: How to Win
<hr>

![# Points](img/winning.png)
#### Unlike other variations of this game (or perhaps the original version), here at least I’ve kept things simple: `to win, simply score more points than your opponent.` You have 9 squares to do this—do your best. Just keep in mind that fully filled quadrants where neither player has made a line result in a tie for that quadrant (no one scores a point there)—in other words, it’s also possible to tie in the big game, so… don’t mess it up!

<br>

### #Rule number 3: How to actually play
<hr>

#### (Why is the most important rule the last one? I don’t know.) At the start of the game, as expected, the X player ALWAYS GOES FIRST and CAN START ANYWHERE they want among the 81 squares. Now, pay close attention to this: Wherever you place a piece in the small grid (the small tic-tac-toe grid inside the larger one), THE NEXT PLAYER WILL BE FORCED to play in the larger grid—that is, they cannot choose which grid to play in; they are locked into the one YOU DECIDE WITH YOUR MOVE—and are thus free to play on any square in that grid. The game continues this way until the end.

Examples: 
![# Examples](img/examples_playing.png)

### In short: `Your move determines (be aware of this) which quadrant the other player will play in, and their move will determine which quadrant you’ll play in next.` 

### Don’t make the mistake of sending your opponent to a good corner!! 
<br>
<hr>
<br>
So let's take a look at some situations that might come up during the matches you'll be playing. Some situations are more specific than others, but it's still important to be aware of them, so... STAY TUNED AND CHECK BELOW:

<br>
<hr>
<br>

### #Scenario 1: Placing an opponent in a resolved quadrant
<hr>

![# Example](img/first-scenario.png)
#### Here’s an example: Player X plays on F8 `(x-F8)`, forcing Player O to play in quadrant H. If you notice, quadrant H is already resolved and has been scored by X. In summary, in this situation... DO WHATEVER YOU WANT, because, `since it’s already scored, NO MATTER WHAT you do in that quadrant—even if you draw new lines—you won’t score any points` (only one point per quadrant).

Don’t get it? ....... You’ll learn as you play, lol.

<br>

### #Scenario 2: Forcing the opponent to play in a completely filled quadrant
<hr>

![# Example](img/second-scenario.png)
#### Here’s an example: Player O plays on I5 `(o-I5)`, forcing Player X to play in quadrant E. As you can see, quadrant E is already resolved (in this case, a tie) and completely filled. In short, in this situation... PLAY ANYWHERE ELSE, because `since there is nowhere for the player to make a move in that quadrant, they can choose to play anywhere on the board instead of the filled quadrant`. 