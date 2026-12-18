const AudioCtx = window.AudioContext || window.webkitAudioContext;
let actx = null, bgmOn = false, bgmNodes = {}, chordTimer = null;

function getCtx() {
  if (!actx) actx = new AudioCtx();
  if (actx.state === "suspended") actx.resume();
  return actx;
}

// 飽滿和弦單音（帶雙振盪器微失諧＋低通濾波＋柔和包絡）
function warmNote(freq, dur = 0.8, vol = 0.08, delay = 0) {
  const c = getCtx(), t = c.currentTime + delay;
  const o1 = c.createOscillator(), o2 = c.createOscillator();
  const filt = c.createBiquadFilter(), g = c.createGain();
  o1.type = "triangle"; o2.type = "sine";
  o1.frequency.setValueAtTime(freq, t);
  o2.frequency.setValueAtTime(freq * 1.003, t); // 微失諧增加厚度
  filt.type = "lowpass"; filt.frequency.setValueAtTime(1600, t);
  filt.frequency.exponentialRampToValueAtTime(420, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.025);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o1.connect(filt); o2.connect(filt); filt.connect(g); g.connect(c.destination);
  o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
}

// Lo-fi 持續背景：溫柔暖雨聲 + 慢速爵士和弦
function startBGM() {
  const c = getCtx();
  if (bgmOn) return;
  bgmOn = true;
  // 1. 產生粉紅噪音模擬窗外細雨
  const bufSize = c.sampleRate * 2, buf = c.createBuffer(1, bufSize, c.sampleRate);
  const data = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < bufSize; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.950 * b2 + w * 0.048;
    data[i] = (b0 + b1 + b2 + w * 0.01) * 0.6;
  }
  const noise = c.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const rf = c.createBiquadFilter(); rf.type = "lowpass"; rf.frequency.value = 650;
  const rg = c.createGain(); rg.gain.setValueAtTime(0.0001, c.currentTime);
  rg.gain.linearRampToValueAtTime(0.055, c.currentTime + 1.2);
  noise.connect(rf); rf.connect(rg); rg.connect(c.destination); noise.start();
  bgmNodes = { noise, rg };

  // 2. 慢速爵士電鋼琴和弦進行 (Cmaj9 -> Am9 -> Fmaj9 -> G13)
  const prog = [
    [261.63, 329.63, 392.00, 493.88, 587.33],
    [220.00, 261.63, 329.63, 392.00, 493.88],
    [174.61, 220.00, 261.63, 329.63, 392.00],
    [196.00, 246.94, 349.23, 392.00, 440.00]
  ];
  let idx = 0;
  const playChord = () => {
    if (!bgmOn) return;
    prog[idx % prog.length].forEach((f, i) => warmNote(f, 3.8, 0.022, i * 0.06));
    idx++;
  };
  playChord();
  chordTimer = setInterval(playChord, 4200);
}

function stopBGM() {
  bgmOn = false;
  if (chordTimer) clearInterval(chordTimer);
  if (bgmNodes.rg && actx) {
    bgmNodes.rg.gain.linearRampToValueAtTime(0.0001, actx.currentTime + 0.4);
    setTimeout(() => { try { bgmNodes.noise.stop(); } catch(e){} }, 450);
  }
}

window.SFX = {
  ok: () => { [523.25, 659.25, 783.99, 987.77].forEach((f,i)=>warmNote(f, 0.65, 0.065, i*0.055)); },
  bad: () => { [220, 207.65].forEach((f,i)=>warmNote(f, 0.5, 0.06, i*0.04)); },
  pet: () => { warmNote(392, 0.35, 0.045, 0); warmNote(523.25, 0.5, 0.04, 0.09); },
  win: () => { [261.63,329.63,392,493.88,587.33,783.99].forEach((f,i)=>warmNote(f, 1.4, 0.06, i*0.09)); }
};

// 質感金白星光粒子
window.burstConfetti = (count = 24) => {
  const colors = ["#f7d794","#ffffff","#ffd32a","#f5cd79","#c8d6e5"];
  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    const sz = 4 + Math.random() * 5;
    el.style.cssText = `position:fixed;z-index:99;top:38vh;left:${20+Math.random()*60}vw;width:${sz}px;height:${sz}px;background:${colors[i%colors.length]};border-radius:50%;pointer-events:none;box-shadow:0 0 8px rgba(255,215,100,0.8);`;
    document.body.appendChild(el);
    const fall = el.animate([
      { transform: `translate(0,0) scale(1)`, opacity: 1 },
      { transform: `translate(${(Math.random()-0.5)*160}px, ${(Math.random()-0.2)*180}px) scale(0.2)`, opacity: 0 }
    ], { duration: 900 + Math.random()*600, easing: "cubic-bezier(.2,.7,.3,1)" });
    fall.onfinish = () => el.remove();
  }
};

// 加入精緻背景音開關按鈕（點擊任意處可自動解鎖音訊）
function addBgmToggle() {
  if (document.getElementById("bgmBtn")) return;
  const bar = document.querySelector(".top-bar");
  const btn = document.createElement("button");
  btn.id = "bgmBtn";
  btn.innerText = "♪ 關";
  btn.style.cssText = "background:#fff;border:2px solid #f0e2cc;border-radius:99px;padding:4px 10px;font-size:12px;font-weight:700;color:#8c7b6b;cursor:pointer;white-space:nowrap;";
  btn.onclick = () => {
    if (bgmOn) { stopBGM(); btn.innerText = "♪ 關"; btn.style.color = "#8c7b6b"; }
    else { startBGM(); btn.innerText = "♪ 雨聲"; btn.style.color = "#d35400"; }
  };
  if (bar) bar.appendChild(btn);
}
addBgmToggle();

document.addEventListener("click", (e) => {
  if (e.target.closest("#catAvatar")) SFX.pet();
});
const origCheck = window.checkAnswer;
window.checkAnswer = function(idx, btn) {
  const ok = (idx === currentQ.answerIndex);
  origCheck(idx, btn);
  if (ok) { SFX.ok(); burstConfetti(22); if (queue.length === 0) setTimeout(() => { SFX.win(); burstConfetti(48); }, 450); }
  else { SFX.bad(); }
};
