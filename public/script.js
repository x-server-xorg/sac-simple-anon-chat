const socket = io();

const landing = document.getElementById('landing');
const waiting = document.getElementById('waiting');
const chat = document.getElementById('chat');
const messages = document.getElementById('messages');
const msgInput = document.getElementById('msgInput');
const sendBtn = document.getElementById('sendBtn');
const findBtn = document.getElementById('findBtn');
const cancelBtn = document.getElementById('cancelBtn');
const nextBtn = document.getElementById('nextBtn');
const partnerStatus = document.getElementById('partnerStatus');
const msgSound = new (window.AudioContext || window.webkitAudioContext)();

let myColor = '#7c3aed';
let inChat = false;
let typingTimer = null;

function show(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  view.classList.add('active');
}

function playNotify() {
  try {
    const osc = msgSound.createOscillator();
    const gain = msgSound.createGain();
    osc.connect(gain);
    gain.connect(msgSound.destination);
    osc.frequency.value = 520;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.08, msgSound.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, msgSound.currentTime + 0.15);
    osc.start();
    osc.stop(msgSound.currentTime + 0.15);
  } catch (_) {}
}

function addMessage(text, type, time) {
  const div = document.createElement('div');
  div.className = `msg ${type}`;
  div.textContent = text;
  if (time) {
    const t = document.createElement('span');
    t.className = 'time';
    t.textContent = new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    div.appendChild(t);
  }
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
  if (type === 'other') playNotify();
}

function addSystem(text) {
  const div = document.createElement('div');
  div.className = 'msg-system';
  div.textContent = text;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

function removeTyping() {
  const el = messages.querySelector('.typing-indicator');
  if (el) el.remove();
}

function showTyping() {
  removeTyping();
  const div = document.createElement('div');
  div.className = 'typing-indicator';
  for (let i = 0; i < 3; i++) div.appendChild(document.createElement('span'));
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

// Socket events
socket.on('color', (c) => { myColor = c; });

socket.on('waiting', () => { show(waiting); });

socket.on('matched', () => {
  show(chat);
  inChat = true;
  messages.innerHTML = '';
  addSystem('Собеседник найден. Вы оба анонимны.');
  msgInput.focus();
});

socket.on('message', ({ text, time }) => {
  addMessage(text, 'other', time);
});

socket.on('typing', showTyping);
socket.on('stop-typing', removeTyping);

socket.on('partner-left', () => {
  partnerStatus.textContent = 'Собеседник отключился';
  partnerStatus.style.color = '#ef4444';
  document.querySelector('.partner-indicator').style.background = '#ef4444';
  addSystem('Собеседник покинул чат');
  inChat = false;
});

socket.on('search-stopped', () => {
  show(landing);
});

// Find button
findBtn.addEventListener('click', () => {
  socket.emit('find');
  show(waiting);
});

// Cancel button
cancelBtn.addEventListener('click', () => {
  socket.emit('stop-search');
  show(landing);
});

// Next button
nextBtn.addEventListener('click', () => {
  partnerStatus.textContent = 'Собеседник найден';
  partnerStatus.style.color = '#94a3b8';
  document.querySelector('.partner-indicator').style.background = '#10b981';
  inChat = false;
  removeTyping();
  socket.emit('find');
  show(waiting);
});

// Send message
function send() {
  const text = msgInput.value.trim();
  if (!text || !inChat) return;
  addMessage(text, 'self', Date.now());
  socket.emit('message', text);
  msgInput.value = '';
  sendBtn.disabled = true;
  socket.emit('stop-typing');
}

sendBtn.addEventListener('click', send);
msgInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    send();
  }
});

// Typing indicator
msgInput.addEventListener('input', () => {
  sendBtn.disabled = !msgInput.value.trim() || !inChat;
  if (!inChat) return;
  socket.emit('typing');
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => socket.emit('stop-typing'), 1500);
});
