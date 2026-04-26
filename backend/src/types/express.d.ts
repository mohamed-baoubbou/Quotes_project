// Augment Express Request to include the `user` property set by authMiddleware
declare namespace Express {
  interface Request {
    user?: {
      id: string;
      role?: string;
      [key: string]: any;
    };
  }
}
