/*
* The window with the instructions, in front of the terminal
*
* Copyright (c) 2026 Ivaylo Getov. All rights reserved.
* This file is part of the example game and is not covered by the MIT license
* of the engine.
*/

/* exported HelpWindow */

// It covers the first visible one of the given elements, and has the same size.
// onClose runs every time the player closes it.
function HelpWindow(elementsToCover, onClose) {
  const content = `
    <button id="helpClose" type="button" aria-label="Close" title="Close">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>
    </button>
    <div id="helpText" tabindex="-1" autofocus>
      <h1 id="helpTitle">Welcome to 404 Adventure</h1>
      <p>This is a text-adventure game. You play by typing commands and using your imagination.
        Type something and hit enter, see what happens.</p>
      <p>Maybe you want to <kbd>go</kbd> somewhere? Think of some simple verbs and try them.
        Sometimes you need to take a <kbd>look</kbd> around to know what your choices are.</p>

      <h2>Commands</h2>
      <p><kbd>go</kbd> <kbd>look</kbd> <kbd>take</kbd> <kbd>drop</kbd> <kbd>use</kbd> <kbd>inventory</kbd> <kbd>score</kbd></p>
      <ul>
        <li>There are other valid commands, but it's up to you to find them!</li>
        <li>Try combining verbs and nouns, like <kbd>go south</kbd>, <kbd>look at door</kbd> or <kbd>take wood</kbd>.</li>
        <li>You can be concise. <kbd>south</kbd> or <kbd>s</kbd> will work just as well as <kbd>go south</kbd>,
          and some commands can be shortened to their first letter, like <kbd>i</kbd> for <kbd>inventory</kbd>.</li>
      </ul>

      <h2>Directions</h2>
      <dl>
        <div><dt><kbd>n</kbd></dt><dd>north</dd></div>
        <div><dt><kbd>s</kbd></dt><dd>south</dd></div>
        <div><dt><kbd>e</kbd></dt><dd>east</dd></div>
        <div><dt><kbd>w</kbd></dt><dd>west</dd></div>
        <div><dt><kbd>u</kbd></dt><dd>up</dd></div>
        <div><dt><kbd>ne</kbd></dt><dd>northeast</dd></div>
        <div><dt><kbd>nw</kbd></dt><dd>northwest</dd></div>
        <div><dt><kbd>se</kbd></dt><dd>southeast</dd></div>
        <div><dt><kbd>sw</kbd></dt><dd>southwest</dd></div>
        <div><dt><kbd>d</kbd></dt><dd>down</dd></div>
      </dl>
      <p>Sometimes hallways twist and turn. Just because you leave a room from the north
        doesn't mean that you'll enter the next room from the south.</p>

      <h2>Saving</h2>
      <p>Your game saves itself. <kbd>save</kbd> gives you a copy, and <kbd>restart</kbd> starts over.</p>

      <h2>Stuck?</h2>
      <p>Try typing <kbd>hint</kbd>. Otherwise just send me hate mail.</p>
    </div>`;

  const dialog = document.createElement("dialog");
  dialog.id = "helpWindow";
  dialog.setAttribute("aria-labelledby", "helpTitle");
  dialog.innerHTML = content;
  document.body.append(dialog);

  dialog.querySelector("#helpClose").addEventListener("click", () => dialog.close());
  // a click next to the window arrives at the dialog itself
  dialog.addEventListener("click", function(e) {
    if (e.target === dialog) {
      dialog.close();
    }
  });
  dialog.addEventListener("close", onClose);
  window.addEventListener("resize", coverTerminal);

  this.open = function() {
    if (dialog.open) {
      return;
    }
    dialog.showModal();
    coverTerminal();
    dialog.querySelector("#helpText").scrollTop = 0;
  };

  function coverTerminal() {
    if (!dialog.open) {
      return;
    }
    const visible = elementsToCover.map((element) => element.getBoundingClientRect()).find((area) => area.width > 0);
    for (const side of ["left", "top", "width", "height"]) {
      dialog.style[side] = `${visible[side]}px`;
    }
  }
}
