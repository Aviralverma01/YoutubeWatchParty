
import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Users,
  KeyRound,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import { joinRoom } from "../services/roomService";

function JoinRoom() {
  const navigate = useNavigate();

  const [roomCode, setRoomCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!sessionStorage.getItem("token")) {
      toast.error("Please log in first.");
      navigate("/login");
      return;
    }

    const cleanedCode = roomCode.trim().toUpperCase();

    if (!cleanedCode) {
      toast.error("Please enter a room code.");
      return;
    }

    try {
      setLoading(true);

      const result = await joinRoom(cleanedCode);

      toast.success(result.message || "Successfully joined room!");

      navigate(`/room/${result.room.roomCode}`);
    } catch (error) {
      toast.error(error.message || "Unable to join room");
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
          <Users size={27} />
        </div>

        <p className="text-red-400 text-xs font-bold tracking-[0.2em] uppercase mb-3">
          Your friends are waiting
        </p>

        <h1 className="text-3xl font-bold mb-3">
          Join a Watch Party
        </h1>

        <p className="text-gray-400 text-sm mb-8">
          Enter the unique room code shared by your host.
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="auth-label">Room Code</label>

            <div className="auth-input-wrap">
              <KeyRound size={19} className="auth-input-icon" />

              <input
                type="text"
                value={roomCode}
                onChange={(e) =>
                  setRoomCode(e.target.value.toUpperCase())
                }
                placeholder="ENTER ROOM CODE"
                maxLength={8}
                className="auth-input tracking-[0.2em] font-bold uppercase"
                required
              />
            </div>
          </div>

          <div className="flex items-center gap-3 p-4 rounded-xl bg-red-500/[0.06] border border-red-500/15">
            <ShieldCheck className="text-red-400 shrink-0" size={20} />

            <p className="text-xs text-gray-400">
              Only valid room members can enter a watch party.
              Your access is verified securely by the server.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="auth-submit w-full flex items-center justify-center gap-2"
          >
            {loading ? "Joining Room..." : "Join Watch Party"}
            {!loading && <ArrowRight size={18} />}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-7">
          Don't have a room code?{" "}
          <Link
            to="/create"
            className="text-red-400 hover:text-red-300 font-semibold"
          >
            Create your own room
          </Link>
        </p>
      </motion.div>
    </div>
  );
}

export default JoinRoom;
