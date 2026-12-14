
const mongoose = require("mongoose");

const participantSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: ["Host", "Moderator", "Participant"],
      default: "Participant",
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const roomSchema = new mongoose.Schema(
  {
    roomName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    roomCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    participants: {
      type: [participantSchema],
      default: [],
    },
    isPrivate: {
      type: Boolean,
      default: true,
    },
    currentVideoId: {
      type: String,
      default: "",
    },
    playbackState: {
      type: String,
      enum: ["playing", "paused"],
      default: "paused",
    },
    currentTime: {
      type: Number,
      default: 0,
      min: 0,
    },
    playbackStartedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

const Room = mongoose.model("Room", roomSchema);

module.exports = Room;
