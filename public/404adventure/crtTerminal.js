/*
* Turns the output of the game into an old video terminal: responses are
* printed letter by letter, with noises, and older ones fade
*
* Copyright (c) 2026 Ivaylo Getov. All rights reserved.
* This file is part of the example game and is not covered by the MIT license
* of the engine.
*/

/* exported CrtTerminal */

// The engine knows nothing about this. It adds text to #history, and this
// watches #history and changes how the new text appears.
// Texts with the style "toolbarMessage" go to the toolbar instead, and those with
// the style "mazeMap" become a map.
function CrtTerminal(container, sounds, toolbar, mazeMap) {
  const lettersPerSecond = 420;
  const shortestPrint = 0.25;
  const longestPrint = 2;
  const switchOnTime = 550;

  const history = container.querySelector("#history");
  const input = container.querySelector("#input");
  const prefersNoMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // the response that is being printed, or undefined
  let printJob;
  // what the toolbar says when the response is done, or undefined
  let toolbarMessage;
  // how far down the screen was when the last response was done
  let restingScroll = 0;

  const watcher = new MutationObserver(showNewResponse);

  setup();

  ///////////////////////////////////////////
  // Setup

  function setup() {
    input.setAttribute("aria-label", "Type a command");
    input.setAttribute("autocapitalize", "none");
    input.setAttribute("autocorrect", "off");
    input.setAttribute("spellcheck", "false");
    input.setAttribute("enterkeyhint", "send");
    history.setAttribute("role", "log");

    new MutationObserver(removeEmptyLine).observe(input, { childList: true });

    // any key or click shows the rest at once, and still does its normal work
    for (const eventName of ["keydown", "pointerdown"]) {
      document.addEventListener(eventName, finishPrinting, true);
    }
    container.addEventListener("wheel", finishPrinting, { passive: true });
    container.addEventListener("scroll", updateFading);
    window.addEventListener("resize", () => {
      finishPrinting();
      restAtLastResponse();
    });

    // the introduction is there already
    if (prefersNoMotion.matches) {
      showNewResponse();
    } else {
      document.body.classList.add("switchingOn");
      showNewResponse();
      setTimeout(() => document.body.classList.remove("switchingOn"), switchOnTime);
    }
  }

  // Browsers put a line break into the input when the player deletes all of the
  // text. That would push the block cursor to the next line.
  function removeEmptyLine() {
    if (input.textContent === "" && input.childNodes.length > 0) {
      input.replaceChildren();
    }
  }

  // Everything that the game printed since the last time belongs together
  function showNewResponse() {
    finishPrinting();
    watcher.disconnect();

    // The answer to a command comes first, so a random comment that follows it
    // in the same response is dropped.
    const toolbarMessages = [...history.querySelectorAll(":scope > .toolbarMessage")];
    toolbarMessages.forEach((message) => message.remove());
    toolbarMessage = toolbarMessages[0];
    toolbar.update();

    const newNodes = [...history.childNodes].filter((node) => !node.classList?.contains("response"));
    if (newNodes.length > 0) {
      const response = document.createElement("div");
      response.className = "response";
      response.append(...newNodes);
      history.append(response);
      mazeMap.drawIn(response);
      startPrinting(response);
    } else {
      showToolbarMessage();
    }

    watcher.observe(history, { childList: true });
  }

  ///////////////////////////////////////////
  // Printing

  function startPrinting(response) {
    const pieces = hideText(response);
    const letterCount = pieces.reduce((sum, piece) => sum + piece.text.length, 0);
    const duration = Math.min(longestPrint, Math.max(shortestPrint, letterCount / lettersPerSecond));
    const isSwitchingOn = document.body.classList.contains("switchingOn");

    printJob = {
      response,
      pieces,
      letterCount,
      duration: duration * 1000,
      startTime: performance.now() + (isSwitchingOn ? switchOnTime : 0),
      printedCount: 0,
      frame: undefined
    };
    container.classList.add("printing");
    // the screen may have become shorter, which is not the player scrolling up
    scrollTo(container.scrollTop);
    history.setAttribute("aria-busy", "true");
    sounds.beep();
    sounds.startDrive();

    if (prefersNoMotion.matches) {
      // all of the text at once, but the drive needs a moment to be heard
      printLetters(letterCount);
      setTimeout(finishPrinting, shortestPrint * 1000);
    } else {
      printJob.frame = requestAnimationFrame(printNextLetters);
    }
  }

  // Splits every piece of text into a printed and an unprinted part. The typed
  // command is left alone, because the player has put it there already. So is text
  // that the style sheet hides, such as the map for the other screen size.
  function hideText(response) {
    const walker = document.createTreeWalker(response, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) {
      const parent = walker.currentNode.parentElement;
      if (parent.closest(".longWord") === null && parent.getClientRects().length > 0) {
        textNodes.push(walker.currentNode);
      }
    }
    return textNodes.map((unprinted) => {
      const printed = document.createTextNode("");
      const cover = document.createElement("span");
      cover.className = "unprinted";
      unprinted.replaceWith(printed, cover);
      cover.append(unprinted);
      const highlight = printed.parentElement.closest(".highlight2");
      const isAchievement = highlight !== null && unprinted.data.startsWith("Achievement unlocked");
      return { text: unprinted.data, printed, unprinted, cover, highlight, isAchievement };
    });
  }

  function printNextLetters(now) {
    if (printJob === undefined) {
      return;
    }
    const { startTime, duration, letterCount } = printJob;
    const progress = Math.min(1, Math.max(0, (now - startTime) / duration));
    printLetters(Math.floor(progress * letterCount));
    followPrinting();
    if (progress === 1) {
      finishPrinting();
    } else {
      printJob.frame = requestAnimationFrame(printNextLetters);
    }
  }

  // shows the text up to the given number of letters
  function printLetters(count) {
    let lettersLeft = count;
    for (const piece of printJob.pieces) {
      const length = Math.min(piece.text.length, Math.max(0, lettersLeft));
      lettersLeft -= piece.text.length;
      if (length === piece.printed.length) {
        continue;
      }
      if (piece.isAchievement && piece.printed.length === 0) {
        sounds.achievement();
      }
      piece.printed.data = piece.text.slice(0, length);
      piece.unprinted.data = piece.text.slice(length);
    }
    printJob.printedCount = count;
  }

  // the screen moves up one line at a time when the text reaches the bottom
  function followPrinting() {
    const current = printJob.pieces.find((piece) => piece.unprinted.length > 0);
    const line = current?.cover.getClientRects()[0];
    if (line === undefined) {
      return;
    }
    const space = parseFloat(getComputedStyle(container).paddingBottom);
    const hiddenBelow = line.bottom + space - container.getBoundingClientRect().bottom;
    if (hiddenBelow > 0) {
      scrollTo(Math.min(container.scrollTop + hiddenBelow, scrollOfResponse(printJob.response)));
    }
  }

  function finishPrinting() {
    if (printJob === undefined) {
      return;
    }
    cancelAnimationFrame(printJob.frame);
    printLetters(printJob.letterCount);
    for (const { cover } of printJob.pieces) {
      cover.remove();
    }
    printJob = undefined;
    container.classList.remove("printing");
    history.setAttribute("aria-busy", "false");
    sounds.stopDrive();
    restAtLastResponse();
    showToolbarMessage();
  }

  function showToolbarMessage() {
    if (toolbarMessage !== undefined) {
      toolbar.show(toolbarMessage);
      toolbarMessage = undefined;
    }
  }

  ///////////////////////////////////////////
  // Scrolling

  // the scroll position that has the start of a response at the top
  function scrollOfResponse(response) {
    const distance = response.getBoundingClientRect().top - container.getBoundingClientRect().top;
    return container.scrollTop + distance - parseFloat(getComputedStyle(container).paddingTop);
  }

  // shows the prompt, unless that would hide the start of a long response
  function restAtLastResponse() {
    const bottom = container.scrollHeight - container.clientHeight;
    const response = history.lastElementChild;
    scrollTo(response === null ? bottom : Math.min(bottom, scrollOfResponse(response)));
  }

  function scrollTo(position) {
    container.scrollTop = position;
    restingScroll = container.scrollTop;
    updateFading();
  }

  // older responses are easy to read again while the player looks at them
  function updateFading() {
    container.classList.toggle("scrolledBack", container.scrollTop < restingScroll - 10);
  }
}
