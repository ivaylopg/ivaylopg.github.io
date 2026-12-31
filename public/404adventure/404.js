/* global Game, TerminalSounds, EnchantedToolbar, CrtTerminal */
(function () {

  const game = new Game(gameData);
  //clear gameData global
  gameData = "Hey! No peeking!";

  ///////////////////////////////////////////
  // The terminal

  const driveLight = document.getElementById("driveLight");
  let lightTimer;
  // the light on the monitor blinks with the noises of the drive
  const sounds = new TerminalSounds(function() {
    driveLight.classList.add("busy");
    clearTimeout(lightTimer);
    lightTimer = setTimeout(() => driveLight.classList.remove("busy"), 45);
  });
  const toolbarElement = document.getElementById("toolbar");
  const toolbar = new EnchantedToolbar(toolbarElement, sounds, () => game.isCarrying("toolbar"));
  new CrtTerminal(document.getElementById("theGame"), sounds, toolbar);

  document.getElementById("toolbarHint").addEventListener("click", () => game.typeCommand("hint"));
  document.getElementById("toolbarLook").addEventListener("click", () => game.typeCommand("look"));
  // the reading appears in the toolbar itself, and does not count as a move
  document.getElementById("toolbarHoroscope").addEventListener("click", () => game.externalInput("horoscope"));
  toolbarElement.addEventListener("click", game.focus);

  ///////////////////////////////////////////
  // Game events

  window.addEventListener("gameEvent", function(e) {
    // remember the win, so that the rest of the website can show a badge
    if (e.detail === "win") {
      try {
        localStorage.setItem("404adventure", JSON.stringify(game.getProgress()));
      } catch (error) {
        console.warn("Could not store the win", error);
      }
    } else if (e.detail === "toolbarRemoved") {
      sounds.toolbarRemoved();
    }
  });

  ///////////////////////////////////////////
  // The buttons on the page

  document.getElementById("helpButton").addEventListener("click", function() {
    game.externalInput("help", true);
    game.focus();
  });

  const soundButton = document.getElementById("soundButton");

  function updateSoundButton() {
    soundButton.setAttribute("aria-pressed", String(sounds.isOn()));
    soundButton.title = sounds.isOn() ? "Turn sound off" : "Turn sound on";
  }

  soundButton.addEventListener("click", function() {
    sounds.setOn(!sounds.isOn());
    updateSoundButton();
    // lets the player hear that it works
    sounds.beep();
    game.focus();
  });
  updateSoundButton();

  // the light bulb changes the page around the monitor from white to gray
  const lightButton = document.getElementById("lightButton");
  const lightStorageKey = "404adventureLight";
  let isLightOn = true;
  try {
    isLightOn = localStorage.getItem(lightStorageKey) !== "off";
  } catch (error) {
    console.warn("Could not read the light setting", error);
  }

  function updateLight() {
    document.documentElement.classList.toggle("lightOff", !isLightOn);
    lightButton.setAttribute("aria-pressed", String(isLightOn));
    lightButton.title = isLightOn ? "Turn light off" : "Turn light on";
  }

  lightButton.addEventListener("click", function() {
    isLightOn = !isLightOn;
    updateLight();
    try {
      localStorage.setItem(lightStorageKey, isLightOn ? "on" : "off");
    } catch (error) {
      console.warn("Could not store the light setting", error);
    }
    game.focus();
  });
  updateLight();

  // browsers keep a page silent until the first click or key press
  for (const eventName of ["pointerdown", "keydown"]) {
    document.addEventListener(eventName, sounds.unlock, true);
  }
})();
