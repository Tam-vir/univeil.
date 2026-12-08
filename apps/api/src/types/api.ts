export interface AuthContext {
  userId: string;
  institutionId: number;
  roles: string[];
  sessionId: string;
}

export type ApiEnv = {
  Variables: {
    requestId: string;
    auth: AuthContext | undefined;
  };
};
