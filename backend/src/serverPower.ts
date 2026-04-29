// src/serverPower.ts
import http from "http";
import { Server } from "socket.io";
import { Express } from "express";

export default function serverPower(app: Express) {
  const PORT = process.env.PORT || 5000;

  const server = http.createServer(app);

  const io = new Server(server, {
    cors: {
      origin: "http://localhost:5173",
      methods: ["GET", "POST"],
    },
  });

  app.set("io", io);

  io.on("connection", (socket) => {
    console.log("🟢 user connected:", socket.id);

    socket.on("join-user", (userId: string) => {
      socket.join(userId);
    });

    socket.on("join-quote", (quoteId: string) => {
      socket.join(`quote-${quoteId}`);
    });

    socket.on("dispatch-notification", (notif: any) => {
      io.to(notif.receiver.toString()).emit("new-notification", notif);
    });
  });

  server.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });
}
