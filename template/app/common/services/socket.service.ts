import http from "http";
import { Server } from "socket.io";
import { verifyToken } from "./auth.service";
import logger from "./logger.service";

export let io: Server;

/** Clients connect with `io(url, { auth: { token: accessToken } })` and join a room named after their user id. */
export const initSocket = (server: http.Server) => {
  io = new Server(server, {
    cors: {
      origin: "*",
    },
  });

  io.use((socket, next) => {
    try {
      socket.data.user = verifyToken(socket.handshake.auth?.token, "access");
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const userId = String(socket.data.user._id);
    void socket.join(userId);
    logger.info(`User connected: ${userId}`);

    socket.on("disconnect", () => logger.info(`User disconnected: ${userId}`));
    socket.on("error", (error) => logger.error(error));
    socket.on("ping", (data) => socket.emit("pong", data));
  });
};
