
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { useNavigate, useParams } from "react-router-dom";
import YouTubePlayer from "../components/YouTubePlayer.jsx";

import {
  Users,
  MessageCircle,
  Settings,
  Copy,
  Crown,
  Send,
  Radio,
  ArrowLeft,
  Link2,
  ShieldCheck,
  Play,
  Pause,
  Video,
  Clock,
  Check,
  X,
  UserPlus,
  UserMinus,
  Trash2,
} from "lucide-react";

import toast from "react-hot-toast";
import { createSocketConnection } from "../socket/socket";
import { getToken } from "../services/authService";

import {
  promoteParticipant,
  demoteModerator,
  removeParticipant,
} from "../services/roomService";

function WatchRoom() {
  const { roomId } = useParams();
  const navigate = useNavigate();

  const socketRef = useRef(null);
  const playerRef = useRef(null);
  const roleRef = useRef("Participant");
  const videoIdRef = useRef("");
  const playerReadyRef = useRef(false);

  const [roomInfo, setRoomInfo] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [socketStatus, setSocketStatus] = useState("Connecting...");

  const [videoId, setVideoId] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [playerReady, setPlayerReady] = useState(false);

  const [seekPosition, setSeekPosition] = useState("0");

  const [messages, setMessages] = useState([
    {
      id: "welcome",
      username: "System",
      message: "Welcome to your watch party!",
      system: true,
    },
  ]);

  const [messageInput, setMessageInput] = useState("");
  const [playbackRequests, setPlaybackRequests] = useState([]);
  const [busyParticipant, setBusyParticipant] = useState(null);

  const [currentUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });

  const currentUserId = String(
    currentUser?.id || currentUser?._id || ""
  );

  const currentRole =
    participants.find(
      (participant) =>
        String(participant.userId) === currentUserId
    )?.role || "Participant";

  roleRef.current = currentRole;
  videoIdRef.current = videoId;
  playerReadyRef.current = playerReady;

  const canControlPlayback =
    currentRole === "Host" || currentRole === "Moderator";

  const isHost = currentRole === "Host";

  // Apply authoritative playback state from server.
  const applyPlaybackState = useCallback((state) => {
    if (!state) return;

    const incomingVideoId = state.currentVideoId || "";
    const videoChanged =
      incomingVideoId &&
      incomingVideoId !== videoIdRef.current;

    if (videoChanged) {
      setVideoId(incomingVideoId);
      return;
    }

    setRoomInfo((previous) =>
      previous
        ? {
            ...previous,
            currentVideoId: incomingVideoId,
            playbackState: state.playbackState,
            currentTime: state.currentTime,
            playbackStartedAt: state.playbackStartedAt,
          }
        : previous
    );

    const expectedPosition = Number(state.currentTime) || 0;

    setSeekPosition(String(Math.floor(expectedPosition)));

    if (!playerRef.current || !playerReadyRef.current) {
      return;
    }

    const actualPosition = playerRef.current.getCurrentTime();
    const difference = Math.abs(actualPosition - expectedPosition);

    if (difference > 1.5) {
      playerRef.current.seekTo(expectedPosition);
    }

    if (state.playbackState === "playing") {
      playerRef.current.play();
    } else {
      playerRef.current.pause();
    }
  }, []);

  const requestPlaybackSync = useCallback(() => {
    const socket = socketRef.current;

    if (!socket?.connected) return;

    socket.emit("playback:sync", {
      roomCode: roomId,
    });
  }, [roomId]);

  // Socket connection and event listeners.
  useEffect(() => {
    const token = getToken();

    if (!token) {
      toast.error("Please log in to access this room.");
      navigate("/login");
      return;
    }

    let roomSocket;

    try {
      roomSocket = createSocketConnection(token);
      socketRef.current = roomSocket;

      roomSocket.on("connect", () => {
        setSocketStatus("Connected");

        roomSocket.emit("room:join", {
          roomCode: roomId,
        });
      });

      roomSocket.on("connect_error", (error) => {
        setSocketStatus("Connection failed");
        toast.error(error.message || "Connection failed");
      });

      roomSocket.on("room:joined", (data) => {
        setRoomInfo(data.room);
        setParticipants(data.room.participants || []);

        if (data.room.currentVideoId) {
          setVideoId(data.room.currentVideoId);
        }

        setSeekPosition(
          String(Math.floor(data.room.currentTime || 0))
        );

        roomSocket.emit("playback:sync", {
          roomCode: roomId,
        });

        toast.success("Connected to watch party!");
      });

      roomSocket.on("room:error", (data) => {
        setSocketStatus("Room access denied");
        toast.error(data.message || "Unable to access room");
      });

      roomSocket.on("room:participants", (data) => {
        setParticipants(data.participants || []);
      });

      // A participant removed by the Host must leave the room.
      roomSocket.on("room:removed", (data) => {
        toast.error(
          data?.message || "You have been removed from this room."
        );

        navigate("/");
      });

      // Playback synchronization.
      roomSocket.on("playback:sync:state", applyPlaybackState);
      roomSocket.on("playback:updated", applyPlaybackState);

      roomSocket.on("playback:error", (data) => {
        toast.error(data.message || "Playback action rejected");
      });

      // Incoming playback requests.
      roomSocket.on("playback:request:received", (request) => {
        if (
          roleRef.current !== "Host" &&
          roleRef.current !== "Moderator"
        ) {
          return;
        }

        setPlaybackRequests((previous) => {
          if (
            previous.some(
              (item) => item.requestId === request.requestId
            )
          ) {
            return previous;
          }

          return [...previous, request];
        });

        toast("A participant requested a playback change.");
      });

      roomSocket.on("playback:request:sent", (data) => {
        toast.success(data.message || "Playback request sent.");
      });

      roomSocket.on("playback:request:processed", (data) => {
        setPlaybackRequests((previous) =>
          previous.filter(
            (request) => request.requestId !== data.requestId
          )
        );

        toast.success(
          data.status === "approved"
            ? "Playback request approved."
            : "Playback request rejected."
        );
      });

      roomSocket.on("playback:request:decision", (data) => {
        toast(
          data.message ||
            (data.status === "approved"
              ? "Your request was approved."
              : "Your request was rejected.")
        );
      });

      // Real-time chat.
      roomSocket.on("chat:message", (message) => {
        setMessages((previous) => {
          if (
            previous.some(
              (item) => item.id === message.id
            )
          ) {
            return previous;
          }

          return [
            ...previous,
            {
              ...message,
              system: false,
            },
          ];
        });
      });

      roomSocket.on("chat:error", (data) => {
        toast.error(data.message || "Unable to send chat message");
      });

      roomSocket.on("disconnect", () => {
        setSocketStatus("Disconnected");
      });

      roomSocket.io.on("reconnect", () => {
        setSocketStatus("Connected");

        roomSocket.emit("room:join", {
          roomCode: roomId,
        });
      });
    } catch (error) {
      setSocketStatus("Connection failed");
      toast.error(error.message || "Unable to connect");
    }

    return () => {
      if (roomSocket) {
        roomSocket.disconnect();
        roomSocket.io.removeAllListeners("reconnect");
      }

      socketRef.current = null;
    };
  }, [roomId, navigate, applyPlaybackState]);

  // Periodic playback synchronization.
  useEffect(() => {
    const syncInterval = setInterval(() => {
      requestPlaybackSync();
    }, 3000);

    return () => clearInterval(syncInterval);
  }, [requestPlaybackSync]);

  useEffect(() => {
    setPlayerReady(false);
    playerReadyRef.current = false;
  }, [videoId]);

  // Extract YouTube video ID.
  const extractVideoId = (url) => {
    try {
      const parsedUrl = new URL(url);
      const hostname = parsedUrl.hostname.toLowerCase();

      if (hostname === "youtu.be") {
        return parsedUrl.pathname.split("/")[1];
      }

      if (
        hostname === "youtube.com" ||
        hostname === "www.youtube.com" ||
        hostname === "m.youtube.com"
      ) {
        if (parsedUrl.pathname === "/watch") {
          return parsedUrl.searchParams.get("v");
        }

        if (
          parsedUrl.pathname.startsWith("/embed/") ||
          parsedUrl.pathname.startsWith("/shorts/")
        ) {
          return parsedUrl.pathname.split("/")[2];
        }
      }

      return null;
    } catch {
      return null;
    }
  };

  const sendPlaybackAction = (action, extra = {}) => {
    const socket = socketRef.current;

    if (!socket?.connected) {
      toast.error("Not connected to the watch party.");
      return;
    }

    const payload = {
      roomCode: roomId,
      action,
      ...extra,
    };

    if (canControlPlayback) {
      socket.emit("playback:command", payload);
    } else {
      socket.emit("playback:request", payload);
    }
  };

  const handleLoadVideo = (event) => {
    event.preventDefault();

    const extractedId = extractVideoId(videoUrl.trim());

    if (
      !extractedId ||
      !/^[A-Za-z0-9_-]{11}$/.test(extractedId)
    ) {
      toast.error("Please enter a valid YouTube video URL.");
      return;
    }

    sendPlaybackAction("video", {
      videoId: extractedId,
    });

    setVideoUrl("");
  };

  const handlePlay = () => {
    const currentTime =
      playerRef.current?.getCurrentTime() || 0;

    sendPlaybackAction("play", { currentTime });
  };

  const handlePause = () => {
    const currentTime =
      playerRef.current?.getCurrentTime() || 0;

    sendPlaybackAction("pause", { currentTime });
  };

  const handleSeek = () => {
    const position = Number(seekPosition);

    if (
      !Number.isFinite(position) ||
      position < 0 ||
      position > 86400
    ) {
      toast.error("Enter a valid position in seconds.");
      return;
    }

    sendPlaybackAction("seek", {
      currentTime: position,
    });
  };

  const handleApproveRequest = (requestId) => {
    const socket = socketRef.current;

    if (!socket?.connected) {
      toast.error("Not connected to the room.");
      return;
    }

    socket.emit("playback:request:approve", {
      roomCode: roomId,
      requestId,
    });
  };

  const handleRejectRequest = (requestId) => {
    const socket = socketRef.current;

    if (!socket?.connected) {
      toast.error("Not connected to the room.");
      return;
    }

    socket.emit("playback:request:reject", {
      roomCode: roomId,
      requestId,
    });
  };

  // Host-only participant management.
  const handleParticipantAction = async (action, participant) => {
    if (!isHost) {
      toast.error("Only the Host can manage participants.");
      return;
    }

    const participantId = String(participant.userId || "");

    if (!participantId) {
      toast.error("Participant ID is missing.");
      return;
    }

    if (participant.role === "Host") {
      toast.error("The Host cannot be modified.");
      return;
    }

    if (busyParticipant) return;

    setBusyParticipant(participantId);

    try {
      if (action === "promote") {
        await promoteParticipant(roomId, participantId);
        toast.success(`${participant.username} promoted to Moderator.`);
      }

      if (action === "demote") {
        await demoteModerator(roomId, participantId);
        toast.success(`${participant.username} is now a Participant.`);
      }

      if (action === "remove") {
        await removeParticipant(roomId, participantId);
        toast.success(`${participant.username} removed from the room.`);
      }

      // The backend broadcasts the updated participant list.
    } catch (error) {
      toast.error(error.message || "Participant action failed.");
    } finally {
      setBusyParticipant(null);
    }
  };

  const copyInviteLink = async () => {
    const inviteLink =
      `${window.location.origin}/room/${roomId}`;

    try {
      await navigator.clipboard.writeText(inviteLink);
      toast.success("Invitation link copied!");
    } catch {
      toast.error("Unable to copy invitation link.");
    }
  };

  const handleSendMessage = (event) => {
    event.preventDefault();

    const message = messageInput.trim();

    if (!message) return;

    if (message.length > 500) {
      toast.error("Messages cannot exceed 500 characters.");
      return;
    }

    const socket = socketRef.current;

    if (!socket?.connected) {
      toast.error("Not connected to the watch party.");
      return;
    }

    socket.emit("chat:send", {
      roomCode: roomId,
      message,
    });

    setMessageInput("");
  };

  return (
    <div className="watch-room min-h-screen">
      {/* NAVBAR */}
      <header className="watch-navbar">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate("/")}
            className="text-gray-400 hover:text-white transition"
          >
            <ArrowLeft size={20} />
          </button>

          <div>
            <h1 className="text-lg font-bold text-white">
              Watch<span className="text-red-500">Together</span>
            </h1>

            <p className="text-xs text-gray-500">
              Your shared entertainment space
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm">
            <span
              className={`w-2 h-2 rounded-full ${
                socketStatus === "Connected"
                  ? "bg-green-500"
                  : "bg-red-500"
              }`}
            />

            <span className="text-gray-400 hidden sm:inline">
              {socketStatus}
            </span>
          </div>

          <button
            onClick={copyInviteLink}
            className="watch-invite-button"
          >
            <Link2 size={16} />
            <span className="hidden sm:inline">
              Invite Friends
            </span>
          </button>
        </div>
      </header>

      <main className="watch-main">
        {/* ROOM INFORMATION */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Radio size={16} className="text-red-500" />

              <span className="text-xs text-red-400 font-bold uppercase tracking-widest">
                Live Watch Party
              </span>
            </div>

            <h2 className="text-2xl font-bold text-white">
              {roomInfo?.roomName || "Connecting to room..."}
            </h2>

            <p className="text-sm text-gray-500 mt-1">
              Room Code:{" "}
              <span className="text-red-400 font-semibold">
                {roomInfo?.roomCode || roomId}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3">
            <Users size={18} className="text-red-400" />

            <span className="text-white font-semibold">
              {participants.length}
            </span>

            <span className="text-gray-500 text-sm">
              Online
            </span>
          </div>
        </div>

        <div className="watch-layout">
          {/* VIDEO SECTION */}
          <section className="video-area">
            <div className="video-player-container">
              {videoId ? (
                <YouTubePlayer
                  ref={playerRef}
                  videoId={videoId}
                  onReady={() => {
                    setPlayerReady(true);
                    playerReadyRef.current = true;
                    requestPlaybackSync();
                  }}
                  onBufferingEnd={requestPlaybackSync}
                  onError={() => {
                    toast.error(
                      "YouTube player encountered an error."
                    );
                  }}
                />
              ) : (
                <div className="w-full aspect-video flex flex-col items-center justify-center bg-black rounded-xl border border-white/10">
                  <div className="auth-main-icon mb-5">
                    <Play size={27} fill="currentColor" />
                  </div>

                  <h3 className="text-white font-semibold text-lg">
                    Ready for the show?
                  </h3>

                  <p className="text-gray-500 text-sm mt-2">
                    Add a YouTube video to start watching.
                  </p>
                </div>
              )}
            </div>

            {/* PLAYBACK CONTROLS */}
            <div className="video-information mt-5">
              <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
                <div className="flex items-center gap-2">
                  <Radio size={18} className="text-red-400" />
                  <h3 className="text-white font-semibold">
                    Playback Controls
                  </h3>
                </div>

                <span className="text-xs text-gray-500">
                  Role: {currentRole}
                </span>
              </div>

              <div className="flex flex-wrap gap-3 mb-5">
                <button
                  type="button"
                  onClick={handlePlay}
                  disabled={!videoId || socketStatus !== "Connected"}
                  className="auth-submit px-5 flex items-center gap-2"
                >
                  <Play size={16} fill="currentColor" />
                  Play
                </button>

                <button
                  type="button"
                  onClick={handlePause}
                  disabled={!videoId || socketStatus !== "Connected"}
                  className="px-5 py-3 rounded-xl border border-white/10 bg-white/[0.04] text-white hover:border-red-500/50 flex items-center gap-2 transition disabled:opacity-40"
                >
                  <Pause size={16} />
                  Pause
                </button>
              </div>

              <div>
                <label className="auth-label">
                  Seek Position (seconds)
                </label>

                <div className="flex gap-3">
                  <input
                    type="number"
                    min="0"
                    max="86400"
                    step="1"
                    value={seekPosition}
                    onChange={(event) =>
                      setSeekPosition(event.target.value)
                    }
                    placeholder="Enter seconds"
                    className="flex-1 min-w-0 bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-red-500"
                  />

                  <button
                    type="button"
                    onClick={handleSeek}
                    disabled={!videoId || socketStatus !== "Connected"}
                    className="px-5 py-3 rounded-xl bg-white/[0.06] border border-white/10 text-white hover:border-red-500/50 transition disabled:opacity-40"
                  >
                    <Clock size={17} />
                  </button>
                </div>
              </div>

              {!canControlPlayback && (
                <p className="text-xs text-gray-500 mt-4">
                  Playback actions are sent as requests for Host or Moderator approval.
                </p>
              )}

              <p className="text-xs text-gray-500 mt-3">
                Playback automatically synchronizes with the room.
              </p>
            </div>

            {/* LOAD VIDEO */}
            <div className="video-information mt-5">
              <div className="flex items-center gap-2 mb-4">
                <Video size={18} className="text-red-400" />

                <h3 className="text-white font-semibold">
                  Change YouTube Video
                </h3>
              </div>

              <form
                onSubmit={handleLoadVideo}
                className="flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="url"
                  value={videoUrl}
                  onChange={(event) =>
                    setVideoUrl(event.target.value)
                  }
                  placeholder="Paste YouTube video URL..."
                  className="flex-1 bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-red-500 transition"
                  required
                />

                <button
                  type="submit"
                  disabled={socketStatus !== "Connected"}
                  className="auth-submit px-6 flex items-center justify-center gap-2 disabled:opacity-40"
                >
                  <Play size={16} fill="currentColor" />
                  Load Video
                </button>
              </form>

              <p className="text-xs text-gray-500 mt-3">
                Supported links: YouTube watch, youtu.be, Shorts and embed URLs.
              </p>
            </div>

            {/* PLAYBACK REQUESTS */}
            {canControlPlayback && playbackRequests.length > 0 && (
              <div className="mt-5 p-5 rounded-xl bg-red-500/[0.07] border border-red-500/25">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={19} className="text-red-400" />
                    <h3 className="text-white font-semibold">
                      Playback Requests
                    </h3>
                  </div>

                  <span className="text-xs text-red-400">
                    {playbackRequests.length} pending
                  </span>
                </div>

                <div className="space-y-4">
                  {playbackRequests.map((request) => (
                    <div
                      key={request.requestId}
                      className="p-4 rounded-xl bg-black/20 border border-white/10"
                    >
                      <p className="text-sm text-gray-300 mb-3">
                        <span className="text-red-400 font-semibold">
                          {request.requestedBy?.username || "Participant"}
                        </span>{" "}
                        requested to {request.action}
                        {request.action === "seek" &&
                          ` to ${Math.floor(request.currentTime)} seconds`}
                        .
                      </p>

                      {request.action === "video" && (
                        <p className="text-xs text-gray-500 mb-3">
                          Requested video ID: {request.videoId}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            handleApproveRequest(request.requestId)
                          }
                          className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm flex items-center gap-2"
                        >
                          <Check size={16} />
                          Approve
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleRejectRequest(request.requestId)
                          }
                          className="px-4 py-2 rounded-lg border border-white/10 text-gray-300 hover:text-white text-sm flex items-center gap-2"
                        >
                          <X size={16} />
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PERMISSIONS */}
            <div className="mt-5 p-5 rounded-xl bg-white/[0.03] border border-white/10">
              <div className="flex items-center gap-2 mb-3">
                <ShieldCheck size={19} className="text-red-400" />
                <h3 className="text-white font-semibold">
                  Your Permissions
                </h3>
              </div>

              <p className="text-sm text-gray-400">
                Your role:{" "}
                <span className="text-red-400 font-semibold">
                  {currentRole}
                </span>
              </p>

              <p className="text-xs text-gray-500 mt-2">
                {canControlPlayback
                  ? "You can directly control synchronized playback and approve participant requests."
                  : "You can request playback changes from the Host or Moderator."}
              </p>
            </div>
          </section>

          {/* SIDEBAR */}
          <aside className="watch-sidebar">
            {/* PARTICIPANTS */}
            <div className="sidebar-card">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2">
                  <Users size={18} className="text-red-400" />
                  <h3 className="text-white font-semibold">
                    Participants
                  </h3>
                </div>

                <span className="text-xs text-gray-500">
                  {participants.length} online
                </span>
              </div>

              <div className="participant-list space-y-4">
                {participants.length > 0 ? (
                  participants.map((participant) => {
                    const participantId = String(participant.userId);
                    const isBusy = busyParticipant === participantId;
                    const isSelf = participantId === currentUserId;
                    const isParticipantHost = participant.role === "Host";

                    return (
                      <div
                        key={participantId}
                        className="border-b border-white/[0.06] pb-3 last:border-0"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-red-500 to-red-900 flex items-center justify-center text-white font-bold text-sm shrink-0">
                              {participant.username?.charAt(0).toUpperCase() || "U"}
                            </div>

                            <div className="min-w-0">
                              <p className="text-sm text-white truncate">
                                {participant.username}
                                {isSelf && (
                                  <span className="text-gray-500"> (You)</span>
                                )}
                              </p>

                              <p className="text-xs text-gray-500">
                                {participant.role}
                              </p>
                            </div>
                          </div>

                          {isParticipantHost && (
                            <Crown
                              size={17}
                              className="text-yellow-500 shrink-0"
                            />
                          )}

                          {participant.role === "Moderator" && (
                            <ShieldCheck
                              size={17}
                              className="text-red-400 shrink-0"
                            />
                          )}
                        </div>

                        {/* Only the Host sees management controls. */}
                        {isHost && !isParticipantHost && (
                          <div className="flex flex-wrap gap-2 mt-3 ml-12">
                            {participant.role === "Participant" && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleParticipantAction("promote", participant)
                                }
                                className="px-2.5 py-1.5 rounded-lg text-xs bg-red-600/15 border border-red-500/30 text-red-300 hover:bg-red-600/30 disabled:opacity-40 flex items-center gap-1.5"
                              >
                                <UserPlus size={13} />
                                Promote
                              </button>
                            )}

                            {participant.role === "Moderator" && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleParticipantAction("demote", participant)
                                }
                                className="px-2.5 py-1.5 rounded-lg text-xs bg-white/[0.04] border border-white/10 text-gray-300 hover:text-white disabled:opacity-40 flex items-center gap-1.5"
                              >
                                <UserMinus size={13} />
                                Demote
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleParticipantAction("remove", participant)
                              }
                              className="px-2.5 py-1.5 rounded-lg text-xs bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 disabled:opacity-40 flex items-center gap-1.5"
                            >
                              <Trash2 size={13} />
                              Remove
                            </button>
                          </div>
                        )}

                        {isBusy && (
                          <p className="text-xs text-gray-500 mt-2 ml-12">
                            Processing...
                          </p>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <p className="text-sm text-gray-500 text-center py-5">
                    Waiting for participants...
                  </p>
                )}
              </div>

              {isHost && (
                <p className="text-xs text-gray-600 mt-4">
                  You can promote, demote or remove participants.
                </p>
              )}
            </div>

            {/* REAL-TIME CHAT */}
            <div className="sidebar-card chat-card mt-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <MessageCircle size={18} className="text-red-400" />
                  <h3 className="text-white font-semibold">
                    Party Chat
                  </h3>
                </div>

                <span className="text-xs text-green-500">
                  Live
                </span>
              </div>

              <div className="chat-messages">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`mb-4 ${
                      message.system ? "text-center" : ""
                    }`}
                  >
                    {message.system ? (
                      <p className="text-xs text-gray-500 bg-white/[0.03] rounded-lg px-3 py-2">
                        {message.message}
                      </p>
                    ) : (
                      <>
                        <p className="text-xs text-red-400 font-semibold mb-1">
                          {message.username}
                          {String(message.userId) === currentUserId && (
                            <span className="text-gray-500"> (You)</span>
                          )}
                        </p>

                        <p className="text-sm text-gray-300 break-words">
                          {message.message}
                        </p>
                      </>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSendMessage}
                className="chat-input-area flex items-center gap-2"
              >
                <input
                  type="text"
                  value={messageInput}
                  onChange={(event) =>
                    setMessageInput(event.target.value)
                  }
                  placeholder="Send a message..."
                  maxLength={500}
                  className="flex-1 min-w-0 bg-white/[0.04] border border-white/10 rounded-xl px-3 py-3 text-white text-sm outline-none focus:border-red-500 transition"
                />

                <button
                  type="submit"
                  disabled={
                    !messageInput.trim() ||
                    socketStatus !== "Connected"
                  }
                  className="w-11 h-11 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 flex items-center justify-center text-white transition"
                >
                  <Send size={17} />
                </button>
              </form>

              <p className="text-xs text-gray-600 mt-3">
                Messages are shared with everyone in this room.
              </p>
            </div>

            {/* ROOM SETTINGS */}
            <div className="sidebar-card mt-5">
              <div className="flex items-center gap-2 mb-3">
                <Settings size={18} className="text-red-400" />
                <h3 className="text-white font-semibold">
                  Room Settings
                </h3>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-400">Privacy</span>

                <span className="text-white">
                  {roomInfo
                    ? roomInfo.isPrivate
                      ? "Private"
                      : "Public"
                    : "Loading..."}
                </span>
              </div>

              <button
                onClick={copyInviteLink}
                className="mt-4 w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-white/10 text-gray-300 hover:text-white hover:border-red-500/50 transition text-sm"
              >
                <Copy size={16} />
                Copy Room Invitation
              </button>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default WatchRoom;
