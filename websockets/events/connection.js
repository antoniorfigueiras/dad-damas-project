import { apiRequest } from "../api.js";
import { addUser, getUser, getUsers, removeUser } from "../state/connection.js";

// Only logged in sockets get the list of online users
const LOGGED_IN_ROOM = "logged-in";

export const userRoom = (userId) => `user:${userId}`;

// The user is whoever owns the Sanctum token, never what the client says
async function fetchUser(token) {
  const { ok, data: user } = await apiRequest("/users/me", { token });
  if (!ok || !user || user.blocked) return null;
  return {
    id: user.id,
    name: user.nickname || user.name,
    photo_avatar_filename: user.photo_avatar_filename ?? null,
    tester: !!user.tester,
  };
}

// Runs on every (re)connection, before any event is handled
export const authenticate = async (socket, next) => {
  const token = socket.handshake.auth?.token;
  socket.data.user = typeof token === "string" && token ? await fetchUser(token) : null;
  next();
};

export const handleConnectionEvents = (io, socket) => {
  const emitUsers = () => {
    io.to(LOGGED_IN_ROOM).emit("users", getUsers());
  };

  const user = socket.data.user;
  if (user) {
    addUser(socket.id, user);
    socket.join(userRoom(user.id));
    socket.join(LOGGED_IN_ROOM);
    emitUsers();
    console.log(`User logged in: ${user.name} (${socket.id})`);
  }
  socket.emit("session", { user });

  socket.on("echo", (msg) => {
    socket.emit("echo", msg);
  });

  socket.on("disconnect", () => {
    if (!getUser(socket.id)) return;
    removeUser(socket.id);
    emitUsers();
  });
};
