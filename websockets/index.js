import { serverStart } from "./server.js";
import { interruptOrphanGames } from "./game/persist.js";

const PORT = process.env.PORT || 3000;

const startedAt = new Date();
serverStart(PORT);

console.log(`Socket.io server running on port ${PORT}`);
console.log("Waiting for connections...");

// Os jogos ficam em memória: os que estavam a decorrer antes deste arranque perderam-se
interruptOrphanGames(startedAt);
