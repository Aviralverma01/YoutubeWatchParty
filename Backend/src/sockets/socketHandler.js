
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User");
const Room = require("../models/Room");

// Temporary pending requests (cleared if the server restarts)
const pendingRequests = new Map();

const REQUEST_EXPIRY = 2 * 60 * 1000;
const MAX_PENDING_PER_ROOM = 20;

const getCurrentPosition = (room) => {
  let position = room.currentTime || 0;

  if (
    room.playbackState === "playing" &&
    room.playbackStartedAt
  ) {
    const elapsed =
      (Date.now() - new Date(room.playbackStartedAt).getTime()) / 1000;

    position += Math.max(0, elapsed);
  }

  return Math.max(0, position);
};

const getPlaybackState = (room) => ({
  roomCode: room.roomCode,
  currentVideoId: room.currentVideoId,
  playbackState: room.playbackState,
  currentTime: getCurrentPosition(room),
  playbackStartedAt: room.playbackStartedAt,
  serverTime: Date.now(),
});

const getOnlineParticipants = async (io, roomCode) => {
  const connectedSockets = await io.in(roomCode).fetchSockets();

  const onlineUserIds = new Set(
    connectedSockets.map((item) => item.data.user.id)
  );

  const room = await Room.findOne({ roomCode }).populate(
    "participants.user",
    "username"
  );

  if (!room) return [];

  return room.participants
    .filter(
      (participant) =>
        participant.user &&
        onlineUserIds.has(participant.user._id.toString())
    )
    .map((participant) => ({
      userId: participant.user._id.toString(),
      username: participant.user.username,
      role: participant.role,
    }));
};

const broadcastParticipants = async (io, roomCode) => {
  try {
    const participants = await getOnlineParticipants(io, roomCode);

    io.to(roomCode).emit("room:participants", {
      participants,
      count: participants.length,
    });
  } catch (error) {
    console.error("Participant broadcast error:", error.message);
  }
};

const getAuthorizedRoom = async (socket, roomCode) => {
  if (
    typeof roomCode !== "string" ||
    roomCode.trim().toUpperCase() !== socket.data.roomCode
  ) {
    return null;
  }

  const room = await Room.findOne({
    roomCode: socket.data.roomCode,
  });

  if (!room) return null;

  const membership = room.participants.find(
    (participant) =>
      participant.user.toString() === socket.data.user.id
  );

  if (!membership) return null;

  return { room, membership };
};

// Apply an authorized playback action
const applyPlaybackCommand = async (
  room,
  action,
  currentTime,
  videoId
) => {
  const currentPosition = getCurrentPosition(room);

  if (action === "video") {
    if (
      typeof videoId !== "string" ||
      !/^[A-Za-z0-9_-]{11}$/.test(videoId)
    ) {
      return { error: "Invalid YouTube video ID" };
    }

    room.currentVideoId = videoId;
    room.currentTime = 0;
    room.playbackState = "paused";
    room.playbackStartedAt = null;
  } else {
    const requestedPosition =
      currentTime === undefined ? currentPosition : currentTime;

    if (
      typeof requestedPosition !== "number" ||
      !Number.isFinite(requestedPosition) ||
      requestedPosition < 0 ||
      requestedPosition > 86400
    ) {
      return { error: "Invalid playback position" };
    }

    room.currentTime = requestedPosition;

    if (action === "play") {
      room.playbackState = "playing";
      room.playbackStartedAt = new Date();
    }

    if (action === "pause") {
      room.playbackState = "paused";
      room.playbackStartedAt = null;
    }

    if (action === "seek" && room.playbackState === "playing") {
      room.playbackStartedAt = new Date();
    }
  }

  await room.save();

  return { room };
};

// Send a private notification to a particular user in a room
const notifyUserInRoom = async (
  io,
  roomCode,
  userId,
  eventName,
  payload
) => {
  const connectedSockets = await io.in(roomCode).fetchSockets();

  connectedSockets.forEach((connectedSocket) => {
    if (connectedSocket.data.user.id === userId) {
      connectedSocket.emit(eventName, payload);
    }
  });
};

// Remove expired requests
const removeExpiredRequests = () => {
  const now = Date.now();

  for (const [requestId, request] of pendingRequests.entries()) {
    if (request.expiresAt <= now) {
      pendingRequests.delete(requestId);
    }
  }
};

const configureSocket = (io) => {
  // AUTHENTICATION
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentication required"));
      }

      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET,
        { algorithms: ["HS256"] }
      );

      if (!decoded.userId) {
        return next(new Error("Invalid authentication token"));
      }

      const user = await User.findById(decoded.userId);

      if (!user) {
        return next(new Error("User account not found"));
      }

      socket.data.user = {
        id: user._id.toString(),
        username: user.username,
      };

      next();
    } catch (error) {
      next(new Error("Invalid or expired authentication token"));
    }
  });

  io.on("connection", (socket) => {
    console.log(`Socket connected: ${socket.data.user.username}`);

    // JOIN ROOM
    socket.on("room:join", async (data) => {
      try {
        const { roomCode } = data || {};

        if (
          typeof roomCode !== "string" ||
          !/^[A-Za-z0-9]{8}$/.test(roomCode.trim())
        ) {
          return socket.emit("room:error", {
            message: "Valid room code is required",
          });
        }

        const normalizedCode = roomCode.trim().toUpperCase();

        const room = await Room.findOne({
          roomCode: normalizedCode,
        }).populate("participants.user", "username");

        if (!room) {
          return socket.emit("room:error", {
            message: "Room not found",
          });
        }

        const membership = room.participants.find(
          (participant) =>
            participant.user &&
            participant.user._id.toString() === socket.data.user.id
        );

        if (!membership) {
          return socket.emit("room:error", {
            message: "You are not a member of this room",
          });
        }

        if (socket.data.roomCode) {
          const previousRoomCode = socket.data.roomCode;
          await socket.leave(previousRoomCode);
          await broadcastParticipants(io, previousRoomCode);
        }

        await socket.join(normalizedCode);
        socket.data.roomCode = normalizedCode;

        const participants = await getOnlineParticipants(
          io,
          normalizedCode
        );

        socket.emit("room:joined", {
          success: true,
          message: "Successfully joined the watch party",
          room: {
            roomName: room.roomName,
            roomCode: room.roomCode,
            isPrivate: room.isPrivate,
            currentVideoId: room.currentVideoId,
            playbackState: room.playbackState,
            currentTime: getCurrentPosition(room),
            playbackStartedAt: room.playbackStartedAt,
            participants,
          },
        });

        await broadcastParticipants(io, normalizedCode);
      } catch (error) {
        console.error("Room join error:", error.message);

        socket.emit("room:error", {
          message: "Unable to join room",
        });
      }
    });

    // PLAYBACK SYNCHRONIZATION
    socket.on("playback:sync", async (data) => {
      try {
        const authorization = await getAuthorizedRoom(
          socket,
          data?.roomCode
        );

        if (!authorization) {
          return socket.emit("playback:error", {
            message: "Room membership verification failed",
          });
        }

        socket.emit(
          "playback:sync:state",
          getPlaybackState(authorization.room)
        );
      } catch (error) {
        console.error("Playback sync error:", error.message);

        socket.emit("playback:error", {
          message: "Unable to synchronize playback",
        });
      }
    });

    // HOST AND MODERATOR PLAYBACK COMMANDS
    socket.on("playback:command", async (data) => {
      try {
        const { roomCode, action, currentTime, videoId } = data || {};

        const authorization = await getAuthorizedRoom(
          socket,
          roomCode
        );

        if (!authorization) {
          return socket.emit("playback:error", {
            message: "Room membership verification failed",
          });
        }

        const { room, membership } = authorization;

        if (
          membership.role !== "Host" &&
          membership.role !== "Moderator"
        ) {
          return socket.emit("playback:error", {
            message: "Only Host or Moderator can control playback",
          });
        }

        if (!["play", "pause", "seek", "video"].includes(action)) {
          return socket.emit("playback:error", {
            message: "Invalid playback action",
          });
        }

        const result = await applyPlaybackCommand(
          room,
          action,
          currentTime,
          videoId
        );

        if (result.error) {
          return socket.emit("playback:error", {
            message: result.error,
          });
        }

        io.to(room.roomCode).emit("playback:updated", {
          action,
          ...getPlaybackState(room),
          updatedBy: {
            userId: socket.data.user.id,
            username: socket.data.user.username,
            role: membership.role,
          },
        });
      } catch (error) {
        console.error("Playback command error:", error.message);

        socket.emit("playback:error", {
          message: "Unable to update playback",
        });
      }
    });

    // PARTICIPANT PLAYBACK REQUEST
    socket.on("playback:request", async (data) => {
      try {
        removeExpiredRequests();

        const { roomCode, action, currentTime, videoId } = data || {};

        const authorization = await getAuthorizedRoom(
          socket,
          roomCode
        );

        if (!authorization) {
          return socket.emit("playback:error", {
            message: "Room membership verification failed",
          });
        }

        if (authorization.membership.role !== "Participant") {
          return socket.emit("playback:error", {
            message: "Only participants can send playback requests",
          });
        }

        if (!["play", "pause", "seek", "video"].includes(action)) {
          return socket.emit("playback:error", {
            message: "Invalid playback request",
          });
        }

        if (
          action === "seek" &&
          (
            typeof currentTime !== "number" ||
            !Number.isFinite(currentTime) ||
            currentTime < 0 ||
            currentTime > 86400
          )
        ) {
          return socket.emit("playback:error", {
            message: "Invalid requested position",
          });
        }

        if (
          action === "video" &&
          (
            typeof videoId !== "string" ||
            !/^[A-Za-z0-9_-]{11}$/.test(videoId)
          )
        ) {
          return socket.emit("playback:error", {
            message: "Invalid requested video",
          });
        }

        const room = authorization.room;

        const pendingCount = [...pendingRequests.values()].filter(
          (request) => request.roomCode === room.roomCode
        ).length;

        if (pendingCount >= MAX_PENDING_PER_ROOM) {
          return socket.emit("playback:error", {
            message: "Too many pending requests. Try again later.",
          });
        }

        const requestId = crypto.randomUUID();

        const request = {
          requestId,
          roomCode: room.roomCode,
          action,
          currentTime: action === "seek" ? currentTime : undefined,
          videoId: action === "video" ? videoId : undefined,
          requestedBy: {
            userId: socket.data.user.id,
            username: socket.data.user.username,
          },
          requestedAt: new Date(),
          expiresAt: Date.now() + REQUEST_EXPIRY,
        };

        pendingRequests.set(requestId, request);

        // Notify only currently connected Hosts and Moderators
        const connectedSockets = await io
          .in(room.roomCode)
          .fetchSockets();

        const controllers = new Set(
          room.participants
            .filter(
              (participant) =>
                participant.role === "Host" ||
                participant.role === "Moderator"
            )
            .map((participant) => participant.user.toString())
        );

        connectedSockets.forEach((connectedSocket) => {
          if (controllers.has(connectedSocket.data.user.id)) {
            connectedSocket.emit(
              "playback:request:received",
              {
                requestId,
                action: request.action,
                currentTime: request.currentTime,
                videoId: request.videoId,
                requestedBy: request.requestedBy,
                requestedAt: request.requestedAt,
                expiresAt: request.expiresAt,
              }
            );
          }
        });

        socket.emit("playback:request:sent", {
          requestId,
          message: "Your playback request was sent for approval.",
        });
      } catch (error) {
        console.error("Playback request error:", error.message);

        socket.emit("playback:error", {
          message: "Unable to send playback request",
        });
      }
    });

    // APPROVE PLAYBACK REQUEST
    socket.on("playback:request:approve", async (data) => {
      try {
        removeExpiredRequests();

        const { roomCode, requestId } = data || {};

        const authorization = await getAuthorizedRoom(
          socket,
          roomCode
        );

        if (!authorization) {
          return socket.emit("playback:error", {
            message: "Room membership verification failed",
          });
        }

        const { room, membership } = authorization;

        if (
          membership.role !== "Host" &&
          membership.role !== "Moderator"
        ) {
          return socket.emit("playback:error", {
            message: "Only Host or Moderator can approve requests",
          });
        }

        const request = pendingRequests.get(requestId);

        if (
          !request ||
          request.roomCode !== room.roomCode ||
          request.expiresAt <= Date.now()
        ) {
          pendingRequests.delete(requestId);

          return socket.emit("playback:error", {
            message: "This playback request has expired or no longer exists",
          });
        }

        // Confirm the requester is still a room member
        const requesterIsMember = room.participants.some(
          (participant) =>
            participant.user.toString() === request.requestedBy.userId
        );

        if (!requesterIsMember) {
          pendingRequests.delete(requestId);

          return socket.emit("playback:error", {
            message: "The requesting participant is no longer in this room",
          });
        }

        const result = await applyPlaybackCommand(
          room,
          request.action,
          request.currentTime,
          request.videoId
        );

        if (result.error) {
          return socket.emit("playback:error", {
            message: result.error,
          });
        }

        pendingRequests.delete(requestId);

        io.to(room.roomCode).emit("playback:updated", {
          action: request.action,
          ...getPlaybackState(room),
          updatedBy: {
            userId: socket.data.user.id,
            username: socket.data.user.username,
            role: membership.role,
          },
        });

        const decision = {
          requestId,
          status: "approved",
          message: "Your playback request was approved.",
        };

        await notifyUserInRoom(
          io,
          room.roomCode,
          request.requestedBy.userId,
          "playback:request:decision",
          decision
        );

        socket.emit("playback:request:processed", {
          requestId,
          status: "approved",
        });
      } catch (error) {
        console.error("Request approval error:", error.message);

        socket.emit("playback:error", {
          message: "Unable to approve playback request",
        });
      }
    });

    // REJECT PLAYBACK REQUEST
    socket.on("playback:request:reject", async (data) => {
      try {
        removeExpiredRequests();

        const { roomCode, requestId } = data || {};

        const authorization = await getAuthorizedRoom(
          socket,
          roomCode
        );

        if (!authorization) {
          return socket.emit("playback:error", {
            message: "Room membership verification failed",
          });
        }

        const { room, membership } = authorization;

        if (
          membership.role !== "Host" &&
          membership.role !== "Moderator"
        ) {
          return socket.emit("playback:error", {
            message: "Only Host or Moderator can reject requests",
          });
        }

        const request = pendingRequests.get(requestId);

        if (
          !request ||
          request.roomCode !== room.roomCode ||
          request.expiresAt <= Date.now()
        ) {
          pendingRequests.delete(requestId);

          return socket.emit("playback:error", {
            message: "This playback request has expired or no longer exists",
          });
        }

        pendingRequests.delete(requestId);

        await notifyUserInRoom(
          io,
          room.roomCode,
          request.requestedBy.userId,
          "playback:request:decision",
          {
            requestId,
            status: "rejected",
            message: "Your playback request was rejected.",
          }
        );

        socket.emit("playback:request:processed", {
          requestId,
          status: "rejected",
        });
      } catch (error) {
        console.error("Request rejection error:", error.message);

        socket.emit("playback:error", {
          message: "Unable to reject playback request",
        });
      }
    });

    // REAL-TIME CHAT
    socket.on("chat:send", async (data) => {
      try {
        const authorization = await getAuthorizedRoom(
          socket,
          data?.roomCode
        );

        if (!authorization) {
          return socket.emit("chat:error", {
            message: "Room membership verification failed",
          });
        }

        if (
          typeof data?.message !== "string" ||
          !data.message.trim() ||
          data.message.trim().length > 500
        ) {
          return socket.emit("chat:error", {
            message: "Message must contain 1 to 500 characters",
          });
        }

        const message = {
          id: crypto.randomUUID(),
          username: socket.data.user.username,
          userId: socket.data.user.id,
          message: data.message.trim(),
          timestamp: new Date(),
        };

        io.to(socket.data.roomCode).emit("chat:message", message);
      } catch (error) {
        console.error("Chat error:", error.message);

        socket.emit("chat:error", {
          message: "Unable to send message",
        });
      }
    });

    // DISCONNECT
    socket.on("disconnect", async (reason) => {
      console.log(
        `Socket disconnected: ${socket.data.user.username} - ${reason}`
      );

      if (socket.data.roomCode) {
        await broadcastParticipants(io, socket.data.roomCode);
      }
    });
  });
};

module.exports = configureSocket;
