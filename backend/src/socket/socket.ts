// socket/socket.ts

import { Server } from "socket.io";

export default (io: Server): void => {
  io.on("connection", (socket) => {
    console.log("🟢 user connected:", socket.id);

    // 👤 User individual room
    socket.on("join-user", (userId: string) => {
      socket.join(userId);
      console.log(`👤 User joined individual room: ${userId}`);
    });

    // 💬 Quote rooms for real-time comments
    socket.on("join-quote", (quoteId: string) => {
      socket.join(`quote-${quoteId}`);
      console.log(`💬 User connected to quote room: quote-${quoteId}`);
    });

    socket.on("leave-quote", (quoteId: string) => {
      socket.leave(`quote-${quoteId}`);
      console.log(`💬 User left quote room: quote-${quoteId}`);
    });

    /**
     * =========================
     * NOTIFICATIONS
     * =========================
     */
    socket.on("send-notification", ({ toUserId, notification }: { toUserId: string; notification: any }) => {
      io.to(toUserId).emit("notification", notification);
    });

    /**
     * =========================
     * DISCONNECT
     * =========================
     */
    socket.on("disconnect", () => {
      console.log("🔴 user disconnected:", socket.id);
    });
  });
};
