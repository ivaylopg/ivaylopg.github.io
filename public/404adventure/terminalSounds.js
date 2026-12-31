/*
* The noises of the 404 page: beeps and an old hard drive
*
* Copyright (c) 2026 Ivaylo Getov. All rights reserved.
* This file is part of the example game and is not covered by the MIT license
* of the engine.
*/

/* exported TerminalSounds */

// All sounds are calculated here, so there are no audio files to load.
// onSeek is called every time the head of the drive moves.
function TerminalSounds(onSeek) {
  const storageKey = "404adventureSound";
  const volume = 0.5;
  // most seeks are a high click, and about one in six is a low clunk
  const lowSeekChance = 0.16;

  let audio, output, noise;
  let isOn = readSetting();
  let seekTimer;
  let humGain;

  ///////////////////////////////////////////
  // Public methods

  this.isOn = () => isOn;

  this.setOn = function(shouldBeOn) {
    isOn = shouldBeOn;
    try {
      localStorage.setItem(storageKey, isOn ? "on" : "off");
    } catch (error) {
      console.warn("Could not store the sound setting", error);
    }
    if (output !== undefined) {
      output.gain.setTargetAtTime(isOn ? volume : 0, audio.currentTime, 0.01);
    }
  };

  // Browsers only allow sound after a click or a key press, so the page calls
  // this for every one of them until it works
  this.unlock = function() {
    if (audio === undefined) {
      prepare(new AudioContext());
    }
    if (audio.state === "suspended") {
      audio.resume();
    }
  };

  // a different audio context can be used to check the sounds without speakers
  this.prepare = prepare;

  // the short bell of a terminal
  this.beep = function() {
    playTone(820, 0, 0.07);
  };

  this.achievement = function() {
    [820, 1100, 1370, 1640].forEach((frequency, index) => {
      const isLast = index === 3;
      playTone(frequency, index * 0.095, isLast ? 0.32 : 0.08);
    });
  };

  // the toolbar wants attention: high, low, higher
  this.toolbar = function() {
    [1175, 880, 1480].forEach((frequency, index) => playTone(frequency, index * 0.07, 0.055));
  };

  // the toolbar gives up: a sad row of falling notes, after the beep
  this.toolbarRemoved = function() {
    [1480, 1175, 880, 587, 392].forEach((frequency, index) => {
      const isLast = index === 4;
      playTone(frequency, 0.09 + index * 0.1, isLast ? 0.4 : 0.09);
    });
  };

  // the drive is busy until stopDrive is called
  this.startDrive = function() {
    clearTimeout(seekTimer);
    if (canPlay()) {
      humGain.gain.setTargetAtTime(0.05, audio.currentTime, 0.04);
    }
    seekInBursts(0);
  };

  this.stopDrive = function() {
    clearTimeout(seekTimer);
    // also when the sound is off, or the hum would come back with the sound
    if (audio !== undefined) {
      humGain.gain.setTargetAtTime(0, audio.currentTime, 0.12);
    }
  };

  // one movement of the head: a click, and the knock of the arm behind it
  this.seek = seek;

  ///////////////////////////////////////////
  // Internals

  function readSetting() {
    try {
      return localStorage.getItem(storageKey) !== "off";
    } catch (error) {
      return true;
    }
  }

  function canPlay() {
    return isOn && audio !== undefined && audio.state !== "suspended";
  }

  function prepare(audioContext) {
    audio = audioContext;
    output = audio.createGain();
    output.gain.value = isOn ? volume : 0;
    output.connect(audio.destination);

    // one second of random noise, which every drive sound cuts a piece from
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const samples = noise.getChannelData(0);
    for (let index = 0; index < samples.length; index++) {
      samples[index] = Math.random() * 2 - 1;
    }

    // the spinning disk, silent until the drive starts
    const spin = audio.createBufferSource();
    spin.buffer = noise;
    spin.loop = true;
    const muffle = audio.createBiquadFilter();
    muffle.type = "lowpass";
    muffle.frequency.value = 420;
    humGain = audio.createGain();
    humGain.gain.value = 0;
    spin.connect(muffle).connect(humGain).connect(output);
    spin.start();
  }

  // the head moves a few times in a row, then the drive takes a short break
  function seekInBursts(seeksLeft) {
    const isNewBurst = seeksLeft <= 0;
    const remaining = isNewBurst ? 2 + Math.floor(Math.random() * 6) : seeksLeft;
    seek();
    onSeek?.();
    const pause = remaining === 1 ? 70 + Math.random() * 110 : 18 + Math.random() * 30;
    seekTimer = setTimeout(() => seekInBursts(remaining - 1), pause);
  }

  function seek(delay = 0) {
    if (!canPlay()) {
      return;
    }
    const start = audio.currentTime + delay;
    const strength = 0.5 + Math.random() * 0.5;
    const isLow = Math.random() < lowSeekChance;

    const click = audio.createBufferSource();
    click.buffer = noise;
    const tone = audio.createBiquadFilter();
    tone.type = "bandpass";
    tone.frequency.value = isLow ? 1100 + Math.random() * 1500 : 1700 + Math.random() * 1100;
    tone.Q.value = 2.5;
    click.connect(tone).connect(fade(start, 0.42 * strength, 0.022)).connect(output);
    click.start(start, Math.random() * 0.9, 0.05);

    const knock = audio.createOscillator();
    knock.frequency.setValueAtTime(isLow ? 190 : 520, start);
    knock.frequency.exponentialRampToValueAtTime(isLow ? 70 : 280, start + 0.03);
    const knockStrength = isLow ? 0.22 : 0.14;
    const knockLength = isLow ? 0.035 : 0.018;
    knock.connect(fade(start, knockStrength * strength, knockLength)).connect(output);
    knock.start(start);
    knock.stop(start + 0.06);
  }

  // a gain that starts at full strength and dies away
  function fade(start, strength, duration) {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(strength, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    return gain;
  }

  function playTone(frequency, delay, duration) {
    if (!canPlay()) {
      return;
    }
    const start = audio.currentTime + delay;
    const tone = audio.createOscillator();
    tone.type = "square";
    tone.frequency.value = frequency;

    // a tiny speaker inside a plastic case has no high notes
    const speaker = audio.createBiquadFilter();
    speaker.type = "lowpass";
    speaker.frequency.value = 2600;

    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.11, start + 0.004);
    gain.gain.setValueAtTime(0.11, start + duration - 0.012);
    gain.gain.linearRampToValueAtTime(0, start + duration);

    tone.connect(speaker).connect(gain).connect(output);
    tone.start(start);
    tone.stop(start + duration + 0.01);
  }
}
