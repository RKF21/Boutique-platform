export type DemoAccount = {
  label: string;
  description: string;
  name: string;
  email: string;
  password: string;
  role: "GUEST" | "HOST_ADMIN";
  landing: "/trips" | "/admin";
};

// Plain constants: imported by the seed script (relative path) and by server pages.
// Only passed to the browser when DEMO_LOGINS=true.
export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    label: "Demo Guest",
    description: "Browse, book and manage trips",
    name: "Demo Guest",
    email: "guest@solenne.test",
    password: "Demo-Stay-2026!",
    role: "GUEST",
    landing: "/trips",
  },
  {
    label: "Demo Host Admin",
    description: "Operator console and reservations",
    name: "Demo Host",
    email: "host@solenne.test",
    password: "Demo-Stay-2026!",
    role: "HOST_ADMIN",
    landing: "/admin",
  },
];