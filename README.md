# Shivortex
**Smart Hyper-Integrated Voltage Observation & Real-Time Transmission Exchange**

## Developed by Omkar M. VeershaivWangi

*Monitor your power consumption in real-time. Get AI-powered predictions, alerts, and billing insights all in one place.*

[![Expo](https://img.shields.io/badge/Expo-54.x-black?logo=expo)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React%20Native-0.81-blue?logo=react)](https://reactnative.dev)
[![NeonDB](https://img.shields.io/badge/Database-NeonDB%20PostgreSQL-green?logo=postgresql)](https://neon.tech)
[![Clerk](https://img.shields.io/badge/Auth-Clerk-purple?logo=clerk)](https://clerk.dev)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-black?logo=vercel)](https://vercel.com)



---

## ✨ Features

- 📊 **Real-time Dashboard** — Live voltage, current & power readings per device
- 🤖 **AI Predictions** — Gemini-powered energy consumption forecasts & bill reduction tips
- 🔔 **Smart Alerts** — Instant notifications when anomalies are detected
- 💸 **Bill Tracking** — Monthly usage & cost summaries
- 👥 **Device Sharing** — Invite friends to monitor shared devices
- 📧 **Contact Form** — Built-in server-side email support

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Expo + React Native (Web & Mobile) |
| Routing | Expo Router (file-based) |
| Auth | Clerk |
| Database | NeonDB (PostgreSQL) + Drizzle ORM |
| AI | Google Gemini API |
| Email | Nodemailer (Gmail) |
| Deployment | Vercel (Web) / EAS (Mobile) |


## 📁 Project Structure

```
shivortex/
├── app/              # Expo Router pages
│   ├── (dashboard)/  # Protected dashboard screens
│   └── api/          # Server-side API routes
├── components/       # Reusable UI components
├── services/         # AI, alerts, billing, notifications
├── db/               # Drizzle schema & client
└── context/          # React context providers
```
