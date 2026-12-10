export type User = { username: string };

// Resolves to null on a 401, and throws on any other failure.
const request = async (path: string, init?: RequestInit) => {
  const response = await fetch(`/api${path}`, init);
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`${path} failed with status ${response.status}`);
  }
  return response;
};

export const getMe = async (): Promise<User | null> =>
  (await request("/me"))?.json() ?? null;

export const login = async (
  username: string,
  password: string
): Promise<User | null> =>
  (
    await request("/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    })
  )?.json() ?? null;

export const logout = async () => {
  await request("/logout", { method: "POST" });
};
