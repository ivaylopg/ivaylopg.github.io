/*
* The map of the server maze, in color
*
* Copyright (c) 2026 Ivaylo Getov. All rights reserved.
* This file is part of the example game and is not covered by the MIT license
* of the engine.
*/

/* exported MazeMap */

// The story prints a text with the style "mazeMap", and this draws the map in its
// place. There is a wide map and a narrow one for phones. Both are always on the
// page, and the style sheet hides the one that does not fit.
//
// The colors of a map have the same shape as the map itself, with one of these
// for every letter: a for the walls of a room, n for names, and 0 to 3 for the
// shades of the paths. Paths that cross never have the same shade.
function MazeMap() {
  const classNames = { a: "mapWall", n: "mapName", 0: "mapPath0", 1: "mapPath1", 2: "mapPath2", 3: "mapPath3" };

  const wideMap = String.raw`
        +-----------+                +-----------+
      .>| A LITTLE  |<---------------| STAIRS UP |<----.
      | +-----------+                +-----------+     |
      |       ^                            ^           v
      |       | +-------+                 /       +---------+
      '-------|>| LIKE  |<--------.      /  .---->| RATHER  |
              | +-------+         v     /   |     +---------+
              |              +---------+    |    ^
.-------------|------------->| KIND OF |    |   / .---------.
|             |              +---------+    |  /  |         v
|             |             ^     ^     \   |  |  |   +-----------+
|       .-----|--------.   /      |      \  |  '--|-->| VERY MUCH |
|       |     '-\      |  /       |       \-|-.   |   +-----------+
|       v        \     |  |       '---------' |   |  ^      ^
| +-----------+   v    v  '-------------------|---' /       '-----------.
'-| DOOR 443  |    +-------+           .------|----/                    |
  +-----------+  .>| A BIT |<----------'      v           +-----------+ |
        v        | +-------+             +---------+    .>| SOMEWHAT  |<'
                 |     ^    ^          .>| DOOR 80 |    | +-----------+
                 '-----'     \         | +---------+    |       ^
                              \--------'      v         '-------'`;

  const wideColors = `
        aaaaaaaaaaaaa                aaaaaaaaaaaaa
      11a n nnnnnn  a3333333333333333a nnnnnn nn a000000
      1 aaaaaaaaaaaaa                aaaaaaaaaaaaa     0
      1       2                            3           0
      1       2 aaaaaaaaa                 3       aaaaaaaaaaa
      1111111121a nnnn  a3333333333      3  222222a nnnnnn  a
              2 aaaaaaaaa         3     3   2     aaaaaaaaaaa
              2              aaaaaaaaaaa    2    3
33333333333333233333333333333a nnnn nn a    2   3 00000000000
3             2              aaaaaaaaaaa    2  3  0         0
3             2             0     2     1   2  3  0   aaaaaaaaaaaaa
3       1111112111111111   0      2      1  2  3330333a nnnn nnnn a
3       1     222      1  0       2       11211   0   aaaaaaaaaaaaa
3       1        2     1  0       22222222222 1   0  2      1
3 aaaaaaaaaaaaa   2    1  0000000000000000000010000 2       1111111111111
33a nnnn nnn  a    aaaaaaaaa           2222222122222                    1
  aaaaaaaaaaaaa  00a n nnn a222222222222      1           aaaaaaaaaaaaa 1
        n        0 aaaaaaaaa             aaaaaaaaaaa    00a nnnnnnnn  a11
                 0     0    1          11a nnnn nn a    0 aaaaaaaaaaaaa
                 0000000     1         1 aaaaaaaaaaa    0       0
                              1111111111      n         000000000`;

  const narrowMap = String.raw`
  +-----------+   +-----------+
.>| A LITTLE  |<--| STAIRS UP |<.
| +-----------+   +-----------+ |
|       ^               ^       |
|       |  +-------+    '----.  |
'-------|->| LIKE  |<.       |  |
        |  +-------+ |       |  |
.-------'            |       |  |
| .----------.       |       |  |
| |          v       |       |  |
| |    +-----------+ |       |  |
| |  .-| DOOR 443  | |       /  |
| |  | +-----------+ |      /   |
| |  |       v       v     /    |
| |  |          +---------+     |
| |  '--------->| KIND OF |     |
| |             +---------+     |
| |            ^     ^     \    |
| '------.    / .----'      \   |
'-.      |   /  |            \--|----.
  |      |  |   |      .--------'    |
  |      |  |   |      v             |
  |      |  |   | +---------+        |
  |      |  |   '>| RATHER  |        |
  |      |  |     +---------+        |
  |      |  |    ^                   |
  |      |  |   /                    |
  |      |  |  /  .-------.          |
  |      |  |  |  |       v          |
  |      |  '--|--' +-----------+    |
  \      |     '--->| VERY MUCH |    |
   \     |          +-----------+    |
    v    v         ^      ^          |
     +-------+    /       '-------.  |
   .>| A BIT |<--/  +-----------+ |  |
   | +-------+    .>| SOMEWHAT  |<'  |
   |     ^    ^   | +-----------+    |
   '-----'     \  |       ^          |
                \ '-------'    .-----'
                 |             v
                 |        +---------+
                 '------->| DOOR 80 |
                          +---------+
                               v`;

  const narrowColors = `
  aaaaaaaaaaaaa   aaaaaaaaaaaaa
00a n nnnnnn  a222a nnnnnn nn a22
0 aaaaaaaaaaaaa   aaaaaaaaaaaaa 2
0       1               0       2
0       1  aaaaaaaaa    000000  2
00000000100a nnnn  a33       0  2
        1  aaaaaaaaa 3       0  2
111111111            3       0  2
1 333333333333       3       0  2
1 3          3       3       0  2
1 3    aaaaaaaaaaaaa 3       0  2
1 3  22a nnnn nnn  a 3       0  2
1 3  2 aaaaaaaaaaaaa 3      0   2
1 3  2       n       3     0    2
1 3  2          aaaaaaaaaaa     2
1 3  22222222222a nnnn nn a     2
1 3             aaaaaaaaaaa     2
1 3            1     0     0    2
1 33333333    1 000000      0   2
111      3   1  0            000200000
  1      3  1   0      2222222222    0
  1      3  1   0      2             0
  1      3  1   0 aaaaaaaaaaa        0
  1      3  1   00a nnnnnn  a        0
  1      3  1     aaaaaaaaaaa        0
  1      3  1    2                   0
  1      3  1   2                    0
  1      3  1  2  111111111          0
  1      3  1  2  1       1          0
  1      3  1112111 aaaaaaaaaaaaa    0
  1      3     22222a nnnn nnnn a    0
   1     3          aaaaaaaaaaaaa    0
    1    3         0      1          0
     aaaaaaaaa    0       111111111  0
   00a n nnn a0000  aaaaaaaaaaaaa 1  0
   0 aaaaaaaaa    33a nnnnnnnn  a11  0
   0     0    1   3 aaaaaaaaaaaaa    0
   0000000     1  3       3          0
                1 333333333    0000000
                 1             0
                 1        aaaaaaaaaaa
                 111111111a nnnn nn a
                          aaaaaaaaaaa
                               n`;

  ///////////////////////////////////////////
  // Public methods

  // draws the map in every place inside the element that asks for one
  this.drawIn = function(element) {
    for (const place of element.querySelectorAll(".mazeMap")) {
      // screen readers get the text from the story
      place.setAttribute("role", "img");
      place.setAttribute("aria-label", place.textContent.trim());
      place.replaceChildren(createMap("wideMap", wideMap, wideColors), createMap("narrowMap", narrowMap, narrowColors));
    }
  };

  ///////////////////////////////////////////
  // Drawing

  function createMap(className, map, colors) {
    const drawing = document.createElement("span");
    drawing.className = className;
    // without the line break after the opening quote
    const letters = map.slice(1);
    const letterColors = colors.slice(1);
    let start = 0;
    while (start < letters.length) {
      let end = start + 1;
      while (end < letters.length && letterColors[end] === letterColors[start]) {
        end += 1;
      }
      drawing.append(createPiece(letters.slice(start, end), classNames[letterColors[start]]));
      start = end;
    }
    return drawing;
  }

  // spaces and line breaks have no color
  function createPiece(text, className) {
    if (className === undefined) {
      return document.createTextNode(text);
    }
    const piece = document.createElement("span");
    piece.className = className;
    piece.textContent = text;
    return piece;
  }
}
