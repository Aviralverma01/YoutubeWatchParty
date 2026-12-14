
import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Lock, Globe, Play, Users } from "lucide-react";
import toast from "react-hot-toast";
import { createRoom } from "../services/roomService";

function CreateRoom() {
  const navigate = useNavigate();

  const [roomName, setRoomName] = useState("");
  const [isPrivate, setIsPrivate] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!sessionStorage.getItem("token")) {
      toast.error("Please log in first.");
      navigate("/login");
      return;
    }

    if (!roomName.trim()) {
      toast.error("Please enter a room name.");
      return;
    }

    try {
      setLoading(true);

      const result = await createRoom({
        roomName: roomName.trim(),
        isPrivate,
      });

      toast.success("Watch party created!");

      navigate(`/room/${result.room.roomCode}`);
    } catch (error) {
      toast.error(error.message || "Room creation failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080607] text-white flex items-center justify-center px-5 py-12 relative overflow-hidden">
      <div className="auth-glow auth-glow-one" />
      <div className="auth-glow auth-glow-two" />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="auth-card w-full max-w-lg relative z-10"
      >
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-gray-400 hover:text-white text-sm mb-8 transition"
        >
          <ArrowLeft size={17} />
          Back to Home
        </Link>

        <div className="auth-main-icon mb-6">
          <Play size={27} fill="currentColor" />
        </div>

        <p className="text-red-400 text-xs font-bold tracking-[0.2em] uppercase mb-3">
          Start watching together
        </p>

        <h1 className="text-3xl font-bold mb-3">
          Create Your Room
        </h1>

        <p className="text-gray-400 text-sm mb-8">
          Set up your own watch party and invite your friends.
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="auth-label">Room Name</label>

            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="e.g. Friday Movie Night"
              maxLength={60}
              className="auth-input w-full h-[53px] px-4 rounded-xl border border-white/10 bg-white/[0.035] focus:border-red-500 focus:ring-2 focus:ring-red-500/10 transition"
              required
            />
          </div>

          <div>
            <label className="auth-label mb-3">Room Privacy</label>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsPrivate(true)}
                className={`p-4 rounded-xl border text-left transition ${
                  isPrivate
                    ? "border-red-500 bg-red-500/10"
                    : "border-white/10 bg-white/[0.03]"
                }`}
              >
                <Lock
                  size={20}
                  className={isPrivate ? "text-red-400" : "text-gray-400"}
                />
                <p className="font-semibold text-sm mt-3">Private</p>
                <p className="text-xs text-gray-500 mt-1">
                  Join using room code
                </p>
              </button>

              <button
                type="button"
                onClick={() => setIsPrivate(false)}
                className={`p-4 rounded-xl border text-left transition ${
                  !isPrivate
                    ? "border-red-500 bg-red-500/10"
                    : "border-white/10 bg-white/[0.03]"
                }`}
              >
                <Globe
                  size={20}
                  className={!isPrivate ? "text-red-400" : "text-gray-400"}
                />
                <p className="font-semibold text-sm mt-3">Public</p>
                <p className="text-xs text-gray-500 mt-1">
                  Room is marked public
                </p>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 p-4 rounded-xl bg-red-500/[0.06] border border-red-500/15">
            <Users className="text-red-400 shrink-0" size={20} />
            <p className="text-xs text-gray-400">
              You will automatically become the host and can manage
              participants and playback permissions.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="auth-submit w-full flex items-center justify-center gap-2"
          >
            {loading ? "Creating Room..." : "Create Watch Party"}
            {!loading && <Play size={17} fill="currentColor" />}
          </button>
        </form>
      </motion.div>
    </div>
  );
}

export default CreateRoom;
