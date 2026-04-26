
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role?: "user" | "admin";
        firstName?: string;
        lastName?: string;
        email?: string;
        [key: string]: any;
      };

      body: any;
      params: any;
      query: any;
    }
  }
}

export { };
