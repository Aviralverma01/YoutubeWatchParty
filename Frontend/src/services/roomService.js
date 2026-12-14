
const API_URL = "http://127.0.0.1:5000/api";

const getAuthHeaders = () => {
  const token = sessionStorage.getItem("token");

  if (!token) {
    throw new Error("Please log in before performing this action.");
  }

  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
};

const handleResponse = async (response, fallbackMessage) => {
  let data = {};

  try {
    data = await response.json();
  } catch {
    // Keep the fallback message if the response has no JSON body.
  }

  if (!response.ok) {
    throw new Error(data.message || fallbackMessage);
  }

  return data;
};

export const createRoom = async (roomData) => {
  const response = await fetch(`${API_URL}/rooms/create`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify(roomData),
  });

  return handleResponse(response, "Unable to create room");
};

export const joinRoom = async (roomCode) => {
  const response = await fetch(`${API_URL}/rooms/join`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: JSON.stringify({ roomCode }),
  });

  return handleResponse(response, "Unable to join room");
};

export const promoteParticipant = async (roomCode, participantId) => {
  const response = await fetch(`${API_URL}/rooms/promote`, {
    method: "PATCH",
    headers: getAuthHeaders(),
    body: JSON.stringify({ roomCode, participantId }),
  });

  return handleResponse(response, "Unable to promote participant");
};

export const demoteModerator = async (roomCode, participantId) => {
  const response = await fetch(`${API_URL}/rooms/demote`, {
    method: "PATCH",
    headers: getAuthHeaders(),
    body: JSON.stringify({ roomCode, participantId }),
  });

  return handleResponse(response, "Unable to demote moderator");
};

export const removeParticipant = async (roomCode, participantId) => {
  const response = await fetch(`${API_URL}/rooms/participant`, {
    method: "DELETE",
    headers: getAuthHeaders(),
    body: JSON.stringify({ roomCode, participantId }),
  });

  return handleResponse(response, "Unable to remove participant");
};
