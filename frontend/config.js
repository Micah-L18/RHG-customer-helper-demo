// Where the Express backend lives.
//
// - Web / iOS simulator / Android emulator host-loopback: localhost works for web,
//   but a physical phone running Expo Go CANNOT reach "localhost" (that's the phone).
// - On a physical device, set this to your computer's LAN IP, e.g.
//   "http://192.168.1.42:3001". Find it with `ipconfig` / `ifconfig`.
//
// You can also override at runtime with the EXPO_PUBLIC_API_URL env var.
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:3001";
