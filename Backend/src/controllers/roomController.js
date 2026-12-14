
const mongoose = require("mongoose");
const Room = require("../models/Room");
const crypto = require("crypto");

// Generate a unique room code
const generateRoomCode = () => {
  return crypto.randomBytes(4).toString("hex").toUpperCase();
};

// CREATE ROOM
const createRoom = async (req, res) => {
  try {
    const { roomName, isPrivate } = req.body;

    if (
      typeof roomName !== "string" ||
      !roomName.trim() ||
      roomName.trim().length > 60
    ) {
      return res.status(400).json({
        success: false,
        message: "Room name must contain 1 to 60 characters",
      });
    }

    if (
      isPrivate !== undefined &&
      typeof isPrivate !== "boolean"
    ) {
      return res.status(400).json({
        success: false,
        message: "isPrivate must be true or false",
      });
    }

    let roomCode;
    let existingRoom;

    do {
      roomCode = generateRoomCode();
      existingRoom = await Room.findOne({ roomCode });
    } while (existingRoom);

    const room = await Room.create({
      roomName: roomName.trim(),
      roomCode,
      host: req.user.id,
      participants: [
        {
          user: req.user.id,
          role: "Host",
        },
      ],
      isPrivate: isPrivate !== undefined ? isPrivate : true,
    });

    return res.status(201).json({
      success: true,
      message: "Watch party room created successfully",
      room: {
        id: room._id,
        roomName: room.roomName,
        roomCode: room.roomCode,
        host: room.host,
        participants: room.participants,
        isPrivate: room.isPrivate,
      },
    });
  } catch (error) {
    console.error("Room creation error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to create room",
    });
  }
};

// JOIN ROOM
const joinRoom = async (req, res) => {
  try {
    const { roomCode } = req.body;

    if (
      typeof roomCode !== "string" ||
      !roomCode.trim() ||
      !/^[A-Za-z0-9]{8}$/.test(roomCode.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid 8-character room code is required",
      });
    }

    const room = await Room.findOne({
      roomCode: roomCode.trim().toUpperCase(),
    });

    if (!room) {
      return res.status(404).json({
        success: false,
        message: "Room not found. Please check the room code.",
      });
    }

    const existingParticipant = room.participants.find(
      (participant) =>
        participant.user.toString() === req.user.id.toString()
    );

    if (existingParticipant) {
      return res.status(200).json({
        success: true,
        message: "You are already a member of this room",
        room: {
          id: room._id,
          roomName: room.roomName,
          roomCode: room.roomCode,
          role: existingParticipant.role,
          participantCount: room.participants.length,
        },
      });
    }

    room.participants.push({
      user: req.user.id,
      role: "Participant",
    });

    await room.save();

    return res.status(200).json({
      success: true,
      message: "Joined room successfully",
      room: {
        id: room._id,
        roomName: room.roomName,
        roomCode: room.roomCode,
        role: "Participant",
        participantCount: room.participants.length,
      },
    });
  } catch (error) {
    console.error("Join room error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to join room",
    });
  }
};

// PROMOTE PARTICIPANT TO MODERATOR
const promoteParticipant = async (req, res) => {
  try {
    const { roomCode, participantId } = req.body;

    if (
      typeof roomCode !== "string" ||
      !roomCode.trim() ||
      typeof participantId !== "string" ||
      !mongoose.Types.ObjectId.isValid(participantId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid room code and participant ID are required",
      });
    }

    const room = await Room.findOne({
      roomCode: roomCode.trim().toUpperCase(),
    });

    if (!room) {
      return res.status(404).json({
        success: false,
        message: "Room not found",
      });
    }

    if (room.host.toString() !== req.user.id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the Host can promote participants",
      });
    }

    const participant = room.participants.find(
      (member) => member.user.toString() === participantId
    );

    if (!participant) {
      return res.status(404).json({
        success: false,
        message: "Participant not found in this room",
      });
    }

    if (participant.role !== "Participant") {
      return res.status(400).json({
        success: false,
        message: "Only Participants can be promoted",
      });
    }

    participant.role = "Moderator";

    await room.save();

    await broadcastRoomParticipants(req, room.roomCode);

    return res.status(200).json({
      success: true,
      message: "Participant promoted to Moderator successfully",
      participant: {
        userId: participant.user.toString(),
        role: participant.role,
      },
    });
  } catch (error) {
    console.error("Promotion error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to promote participant",
    });
  }
};

// DEMOTE MODERATOR TO PARTICIPANT
const demoteModerator = async (req, res) => {
  try {
    const { roomCode, participantId } = req.body;

    if (
      typeof roomCode !== "string" ||
      !roomCode.trim() ||
      typeof participantId !== "string" ||
      !mongoose.Types.ObjectId.isValid(participantId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid room code and participant ID are required",
      });
    }

    const room = await Room.findOne({
      roomCode: roomCode.trim().toUpperCase(),
    });

    if (!room) {
      return res.status(404).json({
        success: false,
        message: "Room not found",
      });
    }

    if (room.host.toString() !== req.user.id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the Host can demote moderators",
      });
    }

    const participant = room.participants.find(
      (member) => member.user.toString() === participantId
    );

    if (!participant) {
      return res.status(404).json({
        success: false,
        message: "Participant not found in this room",
      });
    }

    if (participant.role !== "Moderator") {
      return res.status(400).json({
        success: false,
        message: "This user is not a Moderator",
      });
    }

    participant.role = "Participant";

    await room.save();

    await broadcastRoomParticipants(req, room.roomCode);

    return res.status(200).json({
      success: true,
      message: "Moderator demoted to Participant successfully",
      participant: {
        userId: participant.user.toString(),
        role: participant.role,
      },
    });
  } catch (error) {
    console.error("Demotion error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to demote moderator",
    });
  }
};

// REMOVE PARTICIPANT FROM ROOM
const removeParticipant = async (req, res) => {
  try {
    const { roomCode, participantId } = req.body;

    if (
      typeof roomCode !== "string" ||
      !roomCode.trim() ||
      typeof participantId !== "string" ||
      !mongoose.Types.ObjectId.isValid(participantId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid room code and participant ID are required",
      });
    }

    const room = await Room.findOne({
      roomCode: roomCode.trim().toUpperCase(),
    });

    if (!room) {
      return res.status(404).json({
        success: false,
        message: "Room not found",
      });
    }

    if (room.host.toString() !== req.user.id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the Host can remove participants",
      });
    }

    if (room.host.toString() === participantId) {
      return res.status(400).json({
        success: false,
        message: "The Host cannot remove themselves",
      });
    }

    const participantExists = room.participants.some(
      (member) => member.user.toString() === participantId
    );

    if (!participantExists) {
      return res.status(404).json({
        success: false,
        message: "Participant not found in this room",
      });
    }

    room.participants = room.participants.filter(
      (member) => member.user.toString() !== participantId
    );

    await room.save();

    // Disconnect all active sockets belonging to this user in this room.
    const io = req.app.get("io");

    if (io) {
      const connectedSockets = await io
        .in(room.roomCode)
        .fetchSockets();

      for (const connectedSocket of connectedSockets) {
        if (connectedSocket.data.user.id === participantId) {
          connectedSocket.emit("room:removed", {
            message: "You have been removed from this watch party.",
          });

          connectedSocket.data.roomCode = null;
          await connectedSocket.leave(room.roomCode);
        }
      }
    }

    await broadcastRoomParticipants(req, room.roomCode);

    return res.status(200).json({
      success: true,
      message: "Participant removed from the room successfully",
      participantId,
    });
  } catch (error) {
    console.error("Remove participant error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to remove participant",
    });
  }
};

// Broadcast updated online participants
const broadcastRoomParticipants = async (req, roomCode) => {
  const io = req.app.get("io");

  if (!io) return;

  const connectedSockets = await io.in(roomCode).fetchSockets();

  const onlineUserIds = new Set(
    connectedSockets.map((socket) => socket.data.user.id)
  );

  const room = await Room.findOne({ roomCode }).populate(
    "participants.user",
    "username"
  );

  if (!room) return;

  const participants = room.participants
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

  io.to(roomCode).emit("room:participants", {
    participants,
    count: participants.length,
  });
};

module.exports = {
  createRoom,
  joinRoom,
  promoteParticipant,
  demoteModerator,
  removeParticipant,
};
