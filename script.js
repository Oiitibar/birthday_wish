const envelope = document.getElementById("envelope");
const letterContent = document.getElementById("letterContent");
const toast = document.getElementById("toast");
const candles = [...document.querySelectorAll(".candle")];
const wishMessage = document.getElementById("wishMessage");
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

/* ---------- Step-by-step page flow ---------- */
const scenes = [...document.querySelectorAll(".scene")];
const dotsWrap = document.getElementById("stepDots");
const backBtn = document.getElementById("backBtn");
const stepCount = document.getElementById("stepCount");
let current = -1;
let furthest = 0;

scenes.forEach((scene, i) => {
  const dot = document.createElement("button");
  dot.className = "step-dot";
  dot.setAttribute("aria-label", `Go to ${scene.dataset.title}`);
  dot.addEventListener("click", () => { if (i <= furthest) goTo(i); });
  dotsWrap.appendChild(dot);
});
const dots = [...dotsWrap.children];
const pad = n => String(n).padStart(2, "0");

function goTo(index) {
  if (index < 0 || index >= scenes.length || index === current) return;
  current = index;
  furthest = Math.max(furthest, index);
  scenes.forEach((scene, i) => {
    const on = i === index;
    scene.classList.toggle("active", on);
    scene.setAttribute("aria-hidden", String(!on));
    scene.inert = !on;
  });
  scenes[index].scrollTop = 0;
  document.body.classList.toggle("on-light", scenes[index].dataset.theme === "light");
  dots.forEach((dot, i) => {
    dot.classList.toggle("active", i === index);
    dot.classList.toggle("visited", i <= furthest);
    dot.disabled = i > furthest;
  });
  backBtn.classList.toggle("hidden", index === 0);
  stepCount.textContent = `${pad(index + 1)} / ${pad(scenes.length)}`;
  if (scenes[index].id !== "cake") stopMic();
}

document.querySelectorAll("[data-next]").forEach(btn => btn.addEventListener("click", () => goTo(current + 1)));
backBtn.addEventListener("click", () => goTo(current - 1));
document.getElementById("homeLink").addEventListener("click", (e) => { e.preventDefault(); goTo(0); });
document.getElementById("restartBtn").addEventListener("click", () => goTo(0));
document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") goTo(current - 1);
  if (e.key === "ArrowRight" && current + 1 <= furthest) goTo(current + 1);
});

/* ---------- Step 1 → 2 ---------- */
document.getElementById("beginBtn").addEventListener("click", () => {
  goTo(1);
  setTimeout(() => showToast("There's a little letter waiting for you."), 600);
});

/* ---------- Step 2: Letter ---------- */
function revealLetter() {
  const opened = envelope.classList.toggle("open");
  letterContent.classList.toggle("show", opened);
  letterContent.setAttribute("aria-hidden", String(!opened));
  envelope.setAttribute("aria-label", opened ? "Close the birthday letter" : "Open the birthday letter");
  if (opened) {
    document.getElementById("letterNext").classList.add("show");
    setTimeout(() => letterContent.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
  }
}
envelope.addEventListener("click", revealLetter);

/* ---------- Step 3: Cake ---------- */
function blowOut(candle) {
  candle.classList.add("out");
  if (candles.every(c => c.classList.contains("out"))) {
    wishMessage.textContent = "Your wish is on its way. ✨";
    showToast("May your wish find its way to you.");
    sparkleBurst(window.innerWidth / 2, window.innerHeight / 2, 22);
    stopMic();
    setTimeout(() => document.getElementById("cakeNext").classList.add("show"), 700);
  } else {
    wishMessage.textContent = "One by one, make your wish.";
  }
}
candles.forEach(candle => candle.addEventListener("click", () => blowOut(candle)));
document.getElementById("relightBtn").addEventListener("click", () => {
  candles.forEach(c => c.classList.remove("out"));
  wishMessage.textContent = "Close your eyes and make a wish.";
});

// Optional: blow into the microphone to put out the candles.
const micBtn = document.getElementById("micBtn");
let micStream = null, micCtx = null, micRaf = null;
async function startMic() {
  if (!navigator.mediaDevices?.getUserMedia) {
    showToast("Mic isn't available here — just tap the candles.");
    return;
  }
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    showToast("No mic access — tap the candles instead.");
    return;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  micCtx = new AudioCtx();
  const analyser = micCtx.createAnalyser();
  analyser.fftSize = 512;
  micCtx.createMediaStreamSource(micStream).connect(analyser);
  const data = new Uint8Array(analyser.fftSize);
  let loud = 0;
  micBtn.textContent = "🎤 LISTENING… BLOW!";
  const tick = () => {
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const v of data) { const n = (v - 128) / 128; sum += n * n; }
    const rms = Math.sqrt(sum / data.length);
    if (rms > 0.15) {
      if (++loud > 5) {
        const lit = candles.find(c => !c.classList.contains("out"));
        if (lit) blowOut(lit);
        loud = 0;
      }
    } else {
      loud = Math.max(0, loud - 1);
    }
    if (micStream) micRaf = requestAnimationFrame(tick);
  };
  tick();
}
function stopMic() {
  cancelAnimationFrame(micRaf);
  if (micStream) micStream.getTracks().forEach(t => t.stop());
  if (micCtx) micCtx.close();
  micStream = null;
  micCtx = null;
  micBtn.textContent = "🎤 BLOW INTO YOUR MIC";
}
micBtn.addEventListener("click", () => (micStream ? stopMic() : startMic()));

/* ---------- Step 4: Wish cards ---------- */
const wishCards = [...document.querySelectorAll(".wish-card")];
const wishCount = document.getElementById("wishCount");
const opened = new Set();
wishCards.forEach((card, i) => {
  card.addEventListener("click", () => {
    const isOpen = card.classList.toggle("open");
    card.setAttribute("aria-label", `${isOpen ? "Close" : "Open"} wish ${i + 1}`);
    if (!isOpen) return;
    const rect = card.getBoundingClientRect();
    sparkleBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 10);
    if (opened.has(i)) return;
    opened.add(i);
    wishCount.textContent = `${opened.size} / ${wishCards.length} OPENED`;
    if (opened.size === wishCards.length) {
      const finale = document.getElementById("wishesFinale");
      finale.classList.add("show");
      showToast("Every wish is yours. Happy birthday!");
      setTimeout(() => finale.scrollIntoView({ behavior: "smooth", block: "center" }), 900);
    }
  });
});

function sparkleBurst(x, y, count = 18) {
  const symbols = ["✦", "✧", "·", "✳"];
  for (let i = 0; i < count; i++) {
    const el = document.createElement("span");
    el.className = "sparkle";
    el.textContent = symbols[Math.floor(Math.random() * symbols.length)];
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.setProperty("--x", `${(Math.random() - .5) * 260}px`);
    el.style.setProperty("--y", `${(Math.random() - .5) * 220}px`);
    el.style.fontSize = `${10 + Math.random() * 17}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }
}
document.getElementById("wishBtn").addEventListener("click", (event) => {
  const rect = event.currentTarget.getBoundingClientRect();
  sparkleBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 32);
  showToast("A little sparkle, just for you. Happy birthday!");
});

// Background music: "Garden Waltz" (audio file in this folder), looped with a gentle fade in/out.
const bgMusic = document.getElementById("bgMusic");
const soundToggle = document.getElementById("soundToggle");
const soundLabel = document.getElementById("soundLabel");
const MUSIC_VOLUME = 0.3; // 0 = silent, 1 = full volume
const MUSIC_SPEED = 0.85; // 1 = normal pace, lower = slower (e.g. 0.75)
let soundOn = false;
let fadeTimer = null;
bgMusic.volume = 0;
bgMusic.preservesPitch = true; // slow down without making it sound deeper
bgMusic.mozPreservesPitch = true;
bgMusic.webkitPreservesPitch = true;
bgMusic.defaultPlaybackRate = MUSIC_SPEED;
bgMusic.playbackRate = MUSIC_SPEED;

function fadeTo(target, duration, done) {
  clearInterval(fadeTimer);
  const start = bgMusic.volume;
  const steps = Math.max(1, Math.round(duration / 50));
  let i = 0;
  fadeTimer = setInterval(() => {
    i++;
    bgMusic.volume = Math.min(1, Math.max(0, start + (target - start) * (i / steps)));
    if (i >= steps) {
      clearInterval(fadeTimer);
      if (done) done();
    }
  }, 50);
}

function updateSoundUI() {
  soundLabel.textContent = soundOn ? "SOUND ON" : "SOUND OFF";
  soundToggle.setAttribute("aria-pressed", String(soundOn));
}

async function musicOn() {
  try {
    bgMusic.playbackRate = MUSIC_SPEED;
    await bgMusic.play();
  } catch {
    soundOn = false;
    updateSoundUI();
    showToast("Couldn't play the music — tap SOUND to try again.");
    return;
  }
  soundOn = true;
  updateSoundUI();
  fadeTo(MUSIC_VOLUME, 2500);
}

function musicOff() {
  soundOn = false;
  updateSoundUI();
  fadeTo(0, 1500, () => { if (!soundOn) bgMusic.pause(); });
}

soundToggle.addEventListener("click", () => (soundOn ? musicOff() : musicOn()));
// Start the music automatically when the surprise is opened (needs this first tap to be allowed by browsers).
document.getElementById("beginBtn").addEventListener("click", () => { if (!soundOn) musicOn(); });

// Personalize the recipient's name by editing the NAME constant below.
const NAME = "you";
document.querySelectorAll("[data-name]").forEach(el => {
  el.textContent = NAME === "you" ? "you" : NAME;
});

goTo(0);
