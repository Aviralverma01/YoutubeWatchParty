# WatchTogether – YouTube Watch Party System

## Introduction

WatchTogether is a web-based application that allows multiple users to watch YouTube videos together in real time. Users can create rooms, invite others, and watch videos with synchronized playback.

The application provides different user roles to manage room activities and includes a real-time chat feature for communication between participants.

## Features

- User registration and login.
- Create and join watch-party rooms.
- Share rooms using unique room codes.
- Real-time video playback synchronization.
- YouTube video integration.
- Host, Moderator, and Participant roles.
- Participant management by the host.
- Real-time chat.
- Responsive user interface.

## Technologies Used

**Frontend**
- React.js
- JavaScript
- Tailwind CSS
- React Router
- Socket.IO Client
- Framer Motion

**Backend**
- Node.js
- Express.js
- MongoDB
- Mongoose
- Socket.IO
- JWT Authentication
- bcryptjs
- Zod

## Project Structure

```text
YoutubeWatchParty/
│
├── Frontend/
│   ├── src/
│   ├── package.json
│   └── ...
│
├── Backend/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── server.js
│   └── package.json
│
└── README.md
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/Aviralverma01/YoutubeWatchParty.git
cd YoutubeWatchParty
```

### 2. Backend Setup

```bash
cd Backend
npm install
```

Create a `.env` file in the Backend folder and add the required configuration:

```env
PORT=5050
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
```

Start the backend using:

```bash
npm run dev
```

### 3. Frontend Setup

Open a new terminal and run:

```bash
cd Frontend
npm install
npm start
```

Open the local URL displayed in the terminal.

## Application Architecture

The application uses a client-server architecture.

- React handles the user interface and frontend operations.
- Express.js manages API requests and application logic.
- MongoDB stores user and room information.
- Socket.IO handles real-time communication between users.
- JWT is used for user authentication.
- The YouTube IFrame API is used to play videos.

### Real-Time Communication

When a user performs a playback action, the event is communicated through Socket.IO. The backend processes the event and shares the update with other users in the same room to maintain synchronized playback.

## User Roles

| Role | Responsibilities |
|---|---|
| Host | Creates and manages rooms and controls room activities. |
| Moderator | Helps manage the room and control video playback. |
| Participant | Joins rooms and watches videos with other users. |

## Repository

GitHub: https://github.com/Aviralverma01/YoutubeWatchParty

## Developer

**Aviral Verma**  
B.Tech Computer Science and Engineering

