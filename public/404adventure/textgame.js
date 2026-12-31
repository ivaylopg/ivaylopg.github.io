/*
* TextGameJS v1.0
*
* Copyright (c) 2016 Ivaylo Getov - http://ivaylogetov.com
* Released under the MIT license, see the LICENSE file.
*/


function Game(gameData, gameContainer) {
  const directionNames = ["north", "south", "east", "west", "northeast", "northwest", "southeast", "southwest", "up", "down"];
  // abbreviations, in the same order as directionNames
  const directionAbbreviations = ["n", "s", "e", "w", "ne", "nw", "se", "sw", "u", "d"];
  // words that can be left out of a command without changing its meaning
  const fillerArticles = ["a", "the", "some", "an"];
  const unknownCommandResponses = [
    "I don't know what that means.",
    "I don't understand that.",
    "I don't think you can do that here."
  ];
  // commands about the game itself, which take no time in the story
  const saveCommands = ["save", "load", "restore", "restart"];
  const notSeenResponse = "You don't see that here...are you sure you're not seeing things?";

  // the game is saved in the browser after every move, unless the story says no
  const isAutosaveOn = gameData.autosave !== false;
  // two games on the same website need different keys
  const saveKey = gameData.saveKey ?? "textGameSave";

  // the UP and DOWN keys bring back earlier commands, unless the story says no
  const isCommandHistoryOn = gameData.commandHistory !== false;

  let container, input, output;
  // what the player typed since the page was opened, oldest first
  const commandHistory = [];
  // the entry that is shown now. One past the end is the player's own new line.
  let historyPosition = 0;
  // the new line, kept while the player looks through the history
  let unfinishedCommand = "";
  // what to do when the player says YES to erasing the current game, or
  // undefined if the game has not asked
  let eraseGame;

  // Everything that changes during play lives in here, and only in here.
  // gameData is never modified.
  let state = createStartingState();

  ///////////////////////////////////////////
  // Public methods

  // lets the host page send one of the commands listed in allowedExternalInput
  this.externalInput = function(text, clearLine) {
    if (gameData.allowedExternalInput === undefined) {
      return;
    }
    const command = text.replace("&nbsp;", " ").toLowerCase().trim();
    if (gameData.allowedExternalInput.includes(command)) {
      processInput(command, clearLine);
      autosave();
    }
  };

  // Does exactly what happens when the player types this and presses ENTER, so it
  // counts as a move. Meant for buttons that the player clicks.
  this.typeCommand = function(command) {
    input.textContent = command;
    processInput();
  };

  this.focus = function() {
    input.focus();
  };

  // lets the host page react to what the player has, by any word of its name
  this.isCarrying = isCarrying;

  // lets the host page show or store how the player is doing
  this.getProgress = function() {
    return { score: state.score, moves: state.moves, achievements: [...state.achievements] };
  };

  ///////////////////////////////////////////
  // State

  function createStartingState() {
    const rooms = {};
    for (const [roomName, room] of Object.entries(gameData.places)) {
      rooms[roomName] = structuredClone({
        states: room.states ?? {},
        objects: room.objects ?? [],
        specialTake: room.specialTake ?? [],
        specialDrop: room.specialDrop ?? []
      });
    }
    return {
      position: gameData.start,
      score: 0,
      moves: 0,
      // saved with the game, so that it is the same after loading
      startTime: currentTime(),
      countStart: null,
      inventory: [...(gameData.inventory ?? [])],
      achievements: [],
      states: structuredClone(gameData.states ?? {}),
      rooms
    };
  }

  // the unchanging description of the room the player is in
  function currentPlace() {
    return gameData.places[state.position];
  }

  // the changeable contents of the room the player is in
  function currentRoom() {
    return state.rooms[state.position];
  }

  ///////////////////////////////////////////
  // Setup

  // Creates the history and input elements inside the element with the ID given
  // by the user, falling back to "#theGame"
  function setup() {
    container = document.getElementById(gameContainer) || document.getElementById("theGame");
    if (!container) {
      console.error("Error creating game DOM");
      return;
    }
    container.innerHTML = '<span id="history" class="gameSpan"></span><br><span id="input" contenteditable="true" class="gameSpan"></span>';

    // search inside the game only, the host page may reuse these IDs
    input = container.querySelector("#input");
    output = container.querySelector("#history");
    if (!input || !output) {
      console.error("Error creating game DOM");
      container.innerHTML = "";
      return;
    }

    addListeners();
    const savedState = readAutosave();
    if (savedState === undefined) {
      startGame();
    } else {
      continueGame(savedState);
    }
  }

  function addListeners() {
    // listen on the input only, so the game leaves the host page's keys alone
    input.addEventListener("keydown", function(e) {
      // ENTER and RETURN submit the command, unless an IME is still composing
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        processInput();
      }
      // the arrow keys would move the caret away from the drawn cursor
      else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        if (isCommandHistoryOn && !e.isComposing && e.key === "ArrowUp") {
          recallCommand(historyPosition - 1);
        } else if (isCommandHistoryOn && !e.isComposing && e.key === "ArrowDown") {
          recallCommand(historyPosition + 1);
        }
      }
    });
    // clicking anywhere on the game should focus the text input
    container.addEventListener("click", function() {
      input.focus();
    });
  }

  function startGame() {
    input.focus();
    showText(gameData.intro, false);
    arrive(gameData.start, false);
  }

  // picks up where the player left off on an earlier visit
  function continueGame(savedState) {
    state = savedState;
    input.focus();
    showText("Welcome back! You continue where you left off. Type RESTART to start over.<br><br>");
    processInput("look");
  }

  // puts the whole world back the way it was, and erases the autosave
  function restartGame() {
    state = createStartingState();
    clearHistory();
    startGame();
    autosave();
  }

  /////////////////////////
  // Input

  // internalInput is a command issued by the game itself. Without it, the text
  // is read from the input field and counts as a move.
  function processInput(internalInput, clearLine) {
    const newText = internalInput || input.textContent;
    if (newText === "") {
      return;
    }
    const parts = splitIntoWords(newText);
    // a line of nothing but spaces is not a move
    if (parts.length === 0) {
      clearInput();
      return;
    }

    if (internalInput === undefined) {
      rememberCommand(newText.trim());
    }
    if (internalInput === undefined || clearLine === true) {
      clearInput();
      echoCommand(shortenSaveCode(parts).join(" "));
    }
    // any other command also means that the player wants to keep playing
    const onYes = eraseGame;
    eraseGame = undefined;
    if (internalInput === undefined && onYes !== undefined && answerQuestion(parts, onYes)) {
      return;
    }

    const isTurn = internalInput === undefined && !saveCommands.includes(parts[0]);
    if (isTurn && parts[0] !== "score") {
      state.moves += 1;
    }
    interpretInput(removeFillerWords(parts));

    // give the room a chance to react to every command the player types
    if (isTurn) {
      interpretAction(currentPlace().onTurn);
      interpretAction(gameData.onTurn);
      autosave();
    }
  }

  // Asks before something that erases the current game. onYes runs if the player
  // agrees.
  function askToEraseGame(question, verb, onYes) {
    eraseGame = onYes;
    showText(`${question} This erases your game so far: ${state.score} points after ${state.moves} moves.` +
      `<br>Type YES to ${verb}, or NO to keep playing.`);
  }

  function rememberCommand(command) {
    // the same command several times in a row is only worth one key press
    if (command !== commandHistory.at(-1)) {
      commandHistory.push(command);
    }
    historyPosition = commandHistory.length;
    unfinishedCommand = "";
  }

  // puts an earlier command in the input, ready to send or to change
  function recallCommand(position) {
    if (position < 0 || position > commandHistory.length) {
      return;
    }
    if (historyPosition === commandHistory.length) {
      unfinishedCommand = input.textContent;
    }
    historyPosition = position;
    input.textContent = commandHistory[position] ?? unfinishedCommand;
    // the caret would stay in front of the new text
    const selection = window.getSelection();
    selection.selectAllChildren(input);
    selection.collapseToEnd();
    container.scrollTop = container.scrollHeight;
  }

  // returns true if the words were an answer to askToEraseGame
  function answerQuestion(parts, onYes) {
    const answer = parts.join(" ");
    if (answer === "yes" || answer === "y") {
      onYes();
      return true;
    } else if (answer === "no" || answer === "n") {
      showText("OK. Nothing was erased.");
      return true;
    }
    return false;
  }

  // a pasted save code would fill the whole screen
  function shortenSaveCode(parts) {
    const [command, ...code] = parts;
    const isLongCode = (command === "load" || command === "restore") && code.join("").length > 20;
    return isLongCode ? [command, `${code.join("").slice(0, 16)}...`] : parts;
  }

  // "go to the north" becomes "go north"
  function removeFillerWords(parts) {
    const [command, ...rest] = parts;
    // save codes must arrive exactly as they were typed
    if (command === "load" || command === "restore") {
      return parts;
    }
    const meaningful = rest.filter((word) => !fillerArticles.includes(word));
    if (command === "go" && meaningful[0] === "to") {
      meaningful.shift();
    }
    return [command, ...meaningful];
  }

  function splitIntoWords(text) {
    // \s also matches the non-breaking spaces that editable elements insert
    return text.toLowerCase().trim().replace(/[.!?]+$/, "").split(/\s+/).filter((word) => word !== "");
  }

  function isDirection(word) {
    return directionNames.includes(word) || directionAbbreviations.includes(word);
  }

  function interpretInput(parts) {
    const command = parts[0];

    // commands that work everywhere
    if (command === "about" || command === "info") {
      showText(gameData.about);
    } else if (command === "help") {
      interpretAction(gameData.help);
    } else if (command === "score") {
      showScore();
    } else if (command === "inventory" || command === "i") {
      listInventory();
    } else if (command === "restart") {
      askToEraseGame("Do you want to start over?", "restart", restartGame);
    } else if (command === "save") {
      saveGame();
    } else if (command === "load" || command === "restore") {
      loadGame(parts);
    } else if (command === "drop") {
      dropObject(parts);
    }
    // commands that depend on the current room
    else if (command === "go" || isDirection(command)) {
      goSomewhere(parts);
    } else if (command === "look") {
      lookAt(parts);
    } else if (command === "hint") {
      interpretAction(currentPlace().hint ?? gameData.noHint);
    } else if (command === "take") {
      takeObject(parts);
    } else {
      runCustomAction(parts);
    }
  }

  // Runs a verb from the game data. The room's own 'actions' come first, then
  // the 'globalActions' that work everywhere, then other words for the verb.
  function runCustomAction(parts) {
    const [verb, ...words] = parts;
    const matchingVerbs = [currentPlace().actions, gameData.globalActions]
      .filter((actions) => actions !== undefined)
      .map((actions) => actions[matchKey(verb, actions)])
      .filter((targets) => targets !== undefined);

    for (const targets of matchingVerbs) {
      const targetKey = words.length > 0 ? matchAnyWord(words, targets) : undefined;
      // a verb that only has a 'default' does not care about the other words
      const onlyHasDefault = Object.keys(targets).every((key) => key === "default");
      if (targetKey !== undefined) {
        interpretAction(targets[targetKey]);
        return;
      } else if (targets.anyWords !== undefined && words.length > 0) {
        interpretAction(targets.anyWords);
        return;
      } else if (targets.default !== undefined && (words.length === 0 || onlyHasDefault)) {
        interpretAction(targets.default);
        return;
      }
    }

    const aliases = gameData.aliases ?? {};
    const aliasKey = matchKey(verb, aliases);
    if (aliasKey !== undefined) {
      interpretInput([aliases[aliasKey], ...words]);
    } else if (matchingVerbs.length === 0) {
      showText(chooseRandomFromArray(unknownCommandResponses));
    } else if (words.length === 0) {
      showText(`What are you trying to ${verb}?`);
    } else {
      showText("I don't think you can do that here...");
    }
  }

  /////////////////////////
  // Actions

  // one handler for each action type that can appear in the game data
  const actionHandlers = {
    goTo: (action) => arrive(action.destination),
    type: (action) => processInput(action.command),
    text: (action, breakLines) => showText(action.text, action.breakLine || breakLines, action.style || undefined, action.scroll || undefined),
    breakLine: () => showText("", true),
    clearLine: () => showText("<br>", true),
    random: (action) => interpretAction(chooseRandomFromArray(action.choices)),
    toggle: (action) => updateState(action.state, (value) => !value),
    setFalse: (action) => updateState(action.state, () => false),
    setTrue: (action) => updateState(action.state, () => true),
    setTo: (action) => updateState(action.state, () => action.value),
    add: (action) => updateState(action.state, (value) => value + action.amount),
    moveItem: (action) => moveItem(action.item, action.to),
    locateItem: (action) => locateItem(action.item, action.text),
    condition: (action, breakLines) => interpretAction(evaluateCondition(action) ? action.if : action.else, breakLines),
    emitEvent: (action) => emitEvent(action.detail),
    achievement: awardAchievement,
    score: awardScore,
    startCount: startCount,
    stopCount: stopCount,
    checkCount: (action) => interpretAction(getCountAction(action.checks))
  };

  // an entry in the game data can be a list, an action, or plain text
  function interpretAction(entry, breakLines) {
    if (entry === undefined) {
      return;
    }
    const br = breakLines === true;

    if (Array.isArray(entry)) {
      entry.forEach((item) => interpretAction(item, false));
    } else if (entry.action !== undefined) {
      doAction(entry, br);
    } else if (typeof entry === "string") {
      showText(entry, br);
    }
  }

  function doAction(action, breakLines) {
    if (Object.hasOwn(actionHandlers, action.action)) {
      actionHandlers[action.action](action, breakLines);
    }
    // chain actions together
    if (action.doMore !== undefined) {
      interpretAction(action.doMore, breakLines);
    }
  }

  // each achievement can only be earned once
  function awardAchievement(action) {
    if (state.achievements.includes(action.description)) {
      return;
    }
    if (action.description !== undefined) {
      showText(`Achievement unlocked: ${action.description}<br>`, true, "highlight2");
      state.achievements.push(action.description);
    }
    addPoints(action.points);
  }

  function awardScore(action) {
    if (action.text !== undefined) {
      showText(action.text, true, "highlight2");
    }
    addPoints(action.points);
  }

  function addPoints(points) {
    if (points !== undefined) {
      state.score += points;
      showScore();
    }
  }

  /////////////////////////
  // Save and load

  // gives the player a copy of the save to keep
  function saveGame() {
    showText(autosave()
      ? "Your game saves itself after every move. This code is a copy, which you can LOAD later or in another browser."
      : "Copy this code. You can LOAD it later.");
    window.prompt("Copy to clipboard: Ctrl+C, Enter", createSaveCode());
  }

  // Keeps the same save code in the browser. Returns false if that is turned
  // off or not possible.
  function autosave() {
    if (!isAutosaveOn) {
      return false;
    }
    try {
      if (state.moves === 0) {
        // nothing has happened yet, so the next visit starts with the intro
        window.localStorage.removeItem(saveKey);
      } else {
        window.localStorage.setItem(saveKey, createSaveCode());
      }
      return true;
    } catch (error) {
      console.warn("Could not save the game in the browser", error);
      return false;
    }
  }

  // the state from an earlier visit, or undefined if there is nothing to continue
  function readAutosave() {
    if (!isAutosaveOn) {
      return undefined;
    }
    try {
      const code = window.localStorage.getItem(saveKey);
      const savedState = code === null ? undefined : readSaveCode(code);
      // after the end of the story, the next visit is a new game
      return savedState?.states[gameData.finishedState] === true ? undefined : savedState;
    } catch (error) {
      console.warn("Could not read the saved game", error);
      return undefined;
    }
  }

  // the whole state as text, for the player and for the autosave
  function createSaveCode() {
    // only what differs from the start is saved, to keep the code short
    const startingState = createStartingState();
    const changedRooms = {};
    for (const [roomName, room] of Object.entries(state.rooms)) {
      const startingRoom = startingState.rooms[roomName];
      const changes = findChanges(room, startingRoom);
      if (changes.states !== undefined) {
        changes.states = findChanges(room.states, startingRoom.states);
      }
      if (Object.keys(changes).length > 0) {
        changedRooms[roomName] = changes;
      }
    }
    const saveData = { ...state, states: findChanges(state.states, startingState.states), rooms: changedRooms };
    return window.base32.encode(JSON.stringify(saveData));
  }

  // the entries of an object that are different in the original
  function findChanges(current, original) {
    return Object.fromEntries(Object.entries(current)
      .filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(original[key])));
  }

  // Rebuilds a full state from a save code. Throws if the code is not a valid
  // save, so that the current game is never left half loaded.
  function readSaveCode(code) {
    const saved = JSON.parse(window.base32.decode(code));
    const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
    const isTextList = (value) => Array.isArray(value) && value.every((entry) => typeof entry === "string");
    const isMissingOr = (isRight, value) => value === undefined || isRight(value);
    const isValid = isObject(saved) &&
      Object.hasOwn(gameData.places, saved.position) &&
      Number.isFinite(saved.score) &&
      Number.isFinite(saved.moves) &&
      isMissingOr((time) => /^\d\d:\d\d$/.test(time), saved.startTime) &&
      (saved.countStart === null || Number.isFinite(saved.countStart)) &&
      isTextList(saved.inventory) &&
      isTextList(saved.achievements) &&
      isObject(saved.states) &&
      isObject(saved.rooms) && Object.values(saved.rooms).every((room) =>
        isObject(room) && isMissingOr(isObject, room.states) && isMissingOr(isTextList, room.objects) &&
        isMissingOr(Array.isArray, room.specialTake) && isMissingOr(Array.isArray, room.specialDrop));
    if (!isValid) {
      throw new Error("Not a save code");
    }

    // start from a fresh state so rooms and states that were added to the
    // story after this save was made still exist
    const loaded = createStartingState();
    const { rooms, states, ...progress } = saved;
    Object.assign(loaded, progress);
    Object.assign(loaded.states, states);
    for (const [roomName, changes] of Object.entries(rooms)) {
      const room = loaded.rooms[roomName];
      // skip rooms that are no longer in the story
      if (room !== undefined) {
        loaded.rooms[roomName] = { ...room, ...changes, states: { ...room.states, ...changes.states } };
      }
    }
    return loaded;
  }

  function loadGame(parts) {
    if (parts.length <= 1) {
      showText("Please paste-in the data code");
      return;
    }
    let loadedState;
    try {
      // a pasted code can pick up spaces or line breaks
      loadedState = readSaveCode(parts.slice(1).join(""));
    } catch (e) {
      showText("Error loading data.", false, "highlight1");
      return;
    }
    const useLoadedGame = () => {
      state = loadedState;
      clearHistory();
      processInput("look");
      autosave();
    };
    // before the first move there is nothing to erase
    if (state.moves === 0) {
      useLoadedGame();
      return;
    }
    askToEraseGame(`Do you want to load a game with ${loadedState.score} points after ${loadedState.moves} moves?`,
      "load", useLoadedGame);
  }

  /////////////////////////
  // Live values in texts

  // the local time as "HH:MM"
  function currentTime() {
    const now = new Date();
    return formatTime(now.getHours() * 60 + now.getMinutes());
  }

  function formatTime(minutesSinceMidnight) {
    const minutesPerDay = 24 * 60;
    const minutes = ((minutesSinceMidnight % minutesPerDay) + minutesPerDay) % minutesPerDay;
    return [Math.floor(minutes / 60), minutes % 60].map((part) => String(part).padStart(2, "0")).join(":");
  }

  const variableSources = {
    startTime: () => state.startTime,
    currentTime,
    score: () => state.score,
    moves: () => state.moves
  };

  // replaces {name} with the value of that entry in the 'variables' of the game data
  function fillInVariables(text) {
    return text.replace(/\{(\w+)\}/g, (placeholder, name) => {
      const variable = gameData.variables?.[name];
      if (variable === undefined || !Object.hasOwn(variableSources, variable.value)) {
        return placeholder;
      }
      const value = variableSources[variable.value]();
      if (variable.addMinutes === undefined) {
        return value;
      }
      const [hours, minutes] = value.split(":").map(Number);
      return formatTime(hours * 60 + minutes + variable.addMinutes);
    });
  }

  /////////////////////////
  // Move counting

  function startCount() {
    state.countStart = state.moves;
  }

  function stopCount() {
    state.countStart = null;
  }

  // moves since startCount, or null if nothing is being counted
  function getCount() {
    return state.countStart === null ? null : state.moves - state.countStart;
  }

  // picks the entry with the highest threshold that the count has reached
  function getCountAction(checks) {
    const count = getCount();
    if (count === null) {
      return checks.default;
    }
    const reached = Object.keys(checks)
      .map((key) => parseInt(key, 10))
      .filter((threshold) => !Number.isNaN(threshold) && count >= threshold);
    return reached.length === 0 ? checks.default : checks[Math.max(...reached)];
  }

  /////////////////////////
  // Verbs

  function goSomewhere(parts) {
    let direction = "";
    if (parts[0] === "go" && parts.length <= 1) {
      showText("Which way would you like to go?");
      return;
    } else if (parts[0] === "go") {
      direction = parts[1];
    } else if (parts.length === 1) {
      direction = parts[0];
    }

    // convert known abbreviations to full words
    if (directionAbbreviations.includes(direction)) {
      direction = directionNames[directionAbbreviations.indexOf(direction)];
    }

    const exits = currentPlace().directions ?? {};
    const exit = Object.hasOwn(exits, direction) ? exits[direction] : undefined;
    if (exit === undefined) {
      showText("You can't go that way");
    } else if (exit.place === undefined) {
      interpretAction(exit);
    } else {
      arrive(exit.place);
    }
  }

  function arrive(destination, willShowText = true) {
    if (!Object.hasOwn(gameData.places, destination)) {
      console.error(`Destination does not exist: ${destination}`);
      showText(gameData.missingPlace);
      return;
    }
    state.position = destination;

    if (willShowText) {
      processInput("look");
    }
    interpretAction(currentPlace().onEnter);
  }

  function lookAt(parts) {
    // "look" and "look around" describe the room
    const isWholeRoom = parts.length === 1 || (parts.length === 2 && parts[1] === "around");
    if (parts.length === 2 && parts[1] === "at") {
      showText("Look at WHAT?");
      return;
    }

    // otherwise "look XXXX" or "look at XXXX"
    const descriptions = currentPlace().look ?? {};
    const targets = parts.slice(1).filter((word) => word !== "at");
    const key = isWholeRoom ? "default" : matchAnyWord(targets, descriptions);

    if (key === undefined || descriptions[key] === undefined) {
      const item = findItemDetails(targets);
      interpretAction(item?.look ?? notSeenResponse);
      return;
    }
    interpretAction(descriptions[key]);
    if (key === "default") {
      currentRoom().objects.forEach((object) => showText(`There is ${object.toUpperCase()} here.`, false));
    }
  }

  function takeObject(parts) {
    if (parts.length === 1) {
      showText("What do you want to take?");
      return;
    }
    const result = matchWholeWord(parts, currentRoom().objects);
    if (result !== undefined) {
      state.inventory.push(result.object);
      currentRoom().objects.splice(result.index, 1);
      if (!runSpecial("specialTake", result.object)) {
        showText(`You picked up ${result.object}.`);
      }
      return;
    }

    // the room may have something to say about things that cannot be picked up
    const takeActions = currentPlace().actions?.take;
    const key = takeActions && matchAnyWord(parts.slice(1), takeActions);
    if (key && takeActions[key] !== undefined) {
      interpretAction(takeActions[key]);
    } else {
      showText(notSeenResponse);
    }
  }

  function dropObject(parts) {
    if (parts.length === 1) {
      showText("What do you want to drop?");
      return;
    }
    const result = matchWholeWord(parts, state.inventory);
    if (result === undefined) {
      showText("You're not carrying that.");
      return;
    }
    // some items refuse to be left behind
    const refusal = findItemDetails(splitIntoWords(result.object))?.noDrop;
    if (refusal !== undefined) {
      interpretAction(refusal);
      return;
    }
    currentRoom().objects.push(result.object);
    state.inventory.splice(result.index, 1);
    if (!runSpecial("specialDrop", result.object)) {
      showText(`You dropped ${result.object}.`);
    }
  }

  // Rooms can attach a one-off action to taking or dropping a particular object.
  // Returns true if one ran.
  function runSpecial(listName, object) {
    const specials = currentRoom()[listName];
    const matches = specials.filter((special) => object.includes(special.object));
    // remove them first, in case the action moves the player or saves
    currentRoom()[listName] = specials.filter((special) => !matches.includes(special));
    matches.forEach((special) => interpretAction(special));
    return matches.length > 0;
  }

  /////////////////////////
  // Items

  // Puts an item in the inventory, in a room ("here" is the current one), or
  // nowhere at all. There is only ever one of each item, so it disappears from
  // where it was.
  function moveItem(item, destination) {
    const allLists = [state.inventory, ...Object.values(state.rooms).map((room) => room.objects)];
    allLists.filter((list) => list.includes(item)).forEach((list) => list.splice(list.indexOf(item), 1));
    if (destination === "inventory") {
      state.inventory.push(item);
    } else if (destination === "here") {
      currentRoom().objects.push(item);
    } else if (destination !== "nowhere") {
      state.rooms[destination].objects.push(item);
    }
  }

  // tells the player which room they left an item in
  function locateItem(item, text) {
    const roomName = Object.keys(state.rooms).find((name) => matchWholeWord([item], state.rooms[name].objects));
    if (roomName !== undefined) {
      showText(text.replace("{place}", gameData.places[roomName].name ?? "somewhere else"));
    }
  }

  function isCarrying(item) {
    return matchWholeWord(item.split(" "), state.inventory) !== undefined;
  }

  function isInRoom(item) {
    return matchWholeWord(item.split(" "), currentRoom().objects) !== undefined;
  }

  // Finds the entry in the 'items' of the game data for something the player
  // can see right now
  function findItemDetails(words) {
    const items = gameData.items ?? {};
    const key = Object.keys(items).find((itemKey) => {
      const itemWord = itemKey.split("/").find((word) => words.some((typed) => typed === word));
      return itemWord !== undefined && (isCarrying(itemWord) || isInRoom(itemWord));
    });
    return items[key];
  }

  /////////////////////////
  // General utilities

  // Changes a state of the current room, or a global state of that name.
  // getNewValue receives the old value.
  function updateState(stateName, getNewValue) {
    if (stateName === undefined) {
      return;
    }
    const roomStates = currentRoom().states;
    const states = roomStates[stateName] !== undefined ? roomStates : state.states;
    if (states[stateName] === undefined) {
      console.error(`Could not modify state - '${stateName}' is undefined`);
      return;
    }
    states[stateName] = getNewValue(states[stateName]);
  }

  // Finds the key of an object that matches a word. Keys can offer several
  // words separated by slashes. The 'default' key is never matched, and neither
  // is 'anyWords', because typed words are always lowercase.
  function matchKey(word, inObject) {
    if (word === undefined) {
      return undefined;
    }
    return Object.keys(inObject).find((key) => key !== "default" && key.split("/").includes(word));
  }

  // Like matchKey, for a whole list of words. Numbers are tried first, so that
  // "look rack 404" is about 404 and not about racks in general.
  function matchAnyWord(words, inObject) {
    const isNumber = (word) => /^\d+$/.test(word);
    const ordered = [...words.filter(isNumber), ...words.filter((word) => !isNumber(word))];
    return ordered.map((word) => matchKey(word, inObject)).find((key) => key !== undefined);
  }

  function evaluateCondition(condition) {
    const results = condition.test.map((thingToTest) => {
      if (thingToTest.item !== undefined) {
        return isCarrying(thingToTest.item);
      } else if (thingToTest.here !== undefined) {
        return isCarrying(thingToTest.here) || isInRoom(thingToTest.here);
      } else if (thingToTest.score !== undefined) {
        return state.score >= thingToTest.score;
      }
      return currentRoom().states[thingToTest] ?? state.states[thingToTest] ?? false;
    });
    // each test must match the wanted value in the same position
    return results.length === condition.state.length &&
      results.every((result, index) => result === condition.state[index]);
  }

  // Returns the first entry of the haystack that contains one of the needles as
  // a whole word
  function matchWholeWord(needles, haystack) {
    for (const needle of needles) {
      // story text such as {item: "an apple"} can contain articles too
      if (fillerArticles.includes(needle)) {
        continue;
      }
      // escape the needle so punctuation in the input cannot break the pattern.
      // Word edges are spelled out because \\b fails next to punctuation.
      const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const wholeWord = new RegExp(`(^|\\W)${escaped}(?=\\W|$)`, "i");
      const index = haystack.findIndex((entry) => wholeWord.test(entry));
      if (index !== -1) {
        return { object: haystack[index], index };
      }
    }
    return undefined;
  }

  function chooseRandomFromArray(choices) {
    return choices[Math.floor(Math.random() * choices.length)];
  }

  function emitEvent(detail) {
    window.dispatchEvent(new CustomEvent("gameEvent", { detail }));
  }

  /////////////////////////
  // Output

  function showText(text, lineBreak, style, scroll = "bottom") {
    if (text === undefined) {
      return;
    }
    if (lineBreak === true) {
      output.appendChild(document.createElement("br"));
    }

    const span = document.createElement("span");
    span.className = style === undefined ? "historytext" : `historytext ${style}`;

    // "<br>" and "[text](https://...)" are markup, everything else is plain text
    fillInVariables(text).split("<br>").forEach((line, index) => {
      if (index > 0) {
        span.appendChild(document.createElement("br"));
      }
      appendWithLinks(span, line);
    });

    // keeps sentences apart when the next text continues the same paragraph.
    // The browser hides the space when a new line follows.
    span.appendChild(document.createTextNode(" "));

    // where the new text starts, for entries that should be read from the top
    const textTop = output.offsetHeight + input.offsetHeight;
    output.appendChild(span);
    container.scrollTop = scroll === "top" ? textTop : container.scrollHeight;
  }

  // Adds a line of text to an element and turns "[text](https://...)" into links.
  // "[text](event:name)" is a link that tells the host page about a click.
  function appendWithLinks(element, line) {
    // the address may contain one level of brackets, as in ".../Hackers_(film)"
    const linkPattern = /\[([^\]]+)\]\((?:event:(\w+)|(https?:\/\/(?:[^\s()]|\([^\s()]*\))+))\)/g;
    let plainTextStart = 0;
    for (const match of line.matchAll(linkPattern)) {
      element.appendChild(document.createTextNode(line.slice(plainTextStart, match.index)));
      const [, linkText, eventName, address] = match;
      const link = document.createElement("a");
      if (eventName === undefined) {
        link.href = address;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      } else {
        link.href = "#";
        link.addEventListener("click", function(e) {
          e.preventDefault();
          emitEvent(eventName);
        });
      }
      link.appendChild(document.createTextNode(linkText));
      element.appendChild(link);
      plainTextStart = match.index + match[0].length;
    }
    element.appendChild(document.createTextNode(line.slice(plainTextStart)));
  }

  // shows what was typed, exactly as typed, even if it looks like markup
  function echoCommand(command) {
    output.appendChild(document.createElement("br"));
    const span = document.createElement("span");
    span.className = "historytext longWord";
    span.appendChild(document.createTextNode(`> ${command}`));
    span.appendChild(document.createElement("br"));
    output.appendChild(span);
    container.scrollTop = container.scrollHeight;
  }

  function clearInput() {
    input.textContent = "";
  }

  function clearHistory() {
    output.innerHTML = "";
  }

  function showScore() {
    showText(`Score: ${state.score} points after ${state.moves} moves.`, false, "highlight1");
  }

  function listInventory() {
    const items = state.inventory;
    if (items.length === 0) {
      showText("You aren't carrying anything.");
      return;
    }
    let list = items.join(", ");
    if (items.length === 2) {
      list = items.join(" and ");
    } else if (items.length > 2) {
      list = `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
    }
    showText(`You are carrying ${list}.`);
  }

  // make it happen
  setup();
}

// Crockford base32, used for save codes. It has no case distinction, which
// matters because everything the player types is lowercased.
(function() {
  const alphabet = "0123456789abcdefghjkmnpqrstvwxyz";
  // letters that are easy to mistype for a digit
  const lookAlikes = { o: "0", i: "1", l: "1" };

  function encode(text) {
    let output = "";
    let buffer = 0;
    let bitCount = 0;
    for (const byte of new TextEncoder().encode(text)) {
      buffer = ((buffer << 8) | byte) & 0xfff;
      bitCount += 8;
      while (bitCount >= 5) {
        bitCount -= 5;
        output += alphabet[(buffer >> bitCount) & 31];
      }
    }
    if (bitCount > 0) {
      output += alphabet[(buffer << (5 - bitCount)) & 31];
    }
    return output;
  }

  // throws on any character that cannot be part of a save code
  function decode(code) {
    const bytes = [];
    let buffer = 0;
    let bitCount = 0;
    for (const character of code.toLowerCase().replace(/[\s-]/g, "")) {
      const value = alphabet.indexOf(lookAlikes[character] ?? character);
      if (value === -1) {
        throw new Error(`Invalid base32 character: ${character}`);
      }
      buffer = ((buffer << 5) | value) & 0xfff;
      bitCount += 5;
      if (bitCount >= 8) {
        bitCount -= 8;
        bytes.push((buffer >> bitCount) & 255);
      }
    }
    return new TextDecoder().decode(new Uint8Array(bytes));
  }

  window.base32 = { encode, decode };
})();
