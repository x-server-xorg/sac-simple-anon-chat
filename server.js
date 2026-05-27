const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

const waitingUsers = [];
const activeChats = new Map();

function generateColor() {
  const colors = [
    '#7c3aed', '#ec4899', '#f59e0b', '#10b981',
    '#3b82f6', '#ef4444', '#8b5cf6', '#06b6d4',
    '#84cc16', '#f97316', '#6366f1', '#d946ef'
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}

function leaveChat(socket) {
  const chat = activeChats.get(socket.id);
  if (chat) {
    socket.to(chat.room).emit('partner-left');
    const partnerSocket = io.sockets.sockets.get(chat.partner);
    if (partnerSocket) {
      partnerSocket.leave(chat.room);
    }
    socket.leave(chat.room);
    activeChats.delete(chat.partner);
    activeChats.delete(socket.id);
  }
}

io.on('connection', (socket) => {
  console.log('Connected:', socket.id);

  socket.emit('color', generateColor());

  socket.on('leave', () => {
    leaveChat(socket);
  });

  socket.on('find', () => {
    const idx = waitingUsers.indexOf(socket);
    if (idx !== -1) return;

    leaveChat(socket);

    if (waitingUsers.length > 0) {
      const partner = waitingUsers.shift();
      const roomId = crypto.randomBytes(8).toString('hex');

      socket.join(roomId);
      partner.join(roomId);

      const data = { partner: partner.id, room: roomId };
      const partnerData = { partner: socket.id, room: roomId };

      activeChats.set(socket.id, data);
      activeChats.set(partner.id, partnerData);

      socket.emit('matched', { room: roomId });
      partner.emit('matched', { room: roomId });
    } else {
      waitingUsers.push(socket);
      socket.emit('waiting');
    }
  });

  socket.on('stop-search', () => {
    const idx = waitingUsers.indexOf(socket);
    if (idx !== -1) {
      waitingUsers.splice(idx, 1);
      socket.emit('search-stopped');
    }
  });

  socket.on('message', (text) => {
    const chat = activeChats.get(socket.id);
    if (chat) {
      socket.to(chat.room).emit('message', {
        text,
        from: socket.id,
        time: Date.now()
      });
    }
  });

  socket.on('typing', () => {
    const chat = activeChats.get(socket.id);
    if (chat) {
      socket.to(chat.room).emit('typing');
    }
  });

  socket.on('stop-typing', () => {
    const chat = activeChats.get(socket.id);
    if (chat) {
      socket.to(chat.room).emit('stop-typing');
    }
  });

  socket.on('disconnect', () => {
    console.log('Disconnected:', socket.id);

    const idx = waitingUsers.indexOf(socket);
    if (idx !== -1) waitingUsers.splice(idx, 1);

    leaveChat(socket);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`http://localhost:${PORT}`);
});
