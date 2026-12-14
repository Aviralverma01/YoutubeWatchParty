
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Eye,
  EyeOff,
  User,
  Mail,
  Lock,
  ArrowRight,
  Play,
  ShieldCheck,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";
import { registerUser } from "../services/authService";

function Register() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (
      !formData.username ||
      !formData.email ||
      !formData.password ||
      !formData.confirmPassword
    ) {
      toast.error("Please fill in all fields");
      return;
    }

    if (formData.username.trim().length < 3) {
      toast.error("Username must contain at least 3 characters");
      return;
    }

    if (formData.password.length < 8) {
      toast.error("Password must contain at least 8 characters");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    try {
      setLoading(true);

      await registerUser({
        username: formData.username.trim(),
        email: formData.email.trim(),
        password: formData.password,
      });

      toast.success("Account created successfully!");
      navigate("/login");
    } catch (error) {
      toast.error(error.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page min-h-screen flex items-center justify-center px-5 py-12 relative overflow-hidden">
      <div className="auth-glow auth-glow-one" />
      <div className="auth-glow auth-glow-two" />

      <Link to="/" className="auth-brand absolute top-7 left-7 flex items-center gap-3">
        <div className="auth-brand-icon">
          <Play size={19} fill="currentColor" />
        </div>
        <span className="text-xl font-bold tracking-tight">
          Watch<span className="text-red-500">Together</span>
        </span>
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 35, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="auth-card w-full max-w-md relative z-10"
      >
        <div className="text-center mb-8">
          <div className="auth-main-icon mx-auto mb-5">
            <Users size={27} />
          </div>

          <p className="text-red-400 text-xs font-bold tracking-[0.25em] uppercase mb-3">
            Create your account
          </p>

          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-3">
            Join the Party
          </h1>

          <p className="text-gray-400 text-sm">
            Create an account and watch with your friends.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="auth-label">Username</label>
            <div className="auth-input-wrap">
              <User size={18} className="auth-input-icon" />
              <input
                type="text"
                name="username"
                value={formData.username}
                onChange={handleChange}
                placeholder="Choose a username"
                autoComplete="username"
                className="auth-input"
                minLength={3}
                maxLength={30}
                required
              />
            </div>
          </div>

          <div>
            <label className="auth-label">Email Address</label>
            <div className="auth-input-wrap">
              <Mail size={18} className="auth-input-icon" />
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="you@example.com"
                autoComplete="email"
                className="auth-input"
                required
              />
            </div>
          </div>

          <div>
            <label className="auth-label">Password</label>
            <div className="auth-input-wrap">
              <Lock size={18} className="auth-input-icon" />
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Create a strong password"
                autoComplete="new-password"
                className="auth-input"
                minLength={8}
                maxLength={72}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="auth-eye"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div>
            <label className="auth-label">Confirm Password</label>
            <div className="auth-input-wrap">
              <Lock size={18} className="auth-input-icon" />
              <input
                type="password"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                className="auth-input"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="auth-submit w-full flex items-center justify-center gap-2 mt-2"
          >
            {loading ? "Creating account..." : "Create Account"}
            {!loading && <ArrowRight size={18} />}
          </button>
        </form>

        <div className="auth-divider">
          <span>ALREADY A MEMBER?</span>
        </div>

        <p className="text-center text-sm text-gray-400">
          Already have an account?{" "}
          <Link
            to="/login"
            className="text-red-400 hover:text-red-300 font-semibold transition"
          >
            Sign in
          </Link>
        </p>

        <div className="auth-trust-row">
          <span><ShieldCheck size={14} /> Secure registration</span>
          <span><Users size={14} /> Your community</span>
        </div>
      </motion.div>

      <p className="absolute bottom-5 text-xs text-gray-600">
        Watch Together · Enjoy every moment, together.
      </p>
    </div>
  );
}

export default Register;
