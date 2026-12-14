
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
  createRoom,
  joinRoom,
  promoteParticipant,
  demoteModerator,
  removeParticipant,
} = require("../controllers/roomController");

router.post("/create", authMiddleware, createRoom);
router.post("/join", authMiddleware, joinRoom);

router.patch("/promote", authMiddleware, promoteParticipant);
router.patch("/demote", authMiddleware, demoteModerator);

router.delete("/participant", authMiddleware, removeParticipant);

module.exports = router;
