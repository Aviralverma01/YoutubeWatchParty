
import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Play,
  Plus,
  LogIn,
  Users,
  UserPlus,
} from "lucide-react";

function Home() {
  const navigate = useNavigate();

  return (
    <main className="landing-page">
      <div className="ambient-background">
        <div className="ambient-orb orb-one"></div>
        <div className="ambient-orb orb-two"></div>
      </div>

      <nav className="navbar">
        <div
          className="brand"
          onClick={() => navigate("/")}
          style={{ cursor: "pointer" }}
        >
          <span className="brand-icon">
            <Play size={19} fill="white" />
          </span>
          <span>
            Watch<span className="brand-highlight">Together</span>
          </span>
        </div>

        <div className="nav-links">
          <a href="#features">Features</a>
          <a href="#about">About</a>
        </div>

        <div className="flex items-center gap-3">
          <button
            className="secondary-button"
            onClick={() => navigate("/login")}
          >
            <LogIn size={16} />
            Login
          </button>

          <button
            className="nav-cta"
            onClick={() => navigate("/register")}
          >
            <UserPlus size={16} />
            Sign Up
          </button>
        </div>
      </nav>

      <section className="hero-section">
        <motion.div
          className="hero-content"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
        >
          <div className="announcement">
            <Users size={14} />
            WATCH TOGETHER, FROM ANYWHERE
          </div>

          <h1>
            Your people.
            <br />
            Your videos.
            <br />
            <span>One experience.</span>
          </h1>

          <p className="hero-description">
            Create a room, invite your friends and enjoy
            synchronized YouTube videos together in real time.
          </p>

          <div className="hero-buttons">
            <button
              className="primary-button hero-primary"
              onClick={() => navigate("/create")}
            >
              <Plus size={18} />
              Create a room
            </button>

            <button
              className="secondary-button"
              onClick={() => navigate("/join")}
            >
              <LogIn size={18} />
              Join a room
            </button>
          </div>
        </motion.div>
      </section>

      <section className="features-section" id="features">
        <div className="section-heading">
          <span>WATCH PARTY FEATURES</span>
          <h2>Enjoy every moment together.</h2>
        </div>
      </section>

      <footer className="landing-footer" id="about">
        <p>WatchTogether — Made for shared moments.</p>
      </footer>
    </main>
  );
}

export default Home;
