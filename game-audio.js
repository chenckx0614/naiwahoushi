import ambientUrl from './audio/ambient.ogg';
import step1Url from './audio/step-1.ogg';
import step2Url from './audio/step-2.ogg';
import step3Url from './audio/step-3.ogg';
import splash1Url from './audio/splash-1.ogg';
import splash2Url from './audio/splash-2.ogg';
import naishu1Url from './audio/naishu-1.mp3';
import naishu2Url from './audio/naishu-2.mp3';
import naidanVoiceUrl from './audio/naidan-voice.mp3';
import rescueUrl from './audio/rescue.wav';
import endingUrl from './bgm/end.mp3';

const urls = {
  ambient: [ambientUrl],
  step: [step1Url, step2Url, step3Url],
  splash: [splash1Url, splash2Url],
  mouseSong: [naishu1Url, naishu2Url],
  eggVoice: [naidanVoiceUrl],
  rescue: [rescueUrl],
  ending: [endingUrl],
};

export function createGameAudio() {
  let context, loading, ambientSource, ambientGain, master;
  let humOsc1, humOsc2, humGain, humFilter, subOsc, subGain;
  let noiseBuffer = null;
  let music = true, sfx = true;
  let threat = 0, fear = 0, blackout = false;
  let lastAmbientTarget = -1, lastAmbientUpdate = 0, lastHeartbeat = 0;

  // Spatial continuous voice channels (prevent overlap & track real-time distance/pan)
  let mouseChannel = null, lastMouseSongIdx = -1, mousePauseUntil = 0;
  let eggChannel = null, eggOffset = 0, eggStartedAt = 0;

  const buffers = {};
  let progress = 0, playing = false;
  const progressListeners = new Set();

  function report(value) {
    progress = value;
    progressListeners.forEach(listener => listener(value));
    if (value === 1) progressListeners.clear();
  }

  function connectWithPan(node, pan = 0) {
    if (typeof context.createStereoPanner === 'function' && Math.abs(pan) > 0.01) {
      const panner = context.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      panner.connect(master);
      return panner;
    }
    node.connect(master);
    return null;
  }

  function prepare(onProgress) {
    if (onProgress) {
      onProgress(progress);
      if (progress < 1) progressListeners.add(onProgress);
    }
    if (loading) return loading;
    try {
      if (!context) {
        context = new (window.AudioContext || window.webkitAudioContext)();
        master = context.createDynamicsCompressor();
        master.threshold.value = -12;
        master.knee.value = 10;
        master.ratio.value = 3;
        master.attack.value = 0.015;
        master.release.value = 0.25;
        master.connect(context.destination);
      }
    } catch {
      report(1);
      return Promise.resolve();
    }
    const files = Object.entries(urls).flatMap(([name, items]) =>
      items.map((url, index) => ({ name, url, index }))
    );
    let completed = 0;
    loading = Promise.all(files.map(async ({ name, url, index }) => {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        (buffers[name] ??= [])[index] = buffer;
      } catch (error) {
        console.warn('[audio] failed to load', name, error);
      }
      completed++;
      report(completed / files.length);
    })).then(() => report(1));
    return loading;
  }

  function getNoiseBuffer() {
    if (noiseBuffer || !context) return noiseBuffer;
    const len = context.sampleRate * 1.2;
    noiseBuffer = context.createBuffer(1, len, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return noiseBuffer;
  }

  function startHum() {
    if (!playing || !context || humOsc1 || !music || context.state !== 'running') return;
    humFilter = context.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 250;
    humGain = context.createGain();
    humGain.gain.value = blackout ? 0 : 0.028;

    humOsc1 = context.createOscillator();
    humOsc1.type = 'sawtooth';
    humOsc1.frequency.value = 60;

    humOsc2 = context.createOscillator();
    humOsc2.type = 'sine';
    humOsc2.frequency.value = 120.35;

    humOsc1.connect(humFilter);
    humOsc2.connect(humFilter);
    humFilter.connect(humGain);
    humGain.connect(master);
    humOsc1.start();
    humOsc2.start();

    // Sub-bass dread drone (38Hz) that swells with fear/threat
    subOsc = context.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.value = 38;
    subGain = context.createGain();
    subGain.gain.value = 0.0001;
    subOsc.connect(subGain);
    subGain.connect(master);
    subOsc.start();
  }

  function stopHum() {
    if (humOsc1) { try { humOsc1.stop(); } catch {} humOsc1.disconnect(); humOsc1 = null; }
    if (humOsc2) { try { humOsc2.stop(); } catch {} humOsc2.disconnect(); humOsc2 = null; }
    if (subOsc) { try { subOsc.stop(); } catch {} subOsc.disconnect(); subOsc = null; }
    humFilter?.disconnect(); humFilter = null;
    humGain?.disconnect(); humGain = null;
    subGain?.disconnect(); subGain = null;
  }

  function startAmbient() {
    if (!playing || !context || !music || context.state !== 'running') return;
    startHum();
    if (ambientSource || !buffers.ambient?.[0]) return;
    ambientSource = context.createBufferSource();
    ambientSource.buffer = buffers.ambient[0];
    ambientSource.loop = true;
    ambientGain = context.createGain();
    ambientGain.gain.value = music ? 0.44 + threat * 0.14 + (blackout ? 0.04 : 0) : 0;
    ambientSource.connect(ambientGain);
    ambientGain.connect(master);
    ambientSource.start();
  }

  function playHeartbeat(intensity) {
    if (!sfx || !context || context.state !== 'running') return;
    const now = context.currentTime;
    const vol = 0.06 + intensity * 0.16;
    for (const [offset, freq, peak] of [[0, 56, vol], [0.165, 44, vol * 0.76]]) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 1.28, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.5, now + offset + 0.13);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(peak, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.15);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + offset);
      osc.stop(now + offset + 0.16);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    }
  }

  function play(name, volume = 1, rate = 1, pan = 0) {
    if (!sfx || !context || context.state !== 'running') return;
    const choices = buffers[name]?.filter(Boolean);
    if (!choices?.length) return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = choices[Math.floor(Math.random() * choices.length)];
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    source.connect(gain);
    const panner = connectWithPan(gain, pan);
    source.start();
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      panner?.disconnect();
    };
  }

  function stopMouseChannel() {
    if (!mouseChannel) return;
    const ch = mouseChannel;
    mouseChannel = null;
    try { ch.source.onended = null; ch.source.stop(); } catch {}
    ch.source.disconnect();
    ch.gain.disconnect();
    ch.panner?.disconnect();
  }

  function stopEggChannel(saveOffset = true) {
    if (!eggChannel) return;
    const ch = eggChannel;
    if (saveOffset && context && ch.buffer?.duration) {
      eggOffset = (eggOffset + (context.currentTime - eggStartedAt)) % ch.buffer.duration;
    }
    eggChannel = null;
    try { ch.source.onended = null; ch.source.stop(); } catch {}
    ch.source.disconnect();
    ch.gain.disconnect();
    ch.panner?.disconnect();
  }

  function startMouseSong(initialVol = 0.25, pan = 0) {
    if (!sfx || !playing || !context || context.state !== 'running') return;
    const songs = buffers.mouseSong?.filter(Boolean);
    if (!songs?.length) return;
    stopMouseChannel();
    let idx = Math.floor(Math.random() * songs.length);
    if (songs.length > 1 && idx === lastMouseSongIdx) idx = (idx + 1) % songs.length;
    lastMouseSongIdx = idx;

    const source = context.createBufferSource();
    source.buffer = songs[idx];
    const gain = context.createGain();
    const now = context.currentTime;
    // Gentle 0.85s fade-in so singing never starts abruptly
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.02, initialVol), now + 0.85);
    const panner = typeof context.createStereoPanner === 'function' ? context.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      source.connect(gain); gain.connect(panner); panner.connect(master);
    } else {
      source.connect(gain); gain.connect(master);
    }
    mouseChannel = { source, gain, panner, startedAt: now, fadingOut: false };
    source.onended = () => {
      if (mouseChannel?.source === source) {
        stopMouseChannel();
        mousePauseUntil = (context?.currentTime || 0) + 1.8 + Math.random() * 1.6;
      }
    };
    source.start();
  }

  /* Smoothly fade out current mouse song (e.g. when mouse is rescued) */
  function fadeOutMouseSong(duration = 0.75) {
    if (!mouseChannel || !context) return;
    const ch = mouseChannel;
    if (ch.fadingOut) return;
    ch.fadingOut = true;
    const now = context.currentTime;
    ch.gain.gain.cancelScheduledValues(now);
    ch.gain.gain.setValueAtTime(Math.max(0.0001, ch.gain.gain.value), now);
    ch.gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    setTimeout(() => {
      if (mouseChannel === ch) stopMouseChannel();
    }, duration * 1000 + 40);
  }

  /* Continuously tracks nearest lost mouse: lets each song play completely with smooth distance & stereo pan */
  function updateMouseSong(active, volume = 0, pan = 0, forceStart = false) {
    if (!playing || !sfx || !context || context.state !== 'running') return;
    const now = context.currentTime;

    if (!active) {
      if (mouseChannel) fadeOutMouseSong(0.75);
      return;
    }

    if (!mouseChannel) {
      // Only start a new song once player is reasonably close or rescue triggers it
      if ((volume > 0.04 && now >= mousePauseUntil) || forceStart) {
        startMouseSong(Math.max(0.08, volume), pan);
      }
      return;
    }

    if (mouseChannel.fadingOut) return;
    // Keep the song playing smoothly to completion while adjusting volume by distance
    // (Wait until initial 0.85s fade-in finishes before overriding gain target)
    if (now - mouseChannel.startedAt > 0.9) {
      mouseChannel.gain.gain.setTargetAtTime(Math.max(0.0001, Math.min(1.0, volume)), now, 0.25);
    }
    if (mouseChannel.panner) {
      mouseChannel.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.1);
    }
  }

  /* Plays from the start of a random mouse song with gentle fade-in/out for distant or mimic calls */
  function playMouseSnippet(pan = 0, volume = 0.5, duration = 0) {
    if (!sfx || !playing || !context || context.state !== 'running') return;
    if (mouseChannel) return; // Never overlap if mouse is already singing
    const songs = buffers.mouseSong?.filter(Boolean);
    if (!songs?.length) return;
    const buf = songs[Math.floor(Math.random() * songs.length)];
    const playLen = duration > 0 ? Math.min(buf.duration, duration) : buf.duration;
    const source = context.createBufferSource();
    source.buffer = buf;
    const gain = context.createGain();
    const now = context.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.85);
    if (playLen < buf.duration - 0.1) {
      gain.gain.setValueAtTime(volume, now + Math.max(1.0, playLen - 0.8));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + playLen);
    }
    source.connect(gain);
    const panner = connectWithPan(gain, pan);
    source.start(now, 0, playLen + 0.05);
    source.onended = () => { source.disconnect(); gain.disconnect(); panner?.disconnect(); };
  }

  function startEggChannel(initialVol = 0.3, pan = 0) {
    if (!sfx || !playing || !context || context.state !== 'running') return;
    const buf = buffers.eggVoice?.[0];
    if (!buf) return;
    stopEggChannel(true);
    const source = context.createBufferSource();
    source.buffer = buf;
    source.loop = true;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.setTargetAtTime(Math.max(0.0001, initialVol), context.currentTime, 0.1);
    const panner = typeof context.createStereoPanner === 'function' ? context.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      source.connect(gain); gain.connect(panner); panner.connect(master);
    } else {
      source.connect(gain); gain.connect(master);
    }
    eggStartedAt = context.currentTime;
    eggChannel = { source, gain, panner, buffer: buf };
    source.start(0, eggOffset % buf.duration);
  }

  /* Continuously tracks nearest active egg: plays naidan-voice.mp3 smoothly with distance & stereo pan */
  function updateEggVoice(active, volume = 0, pan = 0) {
    if (!playing || !sfx || !context || context.state !== 'running') return;
    if (!active || volume <= 0.015) {
      if (eggChannel) {
        const now = context.currentTime;
        eggChannel.gain.gain.setTargetAtTime(0.0001, now, 0.18);
        if (eggChannel.gain.gain.value < 0.008) stopEggChannel(true);
      }
      return;
    }
    if (!eggChannel) {
      startEggChannel(volume, pan);
      return;
    }
    const now = context.currentTime;
    eggChannel.gain.gain.setTargetAtTime(Math.min(1.05, volume), now, 0.1);
    if (eggChannel.panner) {
      eggChannel.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.08);
    }
  }

  function triggerEggVoice(volume = 0.85, pan = 0) {
    if (!playing || !sfx || !context || context.state !== 'running') return;
    if (!eggChannel) {
      startEggChannel(volume, pan);
    } else {
      const now = context.currentTime;
      eggChannel.gain.gain.setTargetAtTime(Math.min(1.1, volume), now, 0.05);
      if (eggChannel.panner) eggChannel.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.05);
    }
  }

  function interruptEggVoice() {
    stopEggChannel(true);
  }

  function playEnding() {
    if (!music || !context || context.state !== 'running' || !buffers.ending?.[0]) return 0;
    if (ambientSource) { ambientSource.stop(); ambientSource.disconnect(); ambientSource = null; }
    ambientGain?.disconnect(); ambientGain = null;
    stopHum();
    stopMouseChannel();
    stopEggChannel(false);
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffers.ending[0];
    gain.gain.value = 0.82;
    source.connect(gain);
    gain.connect(master);
    source.start();
    return source.buffer.duration;
  }

  function cue(name, pan = 0) {
    if (!sfx || !context || context.state !== 'running') return;
    const now = context.currentTime;

    // Active sonar ping
    if (name === 'sonar') {
      const osc = context.createOscillator(), gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1420, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.42);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      osc.connect(gain); gain.connect(master);
      osc.start(now); osc.stop(now + 0.5);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      return;
    }

    // Metal locker door creak / latch slam
    if (name === 'lockerOpen' || name === 'lockerClose') {
      const osc = context.createOscillator(), gain = context.createGain();
      osc.type = 'sawtooth';
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = name === 'lockerOpen' ? 680 : 320; filter.Q.value = 4;
      osc.frequency.setValueAtTime(name === 'lockerOpen' ? 240 : 190, now);
      osc.frequency.exponentialRampToValueAtTime(name === 'lockerOpen' ? 420 : 65, now + 0.22);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.09, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      osc.connect(filter); filter.connect(gain); gain.connect(master);
      osc.start(now); osc.stop(now + 0.28);
      osc.onended = () => { osc.disconnect(); filter.disconnect(); gain.disconnect(); };
      return;
    }

    // Heavy metallic bang when monster slams the hiding locker door
    if (name === 'lockerBang') {
      const osc = context.createOscillator(), gain = context.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.35);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      osc.connect(gain); gain.connect(master);
      osc.start(now); osc.stop(now + 0.4);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      return;
    }

    // Fire door open / slam / monster bang / latch break
    if (name === 'doorOpen' || name === 'doorSlam' || name === 'doorBang' || name === 'doorBreak') {
      const osc = context.createOscillator(), gain = context.createGain();
      const isHeavy = name === 'doorSlam' || name === 'doorBang' || name === 'doorBreak';
      osc.type = name === 'doorBreak' ? 'sawtooth' : isHeavy ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(name === 'doorOpen' ? 185 : name === 'doorBreak' ? 210 : 128, now);
      osc.frequency.exponentialRampToValueAtTime(name === 'doorOpen' ? 92 : 28, now + (name === 'doorBreak' ? 0.42 : 0.24));
      gain.gain.setValueAtTime(name === 'doorOpen' ? 0.1 : name === 'doorBreak' ? 0.34 : 0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (name === 'doorBreak' ? 0.46 : 0.28));
      osc.connect(gain);
      const panner = connectWithPan(gain, pan);
      osc.start(now); osc.stop(now + 0.48);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); panner?.disconnect(); };
      return;
    }

    // Emergency electrical breaker throw + power surge
    if (name === 'breakerPull') {
      const osc = context.createOscillator(), gain = context.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(75, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.35);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc.connect(gain); gain.connect(master);
      osc.start(now); osc.stop(now + 0.48);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      return;
    }

    // Glowstick snap + plastic clink
    if (name === 'glowstick') {
      for (const [delay, f] of [[0, 1950], [0.055, 2500], [0.24, 980]]) {
        const osc = context.createOscillator(), gain = context.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + delay);
        osc.frequency.exponentialRampToValueAtTime(f * 0.4, now + delay + 0.045);
        gain.gain.setValueAtTime(0.08, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.055);
        osc.connect(gain);
        const panner = connectWithPan(gain, pan);
        osc.start(now + delay); osc.stop(now + delay + 0.06);
        osc.onended = () => { osc.disconnect(); gain.disconnect(); panner?.disconnect(); };
      }
      return;
    }

    // Almond water calming sip + clarity chime
    if (name === 'almond') {
      for (const [delay, f] of [[0, 440], [0.09, 554], [0.18, 660]]) {
        const osc = context.createOscillator(), gain = context.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + delay);
        gain.gain.setValueAtTime(0.0001, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.09, now + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.32);
        osc.connect(gain); gain.connect(master);
        osc.start(now + delay); osc.stop(now + delay + 0.35);
        osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      }
      return;
    }

    // Eerie bone/neck crack when Weeping Watcher freezes mid-stare
    if (name === 'boneCrack') {
      for (const [delay, f] of [[0, 920], [0.045, 580], [0.095, 1280]]) {
        const osc = context.createOscillator(), gain = context.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(f, now + delay);
        osc.frequency.exponentialRampToValueAtTime(140, now + delay + 0.032);
        gain.gain.setValueAtTime(0.095, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.038);
        osc.connect(gain);
        const panner = connectWithPan(gain, pan);
        osc.start(now + delay); osc.stop(now + delay + 0.042);
        osc.onended = () => { osc.disconnect(); gain.disconnect(); panner?.disconnect(); };
      }
      return;
    }

    // High-pitched horror tinnitus ringing under intense fear
    if (name === 'tinnitus') {
      const osc = context.createOscillator(), gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(3420, now);
      osc.frequency.linearRampToValueAtTime(3280, now + 1.6);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.028, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.7);
      osc.connect(gain); gain.connect(master);
      osc.start(now); osc.stop(now + 1.75);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      return;
    }

    // Breath hold / gasp / suffocating cough inside locker
    if (name === 'breathHold' || name === 'gasp' || name === 'cough') {
      const buf = getNoiseBuffer();
      if (!buf) return;
      const src = context.createBufferSource(); src.buffer = buf;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = name === 'cough' ? 780 : name === 'gasp' ? 1200 : 620;
      filter.Q.value = name === 'cough' ? 2.5 : 4.5;
      const gain = context.createGain();
      const dur = name === 'cough' ? 0.28 : name === 'gasp' ? 0.36 : 0.22;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(name === 'cough' ? 0.24 : 0.09, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter); filter.connect(gain); gain.connect(master);
      src.start(now); src.stop(now + dur + 0.03);
      src.onended = () => { src.disconnect(); filter.disconnect(); gain.disconnect(); };
      return;
    }

    // Archive paper rustle
    if (name === 'note') {
      const buf = getNoiseBuffer();
      if (!buf) return;
      const src = context.createBufferSource(); src.buffer = buf;
      const filter = context.createBiquadFilter();
      filter.type = 'highpass'; filter.frequency.value = 1800;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      src.connect(filter); filter.connect(gain); gain.connect(master);
      src.start(now); src.stop(now + 0.2);
      src.onended = () => { src.disconnect(); filter.disconnect(); gain.disconnect(); };
      return;
    }

    // Hand-crank flashlight ratchet click
    if (name === 'crank') {
      const osc = context.createOscillator(), gain = context.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.045);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(gain); gain.connect(master);
      osc.start(now); osc.stop(now + 0.055);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      return;
    }

    // Cascading light breaker snap
    if (name === 'breaker') {
      const osc = context.createOscillator(), gain = context.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
      gain.gain.setValueAtTime(0.095, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(gain);
      const panner = connectWithPan(gain, pan);
      osc.start(now); osc.stop(now + 0.12);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); panner?.disconnect(); };
      return;
    }

    // Close-ear creepy raspy whisper hallucination
    if (name === 'whisper') {
      const buf = getNoiseBuffer();
      if (!buf) return;
      const src = context.createBufferSource();
      src.buffer = buf;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(920, now + 0.55);
      filter.frequency.exponentialRampToValueAtTime(2100, now + 0.95);
      filter.Q.value = 6.5;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.03, now + 0.5);
      gain.gain.exponentialRampToValueAtTime(0.09, now + 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
      src.connect(filter); filter.connect(gain);
      const panner = connectWithPan(gain, pan);
      src.start(now); src.stop(now + 1.1);
      src.onended = () => { src.disconnect(); filter.disconnect(); gain.disconnect(); panner?.disconnect(); };
      return;
    }

    // Phantom hallucination vanish static burst
    if (name === 'phantom') {
      const buf = getNoiseBuffer();
      if (!buf) return;
      const src = context.createBufferSource();
      src.buffer = buf;
      const filter = context.createBiquadFilter();
      filter.type = 'highpass'; filter.frequency.value = 1100;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      src.connect(filter); filter.connect(gain);
      const panner = connectWithPan(gain, pan);
      src.start(now); src.stop(now + 0.26);
      src.onended = () => { src.disconnect(); filter.disconnect(); gain.disconnect(); panner?.disconnect(); };
      return;
    }

    // Multi-layered harsh shriek + bass impact for jumpscare
    if (name === 'jumpscare') {
      const osc1 = context.createOscillator(), osc2 = context.createOscillator();
      const gain = context.createGain();
      osc1.type = 'sawtooth'; osc1.frequency.setValueAtTime(92, now);
      osc1.frequency.exponentialRampToValueAtTime(34, now + 0.55);
      osc2.type = 'sawtooth'; osc2.frequency.setValueAtTime(790, now);
      osc2.frequency.exponentialRampToValueAtTime(410, now + 0.45);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
      osc1.connect(gain); osc2.connect(gain); gain.connect(master);
      osc1.start(now); osc2.start(now);
      osc1.stop(now + 0.64); osc2.stop(now + 0.64);
      osc1.onended = () => { osc1.disconnect(); osc2.disconnect(); gain.disconnect(); };
      return;
    }

    // Tactile mechanical flashlight click
    if (name === 'click') {
      const osc = context.createOscillator(), gain = context.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1650, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.025);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
      osc.connect(gain);
      const panner = connectWithPan(gain, pan);
      osc.start(now); osc.stop(now + 0.035);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); panner?.disconnect(); };
      return;
    }

    // Glass milk bottle pickup chime
    if (name === 'pickup') {
      for (const [delay, f] of [[0, 680], [0.06, 1020]]) {
        const osc = context.createOscillator(), gain = context.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + delay);
        gain.gain.setValueAtTime(0.0001, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.075, now + delay + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.16);
        osc.connect(gain); gain.connect(master);
        osc.start(now + delay); osc.stop(now + delay + 0.18);
        osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      }
      return;
    }

    // Cinematic low-end horror stinger when spotted
    if (name === 'stinger') {
      const osc1 = context.createOscillator(), osc2 = context.createOscillator();
      const gain = context.createGain(), filter = context.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.setValueAtTime(920, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.65);
      osc1.type = 'sawtooth'; osc1.frequency.setValueAtTime(76, now);
      osc1.frequency.exponentialRampToValueAtTime(36, now + 0.62);
      osc2.type = 'triangle'; osc2.frequency.setValueAtTime(114, now);
      osc2.frequency.exponentialRampToValueAtTime(51, now + 0.62);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);
      osc1.connect(filter); osc2.connect(filter); filter.connect(gain);
      const panner = connectWithPan(gain, pan);
      osc1.start(now); osc2.start(now);
      osc1.stop(now + 0.7); osc2.stop(now + 0.7);
      osc1.onended = () => { osc1.disconnect(); osc2.disconnect(); filter.disconnect(); gain.disconnect(); panner?.disconnect(); };
      return;
    }

    // Eerie bowed dissonant slide when seeing a wall anomaly
    if (name === 'anomaly') {
      const osc = context.createOscillator(), gain = context.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(195, now + 0.55);
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = 520; filter.Q.value = 3;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.065, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
      osc.connect(filter); filter.connect(gain);
      const panner = connectWithPan(gain, pan);
      osc.start(now); osc.stop(now + 0.6);
      osc.onended = () => { osc.disconnect(); filter.disconnect(); gain.disconnect(); panner?.disconnect(); };
      return;
    }

    // Fluorescent ballast crackle
    if (name === 'flicker') {
      const osc = context.createOscillator(), gain = context.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.setValueAtTime(520, now + 0.025);
      osc.frequency.setValueAtTime(92, now + 0.055);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.03, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.088);
      osc.connect(gain);
      const panner = connectWithPan(gain, pan);
      osc.start(now); osc.stop(now + 0.095);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); panner?.disconnect(); };
      return;
    }

    // Legacy cues: squeak, scratch, power (now spatialized!)
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = name === 'squeak' ? 'sine' : name === 'scratch' ? 'triangle' : 'sawtooth';
    const startFreq = name === 'squeak' ? 760 : name === 'scratch' ? 240 : 92;
    oscillator.frequency.setValueAtTime(startFreq, now);
    oscillator.frequency.exponentialRampToValueAtTime(name === 'squeak' ? 1360 : name === 'scratch' ? 95 : 42, now + 0.11);
    oscillator.frequency.exponentialRampToValueAtTime(name === 'squeak' ? 600 : name === 'scratch' ? 185 : 68, now + 0.24);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(name === 'squeak' ? 0.062 : name === 'scratch' ? 0.044 : 0.04, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.27);
    oscillator.connect(gain);
    const panner = connectWithPan(gain, pan);
    oscillator.start(now);
    oscillator.stop(now + 0.29);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); panner?.disconnect(); };
  }

  function start() {
    playing = true;
    prepare();
    context?.resume().then(startAmbient).catch(() => {});
  }

  function pause() {
    playing = false;
    stopMouseChannel();
    stopEggChannel(true);
    context?.suspend().catch(() => {});
  }

  function stop() {
    if (ambientSource) { ambientSource.stop(); ambientSource.disconnect(); ambientSource = null; }
    ambientGain?.disconnect(); ambientGain = null;
    stopHum();
    stopMouseChannel();
    stopEggChannel(false);
    eggOffset = 0;
    pause();
  }

  function setPreferences(prefs) {
    music = prefs?.music !== false;
    sfx = prefs?.sfx !== false;
    if (!sfx) { stopMouseChannel(); stopEggChannel(true); }
    if (ambientGain) ambientGain.gain.value = music ? 0.44 + threat * 0.14 + (blackout ? 0.04 : 0) : 0;
    if (humGain) humGain.gain.value = (music && !blackout) ? 0.028 : 0;
    if (music) startAmbient();
  }

  function setThreat(value, isBlackout = false, fearValue = 0) {
    threat = Math.max(0, Math.min(1, value));
    fear = Math.max(0, Math.min(1, fearValue));
    blackout = isBlackout;
    const target = music ? 0.44 + threat * 0.14 + (blackout ? 0.04 : 0) : 0;
    if (humGain && context?.state === 'running') {
      humGain.gain.setTargetAtTime((music && !blackout) ? 0.028 + threat * 0.014 : 0, context.currentTime, 0.16);
    }
    if (subGain && context?.state === 'running') {
      const subTarget = music ? Math.max(0.0001, (threat * 0.085 + fear * 0.06)) : 0.0001;
      subGain.gain.setTargetAtTime(subTarget, context.currentTime, 0.25);
    }
    if (ambientGain && context?.state === 'running' &&
      (Math.abs(target - lastAmbientTarget) > 0.025 || context.currentTime - lastAmbientUpdate > 0.5)) {
      ambientGain.gain.setTargetAtTime(target, context.currentTime, 0.35);
      lastAmbientTarget = target;
      lastAmbientUpdate = context.currentTime;
    }
    const pulseDriver = Math.max(threat, fear * 0.65);
    if (playing && pulseDriver > 0.26 && context?.state === 'running') {
      const interval = 1.15 - pulseDriver * 0.66;
      if (context.currentTime - lastHeartbeat >= interval) {
        lastHeartbeat = context.currentTime;
        playHeartbeat(pulseDriver);
      }
    }
  }

  return {
    prepare, start, pause, stop, play, playEnding, cue, setPreferences, setThreat,
    updateMouseSong, playMouseSnippet, updateEggVoice, triggerEggVoice, interruptEggVoice,
  };
}
