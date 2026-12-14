
const { z } = require("zod");

const registerSchema = z.object({
  username: z.string()
    .trim()
    .min(3, "Username must contain at least 3 characters")
    .max(30, "Username cannot exceed 30 characters"),

  email: z.string()
    .trim()
    .email("Enter a valid email address")
    .max(254)
    .transform((value) => value.toLowerCase()),

  password: z.string()
    .min(8, "Password must contain at least 8 characters")
    .max(72, "Password is too long"),
});

const loginSchema = z.object({
  email: z.string()
    .trim()
    .email("Enter a valid email address")
    .max(254)
    .transform((value) => value.toLowerCase()),

  password: z.string()
    .min(1, "Password is required")
    .max(72),
});

module.exports = {
  registerSchema,
  loginSchema,
};
