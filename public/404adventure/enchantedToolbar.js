/*
* The Enchanted Toolbar, which takes up the top of the screen for as long as the
* player carries it
*
* Copyright (c) 2026 Ivaylo Getov. All rights reserved.
* This file is part of the example game and is not covered by the MIT license
* of the engine.
*/

/* exported EnchantedToolbar */

// isInstalled tells if the player has the toolbar right now
function EnchantedToolbar(element, sounds, isInstalled) {
  const messageBox = element.querySelector("#toolbarMessage");
  const firstMessage = "WELCOME BACK! The toolbar missed you. It saw everything that you did.";

  // shows or hides the toolbar, to match what the player carries
  this.update = function() {
    const shouldShow = isInstalled();
    if (shouldShow && element.hidden) {
      messageBox.replaceChildren(firstMessage);
    }
    element.hidden = !shouldShow;
  };

  // message is an element with text, which can have links in it
  this.show = function(message) {
    if (element.hidden) {
      return;
    }
    messageBox.replaceChildren(message);
    sounds.toolbar();
  };
}
