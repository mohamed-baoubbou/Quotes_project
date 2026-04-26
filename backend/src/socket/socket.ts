// socket/socket.ts

import { Server } from "socket.io";

export default (io: Server): void => {
  io.on("connection", (socket) => {

    socket.on("join-user", (userId: string) => {
      socket.join(userId);
    });

    socket.on("join-quote", (quoteId: string) => {
      socket.join(`quote-${quoteId}`);
    });

    socket.on("leave-quote", (quoteId: string) => {
      socket.leave(`quote-${quoteId}`);
    });

    socket.on("send-notification", ({ toUserId, notification }: { toUserId: string; notification: any }) => {
      io.to(toUserId).emit("notification", notification);
    });

    socket.on("disconnect", () => {
    });
  });
};
