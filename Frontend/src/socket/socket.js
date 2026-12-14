
import { io } from "socket.io-client";

const SOCKET_URL = "http://127.0.0.1:5000";

export const createSocketConnection = (token) => {
  if (!token) {
    throw new Error("Authentication token is required");
  }

  const socket = io(SOCKET_URL, {
    auth: {
      token,
    },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  });

  socket.on("connect", () => {
    console.log("Connected to Watch Party server:", socket.id);
  });

  socket.on("connect_error", (error) => {
    console.error("Socket connection failed:", error.message);
  });

  socket.on("disconnect", (reason) => {
    console.log("Disconnected from server:", reason);
  });

  return socket;
};
