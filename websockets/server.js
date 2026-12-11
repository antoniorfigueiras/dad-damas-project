import { createServer } from "node:http";
import { Server } from "socket.io";
import { handleChatEvents } from "./events/chat.js";
import { authenticate, handleConnectionEvents } from "./events/connection.js";
import { handleGameEvents } from "./events/game.js";
import { createInternalHandler } from "./internal.js";

export const server = {
  io: null,
};

export const serverStart = (port) => {
  // Servidor HTTP próprio: o Socket.IO usa /socket.io/ e os pedidos internos da API
  // (ex.: desligar um utilizador bloqueado) usam /internal/... — ver internal.js
  const httpServer = createServer(createInternalHandler(() => server.io));

  server.io = new Server(httpServer, {
    cors: {
      origin: "*",
    },
  });
  server.io.use(authenticate);
  server.io.on("connection", (socket) => {
    console.log("New connection:", socket.id);

    handleConnectionEvents(server.io, socket);
    handleChatEvents(server.io, socket);
    handleGameEvents(server.io, socket);
  });

  httpServer.listen(port);
};
